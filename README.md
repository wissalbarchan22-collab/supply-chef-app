# 🍽️ Supply Chef

> A B2B food supply chain management platform connecting restaurants with their suppliers — built for the MENA and European food service market.

**Stack:** TypeScript · React · Vite · Supabase · Twilio · PWA · i18n (EN / FR / IT)

🌐 **Website:** [supplychef.ma](https://supplychef.ma/) &nbsp;|&nbsp; 🚀 **Live App:** [web.supplychef.ma](https://web.supplychef.ma/)

---

## 📖 Overview

Supply Chef is a two-sided marketplace and operations platform for the food service industry. It replaces fragmented WhatsApp/phone/email ordering with a structured, real-time system — while keeping WhatsApp as a native communication channel via Twilio integration.

**Restaurant side:** order from suppliers, manage inventory, track waste, browse a marketplace, and coordinate teams.

**Supplier side:** receive and manage orders, build a product catalog, run marketing campaigns, and manage customer relationships.

---

## 🔗 Live Demo

| Account Type | URL | Email | Password |
|---|---|---|---|
| 🏪 Restaurant Account | [web.supplychef.ma](https://web.supplychef.ma/) | restaurant@supplychef.ma | Restaurant123 |
| 🚚 Supplier Account | [web.supplychef.ma](https://web.supplychef.ma/) | supplier@supplychef.ma | Supplier123 |

> Demo accounts are read-to-use — no signup required. Just log in and explore the full feature set.

---

## ✨ Key Features

### 🏪 Restaurant / Buyer Side
- **Dashboard** — KPIs, low-stock alerts, upcoming deliveries at a glance
- **Supplier Order Management** — Place, track, and manage orders with full lifecycle (Pending → Confirmed → Cancelled)
- **Inventory Management** — Stock tracking with multi-unit support (kg ↔ g, L ↔ mL), storage areas, waste logging, and stock count history
- **Marketplace** — Discover and order from suppliers by category with filtering and cart checkout
- **Order Guide** — Templated reorder guides for routine purchasing
- **Team Management** — Role-based access (Owner, Admin, Chef, Staff, Contributor)
- **Multi-Business** — Manage multiple locations from a single account
- **WhatsApp Integration** — Send and track orders via WhatsApp for suppliers not on the platform

### 🚚 Supplier Side
- **Order Management** — Accept, edit, and track incoming restaurant orders
- **Catalog Management** — Build and organize product listings with bulk Excel import
- **Customer Management** — CRM-lite with order history, custom pricing per customer
- **Marketing Campaigns** — Create and track promotional campaigns with performance analytics
- **Delivery Configuration** — Set delivery days, cutoff times, and minimum order values
- **Chat** — In-app messaging with WhatsApp/SMS passthrough via Twilio

### 🌐 Platform-Wide
- **Real-time updates** via Supabase Realtime (orders, inventory, chat)
- **Row-Level Security** multi-tenancy — strict data isolation per business
- **PWA** — installable on mobile and desktop, offline-capable
- **VAT/TVA** — configurable tax categories applied at line-item level
- **Internationalization** — Full UI in English, French, and Italian

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS |
| Backend | Supabase (PostgreSQL, Auth, Realtime, Storage) |
| Edge Functions | Deno (Supabase Functions) |
| Messaging | Twilio WhatsApp API |
| State Management | React Context + Redux Toolkit |
| PDF/Excel | jsPDF, SheetJS (xlsx) |
| i18n | i18next (EN / FR / IT) |
| Deployment | Netlify (PWA with `_redirects` for SPA routing) |

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- A [Supabase](https://supabase.com) project
- A [Twilio](https://twilio.com) account (for WhatsApp integration)

### Installation

```bash
# Clone the repository
git clone https://github.com/NabilFouraty/supply-chef-app.git
cd supply-chef-app

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Fill in your Supabase and Twilio credentials in .env
```

### Environment Variables

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### Run Locally

```bash
npm run dev
```

### Build for Production

```bash
npm run build
npm run preview
```

---

## 📁 Project Structure

```
src/
├── components/        # Reusable UI components
│   ├── inventory/     # Inventory-specific components
│   ├── marketplace/   # Marketplace components
│   ├── orders/        # Order management components
│   ├── suppliers/     # Supplier components
│   └── ui/            # Base UI components
├── pages/
│   ├── restaurant/    # Restaurant-side screens
│   └── supplier/      # Supplier-side screens
├── lib/
│   ├── services/      # Supabase service layer
│   ├── hooks/         # Custom React hooks
│   └── utils/         # Utility functions
├── locales/           # i18n translations (en, fr, it)
└── supabase/
    ├── functions/     # Edge functions (WhatsApp, chat)
    └── migrations/    # Database migrations
```

---

## 🌍 Target Markets

Morocco · France · Italy 

---

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.

---

Built with ❤️ by [Nabil Fouraty](https://github.com/NabilFouraty) 