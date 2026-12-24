import { describe, expect, it } from 'vitest';
import { anonymizeRecords, forgeRecords, inferSchema } from '../src/index.js';

describe('Schema Inference & PII Masking', () => {
  it('infers field types, numeric bounds, enums, nullable rates, and nested objects', () => {
    const sample = [
      {
        id: '11111111-1111-4111-8111-111111111111',
        email: 'a@example.com',
        website: 'https://example.com/a',
        joined: '2025-01-10',
        ip: '192.168.1.10',
        national_id: '29501010112345',
        age: 25,
        rating: 4.5,
        active: true,
        status: 'paid',
        note: null,
        meta: { city: 'Cairo', count: 1 }
      },
      {
        id: '22222222-2222-4222-8222-222222222222',
        email: 'b@example.com',
        website: 'https://example.com/b',
        joined: '2025-02-12',
        ip: '10.0.0.5',
        national_id: '30102030254321',
        age: 40,
        rating: 3.2,
        active: false,
        status: 'pending',
        note: 'vip',
        meta: { city: 'Giza', count: 3 }
      },
      {
        id: '33333333-3333-4333-8333-333333333333',
        email: 'c@example.com',
        website: 'https://example.com/c',
        joined: '2025-03-15',
        ip: '172.16.0.9',
        national_id: '28812121212349',
        age: 31,
        rating: 4.9,
        active: true,
        status: 'paid',
        note: 'ok',
        meta: { city: 'Alex', count: 2 }
      },
      {
        id: '44444444-4444-4444-8444-444444444444',
        email: 'd@example.com',
        website: 'https://example.com/d',
        joined: '2025-04-20',
        ip: '8.8.8.8',
        national_id: '29905050199991',
        age: 29,
        rating: 4.1,
        active: true,
        status: 'pending',
        note: null,
        meta: { city: 'Cairo', count: 4 }
      }
    ];

    const schema = inferSchema(sample, 'users');
    expect(schema.name).toBe('users');
    expect(schema.count).toBe(4);
    expect(schema.fields.id?.type).toBe('uuid');
    expect(schema.fields.email?.type).toBe('email');
    expect(schema.fields.website?.type).toBe('url');
    expect(schema.fields.joined?.type).toBe('date');
    expect(schema.fields.ip?.type).toBe('ip');
    expect(schema.fields.national_id?.type).toBe('egyptNationalId');
    expect(schema.fields.age).toEqual({ type: 'int', min: 25, max: 40 });
    expect(schema.fields.rating?.type).toBe('float');
    expect(schema.fields.active?.type).toBe('boolean');
    expect(schema.fields.status).toEqual({ type: 'enum', values: ['paid', 'pending'] });
    expect(schema.fields.note?.nullable).toBe(0.5);
    expect(schema.fields.meta?.type).toBe('object');

    const regenerated = forgeRecords(schema, { count: 3, seed: 'roundtrip' });
    expect(regenerated).toHaveLength(3);
  });

  it('deterministically pseudonymizes PII while preserving referential consistency and redacting secrets', () => {
    const input = [
      {
        id: 1,
        full_name: 'Mohamed Ali',
        email: 'mohamed@company.com',
        phone: '+201012345678',
        api_token: 'sk_live_secret_123',
        role: 'admin'
      },
      {
        id: 2,
        full_name: 'Mohamed Ali',
        email: 'mohamed@company.com',
        phone: '+201099998888',
        api_token: 'sk_live_secret_456',
        role: 'editor'
      }
    ];

    const masked1 = anonymizeRecords(input, { seed: 'mask-2026' });
    const masked2 = anonymizeRecords(input, { seed: 'mask-2026' });

    expect(masked1).toEqual(masked2);
    expect(masked1[0]!.email).not.toBe('mohamed@company.com');
    expect(masked1[0]!.email).toBe(masked1[1]!.email);
    expect(masked1[0]!.full_name).toBe(masked1[1]!.full_name);
    expect(masked1[0]!.phone).not.toBe(masked1[1]!.phone);
    expect(masked1[0]!.api_token).toBe('[REDACTED]');
    expect(masked1[0]!.role).toBe('admin');
  });

  it('supports explicit fields masking with Arabic locale', () => {
    const input = [{ customer: 'John Doe', plan: 'pro', balance: 150 }];
    const masked = anonymizeRecords(input, {
      fields: ['customer'],
      seed: 'ar-mask',
      locale: 'ar'
    });

    expect(masked[0]!.customer).not.toBe('John Doe');
    expect(String(masked[0]!.customer)).toMatch(/[\u0600-\u06FF]/);
    expect(masked[0]!.plan).toBe('pro');
    expect(masked[0]!.balance).toBe(150);
  });
});
