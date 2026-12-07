
CREATE OR REPLACE FUNCTION get_campaigns_with_stats(p_business_id uuid)
RETURNS TABLE (
    id uuid,
    business_id uuid,
    title text,
    message text,
    image_url text,
    discount_type public.campaign_discount_type,
    discount_value numeric,
    status public.campaign_status_type,
    start_date timestamptz,
    end_date timestamptz,
    created_at timestamptz,
    updated_at timestamptz,
    promotedProducts bigint,
    recipients bigint,
    viewed bigint,
    clicked bigint,
    placedOrder bigint,
    revenue numeric,
    viewedPercentage numeric,
    clickedPercentage numeric,
    placedOrderPercentage numeric
) AS $$
BEGIN
    RETURN QUERY
    WITH campaign_stats AS (
        SELECT
            c.id as campaign_id,
            COUNT(DISTINCT cp.product_id) as promoted_products_count,
            COUNT(DISTINCT ct.customer_business_id) as recipients_count
        FROM public.campaigns c
        LEFT JOIN public.campaign_products cp ON cp.campaign_id = c.id
        LEFT JOIN public.campaign_targets ct ON ct.campaign_id = c.id
        WHERE c.business_id = p_business_id
        GROUP BY c.id
    ),
    insight_stats AS (
        SELECT
            ci.campaign_id,
            COUNT(*) FILTER (WHERE ci.event_type = 'viewed') as viewed_count,
            COUNT(*) FILTER (WHERE ci.event_type = 'clicked') as clicked_count,
            COUNT(DISTINCT ci.order_id) as placed_order_count,
            SUM(o.total_price) FILTER (WHERE ci.order_id IS NOT NULL) as total_revenue
        FROM public.campaign_insights ci
        LEFT JOIN public.orders o ON o.id = ci.order_id
        GROUP BY ci.campaign_id
    )
    SELECT
        c.id,
        c.business_id,
        c.title,
        c.message,
        c.image_url,
        c.discount_type,
        c.discount_value,
        c.status,
        c.start_date,
        c.end_date,
        c.created_at,
        c.updated_at,
        COALESCE(cs.promoted_products_count, 0) as promotedProducts,
        COALESCE(cs.recipients_count, 0) as recipients,
        COALESCE(ins.viewed_count, 0) as viewed,
        COALESCE(ins.clicked_count, 0) as clicked,
        COALESCE(ins.placed_order_count, 0) as placedOrder,
        COALESCE(ins.total_revenue, 0) as revenue,
        -- percentages
        COALESCE(TRUNC((COALESCE(ins.viewed_count, 0) * 100.0 / NULLIF(COALESCE(cs.recipients_count, 0), 0)), 2), 0) as viewedPercentage,
        COALESCE(TRUNC((COALESCE(ins.clicked_count, 0) * 100.0 / NULLIF(COALESCE(ins.viewed_count, 0), 0)), 2), 0) as clickedPercentage,
        COALESCE(TRUNC((COALESCE(ins.placed_order_count, 0) * 100.0 / NULLIF(COALESCE(ins.clicked_count, 0), 0)), 2), 0) as placedOrderPercentage

    FROM public.campaigns c
    LEFT JOIN campaign_stats cs ON cs.campaign_id = c.id
    LEFT JOIN insight_stats ins ON ins.campaign_id = c.id
    WHERE c.business_id = p_business_id;

END;
$$ LANGUAGE plpgsql;
