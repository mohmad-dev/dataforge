import { describe, expect, it } from 'vitest';
import {
  forgeDataset,
  formatCsv,
  formatNdjson,
  formatSql,
  formatTs,
  parseCsv,
  validateSchema
} from '../src/index.js';
import type { DatasetSchema } from '../src/index.js';

describe('Relational Dataset & Formatters', () => {
  it('generates multi-table datasets in dependency order with valid foreign keys', () => {
    const schema: DatasetSchema = {
      tables: {
        order_items: {
          count: 10,
          fields: {
            id: { type: 'sequence', start: 1 },
            order_id: { type: 'ref', ref: 'orders.id' },
            sku: { type: 'template', pattern: 'SKU-{{digits:4}}' },
            qty: { type: 'int', min: 1, max: 5 }
          }
        },
        orders: {
          count: 6,
          fields: {
            id: { type: 'uuid' },
            user_id: { type: 'ref', ref: 'users.id' },
            total: { type: 'price', min: 100, max: 2000 }
          }
        },
        users: {
          count: 4,
          fields: {
            id: { type: 'uuid' },
            name: { type: 'fullName' }
          }
        }
      }
    };

    const dataset = forgeDataset(schema, { seed: 'rel-1' });
    const userIds = new Set(dataset.users!.map((u) => u.id));
    const orderIds = new Set(dataset.orders!.map((o) => o.id));

    expect(dataset.users).toHaveLength(4);
    expect(dataset.orders).toHaveLength(6);
    expect(dataset.order_items).toHaveLength(10);

    for (const order of dataset.orders!) {
      expect(userIds.has(order.user_id)).toBe(true);
    }
    for (const item of dataset.order_items!) {
      expect(orderIds.has(item.order_id)).toBe(true);
    }
  });

  it('rejects circular table references and broken ref targets', () => {
    const missingRef = validateSchema({
      tables: {
        orders: {
          fields: {
            user_id: { type: 'ref', ref: 'users.id' }
          }
        }
      }
    });
    expect(missingRef.valid).toBe(false);

    const cyclic: DatasetSchema = {
      tables: {
        a: { count: 2, fields: { b_id: { type: 'ref', ref: 'b.id' }, id: { type: 'int' } } },
        b: { count: 2, fields: { a_id: { type: 'ref', ref: 'a.id' }, id: { type: 'int' } } }
      }
    };
    expect(() => forgeDataset(cyclic)).toThrow(/Circular table reference/);
  });

  it('formats and parses RFC 4180 CSV cleanly including quotes, commas, and newlines', () => {
    const records = [
      { id: 1, name: 'O"Brien, Jr.', bio: 'Line 1\nLine 2', active: true, note: null },
      { id: 2, name: 'أحمد علي', bio: 'Simple', active: false, note: 'ok' }
    ];

    const csv = formatCsv(records);
    expect(csv).toContain('"O""Brien, Jr."');
    expect(csv).toContain('"Line 1\nLine 2"');

    const parsed = parseCsv(csv);
    expect(parsed).toEqual(records);
    expect(formatCsv([])).toBe('');
  });

  it('formats SQL across postgres, mysql, and sqlite dialects with safe escaping and batching', () => {
    const records = [
      { id: 1, name: "O'Connor", active: true, note: null },
      { id: 2, name: 'Sara', active: false, meta: { vip: true } }
    ];

    const pg = formatSql('users', records, { dialect: 'postgres', batchSize: 1 });
    expect(pg).toContain('INSERT INTO "users"');
    expect(pg).toContain("'O''Connor'");
    expect(pg).toContain('TRUE');
    expect(pg).toContain('NULL');
    expect(pg.match(/INSERT INTO/g)?.length).toBe(2);

    const mysql = formatSql('users', records, { dialect: 'mysql' });
    expect(mysql).toContain('INSERT INTO `users`');

    const sqlite = formatSql('users', records, { dialect: 'sqlite' });
    expect(sqlite).toContain(', 1, NULL');
    expect(sqlite).toContain(', 0, NULL');
  });

  it('formats NDJSON and TypeScript fixture modules', () => {
    const records = [{ id: 1, status: 'paid' }, { id: 2, status: 'pending' }];
    const ndjson = formatNdjson(records);
    expect(ndjson.split('\n')).toHaveLength(2);
    expect(JSON.parse(ndjson.split('\n')[1]!)).toEqual({ id: 2, status: 'pending' });

    const ts = formatTs('seed-orders', records);
    expect(ts).toContain('export const seed_orders = [');
    expect(ts).toContain('] as const;');
  });
});
