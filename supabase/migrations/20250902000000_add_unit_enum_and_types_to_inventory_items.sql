-- Create the unit_enum type
CREATE TYPE unit_enum AS ENUM (
    'kg', 'g', 'lb', 'oz', 'mg',
    'piece', 'packet', 'box', 'case', 'dozen',
    'L', 'ml', 'gallon', 'quart', 'pint', 'fl_oz',
    'm', 'cm', 'mm', 'in', 'ft', 'yd'
);

-- Add unit_type column to inventory_items
ALTER TABLE public.inventory_items
ADD COLUMN unit_type TEXT; -- This could also be an ENUM if we want to strictly type UnitType in DB

-- Alter the unit and sub_unit columns to use the new enum type
-- IMPORTANT: Before running these ALTER statements in a production environment,
-- ensure that all existing data in 'unit' and 'sub_unit' columns
-- are valid values within the 'unit_enum'.
-- If there's existing data that doesn't conform, a data migration
-- step must be performed first to clean or transform the data.

ALTER TABLE public.inventory_items
ALTER COLUMN unit TYPE unit_enum USING unit::unit_enum;

ALTER TABLE public.inventory_items
ALTER COLUMN sub_unit TYPE unit_enum USING sub_unit::unit_enum;

-- Optional: Add a default unit_type or update existing rows
-- UPDATE public.inventory_items SET unit_type = 'Count' WHERE unit IN ('piece', 'packet', 'box', 'case', 'dozen');
-- UPDATE public.inventory_items SET unit_type = 'Weight' WHERE unit IN ('kg', 'g', 'lb', 'oz', 'mg');
-- Add similar updates for Volume and Length

-- For existing data, you might need to add a default unit_type based on the existing unit
-- For example:
-- UPDATE public.inventory_items SET unit_type = 'Count' WHERE unit IN ('piece', 'packet', 'box', 'case', 'dozen');
-- UPDATE public.inventory_items SET unit_type = 'Weight' WHERE unit IN ('kg', 'g', 'lb', 'oz', 'mg');
-- UPDATE public.inventory_items SET unit_type = 'Volume' WHERE unit IN ('L', 'ml', 'gallon', 'quart', 'pint', 'fl_oz');
-- UPDATE public.inventory_items SET unit_type = 'Length' WHERE unit IN ('m', 'cm', 'mm', 'in', 'ft', 'yd');

-- If products table also exists and has unit columns, apply similar changes:
-- ALTER TABLE public.products
-- ADD COLUMN unit_type TEXT;
-- ALTER TABLE public.products
-- ALTER COLUMN unit TYPE unit_enum USING unit::unit_enum;
-- ALTER TABLE public.products
-- ALTER COLUMN sub_unit TYPE unit_enum USING sub_unit::unit_enum;

