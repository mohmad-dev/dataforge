import { generateFieldValue, validateSchema } from './generators.js';
import { createRng } from './prng.js';
import type { DatasetSchema, FieldDefinition, ForgeOptions, TableSchema } from './types.js';

function assertValidSchema(schema: TableSchema | DatasetSchema): void {
  const result = validateSchema(schema);
  if (!result.valid) {
    const details = result.issues.map((i) => `${i.path}: ${i.message}`).join('; ');
    throw new Error(`Invalid schema: ${details}`);
  }
}

export function forgeRecords(schema: TableSchema, options: ForgeOptions = {}): Record<string, unknown>[] {
  assertValidSchema(schema);
  const count = options.count ?? schema.count ?? 10;
  const rng = createRng(options.seed ?? 1337);
  const defaultLocale = options.locale ?? 'en';
  const rows: Record<string, unknown>[] = [];

  for (let rowIndex = 0; rowIndex < count; rowIndex++) {
    const record: Record<string, unknown> = {};
    for (const [fieldName, def] of Object.entries(schema.fields)) {
      record[fieldName] = generateFieldValue(def, {
        rng,
        rowIndex,
        defaultLocale
      });
    }
    rows.push(record);
  }

  return rows;
}

function collectRefs(def: FieldDefinition, deps: Set<string>): void {
  if (def.type === 'ref' && def.ref) {
    const [targetTable] = def.ref.split('.');
    if (targetTable) {
      deps.add(targetTable);
    }
  }
  if (def.type === 'array' && def.items) {
    collectRefs(def.items, deps);
  }
  if (def.type === 'object' && def.fields) {
    for (const sub of Object.values(def.fields)) {
      collectRefs(sub, deps);
    }
  }
}

function resolveTableOrder(schema: DatasetSchema): string[] {
  const tableNames = Object.keys(schema.tables);
  const depsMap = new Map<string, Set<string>>();

  for (const tableName of tableNames) {
    const deps = new Set<string>();
    const table = schema.tables[tableName]!;
    for (const def of Object.values(table.fields)) {
      collectRefs(def, deps);
    }
    deps.delete(tableName);
    depsMap.set(tableName, deps);
  }

  const ordered: string[] = [];
  const visiting = new Set<string>();
  const visited = new Set<string>();

  const visit = (name: string): void => {
    if (visited.has(name)) {
      return;
    }
    if (visiting.has(name)) {
      throw new Error(`Circular table reference detected involving "${name}".`);
    }
    visiting.add(name);
    for (const dep of depsMap.get(name) ?? []) {
      visit(dep);
    }
    visiting.delete(name);
    visited.add(name);
    ordered.push(name);
  };

  for (const tableName of tableNames) {
    visit(tableName);
  }

  return ordered;
}

export function forgeDataset(
  schema: DatasetSchema,
  options: ForgeOptions = {}
): Record<string, Record<string, unknown>[]> {
  assertValidSchema(schema);
  const rng = createRng(options.seed ?? 1337);
  const defaultLocale = options.locale ?? 'en';
  const order = resolveTableOrder(schema);
  const result: Record<string, Record<string, unknown>[]> = {};

  for (const tableName of order) {
    const table = schema.tables[tableName]!;
    const count = options.count ?? table.count ?? 10;
    const rows: Record<string, unknown>[] = [];

    for (let rowIndex = 0; rowIndex < count; rowIndex++) {
      const record: Record<string, unknown> = {};
      for (const [fieldName, def] of Object.entries(table.fields)) {
        record[fieldName] = generateFieldValue(def, {
          rng,
          rowIndex,
          defaultLocale,
          tables: result
        });
      }
      rows.push(record);
    }

    result[tableName] = rows;
  }

  return result;
}
