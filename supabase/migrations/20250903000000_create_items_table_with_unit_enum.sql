-- Create table public.items
CREATE TABLE public.items (
  id uuid not null default gen_random_uuid (),
  name text not null,
  description text null,
  unit unit_enum not null, -- Using the custom enum type
  price numeric not null,
  category text null,
  image text null,
  brand text null,
  status text null default 'available'::text,
  minimum_order text null,
  is_external boolean null default false,
  restaurant_id uuid null,
  supplier_id uuid not null,
  created_at timestamp with time zone null default now(),
  updated_at timestamp with time zone null default now(),
  barcode text null,
  is_favorite boolean not null default false,
  sub_unit unit_enum null, -- Using the custom enum type
  pieces_per_packet numeric null,
  tva numeric null,
  unit_type TEXT, -- Add unit_type column
  constraint items_pkey primary key (id),
  constraint items_restaurant_id_fkey foreign KEY (restaurant_id) references businesses (id) on delete CASCADE,
  constraint items_supplier_id_fkey foreign KEY (supplier_id) references suppliers (id) on delete CASCADE,
  constraint items_tva_nonnegative check (
    (
      (tva is null)
      or (tva >= (0)::numeric)
    )
  )
) TABLESPACE pg_default;

-- Create indexes
CREATE index IF not exists items_supplier_id_idx on public.items using btree (supplier_id) TABLESPACE pg_default;
CREATE index IF not exists items_restaurant_id_idx on public.items using btree (restaurant_id) TABLESPACE pg_default;
CREATE index IF not exists items_is_external_idx on public.items using btree (is_external) TABLESPACE pg_default;
CREATE index IF not exists items_category_idx on public.items using btree (category) TABLESPACE pg_default;
CREATE index IF not exists items_status_idx on public.items using btree (status) TABLESPACE pg_default;

-- Create trigger
CREATE trigger update_items_updated_at BEFORE
update on items for EACH row
execute FUNCTION update_items_updated_at ();

-- Optional: Add a default unit_type or update existing rows for items
-- UPDATE public.items SET unit_type = 'Count' WHERE unit IN ('piece', 'packet', 'box', 'case', 'dozen');
-- UPDATE public.items SET unit_type = 'Weight' WHERE unit IN ('kg', 'g', 'lb', 'oz', 'mg');
-- UPDATE public.items SET unit_type = 'Volume' WHERE unit IN ('L', 'ml', 'gallon', 'quart', 'pint', 'fl_oz');
-- UPDATE public.items SET unit_type = 'Length' WHERE unit IN ('m', 'cm', 'mm', 'in', 'ft', 'yd');
