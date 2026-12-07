-- Migration: Create Marketing and Relationship Tables
-- Timestamp: 20250905120000

-- Step 1: Create ENUM types for data integrity
CREATE TYPE public.supplier_customer_relation AS ENUM ('transactional', 'invited');
CREATE TYPE public.campaign_discount_type AS ENUM ('percentage', 'saving');
CREATE TYPE public.campaign_status_type AS ENUM ('draft', 'scheduled', 'active', 'completed', 'cancelled');

-- Step 2: Create the core supplier-customer relationship table
CREATE TABLE public.supplier_customer_relationships (
    supplier_business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    customer_business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    relationship public.supplier_customer_relation NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT supplier_customer_pk PRIMARY KEY (supplier_business_id, customer_business_id)
);
COMMENT ON TABLE public.supplier_customer_relationships IS 'Tracks the legitimate relationship between a supplier and their customers (restaurants).';

-- Step 3: Create the campaigns table
CREATE TABLE public.campaigns (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT,
    image_url TEXT,
    discount_type public.campaign_discount_type NOT NULL,
    discount_value NUMERIC(10, 2) NOT NULL CHECK (discount_value >= 0),
    status public.campaign_status_type NOT NULL DEFAULT 'draft',
    start_date TIMESTAMPTZ NOT NULL,
    end_date TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT end_date_after_start_date CHECK (end_date > start_date)
);
COMMENT ON TABLE public.campaigns IS 'Stores marketing campaign details created by suppliers.';

-- Step 4: Create junction table for campaign products (Corrected to reference public.items)
CREATE TABLE public.campaign_products (
    campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
    product_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (campaign_id, product_id)
);
COMMENT ON TABLE public.campaign_products IS 'Links campaigns to the specific products (items) included in the promotion.';

-- Step 5: Create the secure campaign targets table
CREATE TABLE public.campaign_targets (
    campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
    customer_business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (campaign_id, customer_business_id)
);
COMMENT ON TABLE public.campaign_targets IS 'Securely links campaigns to the specific customers being targeted, validated against supplier_customer_relationships.';

-- Step 6: Alter the existing orders table to snapshot discount info
ALTER TABLE public.orders ADD COLUMN applied_campaign_id uuid REFERENCES public.campaigns(id) ON DELETE SET NULL;
ALTER TABLE public.orders ADD COLUMN discount_type public.campaign_discount_type;
ALTER TABLE public.orders ADD COLUMN discount_value NUMERIC(10, 2);
ALTER TABLE public.orders ADD COLUMN total_discount_amount NUMERIC(10, 2) DEFAULT 0.00;

-- Step 7: Set up Row Level Security (RLS)
ALTER TABLE public.supplier_customer_relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_targets ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Suppliers can see their own relationships
CREATE POLICY "Suppliers can view their own customer relationships"
ON public.supplier_customer_relationships FOR SELECT
USING (supplier_business_id IN (SELECT business_id FROM team_members WHERE user_id = auth.uid()));

-- Suppliers can manage their own campaigns
CREATE POLICY "Suppliers can manage their own campaigns"
ON public.campaigns FOR ALL
USING (business_id IN (SELECT business_id FROM team_members WHERE user_id = auth.uid()));

-- RLS for campaign_products
CREATE POLICY "Suppliers can manage products in their own campaigns"
ON public.campaign_products FOR ALL
USING ((
    SELECT c.business_id FROM public.campaigns c WHERE c.id = campaign_id
) IN (SELECT tm.business_id FROM team_members tm WHERE tm.user_id = auth.uid()));

-- RLS for campaign_targets (with CHECK to enforce relationship)
CREATE POLICY "Suppliers can manage targets in their own campaigns"
ON public.campaign_targets FOR ALL
USING ((
    SELECT c.business_id FROM public.campaigns c WHERE c.id = campaign_id
) IN (SELECT tm.business_id FROM team_members tm WHERE tm.user_id = auth.uid()))
WITH CHECK (
    (
        SELECT c.business_id FROM public.campaigns c WHERE c.id = campaign_id
    ) IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.supplier_customer_relationships r
        WHERE r.supplier_business_id = (SELECT c.business_id FROM public.campaigns c WHERE c.id = campaign_id)
        AND r.customer_business_id = campaign_targets.customer_business_id
    )
);
COMMENT ON POLICY "Suppliers can manage targets in their own campaigns" ON public.campaign_targets IS 'The WITH CHECK clause ensures a supplier can only target customers they have an existing relationship with.';

-- Step 8: Create triggers
-- Trigger to update the `updated_at` timestamp on campaigns
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
   NEW.updated_at = now();
   RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_campaigns_updated_at
BEFORE UPDATE ON public.campaigns
FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

-- Trigger to create a relationship after a customer's first order from a supplier
CREATE OR REPLACE FUNCTION public.create_relationship_on_first_order()
RETURNS TRIGGER AS $$
BEGIN
    -- When an order is marked as accepted or delivered, create the relationship
    IF NEW.status IN ('accepted', 'delivered') THEN
        INSERT INTO public.supplier_customer_relationships (supplier_business_id, customer_business_id, relationship)
        VALUES (NEW.supplier_id, NEW.business_id, 'transactional')
        ON CONFLICT (supplier_business_id, customer_business_id) DO NOTHING;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER on_first_order_create_relationship
AFTER INSERT OR UPDATE ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.create_relationship_on_first_order();

-- Corrected Comment on Trigger
COMMENT ON TRIGGER on_first_order_create_relationship ON public.orders IS 'Automatically creates a "transactional" relationship in supplier_customer_relationships when a restaurant''s order is accepted or delivered.';
