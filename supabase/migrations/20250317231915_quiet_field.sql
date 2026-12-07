/*
  # Add sample supplier data

  1. Sample Data
    - Add initial suppliers for testing and demonstration
    - Include a variety of suppliers across different categories
    - Set realistic data for each supplier

  2. Notes
    - All suppliers are marked as non-internal (is_internal = false)
    - All suppliers have active status
    - Cutoff times are in 24-hour format
*/
INSERT INTO suppliers (
  name,
  logo,
  description,
  city,
  cutoff_time,
  category,
  is_internal,
  status,
  contact_email,
  contact_phone,
  preferred_contact
) VALUES 
(
  'Farm Fresh',
  'https://images.unsplash.com/photo-1495147466023-ac5c588e2e94?w=100&h=100&fit=crop&crop=faces&auto=format&q=80',
  'The best selection of frozen foods, from fruits to ready-to-eat meals.',
  'Nashville, TN',
  '18PM',
  'seafood',
  false,
  'active',
  'contact@farmfresh.com',
  '+1234567890',
  'email'
),
(
  'Seafood Direct',
  'https://images.unsplash.com/photo-1611601679655-7c8bc197f0c6?w=100&h=100&fit=crop&crop=faces&auto=format&q=80',
  'Providing top-quality, wild-caught seafood delivered fresh from the coast.',
  'Nashville, TN',
  '18PM',
  'seafood',
  false,
  'active',
  'orders@seafooddirect.com',
  '+1234567891',
  'whatsapp'
),
(
  'Bakery Essentials',
  'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=100&h=100&fit=crop&crop=faces&auto=format&q=80',
  'Bringing you freshly baked goods and premium ingredients for your bakery.',
  'Nashville, TN',
  '18PM',
  'bakery',
  false,
  'active',
  'sales@bakeryessentials.com',
  '+1234567892',
  'email'
),
(
  'Vegyfood',
  'https://images.unsplash.com/photo-1542838132-92c53300491e?w=100&h=100&fit=crop&crop=faces&auto=format&q=80',
  'Providing top-quality, wild-caught seafood delivered fresh from the coast.',
  'Nashville, TN',
  '18PM',
  'produce',
  false,
  'active',
  'hello@vegyfood.com',
  '+1234567893',
  'whatsapp'
),
(
  'Premium Meats',
  'https://images.unsplash.com/photo-1547637589-f54c34f5d7a4?w=100&h=100&fit=crop&crop=faces&auto=format&q=80',
  'Premium quality meats sourced from local farms and delivered fresh.',
  'Nashville, TN',
  '17PM',
  'meat',
  false,
  'active',
  'orders@premiummeats.com',
  '+1234567894',
  'whatsapp'
),
(
  'Fresh Dairy Co',
  'https://images.unsplash.com/photo-1628088062854-d1870b4553da?w=100&h=100&fit=crop&crop=faces&auto=format&q=80',
  'Fresh dairy products from local farms, delivered daily.',
  'Nashville, TN',
  '16PM',
  'dairy',
  false,
  'active',
  'orders@freshdairy.com',
  '+1234567895',
  'email'
),
(
  'Beverage World',
  'https://images.unsplash.com/photo-1581636625402-29b2a704ef13?w=100&h=100&fit=crop&crop=faces&auto=format&q=80',
  'Your one-stop shop for all beverage needs.',
  'Nashville, TN',
  '18PM',
  'beverages',
  false,
  'active',
  'sales@beverageworld.com',
  '+1234567896',
  'whatsapp'
),
(
  'Pantry Stock',
  'https://images.unsplash.com/photo-1579113800032-c38bd7635818?w=100&h=100&fit=crop&crop=faces&auto=format&q=80',
  'Quality dry goods and pantry essentials for your business.',
  'Nashville, TN',
  '17PM',
  'dry-goods',
  false,
  'active',
  'orders@pantrystock.com',
  '+1234567897',
  'email'
);
