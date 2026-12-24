export type Locale = 'en' | 'ar' | 'mixed';

export type OutputFormat = 'json' | 'ndjson' | 'csv' | 'sql' | 'ts';

export type SqlDialect = 'postgres' | 'mysql' | 'sqlite';

export type FieldType =
  | 'uuid'
  | 'int'
  | 'float'
  | 'boolean'
  | 'enum'
  | 'string'
  | 'email'
  | 'phone'
  | 'fullName'
  | 'firstName'
  | 'lastName'
  | 'company'
  | 'city'
  | 'country'
  | 'date'
  | 'isoDate'
  | 'timestamp'
  | 'url'
  | 'ip'
  | 'slug'
  | 'currency'
  | 'price'
  | 'iban'
  | 'arabicName'
  | 'egyptNationalId'
  | 'template'
  | 'sequence'
  | 'array'
  | 'object'
  | 'ref';

export interface FieldDefinition {
  type: FieldType;
  min?: number;
  max?: number;
  precision?: number;
  values?: readonly unknown[];
  pattern?: string;
  prefix?: string;
  start?: number;
  step?: number;
  nullable?: number;
  locale?: Locale;
  items?: FieldDefinition;
  fields?: Record<string, FieldDefinition>;
  ref?: string;
  countryCode?: string;
  from?: string;
  to?: string;
}

export interface TableSchema {
  name?: string;
  count?: number;
  fields: Record<string, FieldDefinition>;
}

export interface DatasetSchema {
  tables: Record<string, TableSchema>;
}

export interface ForgeOptions {
  count?: number;
  seed?: string | number;
  locale?: Locale;
}

export interface MaskOptions {
  fields?: string[];
  seed?: string | number;
  locale?: Locale;
}

export interface ValidationIssue {
  path: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}

export interface FormatSqlOptions {
  dialect?: SqlDialect;
  batchSize?: number;
}
