// The product categories the WhatsApp bot accepts (backend shared/product-rules.js,
// PRODUCT_CATEGORIES). The catalogue service checks against its own copy on every save;
// a storefront test keeps this list identical.
export const PRODUCT_CATEGORIES = ["Fashion", "Electronics", "Home & Living", "Groceries", "Beauty", "Toys", "Sports", "Books", "Other"] as const;
