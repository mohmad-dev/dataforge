import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { VERSION, runCli } from '../src/cli.js';

describe('DataForge CLI', () => {
  const dirs: string[] = [];

  const makeTmp = (): string => {
    const dir = mkdtempSync(join(tmpdir(), 'dataforge-test-'));
    dirs.push(dir);
    return dir;
  };

  afterEach(() => {
    vi.restoreAllMocks();
    for (const d of dirs.splice(0)) {
      rmSync(d, { recursive: true, force: true });
    }
  });

  it('prints version and help with exit code 0', () => {
    const out: string[] = [];
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
      out.push(String(chunk));
      return true;
    });

    expect(runCli(['--version'])).toBe(0);
    expect(out.join('')).toContain(VERSION);

    out.length = 0;
    expect(runCli(['--help'])).toBe(0);
    expect(out.join('')).toContain('dataforge generate');
  });

  it('runs validate, generate, infer, and mask end-to-end on files', () => {
    const dir = makeTmp();
    const schemaPath = join(dir, 'schema.json');
    const jsonOut = join(dir, 'users.json');
    const sqlOut = join(dir, 'users.sql');
    const inferredOut = join(dir, 'inferred.json');
    const maskedOut = join(dir, 'masked.json');

    writeFileSync(
      schemaPath,
      JSON.stringify({
        name: 'users',
        count: 3,
        fields: {
          id: { type: 'uuid' },
          full_name: { type: 'fullName', locale: 'ar' },
          email: { type: 'email' },
          age: { type: 'int', min: 20, max: 40 }
        }
      })
    );

    expect(runCli(['validate', schemaPath])).toBe(0);
    expect(runCli(['generate', schemaPath, '--seed', 'cli-1', '--out', jsonOut])).toBe(0);
    const generated = JSON.parse(readFileSync(jsonOut, 'utf8')) as Record<string, unknown>[];
    expect(generated).toHaveLength(3);

    expect(runCli(['generate', schemaPath, '--seed', 'cli-1', '--format', 'sql', '--dialect', 'postgres', '--out', sqlOut])).toBe(0);
    const sql = readFileSync(sqlOut, 'utf8');
    expect(sql).toContain('INSERT INTO "users"');

    expect(runCli(['infer', jsonOut, '--out', inferredOut])).toBe(0);
    const inferred = JSON.parse(readFileSync(inferredOut, 'utf8')) as { fields: Record<string, { type: string }> };
    expect(inferred.fields.id?.type).toBe('uuid');
    expect(inferred.fields.email?.type).toBe('email');

    expect(runCli(['mask', jsonOut, '--seed', 'mask-1', '--out', maskedOut])).toBe(0);
    const masked = JSON.parse(readFileSync(maskedOut, 'utf8')) as Record<string, unknown>[];
    expect(masked[0]!.email).not.toBe(generated[0]!.email);
    expect(masked[0]!.id).toBe(generated[0]!.id);
  });

  it('returns non-zero exit code for invalid schema or missing arguments', () => {
    const dir = makeTmp();
    const badSchema = join(dir, 'bad.json');
    writeFileSync(badSchema, JSON.stringify({ fields: { broken: { type: 'enum', values: [] } } }));

    vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    expect(runCli(['validate', badSchema])).toBe(1);
    expect(runCli(['generate'])).toBe(1);
    expect(runCli(['unknown-cmd'])).toBe(1);
  });
});
