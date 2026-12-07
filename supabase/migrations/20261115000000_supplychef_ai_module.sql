-- SupplyChef AI : tables du module IA (recettes, ventes, prévisions).
-- Écrit pour être sans risque sur une base où ces tables existent déjà (IF NOT EXISTS).

-- 1. Plats du menu
CREATE TABLE IF NOT EXISTS public.dishes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  selling_price numeric NOT NULL DEFAULT 0,
  category text,
  recipe_yield integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Recettes : lien plat <-> article du stock
CREATE TABLE IF NOT EXISTS public.dish_ingredients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dish_id uuid NOT NULL REFERENCES public.dishes(id) ON DELETE CASCADE,
  inventory_item_id uuid NOT NULL REFERENCES public.inventory_items(id) ON DELETE CASCADE,
  quantity numeric,
  unit text,
  cost_at_time numeric,          -- coût de la ligne de recette (DH), optionnel
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Ventes par plat et par jour
CREATE TABLE IF NOT EXISTS public.dish_sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  dish_id uuid NOT NULL REFERENCES public.dishes(id) ON DELETE CASCADE,
  quantity_sold integer NOT NULL DEFAULT 0,
  total_revenue numeric NOT NULL DEFAULT 0,
  sale_date date NOT NULL,
  source text,
  notes text,                    -- "SIMULATION ..." pour les ventes simulées
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Résultats du modèle de prévision (écrits par le notebook Python)
CREATE TABLE IF NOT EXISTS public.forecast_cache (
  sale_date date NOT NULL,
  total_revenue numeric NOT NULL
);
ALTER TABLE public.forecast_cache ADD COLUMN IF NOT EXISTS business_id uuid REFERENCES public.businesses(id) ON DELETE CASCADE;
ALTER TABLE public.forecast_cache ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_dishes_business ON public.dishes(business_id);
CREATE INDEX IF NOT EXISTS idx_dish_ingredients_dish ON public.dish_ingredients(dish_id);
CREATE INDEX IF NOT EXISTS idx_dish_sales_business_date ON public.dish_sales(business_id, sale_date);
CREATE INDEX IF NOT EXISTS idx_forecast_cache_business_date ON public.forecast_cache(business_id, sale_date);

-- 5. Sécurité : chaque membre accepté d'un restaurant ne voit que les données de ce restaurant
ALTER TABLE public.dishes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dish_ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dish_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forecast_cache ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ai_dishes_members" ON public.dishes;
CREATE POLICY "ai_dishes_members" ON public.dishes
  FOR ALL USING (public.is_accepted_member(business_id)) WITH CHECK (public.is_accepted_member(business_id));

DROP POLICY IF EXISTS "ai_dish_ingredients_members" ON public.dish_ingredients;
CREATE POLICY "ai_dish_ingredients_members" ON public.dish_ingredients
  FOR ALL USING (EXISTS (SELECT 1 FROM public.dishes d WHERE d.id = dish_id AND public.is_accepted_member(d.business_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.dishes d WHERE d.id = dish_id AND public.is_accepted_member(d.business_id)));

DROP POLICY IF EXISTS "ai_dish_sales_members" ON public.dish_sales;
CREATE POLICY "ai_dish_sales_members" ON public.dish_sales
  FOR ALL USING (public.is_accepted_member(business_id)) WITH CHECK (public.is_accepted_member(business_id));

DROP POLICY IF EXISTS "ai_forecast_cache_members" ON public.forecast_cache;
CREATE POLICY "ai_forecast_cache_members" ON public.forecast_cache
  FOR SELECT USING (public.is_accepted_member(business_id));
