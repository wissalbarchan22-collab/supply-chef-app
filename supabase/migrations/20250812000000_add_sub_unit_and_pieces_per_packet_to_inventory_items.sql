ALTER TABLE public.inventory_items
ADD COLUMN sub_unit TEXT,
ADD COLUMN pieces_per_packet NUMERIC;
