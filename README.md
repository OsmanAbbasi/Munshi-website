# Munshi Mart

**Har dukaan ka digital munshi.** The website of Munshi, a marketplace for Pakistani sellers and buyers that works together with a WhatsApp assistant.

**Website: [munshipk.com](https://munshipk.com)**

| Page | Link |
| --- | --- |
| Marketplace | [munshipk.com/products](https://munshipk.com/products) |
| Stores | [munshipk.com/stores](https://munshipk.com/stores) |
| Munshi Konnect: search every store in one place | [munshipk.com/konnect](https://munshipk.com/konnect) |
| Munshi Connect: Munshi for your own website | [munshipk.com/connect](https://munshipk.com/connect) |
| Sell on Munshi | [munshipk.com/seller](https://munshipk.com/seller) |
| About and contact | [munshipk.com/about](https://munshipk.com/about) |

Many small shops in Pakistan already sell through WhatsApp but have no online store. With Munshi, a seller describes a product in a chat and it appears on the website. Buyers can search, compare and order on the website or on WhatsApp.

## What it does

**Buyers**
- Browse and search products by category, store and price
- Search Munshi Mart and partner stores together with **Munshi Konnect**
- Cart, wishlist, checkout, order tracking, reviews and returns
- Ask a question about a product without sharing a phone number

**Sellers**
- Sign in with a WhatsApp number and get a public store page
- Dashboard for products, orders, payments, sales, reviews and statistics
- **Munshi Studio** for cleaner product pictures

**Admins**
- Stores, orders, disputes, banners, categories, plans and partner stores

## Stores and sellers

- **Munshi Konnect stores** are partially integrated: their products appear in Munshi's search, and buying happens on the store's own website. They were added with the sellers' permission. We reached them through Pakistan's WhatsApp electronics communities, where Munshi's founder is an active member.
- **Munshi Mart** has a small number of listings from sellers, along with Daddu Charger's products, which were imported from his website with his permission.
- **Daddu Charger and M. Sami** liked the idea and want to integrate Munshi into their own websites through **Munshi Connect**.
- Other sellers who tried Munshi also gave good feedback.

More detail: [Stores and integrations](docs/STORES.md).

## Built with

Next.js (App Router), React, TypeScript, Tailwind CSS, Supabase and sharp.

## Run it locally

Needs Node.js 20.9 or newer.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. The example settings use sample products, so no database is needed. Accounts, checkout and the dashboards need the catalogue service, which is not part of this repository.

## Checks

```bash
npm run lint
node --test tests/*.test.mjs
npm run build
```

## Project structure

| Folder | Contents |
| --- | --- |
| `app/` | Pages, Server Actions and components |
| `lib/` | Data access, business rules and interface text |
| `public/` | Icons, brand pictures and sample product art |
| `tests/` | Unit tests |
| `scripts/` | Accessibility, screenshot and icon tools |
| `docs/` | [Architecture](docs/ARCHITECTURE.md), [category taxonomy](docs/CATEGORY-TAXONOMY.md) and [stores](docs/STORES.md) |

## Rights

© Munshi. All rights reserved. The code is published for viewing and evaluation.
