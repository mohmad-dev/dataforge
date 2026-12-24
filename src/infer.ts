import type { FieldDefinition, TableSchema } from './types.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?Z?)?$/;
const IP_RE = /^(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)$/;
const EGYPT_ID_RE = /^[23]\d{13}$/;
const PHONE_RE = /^\+?\d[\d\s-]{7,16}\d$/;

function inferStringField(values: string[], fieldName: string): FieldDefinition {
  const key = fieldName.toLowerCase();
  if (values.every((v) => UUID_RE.test(v))) {
    return { type: 'uuid' };
  }
  if (values.every((v) => EMAIL_RE.test(v))) {
    return { type: 'email' };
  }
  if (values.every((v) => URL_RE.test(v))) {
    return { type: 'url' };
  }
  if (values.every((v) => ISO_DATE_RE.test(v))) {
    return values.some((v) => v.includes('T')) ? { type: 'isoDate' } : { type: 'date' };
  }
  if (values.every((v) => IP_RE.test(v))) {
    return { type: 'ip' };
  }
  if (values.every((v) => EGYPT_ID_RE.test(v))) {
    return { type: 'egyptNationalId' };
  }
  if (values.every((v) => PHONE_RE.test(v))) {
    return { type: 'phone' };
  }
  if (key.includes('name') && !key.includes('company')) {
    return values.some((v) => /[\u0600-\u06FF]/.test(v))
      ? { type: 'fullName', locale: 'ar' }
      : { type: 'fullName' };
  }

  const unique = Array.from(new Set(values));
  if (values.length >= 4 && unique.length <= Math.min(6, Math.floor(values.length / 2))) {
    return { type: 'enum', values: unique };
  }

  return { type: 'string' };
}

function inferFieldFromValues(values: unknown[], fieldName: string): FieldDefinition {
  const total = values.length;
  const nonNull = values.filter((v) => v !== null && v !== undefined);
  const nullableRate = total > 0 ? Number(((total - nonNull.length) / total).toFixed(2)) : 0;

  const withNullable = (def: FieldDefinition): FieldDefinition =>
    nullableRate > 0 ? { ...def, nullable: nullableRate } : def;

  if (nonNull.length === 0) {
    return { type: 'string', nullable: 1 };
  }

  if (nonNull.every((v) => typeof v === 'boolean')) {
    return withNullable({ type: 'boolean' });
  }

  if (nonNull.every((v) => typeof v === 'number' && Number.isFinite(v))) {
    const nums = nonNull as number[];
    const min = Math.min(...nums);
    const max = Math.max(...nums);
    if (nums.every((n) => Number.isInteger(n))) {
      return withNullable({ type: 'int', min, max });
    }
    return withNullable({ type: 'float', min, max, precision: 2 });
  }

  if (nonNull.every((v) => Array.isArray(v))) {
    const flatItems = (nonNull as unknown[][]).flat();
    const itemDef = flatItems.length > 0 ? inferFieldFromValues(flatItems, `${fieldName}_item`) : { type: 'string' as const };
    const lengths = (nonNull as unknown[][]).map((a) => a.length);
    return withNullable({
      type: 'array',
      min: Math.min(...lengths),
      max: Math.max(...lengths),
      items: itemDef
    });
  }

  if (nonNull.every((v) => typeof v === 'object' && v !== null && !Array.isArray(v))) {
    const subRecords = nonNull as Record<string, unknown>[];
    const subSchema = inferSchema(subRecords);
    return withNullable({
      type: 'object',
      fields: subSchema.fields
    });
  }

  const strings = nonNull.map((v) => String(v));
  return withNullable(inferStringField(strings, fieldName));
}

export function inferSchema(
  records: readonly Record<string, unknown>[],
  name = 'inferred'
): TableSchema {
  if (records.length === 0) {
    return { name, count: 0, fields: {} };
  }

  const keys: string[] = [];
  const seen = new Set<string>();
  for (const row of records) {
    for (const k of Object.keys(row)) {
      if (!seen.has(k)) {
        seen.add(k);
        keys.push(k);
      }
    }
  }

  const fields: Record<string, FieldDefinition> = {};
  for (const key of keys) {
    const values = records.map((row) => row[key]);
    fields[key] = inferFieldFromValues(values, key);
  }

  return {
    name,
    count: records.length,
    fields
  };
}
