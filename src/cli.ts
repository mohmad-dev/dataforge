#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  anonymizeRecords,
  forgeDataset,
  forgeRecords,
  formatJson,
  formatOutput,
  formatSql,
  inferSchema,
  isDatasetSchema,
  parseCsv,
  validateSchema
} from './index.js';
import type { DatasetSchema, Locale, OutputFormat, SqlDialect, TableSchema } from './types.js';

export const VERSION = '0.1.0';

const HELP_TEXT = `DataForge v${VERSION} — Deterministic test-data generator, schema inference & PII masking CLI

Usage:
  dataforge generate <schema.json> [options]
  dataforge infer <input.json|ndjson|csv> [--out <file>]
  dataforge mask <input.json|ndjson|csv> [options]
  dataforge validate <schema.json>

Options (generate):
  --count <n>          Number of records per table (overrides schema count)
  --seed <val>         Deterministic PRNG seed (string or number)
  --format <fmt>       Output format: json | ndjson | csv | sql | ts (default: json)
  --table <name>       Table / export name for sql or ts output
  --dialect <sql>      SQL dialect: postgres | mysql | sqlite (default: postgres)
  --locale <loc>       Default locale: en | ar | mixed (default: en)
  --out <file>         Write output to file instead of stdout

Options (mask):
  --fields <a,b,c>     Comma-separated fields to mask (auto-detects PII if omitted)
  --seed <val>         Deterministic pseudonymization seed
  --locale <loc>       Locale for synthetic replacements: en | ar | mixed
  --out <file>         Write output to file instead of stdout

General:
  -h, --help           Show this help message
  -v, --version        Show CLI version
`;

interface ParsedArgs {
  command?: string;
  positional: string[];
  flags: Record<string, string | boolean>;
}

function parseArgs(argv: string[]): ParsedArgs {
  const positional: string[] = [];
  const flags: Record<string, string | boolean> = {};

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === '-h' || arg === '--help') {
      flags.help = true;
    } else if (arg === '-v' || arg === '--version') {
      flags.version = true;
    } else if (arg.startsWith('--')) {
      const eqIdx = arg.indexOf('=');
      if (eqIdx !== -1) {
        flags[arg.slice(2, eqIdx)] = arg.slice(eqIdx + 1);
      } else {
        const key = arg.slice(2);
        const next = argv[i + 1];
        if (next && !next.startsWith('-')) {
          flags[key] = next;
          i++;
        } else {
          flags[key] = true;
        }
      }
    } else {
      positional.push(arg);
    }
  }

  return {
    command: positional[0],
    positional: positional.slice(1),
    flags
  };
}

function loadRecordsInput(filePath: string): { records: Record<string, unknown>[]; format: 'json' | 'ndjson' | 'csv' } {
  const abs = resolve(filePath);
  const raw = readFileSync(abs, 'utf8');
  const ext = extname(abs).toLowerCase();

  if (ext === '.csv') {
    return { records: parseCsv(raw), format: 'csv' };
  }
  if (ext === '.ndjson' || ext === '.jsonl') {
    const rows = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => JSON.parse(l) as Record<string, unknown>);
    return { records: rows, format: 'ndjson' };
  }
  const parsed = JSON.parse(raw) as unknown;
  if (!Array.isArray(parsed)) {
    throw new Error('JSON input file must contain an array of record objects.');
  }
  return { records: parsed as Record<string, unknown>[], format: 'json' };
}

function writeOrPrint(content: string, outPath?: string | boolean): void {
  if (typeof outPath === 'string' && outPath.length > 0) {
    writeFileSync(resolve(outPath), content, 'utf8');
  } else {
    process.stdout.write(content.endsWith('\n') ? content : `${content}\n`);
  }
}

export function runCli(argv: string[]): number {
  const { command, positional, flags } = parseArgs(argv);

  if (flags.version) {
    process.stdout.write(`${VERSION}\n`);
    return 0;
  }
  if (flags.help || !command) {
    process.stdout.write(HELP_TEXT);
    return command ? 0 : (flags.help ? 0 : 1);
  }

  try {
    if (command === 'validate') {
      const schemaPath = positional[0];
      if (!schemaPath) {
        process.stderr.write('Error: missing <schema.json> path.\n');
        return 1;
      }
      const schema = JSON.parse(readFileSync(resolve(schemaPath), 'utf8')) as TableSchema | DatasetSchema;
      const result = validateSchema(schema);
      if (result.valid) {
        process.stdout.write('Schema is valid.\n');
        return 0;
      }
      for (const issue of result.issues) {
        process.stderr.write(`${issue.path}: ${issue.message}\n`);
      }
      return 1;
    }

    if (command === 'generate') {
      const schemaPath = positional[0];
      if (!schemaPath) {
        process.stderr.write('Error: missing <schema.json> path.\n');
        return 1;
      }
      const schema = JSON.parse(readFileSync(resolve(schemaPath), 'utf8')) as TableSchema | DatasetSchema;
      const count = typeof flags.count === 'string' ? Number(flags.count) : undefined;
      if (count !== undefined && (!Number.isInteger(count) || count < 0)) {
        process.stderr.write('Error: --count must be a non-negative integer.\n');
        return 1;
      }
      const seed = typeof flags.seed === 'string' ? flags.seed : undefined;
      const locale = (typeof flags.locale === 'string' ? flags.locale : 'en') as Locale;
      const format = (typeof flags.format === 'string' ? flags.format : 'json') as OutputFormat;
      const dialect = (typeof flags.dialect === 'string' ? flags.dialect : 'postgres') as SqlDialect;
      const tableOverride = typeof flags.table === 'string' ? flags.table : undefined;

      if (isDatasetSchema(schema)) {
        const dataset = forgeDataset(schema, { count, seed, locale });
        let out: string;
        if (format === 'sql') {
          out = Object.entries(dataset)
            .map(([tName, rows]) => formatSql(tName, rows, { dialect }))
            .join('\n\n');
        } else if (format === 'json') {
          out = formatJson(dataset, true);
        } else {
          const firstTable = Object.keys(dataset)[0] ?? 'records';
          out = formatOutput(dataset[firstTable] ?? [], format, {
            tableName: tableOverride ?? firstTable,
            dialect
          });
        }
        writeOrPrint(out, flags.out);
        return 0;
      }

      const records = forgeRecords(schema, { count, seed, locale });
      const out = formatOutput(records, format, {
        tableName: tableOverride ?? schema.name ?? 'records',
        dialect
      });
      writeOrPrint(out, flags.out);
      return 0;
    }

    if (command === 'infer') {
      const inputPath = positional[0];
      if (!inputPath) {
        process.stderr.write('Error: missing <input> path.\n');
        return 1;
      }
      const { records } = loadRecordsInput(inputPath);
      const schema = inferSchema(records, typeof flags.table === 'string' ? flags.table : 'inferred');
      writeOrPrint(formatJson(schema, true), flags.out);
      return 0;
    }

    if (command === 'mask') {
      const inputPath = positional[0];
      if (!inputPath) {
        process.stderr.write('Error: missing <input> path.\n');
        return 1;
      }
      const { records, format: inputFormat } = loadRecordsInput(inputPath);
      const fields =
        typeof flags.fields === 'string'
          ? flags.fields.split(',').map((s) => s.trim()).filter(Boolean)
          : undefined;
      const seed = typeof flags.seed === 'string' ? flags.seed : undefined;
      const locale = (typeof flags.locale === 'string' ? flags.locale : 'en') as Locale;
      const masked = anonymizeRecords(records, { fields, seed, locale });
      const outFormat = (typeof flags.format === 'string' ? flags.format : inputFormat) as OutputFormat;
      writeOrPrint(formatOutput(masked, outFormat), flags.out);
      return 0;
    }

    process.stderr.write(`Error: unknown command "${command}".\n`);
    process.stdout.write(HELP_TEXT);
    return 1;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Error: ${message}\n`);
    return 1;
  }
}

const isEntrypoint =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isEntrypoint) {
  const code = runCli(process.argv.slice(2));
  process.exit(code);
}
