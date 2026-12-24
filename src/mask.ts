import { generateFieldValue } from './generators.js';
import { createRng, hashSeed } from './prng.js';
import type { FieldType, Locale, MaskOptions } from './types.js';

const SECRET_KEY_RE = /(password|secret|token|api_?key|private_?key)/i;

function detectPiiType(fieldName: string, sampleValue: unknown): FieldType | 'redact' | null {
  const key = fieldName.toLowerCase();

  if (SECRET_KEY_RE.test(key)) {
    return 'redact';
  }
  if (key.includes('email') || (typeof sampleValue === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sampleValue))) {
    return 'email';
  }
  if (key.includes('phone') || key.includes('mobile') || key === 'tel') {
    return 'phone';
  }
  if (key.includes('national_id') || key.includes('nationalid') || key === 'nid' || key === 'ssn') {
    return 'egyptNationalId';
  }
  if (key === 'iban' || key.endsWith('_iban')) {
    return 'iban';
  }
  if (key === 'ip' || key.endsWith('_ip') || key === 'ip_address') {
    return 'ip';
  }
  if (key === 'first_name' || key === 'firstname') {
    return 'firstName';
  }
  if (key === 'last_name' || key === 'lastname') {
    return 'lastName';
  }
  if (
    key === 'name' ||
    key === 'full_name' ||
    key === 'fullname' ||
    key === 'customer' ||
    key === 'client' ||
    key.endsWith('_name')
  ) {
    return 'fullName';
  }
  return null;
}

function maskSingleValue(
  key: string,
  value: unknown,
  explicitMode: boolean,
  seedPrefix: string,
  locale: Locale
): unknown {
  if (value === null || value === undefined) {
    return value;
  }

  const detected = detectPiiType(key, value);
  if (!detected && !explicitMode) {
    return value;
  }

  if (detected === 'redact') {
    return '[REDACTED]';
  }

  const targetType: FieldType = detected ?? 'string';
  const combinedSeed = `${seedPrefix}:${key}:${typeof value === 'object' ? JSON.stringify(value) : String(value)}`;
  const rng = createRng(hashSeed(combinedSeed));

  return generateFieldValue(
    { type: targetType, locale },
    {
      rng,
      rowIndex: 0,
      defaultLocale: locale
    }
  );
}

export function anonymizeRecords(
  records: readonly Record<string, unknown>[],
  options: MaskOptions = {}
): Record<string, unknown>[] {
  const seedPrefix = String(options.seed ?? 'dataforge-mask');
  const locale: Locale = options.locale ?? 'en';
  const explicitSet = options.fields ? new Set(options.fields) : null;

  return records.map((row) => {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(row)) {
      if (explicitSet) {
        out[key] = explicitSet.has(key)
          ? maskSingleValue(key, val, true, seedPrefix, locale)
          : val;
      } else {
        out[key] = maskSingleValue(key, val, false, seedPrefix, locale);
      }
    }
    return out;
  });
}
