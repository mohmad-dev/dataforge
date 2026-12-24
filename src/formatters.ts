import type { FormatSqlOptions, OutputFormat, SqlDialect } from './types.js';

export function formatJson(data: unknown, pretty = true): string {
  return JSON.stringify(data, null, pretty ? 2 : 0);
}

export function formatNdjson(records: readonly Record<string, unknown>[]): string {
  return records.map((row) => JSON.stringify(row)).join('\n');
}

function collectColumns(records: readonly Record<string, unknown>[]): string[] {
  const seen = new Set<string>();
  const cols: string[] = [];
  for (const row of records) {
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key);
        cols.push(key);
      }
    }
  }
  return cols;
}

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  const str = typeof value === 'object' ? JSON.stringify(value) : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatCsv(records: readonly Record<string, unknown>[]): string {
  if (records.length === 0) {
    return '';
  }
  const cols = collectColumns(records);
  const header = cols.map((c) => escapeCsvCell(c)).join(',');
  const lines = records.map((row) => cols.map((c) => escapeCsvCell(row[c])).join(','));
  return [header, ...lines].join('\n');
}

export function parseCsv(text: string): Record<string, unknown>[] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          currentCell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentCell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentCell);
      currentCell = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') {
        i++;
      }
      currentRow.push(currentCell);
      rows.push(currentRow);
      currentRow = [];
      currentCell = '';
    } else if (ch === '\n') {
      currentRow.push(currentCell);
      rows.push(currentRow);
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell);
    rows.push(currentRow);
  }

  if (rows.length < 2) {
    return [];
  }

  const headers = rows[0]!;
  const out: Record<string, unknown>[] = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r]!;
    if (row.length === 1 && row[0] === '') {
      continue;
    }
    const obj: Record<string, unknown> = {};
    for (let c = 0; c < headers.length; c++) {
      const key = headers[c]!;
      const raw = row[c] ?? '';
      obj[key] = coerceCsvValue(raw);
    }
    out.push(obj);
  }
  return out;
}

function coerceCsvValue(raw: string): unknown {
  if (raw === '') {
    return null;
  }
  if (raw === 'true') {
    return true;
  }
  if (raw === 'false') {
    return false;
  }
  if (/^-?\d+$/.test(raw)) {
    const n = Number(raw);
    if (Number.isSafeInteger(n)) {
      return n;
    }
  }
  if (/^-?\d+\.\d+$/.test(raw)) {
    const n = Number(raw);
    if (Number.isFinite(n)) {
      return n;
    }
  }
  return raw;
}

function quoteIdentifier(name: string, dialect: SqlDialect): string {
  const safe = name.replace(/[^a-zA-Z0-9_]/g, '_');
  if (dialect === 'mysql') {
    return `\`${safe}\``;
  }
  return `"${safe}"`;
}

function formatSqlValue(value: unknown, dialect: SqlDialect): string {
  if (value === null || value === undefined) {
    return 'NULL';
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : 'NULL';
  }
  if (typeof value === 'boolean') {
    if (dialect === 'sqlite') {
      return value ? '1' : '0';
    }
    return value ? 'TRUE' : 'FALSE';
  }
  const str = typeof value === 'object' ? JSON.stringify(value) : String(value);
  return `'${str.replace(/'/g, "''")}'`;
}

export function formatSql(
  tableName: string,
  records: readonly Record<string, unknown>[],
  options: FormatSqlOptions = {}
): string {
  if (records.length === 0) {
    return '';
  }
  const dialect: SqlDialect = options.dialect ?? 'postgres';
  const batchSize = Math.max(1, options.batchSize ?? 100);
  const cols = collectColumns(records);
  const tableId = quoteIdentifier(tableName, dialect);
  const colList = cols.map((c) => quoteIdentifier(c, dialect)).join(', ');

  const statements: string[] = [];
  for (let i = 0; i < records.length; i += batchSize) {
    const chunk = records.slice(i, i + batchSize);
    const tuples = chunk.map(
      (row) => `(${cols.map((c) => formatSqlValue(row[c], dialect)).join(', ')})`
    );
    statements.push(`INSERT INTO ${tableId} (${colList}) VALUES\n${tuples.join(',\n')};`);
  }

  return statements.join('\n\n');
}

export function formatTs(exportName: string, records: readonly Record<string, unknown>[]): string {
  const safeName = exportName.replace(/[^a-zA-Z0-9_$]/g, '_') || 'records';
  return `export const ${safeName} = ${JSON.stringify(records, null, 2)} as const;\n`;
}

export function formatOutput(
  records: readonly Record<string, unknown>[],
  format: OutputFormat,
  options: { tableName?: string; dialect?: SqlDialect } = {}
): string {
  switch (format) {
    case 'json':
      return formatJson(records, true);
    case 'ndjson':
      return formatNdjson(records);
    case 'csv':
      return formatCsv(records);
    case 'sql':
      return formatSql(options.tableName ?? 'records', records, { dialect: options.dialect });
    case 'ts':
      return formatTs(options.tableName ?? 'records', records);
    default:
      throw new Error(`Unsupported output format "${String(format)}".`);
  }
}
