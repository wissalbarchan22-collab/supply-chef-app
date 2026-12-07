CREATE TYPE supplier_category AS ENUM (
  'Tous',
  'Fruits de mer',
  'Boulangerie et Pâtisserie',
  'Produits frais',
  'Viande et Volaille',
  'Produits laitiers et Œufs',
  'Céréales et Pâtes',
  'Boissons',
  'Aliments surgelés',
  'Produits de base',
  'Collations et Apéritifs',
  'Papeterie'
);

ALTER TABLE public.suppliers
ALTER COLUMN category TYPE supplier_category[] 
USING string_to_array(category, ',')::supplier_category[];
