INSERT INTO inventory_items (
    business_id,
    name,
    quantity,
    unit,
    threshold,
    value,
    category,
    brand,
    image,
    minimum_order,
    status,
    item_id,
    storage_area_id
)
SELECT
    i.restaurant_id, -- Assuming restaurant_id in items maps to business_id in inventory_items
    i.name,
    0, -- Initial quantity is 0
    i.unit,
    5, -- Default threshold (adjust if needed)
    i.price, -- Assuming price in items maps to value in inventory_items
    COALESCE(i.category, 'Uncategorized'), -- Use 'Uncategorized' if category is null
    i.brand,
    i.image,
    i.minimum_order,
    i.status,
    i.id, -- This is the link: items.id to inventory_items.item_id
    sa.id -- Join with storage_areas to get the 'Uncategorized' storage_area_id
FROM
    items i
LEFT JOIN
    inventory_items ii ON i.id = ii.item_id AND i.restaurant_id = ii.business_id -- Join on both item ID and business ID to check for existing inventory items
LEFT JOIN
    storage_areas sa ON sa.business_id = i.restaurant_id AND sa.name = 'Uncategorized' -- Join to find the 'Uncategorized' storage area for the business
WHERE
    i.is_external = true -- Only consider external items from the supplier catalog
    AND i.restaurant_id IS NOT NULL -- Ensure the external item is linked to a business
    AND ii.item_id IS NULL; -- Only insert if the item does NOT already exist in inventory_items for this business