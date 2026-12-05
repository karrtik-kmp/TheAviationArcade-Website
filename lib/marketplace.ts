/**
 * The affiliate Marketplace (rulings 2026-11-25/26, brief docs/briefs/marketplace-bookshop-2026-12-04.md).
 * Products are the backend's public product view (Backend docs/plans/marketplace.md). Pure helpers here;
 * the data source is lib/marketplace-server.ts. Relative imports only (unit-tested with node --test).
 */

export type MarketplaceProduct = {
  slug: string;
  title: string;
  author: string;
  category: { slug: string; name: string };
  subcategory: { slug: string; name: string };
  retailer: string;
  affiliateUrl: string;
  isbn: string | null;
  bookshop: { affiliateId: string; isbn: string } | null;
  description: string;
  featured: boolean;
};

export type MarketplaceCategory = {
  slug: string;
  name: string;
  subcategories: { slug: string; name: string; count: number }[];
};

export type ProductPage = { products: MarketplaceProduct[]; page: number; pageSize: number; total: number };

export const PAGE_SIZE = 24;

/** Josh's preliminary top-level categories (client 2026-11-25). Any without products shows "coming soon". */
export const CLIENT_CATEGORIES = [
  "Apparel",
  "Books",
  "Posters & Prints",
  "Model Aircraft",
  "Gifts & Accessories",
  "Collectables",
  "Aviation Décor",
  "Pilot Equipment",
  "Travel Gear",
  "Spotter Gear",
  "Travel Credit Cards",
];

/** The client's disclosure line (Flight Manual, docs/flight-manual.md). Shown on every Marketplace page (M3). */
export const AFFILIATE_DISCLOSURE =
  "Some links in the Aviation Marketplace may be affiliate links. Airplane Games may earn a commission when you make a qualifying purchase through one of these links, at no additional cost to you.";

/** Categories and subcategories that have products, in first-seen order (the backend's sort order). */
export function categoriesOf(products: MarketplaceProduct[]): MarketplaceCategory[] {
  const out: MarketplaceCategory[] = [];
  for (const { category, subcategory } of products) {
    let cat = out.find((c) => c.slug === category.slug);
    if (!cat) out.push((cat = { ...category, subcategories: [] }));
    const sub = cat.subcategories.find((s) => s.slug === subcategory.slug);
    if (sub) sub.count++;
    else cat.subcategories.push({ ...subcategory, count: 1 });
  }
  return out;
}

/** One page of a subcategory: featured first, then title (the backend's order). Page < 1 or not an integer → 1. */
export function pageOf(products: MarketplaceProduct[], category: string, subcategory: string, page: number): ProductPage {
  const all = products
    .filter((p) => p.category.slug === category && p.subcategory.slug === subcategory)
    .sort((a, b) => Number(b.featured) - Number(a.featured) || a.title.localeCompare(b.title));
  const current = Number.isInteger(page) && page >= 1 ? page : 1;
  return {
    products: all.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE),
    page: current,
    pageSize: PAGE_SIZE,
    total: all.length,
  };
}

/**
 * The Bookshop widget iframe for a product, from a fixed template (M2). Never the sheet's `<script>`.
 * Null unless the parts are plain digits, so nothing else can reach the URL.
 */
export function bookshopFrameUrl(product: Pick<MarketplaceProduct, "bookshop">): string | null {
  const parts = product.bookshop;
  if (!parts || !/^\d{1,12}$/.test(parts.affiliateId) || !/^\d{13}$/.test(parts.isbn)) return null;
  return `https://bookshop.org/widgets/book/book/${parts.affiliateId}/${parts.isbn}`;
}

/** Plain-text description → paragraphs (M4): every line break starts a new one; blank lines dropped. */
export const paragraphs = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

/** Outbound links are https only; anything else is not rendered as a link. */
export const safeOutbound = (url: string) => (/^https:\/\/[^\s]+$/.test(url) ? url : null);
