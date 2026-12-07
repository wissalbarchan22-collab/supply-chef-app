import {
  Fish,
  Wheat,
  Carrot,
  Beef,
  Milk,
  GlassWater,
  IceCream,
  ShoppingBasket,
  Utensils,
  Paperclip,
  LucideIcon,
  Leaf,
  Sparkles
} from 'lucide-react';

/**
 * Application constants
 */

// API endpoints
export const API_ENDPOINTS = {
  AUTH: {
    SIGN_IN: '/auth/sign-in',
    SIGN_UP: '/auth/sign-up',
    SIGN_OUT: '/auth/sign-out',
    RESET_PASSWORD: '/auth/reset-password'
  },
  BUSINESSES: {
    BASE: '/businesses',
    BY_ID: (id: string) => `/businesses/${id}`
  },
  SUPPLIERS: {
    BASE: '/suppliers',
    BY_ID: (id: string) => `/suppliers/${id}`,
    BY_CATEGORY: (category: string) => `/suppliers/category/${category}`
  },
  PRODUCTS: {
    BASE: '/products',
    BY_ID: (id: string) => `/products/${id}`,
    BY_SUPPLIER: (supplierId: string) => `/suppliers/${supplierId}/products`,
    BY_CATEGORY: (category: string) => `/products/category/${category}`
  },
  ORDERS: {
    BASE: '/orders',
    BY_ID: (id: string) => `/orders/${id}`,
    BY_SUPPLIER: (supplierId: string) => `/suppliers/${supplierId}/orders`
  },
  INVENTORY: {
    BASE: '/inventory',
    BY_ID: (id: string) => `/inventory/${id}`,
    LOW_STOCK: '/inventory/low-stock',
    WASTE: '/inventory/waste'
  },
  STORAGE: {
    BASE: '/storage',
    BY_ID: (id: string) => `/storage/${id}`
  }
};

// Local storage keys
export const STORAGE_KEYS = {
  AUTH: {
    USER: 'auth:user',
    TOKEN: 'auth:token',
    REFRESH_TOKEN: 'auth:refreshToken'
  },
  BUSINESS: {
    CURRENT: 'business:current',
    LIST: 'business:list'
  },
  SUPPLIER: {
    CURRENT: 'supplier:current',
    RECENT: 'supplier:recent'
  },
  CART: {
    ITEMS: 'cart:items',
    LAST_UPDATED: 'cart:lastUpdated'
  },
  PREFERENCES: {
    THEME: 'preferences:theme',
    LANGUAGE: 'preferences:language',
    CURRENCY: 'preferences:currency',
    NOTIFICATIONS: 'preferences:notifications'
  }
};

// Business types
export const BUSINESS_TYPES = [
  { id: 'restaurant', name: 'Restaurant' },
  { id: 'cafe', name: 'Cafe' },
  { id: 'bar', name: 'Bar' },
  { id: 'hotel', name: 'Hotel' },
  { id: 'catering', name: 'Catering' },
  { id: 'bakery', name: 'Bakery' },
  { id: 'food_truck', name: 'Food Truck' },
  { id: 'other', name: 'Other' }
];

// Supplier types
export const SUPPLIER_TYPES = [
  { id: 'producer', name: 'Producer' },
  { id: 'distributor', name: 'Distributor' },
  { id: 'wholesaler', name: 'Wholesaler' },
  { id: 'importer', name: 'Importer' },
  { id: 'manufacturer', name: 'Manufacturer' },
  { id: 'other', name: 'Other' }
];

// Product categories (Original)
export const PRODUCT_CATEGORIES = [
  { id: 'seafood', name: 'Seafood' },
  { id: 'meat', name: 'Meat & Poultry' },
  { id: 'produce', name: 'Fruits & Vegetables' },
  { id: 'dairy', name: 'Dairy & Eggs' },
  { id: 'bakery', name: 'Bakery' },
  { id: 'beverages', name: 'Beverages' },
  { id: 'dry_goods', name: 'Dry Goods' },
  { id: 'condiments', name: 'Condiments' },
  { id: 'frozen', name: 'Frozen Foods' },
  { id: 'driedfruits', name: 'Dried Fruits & Nuts' },       // ← NEW
  { id: 'cleaningproducts', name: 'Cleaning Products' },    // ← NEW
  { id: 'other', name: 'Other' }
];

// New Product Categories with Translation Keys
export const PRODUCT_CATEGORIES_T = [
  { id: 'seafood', tKey: 'categories.seafood' },
  { id: 'bakeryandpastry', tKey: 'categories.bakeryAndPastry' },
  { id: 'freshproduce', tKey: 'categories.freshProduce' },
  { id: 'meatandpoultry', tKey: 'categories.meatAndPoultry' },
  { id: 'dairyandeggs', tKey: 'categories.dairyAndEggs' },
  { id: 'cerealsandpasta', tKey: 'categories.cerealsAndPasta' },
  { id: 'beverages', tKey: 'categories.beverages' },
  { id: 'frozenfoods', tKey: 'categories.frozenFoods' },
  { id: 'basicproducts', tKey: 'categories.basicProducts' },
  { id: 'snacksandappetizers', tKey: 'categories.snacksAndAppetizers' },
  { id: 'stationery', tKey: 'categories.stationery' },
  { id: 'driedfruits',         tKey: 'categories.driedFruits'         }, // ← NEW
  { id: 'cleaningproducts',    tKey: 'categories.cleaningProducts'    }, // ← NEW
];
// ── Keg unit identifier ───────────────────────────────────────────────────
export const KEG_UNIT_ID = 'Keg';

// ── Units with Translation Keys ───────────────────────────────────────────
export const UNITS_T = [
  { id: 'Piece',           tKey: 'units.piece'       },
  { id: 'Packet',          tKey: 'units.packet'      },
  { id: 'Box',             tKey: 'units.box'         },
  { id: 'Case',            tKey: 'units.case'        },
  { id: 'Bag',             tKey: 'units.bag'         },
  { id: 'Bottle',          tKey: 'units.bottle'      },
  { id: 'Keg',             tKey: 'units.keg'         }, // ← ADD THIS
  { id: 'Liter (L)',       tKey: 'units.liter'       },
  { id: 'Milliliter (mL)', tKey: 'units.milliliter'  },
  { id: 'Kilogram (Kg)',   tKey: 'units.kilogram'    },
  { id: 'Gram (g)',        tKey: 'units.gram'        },
  { id: 'Dozen',           tKey: 'units.dozen'       },
];

export const SUPPLIER_CATEGORIES = [
  { id: 'seafood', nameKey: 'supplierCategories.seafood', icon: '🐟' },
  { id: 'meat-and-poultry', nameKey: 'supplierCategories.meatAndPoultry', icon: '🥩' },
  { id: 'fresh-produce', nameKey: 'supplierCategories.freshProduce', icon: '🥬' },
  { id: 'dairy-and-eggs', nameKey: 'supplierCategories.dairyAndEggs', icon: '🥛' },
  { id: 'bakery-and-pastry', nameKey: 'supplierCategories.bakeryAndPastry', icon: '🥖' },
  { id: 'beverages', nameKey: 'supplierCategories.beverages', icon: '🥤' },
  { id: 'basic-products', nameKey: 'supplierCategories.basicProducts', icon: '🥫' },
  { id: 'snacks-and-appetizers', nameKey: 'supplierCategories.snacksAndAppetizers', icon: '🧂' },
  { id: 'dried-fruits',        nameKey: 'supplierCategories.driedFruits',         icon: '🥜' }, // ← NEW
  { id: 'cleaning-products',   nameKey: 'supplierCategories.cleaningProducts',    icon: '🧹' }, // ← NEW
];

// Order statuses
export const ORDER_STATUSES = [
  { id: 'pending', name: 'Pending', color: 'yellow' },
  { id: 'confirmed', name: 'Confirmed', color: 'green' },
  { id: 'processing', name: 'Processing', color: 'blue' },
  { id: 'shipped', name: 'Shipped', color: 'purple' },
  { id: 'delivered', name: 'Delivered', color: 'teal' },
  { id: 'partial_delivered', name: 'Partial Delivery', color: 'orange' },
  { id: 'disputed', name: 'Disputed', color: 'red' },
  { id: 'invoiced', name: 'Invoiced', color: 'indigo' },
  { id: 'paid', name: 'Paid', color: 'green' },
  { id: 'canceled', name: 'Canceled', color: 'red' },
];

// Inventory statuses
export const INVENTORY_STATUSES = [
  { id: 'available', name: 'Available', color: 'green' },
  { id: 'low_stock', name: 'Low Stock', color: 'yellow' },
  { id: 'out_of_stock', name: 'Out of Stock', color: 'red' },
  { id: 'discontinued', name: 'Discontinued', color: 'gray' }
];

// Waste Reasons
export const WASTE_REASONS = [
  { id: 'expired', tKey: 'wasteReasons.expired' },
  { id: 'deterioration', tKey: 'wasteReasons.deterioration' },
  { id: 'non-compliant', tKey: 'wasteReasons.nonCompliant' },
  { id: 'storage-loss', tKey: 'wasteReasons.storageLoss' },
  { id: 'overstocking', tKey: 'wasteReasons.overstocking' }
];

// Contact methods
export const CONTACT_METHODS = [
  { id: 'email', name: 'Email' },
  { id: 'phone', name: 'Phone Call' },
  { id: 'sms', name: 'SMS' },
  { id: 'whatsapp', name: 'WhatsApp' }
];

// Currencies
export const CURRENCIES = [
  { id: 'usd', code: 'USD', name: 'United States Dollar', symbol: '$' },
  { id: 'eur', code: 'EUR', name: 'Euro', symbol: '€' },
  { id: 'gbp', code: 'GBP', name: 'British Pound', symbol: '£' },
  { id: 'sar', code: 'SAR', name: 'Saudi Riyal', symbol: 'SR' },
  { id: 'aed', code: 'AED', name: 'United Arab Emirates Dirham', symbol: 'د.إ' },
  { id: 'qar', code: 'QAR', name: 'Qatari Riyal', symbol: 'QR' },
  { id: 'mad', code: 'MAD', name: 'Moroccan Dirham', symbol: 'DH' }
];

// Languages
export const LANGUAGES = [
  { id: 'en', name: 'English', localName: 'English' },
  { id: 'ar', name: 'Arabic', localName: 'العربية' },
  { id: 'es', name: 'Spanish', localName: 'Español' },
  { id: 'fr', name: 'French', localName: 'Français' },
  { id: 'ru', name: 'Russian', localName: 'Русский' },
  { id: 'ja', name: 'Japanese', localName: '日本語' }
];

// Roles
export const ROLES = [
  { id: 'owner', nameKey: 'roles.owner.name', descriptionKey: 'roles.owner.description' },
  { id: 'admin', nameKey: 'roles.admin.name', descriptionKey: 'roles.admin.description' },
  { id: 'chef', nameKey: 'roles.chef.name', descriptionKey: 'roles.chef.description' },
  { id: 'staff', nameKey: 'roles.staff.name', descriptionKey: 'roles.staff.description' },
  { id: 'contributor', nameKey: 'roles.contributor.name', descriptionKey: 'roles.contributor.description' }
];

// Pagination
export const PAGINATION = {
  DEFAULT_PAGE_SIZE: 10,
  MAX_PAGE_SIZE: 100
};

// Timeouts
export const TIMEOUTS = {
  API_REQUEST: 30000, // 30 seconds
  DEBOUNCE: 300, // 300 milliseconds
  TOAST: 5000 // 5 seconds
};

// Regex patterns
export const PATTERNS = {
  EMAIL: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
  PHONE: /^\+?[0-9]{10,15}$/,
  URL: /^(https?:\/\/)?([\da-z.-]+)\.([a-z.]{2,6})([/\w .-]*)*\/?$/,
  UUID: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
};

export const CONTAINER_UNITS = ['Box', 'Case', 'Packet', 'Dozen'];

// --- Supplier Catalog Helpers ---

const categoryIcons: Record<string, LucideIcon> = {
  seafood: Fish,
  bakeryandpastry: Wheat,
  freshproduce: Carrot,
  meatandpoultry: Beef,
  dairyandeggs: Milk,
  cerealsandpasta: Utensils,
  beverages: GlassWater,
  frozenfoods: IceCream,
  basicproducts: ShoppingBasket,
  snacksandappetizers: Utensils,
  stationery: Paperclip,
  driedfruits: Leaf,        
  cleaningproducts: Sparkles,    
  default: Utensils,
};

const categoryEmojis: Record<string, string> = {
  seafood: '🐟',
  bakeryandpastry: '🍞',
  freshproduce: '🥬',
  meatandpoultry: '🥩',
  dairyandeggs: '🥛',
  cerealsandpasta: '🍝',
  beverages: '🥤',
  frozenfoods: '❄️',
  basicproducts: '🥫',
  snacksandappetizers: '🥨',
  stationery: '📝',
  driedfruits: '🥜',   // ← NEW
  cleaningproducts: '🧹',   // ← NEW
  default: '📦',
};

export const getCategoryIcon = (categoryId: string | null | undefined): LucideIcon => {
  if (!categoryId) return categoryIcons.default;
  return categoryIcons[categoryId.toLowerCase()] || categoryIcons.default;
};

export const getCategoryEmoji = (categoryId: string | null | undefined): string => {
  if (!categoryId) return categoryEmojis.default;
  return categoryEmojis[categoryId.toLowerCase()] || categoryEmojis.default;
};

export default PATTERNS;
