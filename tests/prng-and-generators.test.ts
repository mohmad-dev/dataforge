import { describe, expect, it } from 'vitest';
import { createRng, forgeRecords, hashSeed, validateSchema } from '../src/index.js';
import type { TableSchema } from '../src/index.js';

describe('PRNG & Generators', () => {
  it('produces identical sequences for equal string and numeric seeds', () => {
    expect(hashSeed('alpha')).toBe(hashSeed('alpha'));
    expect(hashSeed('alpha')).not.toBe(hashSeed('beta'));

    const r1 = createRng('seed-42');
    const r2 = createRng('seed-42');
    const seq1 = Array.from({ length: 10 }, () => r1.next());
    const seq2 = Array.from({ length: 10 }, () => r2.next());
    expect(seq1).toEqual(seq2);

    const n1 = createRng(999);
    const n2 = createRng(999);
    expect(n1.uuid()).toBe(n2.uuid());
  });

  it('generates deterministic records across all primitive and localized field types', () => {
    const schema: TableSchema = {
      name: 'customers',
      count: 5,
      fields: {
        id: { type: 'uuid' },
        seq: { type: 'sequence', prefix: 'CUST-', start: 100, step: 5 },
        code: { type: 'template', pattern: 'INV-{{year}}-{{seq:4}}-{{upper:3}}-{{digits:3}}' },
        age: { type: 'int', min: 18, max: 65 },
        score: { type: 'float', min: 1.5, max: 9.5, precision: 3 },
        active: { type: 'boolean' },
        tier: { type: 'enum', values: ['free', 'pro', 'enterprise'] },
        bio: { type: 'string', min: 2, max: 3 },
        email: { type: 'email' },
        phoneEn: { type: 'phone', locale: 'en' },
        phoneAr: { type: 'phone', locale: 'ar' },
        fullNameEn: { type: 'fullName', locale: 'en' },
        firstNameAr: { type: 'firstName', locale: 'ar' },
        lastNameAr: { type: 'lastName', locale: 'ar' },
        arabicName: { type: 'arabicName' },
        companyAr: { type: 'company', locale: 'ar' },
        cityEn: { type: 'city', locale: 'en' },
        countryAr: { type: 'country', locale: 'ar' },
        joinedDate: { type: 'date', from: '2024-01-01', to: '2025-12-31' },
        createdAt: { type: 'isoDate' },
        ts: { type: 'timestamp' },
        website: { type: 'url' },
        ip: { type: 'ip' },
        slug: { type: 'slug' },
        currency: { type: 'currency' },
        price: { type: 'price', min: 50, max: 500 },
        iban: { type: 'iban', countryCode: 'EG' },
        nationalId: { type: 'egyptNationalId' },
        tags: { type: 'array', min: 2, max: 2, items: { type: 'slug' } },
        meta: {
          type: 'object',
          fields: {
            verified: { type: 'boolean' },
            city: { type: 'city', locale: 'ar' }
          }
        }
      }
    };

    const runA = forgeRecords(schema, { seed: 'ci-seed-1' });
    const runB = forgeRecords(schema, { seed: 'ci-seed-1' });
    const runC = forgeRecords(schema, { seed: 'ci-seed-2' });

    expect(runA).toEqual(runB);
    expect(runA).not.toEqual(runC);
    expect(runA).toHaveLength(5);

    const first = runA[0]!;
    expect(first.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(first.seq).toBe('CUST-100');
    expect(runA[1]!.seq).toBe('CUST-105');
    expect(first.code).toMatch(/^INV-2026-0001-[A-Z]{3}-\d{3}$/);
    expect(Number(first.age)).toBeGreaterThanOrEqual(18);
    expect(Number(first.age)).toBeLessThanOrEqual(65);
    expect(first.email).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
    expect(first.phoneAr).toMatch(/^\+201[0125]\d{8}$/);
    expect(first.arabicName).toMatch(/[\u0600-\u06FF]/);
    expect(first.iban).toMatch(/^EG\d{20}$/);
    expect(first.nationalId).toMatch(/^[23]\d{13}$/);
    expect(Array.isArray(first.tags)).toBe(true);
    expect((first.tags as unknown[]).length).toBe(2);
    expect(typeof (first.meta as Record<string, unknown>).verified).toBe('boolean');
  });

  it('supports mixed locale and nullable probability', () => {
    const schema: TableSchema = {
      count: 30,
      fields: {
        name: { type: 'fullName', locale: 'mixed' },
        note: { type: 'string', nullable: 1 },
        required: { type: 'int', min: 1, max: 5, nullable: 0 }
      }
    };
    const rows = forgeRecords(schema, { seed: 7 });
    expect(rows.every((r) => r.note === null)).toBe(true);
    expect(rows.every((r) => typeof r.required === 'number')).toBe(true);
    const hasArabic = rows.some((r) => /[\u0600-\u06FF]/.test(String(r.name)));
    const hasLatin = rows.some((r) => /[A-Za-z]/.test(String(r.name)));
    expect(hasArabic && hasLatin).toBe(true);
  });

  it('validates schemas and reports clear structural issues', () => {
    const valid = validateSchema({
      fields: {
        status: { type: 'enum', values: ['open', 'closed'] },
        amount: { type: 'int', min: 1, max: 100 }
      }
    });
    expect(valid.valid).toBe(true);
    expect(valid.issues).toHaveLength(0);

    const invalid = validateSchema({
      fields: {
        badRange: { type: 'int', min: 50, max: 10 },
        emptyEnum: { type: 'enum', values: [] },
        badNullable: { type: 'string', nullable: 1.5 },
        badTemplate: { type: 'template' },
        badArray: { type: 'array' },
        badObject: { type: 'object' }
      }
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.issues.length).toBeGreaterThanOrEqual(6);
  });
});
