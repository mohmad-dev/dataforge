import {
  ARABIC_TRANSLIT_MAP,
  AR_CITIES,
  AR_COMPANIES,
  AR_COUNTRIES,
  AR_FIRST_NAMES,
  AR_LAST_NAMES,
  AR_WORDS,
  CURRENCIES,
  EGYPT_GOVERNORATE_CODES,
  EMAIL_DOMAINS,
  EN_CITIES,
  EN_COMPANIES,
  EN_COUNTRIES,
  EN_FIRST_NAMES,
  EN_LAST_NAMES,
  EN_WORDS
} from './locales.js';
import type { Rng } from './prng.js';
import type {
  DatasetSchema,
  FieldDefinition,
  FieldType,
  Locale,
  TableSchema,
  ValidationIssue,
  ValidationResult
} from './types.js';

export const SUPPORTED_FIELD_TYPES: ReadonlySet<FieldType> = new Set<FieldType>([
  'uuid',
  'int',
  'float',
  'boolean',
  'enum',
  'string',
  'email',
  'phone',
  'fullName',
  'firstName',
  'lastName',
  'company',
  'city',
  'country',
  'date',
  'isoDate',
  'timestamp',
  'url',
  'ip',
  'slug',
  'currency',
  'price',
  'iban',
  'arabicName',
  'egyptNationalId',
  'template',
  'sequence',
  'array',
  'object',
  'ref'
]);

export interface GenerationContext {
  rng: Rng;
  rowIndex: number;
  defaultLocale: Locale;
  tables?: Record<string, Record<string, unknown>[]>;
}

export function isDatasetSchema(input: unknown): input is DatasetSchema {
  return (
    typeof input === 'object' &&
    input !== null &&
    'tables' in input &&
    typeof (input as DatasetSchema).tables === 'object' &&
    (input as DatasetSchema).tables !== null
  );
}

function validateFieldDefinition(
  def: FieldDefinition,
  path: string,
  issues: ValidationIssue[],
  tableNames?: ReadonlySet<string>,
  tables?: Record<string, TableSchema>
): void {
  if (!def || typeof def !== 'object') {
    issues.push({ path, message: 'Field definition must be an object.' });
    return;
  }
  if (!SUPPORTED_FIELD_TYPES.has(def.type)) {
    issues.push({ path: `${path}.type`, message: `Unsupported field type "${String(def.type)}".` });
    return;
  }
  if (def.min !== undefined && def.max !== undefined && def.min > def.max) {
    issues.push({ path, message: `min (${def.min}) cannot be greater than max (${def.max}).` });
  }
  if (def.nullable !== undefined && (def.nullable < 0 || def.nullable > 1)) {
    issues.push({ path: `${path}.nullable`, message: 'nullable probability must be between 0 and 1.' });
  }
  if (def.type === 'enum' && (!Array.isArray(def.values) || def.values.length === 0)) {
    issues.push({ path: `${path}.values`, message: 'enum field requires a non-empty values array.' });
  }
  if (def.type === 'template' && (!def.pattern || typeof def.pattern !== 'string')) {
    issues.push({ path: `${path}.pattern`, message: 'template field requires a pattern string.' });
  }
  if (def.type === 'array') {
    if (!def.items) {
      issues.push({ path: `${path}.items`, message: 'array field requires an items definition.' });
    } else {
      validateFieldDefinition(def.items, `${path}.items`, issues, tableNames, tables);
    }
  }
  if (def.type === 'object') {
    if (!def.fields || typeof def.fields !== 'object') {
      issues.push({ path: `${path}.fields`, message: 'object field requires a fields map.' });
    } else {
      for (const [subKey, subDef] of Object.entries(def.fields)) {
        validateFieldDefinition(subDef, `${path}.fields.${subKey}`, issues, tableNames, tables);
      }
    }
  }
  if (def.type === 'ref') {
    if (!def.ref || !/^[^.]+\.[^.]+$/.test(def.ref)) {
      issues.push({ path: `${path}.ref`, message: 'ref field requires "table.field" syntax.' });
    } else if (tableNames && tables) {
      const [targetTable, targetField] = def.ref.split('.') as [string, string];
      if (!tableNames.has(targetTable)) {
        issues.push({ path: `${path}.ref`, message: `Referenced table "${targetTable}" does not exist.` });
      } else if (!tables[targetTable]?.fields[targetField]) {
        issues.push({
          path: `${path}.ref`,
          message: `Referenced field "${targetField}" does not exist in table "${targetTable}".`
        });
      }
    }
  }
}

export function validateSchema(schema: TableSchema | DatasetSchema): ValidationResult {
  const issues: ValidationIssue[] = [];

  if (isDatasetSchema(schema)) {
    const entries = Object.entries(schema.tables);
    if (entries.length === 0) {
      issues.push({ path: 'tables', message: 'DatasetSchema must define at least one table.' });
    }
    const tableNames = new Set(Object.keys(schema.tables));
    for (const [tableName, table] of entries) {
      if (!table || typeof table !== 'object' || !table.fields || typeof table.fields !== 'object') {
        issues.push({ path: `tables.${tableName}.fields`, message: 'Table must define a fields object.' });
        continue;
      }
      if (table.count !== undefined && (!Number.isInteger(table.count) || table.count < 0)) {
        issues.push({ path: `tables.${tableName}.count`, message: 'Table count must be a non-negative integer.' });
      }
      for (const [fieldName, def] of Object.entries(table.fields)) {
        validateFieldDefinition(def, `tables.${tableName}.fields.${fieldName}`, issues, tableNames, schema.tables);
      }
    }
  } else {
    if (!schema || typeof schema !== 'object' || !schema.fields || typeof schema.fields !== 'object') {
      issues.push({ path: 'fields', message: 'TableSchema must define a fields object.' });
    } else {
      if (schema.count !== undefined && (!Number.isInteger(schema.count) || schema.count < 0)) {
        issues.push({ path: 'count', message: 'Table count must be a non-negative integer.' });
      }
      for (const [fieldName, def] of Object.entries(schema.fields)) {
        validateFieldDefinition(def, `fields.${fieldName}`, issues);
      }
    }
  }

  return { valid: issues.length === 0, issues };
}

function resolveLocale(defLocale: Locale | undefined, defaultLocale: Locale, rng: Rng): 'en' | 'ar' {
  const effective = defLocale ?? defaultLocale;
  if (effective === 'mixed') {
    return rng.bool(0.5) ? 'ar' : 'en';
  }
  return effective;
}

function transliterateSlug(text: string): string {
  let out = '';
  for (const ch of text.toLowerCase()) {
    if (ARABIC_TRANSLIT_MAP[ch] !== undefined) {
      out += ARABIC_TRANSLIT_MAP[ch];
    } else if (/[a-z0-9]/.test(ch)) {
      out += ch;
    } else if (/\s|-|_/.test(ch)) {
      out += '-';
    }
  }
  return out.replace(/-+/g, '-').replace(/^-|-$/g, '') || 'user';
}

function generateDateInRange(rng: Rng, from?: string, to?: string): Date {
  const startMs = from ? Date.parse(from) : Date.UTC(2020, 0, 1);
  const endMs = to ? Date.parse(to) : Date.UTC(2026, 11, 31, 23, 59, 59);
  const lo = Number.isFinite(startMs) ? startMs : Date.UTC(2020, 0, 1);
  const hi = Number.isFinite(endMs) ? endMs : Date.UTC(2026, 11, 31);
  const ms = lo + Math.floor(rng.next() * Math.max(1, hi - lo));
  return new Date(ms);
}

function generateEgyptNationalId(rng: Rng): string {
  const century = rng.bool(0.6) ? '2' : '3';
  const year = century === '2' ? rng.int(65, 99) : rng.int(0, 8);
  const month = rng.int(1, 12);
  const day = rng.int(1, 28);
  const gov = rng.pick(EGYPT_GOVERNORATE_CODES);
  const serial = rng.digits(4);
  const body = `${century}${String(year).padStart(2, '0')}${String(month).padStart(2, '0')}${String(day).padStart(2, '0')}${gov}${serial}`;
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    sum += Number(body[i]) * (i + 1);
  }
  const checkDigit = String(sum % 10);
  return `${body}${checkDigit}`;
}

function renderTemplate(pattern: string, ctx: GenerationContext): string {
  const seqNum = ctx.rowIndex + 1;
  const year = String(2026);
  const alphaUpper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const alphaLower = 'abcdefghijkmnopqrstuvwxyz';

  return pattern.replace(/\{\{([^}]+)\}\}/g, (_match, rawToken: string) => {
    const token = rawToken.trim();
    if (token === 'year') {
      return year;
    }
    if (token === 'uuid') {
      return ctx.rng.uuid();
    }
    if (token === 'seq') {
      return String(seqNum);
    }
    if (token.startsWith('seq:')) {
      const width = Math.max(1, Number(token.slice(4)) || 1);
      return String(seqNum).padStart(width, '0');
    }
    if (token.startsWith('digits:')) {
      const len = Math.max(1, Number(token.slice(7)) || 4);
      return ctx.rng.digits(len);
    }
    if (token.startsWith('upper:')) {
      const len = Math.max(1, Number(token.slice(6)) || 4);
      let s = '';
      for (let i = 0; i < len; i++) {
        s += alphaUpper[Math.floor(ctx.rng.next() * alphaUpper.length)];
      }
      return s;
    }
    if (token.startsWith('lower:')) {
      const len = Math.max(1, Number(token.slice(6)) || 4);
      let s = '';
      for (let i = 0; i < len; i++) {
        s += alphaLower[Math.floor(ctx.rng.next() * alphaLower.length)];
      }
      return s;
    }
    return '';
  });
}

export function generateFieldValue(def: FieldDefinition, ctx: GenerationContext): unknown {
  if (def.nullable !== undefined && def.nullable > 0 && ctx.rng.bool(def.nullable)) {
    return null;
  }

  const loc = resolveLocale(def.locale, ctx.defaultLocale, ctx.rng);

  switch (def.type) {
    case 'uuid':
      return ctx.rng.uuid();
    case 'int':
      return ctx.rng.int(def.min ?? 0, def.max ?? 1000);
    case 'float':
      return ctx.rng.float(def.min ?? 0, def.max ?? 1000, def.precision ?? 2);
    case 'boolean':
      return ctx.rng.bool(0.5);
    case 'enum':
      return ctx.rng.pick(def.values ?? ['default']);
    case 'string': {
      const count = ctx.rng.int(def.min ?? 2, def.max ?? 4);
      const words: string[] = [];
      const wordPool = loc === 'ar' ? AR_WORDS : EN_WORDS;
      for (let i = 0; i < count; i++) {
        words.push(ctx.rng.pick(wordPool));
      }
      return words.join(' ');
    }
    case 'firstName':
      return loc === 'ar' ? ctx.rng.pick(AR_FIRST_NAMES) : ctx.rng.pick(EN_FIRST_NAMES);
    case 'lastName':
      return loc === 'ar' ? ctx.rng.pick(AR_LAST_NAMES) : ctx.rng.pick(EN_LAST_NAMES);
    case 'fullName': {
      const first = loc === 'ar' ? ctx.rng.pick(AR_FIRST_NAMES) : ctx.rng.pick(EN_FIRST_NAMES);
      const last = loc === 'ar' ? ctx.rng.pick(AR_LAST_NAMES) : ctx.rng.pick(EN_LAST_NAMES);
      return `${first} ${last}`;
    }
    case 'arabicName':
      return `${ctx.rng.pick(AR_FIRST_NAMES)} ${ctx.rng.pick(AR_LAST_NAMES)}`;
    case 'email': {
      const first = transliterateSlug(ctx.rng.pick(EN_FIRST_NAMES));
      const last = transliterateSlug(ctx.rng.pick(EN_LAST_NAMES));
      const num = ctx.rng.int(1, 999);
      const domain = ctx.rng.pick(EMAIL_DOMAINS);
      return `${first}.${last}${num}@${domain}`;
    }
    case 'phone': {
      if (loc === 'ar') {
        const prefix = ctx.rng.pick(['010', '011', '012', '015']);
        return `+20${prefix.slice(1)}${ctx.rng.digits(8)}`;
      }
      return `+1-${ctx.rng.digits(3)}-${ctx.rng.digits(3)}-${ctx.rng.digits(4)}`;
    }
    case 'company':
      return loc === 'ar' ? ctx.rng.pick(AR_COMPANIES) : ctx.rng.pick(EN_COMPANIES);
    case 'city':
      return loc === 'ar' ? ctx.rng.pick(AR_CITIES) : ctx.rng.pick(EN_CITIES);
    case 'country':
      return loc === 'ar' ? ctx.rng.pick(AR_COUNTRIES) : ctx.rng.pick(EN_COUNTRIES);
    case 'date':
      return generateDateInRange(ctx.rng, def.from, def.to).toISOString().slice(0, 10);
    case 'isoDate':
      return generateDateInRange(ctx.rng, def.from, def.to).toISOString();
    case 'timestamp':
      return generateDateInRange(ctx.rng, def.from, def.to).getTime();
    case 'url': {
      const slug = `${ctx.rng.pick(EN_WORDS)}-${ctx.rng.pick(EN_WORDS)}`;
      const domain = ctx.rng.pick(EMAIL_DOMAINS);
      return `https://${domain}/${slug}`;
    }
    case 'ip':
      return `${ctx.rng.int(10, 223)}.${ctx.rng.int(0, 255)}.${ctx.rng.int(0, 255)}.${ctx.rng.int(1, 254)}`;
    case 'slug': {
      const w1 = ctx.rng.pick(EN_WORDS);
      const w2 = ctx.rng.pick(EN_WORDS);
      return `${w1}-${w2}-${ctx.rng.int(10, 99)}`;
    }
    case 'currency':
      return ctx.rng.pick(CURRENCIES);
    case 'price':
      return ctx.rng.float(def.min ?? 10, def.max ?? 5000, def.precision ?? 2);
    case 'iban': {
      const cc = (def.countryCode ?? (loc === 'ar' ? 'EG' : 'DE')).toUpperCase().slice(0, 2);
      const check = ctx.rng.digits(2);
      const bban = ctx.rng.digits(18);
      return `${cc}${check}${bban}`;
    }
    case 'egyptNationalId':
      return generateEgyptNationalId(ctx.rng);
    case 'template':
      return renderTemplate(def.pattern ?? '{{seq}}', ctx);
    case 'sequence': {
      const start = def.start ?? 1;
      const step = def.step ?? 1;
      const value = start + ctx.rowIndex * step;
      return def.prefix ? `${def.prefix}${value}` : value;
    }
    case 'array': {
      const len = ctx.rng.int(def.min ?? 1, def.max ?? 3);
      const arr: unknown[] = [];
      for (let i = 0; i < len; i++) {
        arr.push(generateFieldValue(def.items!, ctx));
      }
      return arr;
    }
    case 'object': {
      const obj: Record<string, unknown> = {};
      for (const [key, subDef] of Object.entries(def.fields ?? {})) {
        obj[key] = generateFieldValue(subDef, ctx);
      }
      return obj;
    }
    case 'ref': {
      const [tableName, fieldName] = (def.ref ?? '').split('.') as [string, string];
      const rows = ctx.tables?.[tableName];
      if (!rows || rows.length === 0) {
        throw new Error(`Cannot resolve ref "${def.ref}": table "${tableName}" has no generated rows.`);
      }
      const picked = ctx.rng.pick(rows);
      return picked[fieldName];
    }
    default:
      throw new Error(`Unsupported field type "${String(def.type)}".`);
  }
}
