# DataForge (`@mohmad-dev/dataforge`)

Zero-dependency deterministic test-data generator, relational dataset seeder, schema inferrer, and PII masking CLI & TypeScript library — with native English, Arabic, and Egyptian/MENA field types.

[![CI](https://github.com/mohmad-dev/dataforge/actions/workflows/ci.yml/badge.svg)](https://github.com/mohmad-dev/dataforge/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

## Features

- **Deterministic PRNG (`Mulberry32` + FNV-1a):** Same schema + same seed always produces identical output across runs and CI machines.
- **30+ Field Types:** `uuid`, `int`, `float`, `boolean`, `enum`, `string`, `email`, `phone`, `fullName`, `firstName`, `lastName`, `company`, `city`, `country`, `date`, `isoDate`, `timestamp`, `url`, `ip`, `slug`, `currency`, `price`, `iban`, `arabicName`, `egyptNationalId`, `template`, `sequence`, `array`, `object`, and `ref`.
- **Relational Datasets:** Topological dependency resolution for `ref: "table.field"` foreign keys (with circular-reference detection).
- **Multiple Output Formats:** `json`, `ndjson`, `csv` (RFC 4180), `sql` (`postgres`, `mysql`, `sqlite` with batching & quote escaping), and `ts` (`as const` fixtures).
- **Schema Inference (`infer`):** Automatically infer a DataForge `TableSchema` from existing JSON, NDJSON, or CSV files.
- **Deterministic PII Masking (`mask`):** Auto-detects or targets PII fields (`email`, `phone`, `full_name`, `national_id`, `iban`, `ip`, secrets) and pseudonymizes deterministically while preserving join consistency.
- **Zero Runtime Dependencies:** Ships clean ESM + CJS + `.d.ts` bundles and a standalone CLI (`Node >= 18`).

## Installation

```bash
npm install -D @mohmad-dev/dataforge
```

Or run directly with `npx`:

```bash
npx @mohmad-dev/dataforge --help
```

## CLI Usage

```bash
# Validate a schema
dataforge validate schema.json

# Generate JSON records deterministically
dataforge generate schema.json --count 25 --seed ci-2026 --locale mixed --out users.json

# Generate batched PostgreSQL INSERT statements
dataforge generate schema.json --format sql --dialect postgres --table users --out seed.sql

# Infer a schema from existing JSON, NDJSON, or CSV data
dataforge infer production-sample.csv --out inferred.schema.json

# Pseudonymize PII deterministically (auto-detects PII + redacts tokens/passwords)
dataforge mask users.json --seed mask-secret --locale ar --out users.masked.json
```

### Example Schema (`schema.json`)

```json
{
  "tables": {
    "users": {
      "count": 3,
      "fields": {
        "id": { "type": "uuid" },
        "full_name": { "type": "fullName", "locale": "ar" },
        "national_id": { "type": "egyptNationalId" },
        "email": { "type": "email" },
        "tier": { "type": "enum", "values": ["free", "pro", "enterprise"] }
      }
    },
    "orders": {
      "count": 5,
      "fields": {
        "id": { "type": "sequence", "prefix": "ORD-", "start": 100 },
        "user_id": { "type": "ref", "ref": "users.id" },
        "invoice_code": { "type": "template", "pattern": "INV-{{year}}-{{seq:4}}" },
        "total": { "type": "price", "min": 50, "max": 1500 },
        "currency": { "type": "currency" }
      }
    }
  }
}
```

## Programmatic API

```ts
import {
  anonymizeRecords,
  forgeDataset,
  forgeRecords,
  formatSql,
  inferSchema,
  validateSchema
} from '@mohmad-dev/dataforge';

const rows = forgeRecords(
  {
    name: 'customers',
    count: 5,
    fields: {
      id: { type: 'uuid' },
      name: { type: 'arabicName' },
      email: { type: 'email' },
      nationalId: { type: 'egyptNationalId' }
    }
  },
  { seed: 'demo-1' }
);

const sql = formatSql('customers', rows, { dialect: 'postgres' });
const inferred = inferSchema(rows, 'customers');
const masked = anonymizeRecords(rows, { seed: 'qa-mask', locale: 'ar' });
```

## Verification

- TypeScript strict check (`npm run typecheck`): passing
- Automated test suite (`npm test`): **15/15 tests passing** across 4 test suites (`prng-and-generators`, `relational-and-formatters`, `infer-and-mask`, `cli`)
- Bundle (`npm run build`): ESM + CJS + `.d.ts` + CLI (`dist/cli.js`)

## License

[MIT](./LICENSE) © 2026 mohmad-dev
