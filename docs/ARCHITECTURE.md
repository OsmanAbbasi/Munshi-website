# Architecture

[README](../README.md) · [Category taxonomy](CATEGORY-TAXONOMY.md)

The website is a Next.js App Router application. Pages render on the server; client components are used only where the browser needs them (cart, carousel, forms, picture editing).

```mermaid
flowchart LR
  B[Browser] --> W[Next.js website]
  W -->|public reads, anonymous key| D[(Supabase)]
  W -->|signed requests| C[Catalogue service]
  C --> D
  A[WhatsApp assistant] --> D
```

The catalogue service and the WhatsApp assistant are separate services and are not part of this repository.

## Source map

| Location | Responsibility |
| --- | --- |
| `app/layout.tsx`, `app/globals.css` | Shared shell, providers, design tokens, light and dark themes |
| `app/products/`, `app/stores/`, `app/store/` | Marketplace, product pages, store directory, public store pages |
| `app/konnect/`, `app/go/`, `app/g/`, `app/k/` | Munshi Konnect search across stores, counted links and short links from WhatsApp |
| `app/connect/`, `app/about/`, `app/contact/`, `app/help/` | Munshi Connect and information pages |
| `app/cart/`, `app/wishlist/`, `app/checkout/`, `app/orders/` | Shopping, checkout, orders, reviews, disputes and returns |
| `app/questions/` | Buyer questions answered through Munshi |
| `app/account/`, `app/signin/` | Buyer accounts |
| `app/seller/` | Seller registration and dashboard: products, orders, sales, payments, reviews, Studio |
| `app/admin/` | Admin panel |
| `app/components/` | Shared and feature components |
| `lib/catalog.ts`, `lib/catalog-model.ts` | Server-only catalogue reads, public types, search, sort, pagination |
| `lib/accounts/`, `lib/seller/`, `lib/orders/`, `lib/admin/`, `lib/studio/` | Typed calls to the catalogue service, interface text and helpers |
| `lib/media/` | Picture resize in the browser, then decode, check and re-encode on the server |
| `lib/sales.ts`, `lib/deals.ts`, `lib/promo.ts` | Sales, the Deals page and homepage banners |
| `lib/seo.ts`, `app/sitemap.ts`, `app/robots.ts` | Metadata, structured data, sitemap and robots |
| `proxy.ts` | Session refresh on account pages, and the Deals page switch |
| `tests/`, `scripts/` | Unit tests; accessibility, screenshot and icon scripts |

## Data access

- The catalogue is read with Supabase's anonymous key. Row-level security and column permissions decide what is visible, and queries name their columns.
- The website never holds a service-role key.
- Lists share one copy of the catalogue per server instance for a short time (`lib/memo.ts`). Product pages, the cart and checkout read current data.
- A failed read shows an error state. Sample data is never shown in its place.

## Accounts and permissions

- People prove their WhatsApp number by sending a one-time code to Munshi. Sellers also set a password.
- Session tokens are kept in httpOnly cookies.
- Account, order, seller and admin actions are Server Actions that call the catalogue service with a signed request and the user's token. The service checks the user, the store and the role on every call.
- Admin pages answer "not found" to everyone else.

## Orders

1. The browser sends product ids, quantities and the address, never a trusted price.
2. The service works out prices and creates one order per store. A request id prevents duplicates.
3. If a price changed while the buyer was shopping, nothing is ordered for that store until the buyer sees the new price.
4. Stock is reduced when the store confirms. The store sees the buyer's contact details only after that.

## Pictures

Uploads go from the browser to private storage through one-time links. The server fully decodes each file, checks type and size, and re-encodes it to remove metadata.

## Security headers

`lib/security-headers.ts` sets framing, content-type, transport and permissions headers on every response.
