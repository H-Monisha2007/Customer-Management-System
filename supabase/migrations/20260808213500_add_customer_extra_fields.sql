/*
# Migration: Add archived, tags, and attachments columns to customers table

## Changes:
1. Add archived boolean column with default false.
2. Add tags text[] array column.
3. Add attachments jsonb column.
*/

ALTER TABLE customers ADD COLUMN IF NOT EXISTS archived boolean DEFAULT false;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS tags text[];
ALTER TABLE customers ADD COLUMN IF NOT EXISTS attachments jsonb;

CREATE INDEX IF NOT EXISTS idx_customers_archived ON customers(archived);
