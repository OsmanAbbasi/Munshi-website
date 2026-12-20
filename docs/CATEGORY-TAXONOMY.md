# Category taxonomy

[README](../README.md) · [Architecture](ARCHITECTURE.md)

Products are browsed through a two-level taxonomy defined once in [`lib/taxonomy.ts`](../lib/taxonomy.ts).

- **Family**: a department with a slug used in URLs (`/products?family=pc-hardware`).
- **Subcategory**: a specific label inside a family (`/products?family=pc-hardware&sub=Monitors`).

## Why it is derived, not stored

Sellers list products by chatting on WhatsApp, so the stored category is free text ("Gaming Monitor", "New Graphic card"). `placeProduct()` works out the family and subcategory when the product is read, so every listing is sorted correctly whatever text was saved.

## How a product is placed

`placeProduct({ category, product_name })` tries these in order:

1. **Exact match**: the stored value is a known subcategory or family.
2. **Keyword match**: a scored keyword table. Multi-word and longer keywords win. Generic words in `WEAK` (such as `gaming` or `charger`) only win when nothing more specific is present.
3. **Product name**: used only when the stored category is vague (`Electronics`, `Other`).
4. **Fallback**: `Other`. The function never throws, so a listing is always reachable.

Stored text and keywords are normalised the same way: lowercase, no punctuation, singular words.

## URL parameters

| Parameter | Meaning |
| --- | --- |
| `family` | Family slug |
| `sub` | Subcategory label |
| `category` | Raw stored label |
| `search`, `sort` | Search words and order |
| `page` | Page number, kept within the valid range |

Filters are plain links and a GET form, so every view can be shared and works without JavaScript.
