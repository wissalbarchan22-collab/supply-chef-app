/*
  # Insert default order status keywords

  1. Default Keywords
    - Add default keywords for common order statuses in English
    - Keywords are case-insensitive when matching
    - Each business can customize these later
*/
-- Insert default keywords for English
INSERT INTO order_status_keywords (business_id, keyword, status, language)
SELECT 
  id AS business_id,
  'confirm',
  'confirmed',
  'en'
FROM businesses
WHERE NOT EXISTS (
  SELECT 1 FROM order_status_keywords 
  WHERE business_id = businesses.id AND keyword = 'confirm'
);

INSERT INTO order_status_keywords (business_id, keyword, status, language)
SELECT 
  id AS business_id,
  'accepted',
  'confirmed',
  'en'
FROM businesses
WHERE NOT EXISTS (
  SELECT 1 FROM order_status_keywords 
  WHERE business_id = businesses.id AND keyword = 'accepted'
);

INSERT INTO order_status_keywords (business_id, keyword, status, language)
SELECT 
  id AS business_id,
  'approve',
  'confirmed',
  'en'
FROM businesses
WHERE NOT EXISTS (
  SELECT 1 FROM order_status_keywords 
  WHERE business_id = businesses.id AND keyword = 'approve'
);

INSERT INTO order_status_keywords (business_id, keyword, status, language)
SELECT 
  id AS business_id,
  'reject',
  'canceled',
  'en'
FROM businesses
WHERE NOT EXISTS (
  SELECT 1 FROM order_status_keywords 
  WHERE business_id = businesses.id AND keyword = 'reject'
);

INSERT INTO order_status_keywords (business_id, keyword, status, language)
SELECT 
  id AS business_id,
  'cancel',
  'canceled',
  'en'
FROM businesses
WHERE NOT EXISTS (
  SELECT 1 FROM order_status_keywords 
  WHERE business_id = businesses.id AND keyword = 'cancel'
);

INSERT INTO order_status_keywords (business_id, keyword, status, language)
SELECT 
  id AS business_id,
  'delivered',
  'delivered',
  'en'
FROM businesses
WHERE NOT EXISTS (
  SELECT 1 FROM order_status_keywords 
  WHERE business_id = businesses.id AND keyword = 'delivered'
);

INSERT INTO order_status_keywords (business_id, keyword, status, language)
SELECT 
  id AS business_id,
  'completed',
  'delivered',
  'en'
FROM businesses
WHERE NOT EXISTS (
  SELECT 1 FROM order_status_keywords 
  WHERE business_id = businesses.id AND keyword = 'completed'
);
