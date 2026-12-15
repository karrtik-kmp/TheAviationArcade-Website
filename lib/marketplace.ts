/**
 * The affiliate Marketplace (rulings 2026-11-25/26, brief docs/briefs/marketplace-bookshop-2026-12-04.md).
 * Products are the backend's public product view (Backend docs/plans/marketplace.md), read by
 * createMarketplaceReader; lib/marketplace-server.ts wires it to GAME_API_BASE_URL. Relative imports only
 * (unit-tested with node --test).
 */
import { imageRefSchema, mediaIdPattern } from "./request/media.ts";
import { publicReadHeaders } from "./visitor-ip.ts";

/** A published photo shown in place of the Bookshop widget (AD-MKT-04): a signed https link and its frozen credit. */
export type ProductImage = { url: string; width: number; height: number; credit: string | null };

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
  /** The Admin's override (API 0.38.0); the backend sends it only while that photo is published. */
  imageMediaId: string | null;
  /** That photo, resolved through `GET /v1/public/media`; null when there is none or it can't be read now. */
  image: ProductImage | null;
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

/** The backend's slug rule (Backend `slugify`, src/marketplace/bookshop-import.ts): "Posters & Prints" -> "posters-prints". */
const slugOf = (name: string) =>
  name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/**
 * Josh's categories with no live counterpart, for the "coming soon" line. A live category counts by its slug as well as
 * its name: staff may rename one (ruling M7) and the slug stays, so a renamed "Books" must not also show as coming soon.
 */
export const comingSoon = (live: Pick<MarketplaceCategory, "slug" | "name">[]) =>
  CLIENT_CATEGORIES.filter((name) => !live.some((c) => c.name === name || c.slug === slugOf(name)));

/** The client's disclosure line (Flight Manual, docs/flight-manual.md). Shown on every Marketplace page (M3). */
export const AFFILIATE_DISCLOSURE =
  "Some links in the Aviation Marketplace may be affiliate links. Airplane Games may earn a commission when you make a qualifying purchase through one of these links, at no additional cost to you.";

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const count = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
const ref = (v: unknown): v is Record<string, unknown> & { slug: string; name: string } => isObject(v) && str(v.slug) && str(v.name);

/** A `MarketplaceProduct` body (API 0.38.0), keeping only the fields the pages use; null when it doesn't match. */
export function parseProduct(v: unknown): MarketplaceProduct | null {
  if (!isObject(v) || !str(v.slug) || !str(v.title) || !str(v.author) || !str(v.description)) return null;
  if (!ref(v.category) || !ref(v.subcategory) || !str(v.retailer) || !str(v.affiliateUrl)) return null;
  const b = v.bookshop;
  const bookshop = isObject(b) && str(b.affiliateId) && str(b.isbn) ? { affiliateId: b.affiliateId, isbn: b.isbn } : null;
  return {
    slug: v.slug,
    title: v.title,
    author: v.author,
    category: { slug: v.category.slug, name: v.category.name },
    subcategory: { slug: v.subcategory.slug, name: v.subcategory.name },
    retailer: v.retailer,
    affiliateUrl: v.affiliateUrl,
    isbn: str(v.isbn) ? v.isbn : null,
    bookshop,
    description: v.description,
    featured: v.featured === true,
    imageMediaId: typeof v.imageMediaId === "string" && mediaIdPattern.test(v.imageMediaId) ? v.imageMediaId : null,
    image: null,
  };
}

/** `MarketplacePublicCategories` → categories; null when it doesn't match. */
export function parseCategories(v: unknown): MarketplaceCategory[] | null {
  if (!isObject(v) || !Array.isArray(v.categories)) return null;
  const out: MarketplaceCategory[] = [];
  for (const c of v.categories) {
    if (!isObject(c) || !ref(c) || !Array.isArray(c.subcategories)) return null;
    const subcategories = [];
    for (const s of c.subcategories) {
      if (!isObject(s) || !ref(s) || !count(s.count)) return null;
      subcategories.push({ slug: s.slug, name: s.name, count: s.count });
    }
    out.push({ slug: c.slug, name: c.name, subcategories });
  }
  return out;
}

/** The products page body → ProductPage; null when it doesn't match. */
export function parsePage(v: unknown): ProductPage | null {
  if (!isObject(v) || !Array.isArray(v.products) || !count(v.page) || !count(v.pageSize) || !count(v.total)) return null;
  if (v.pageSize < 1) return null;
  const products = v.products.map(parseProduct);
  if (products.some((p) => p === null)) return null;
  return { products: products as MarketplaceProduct[], page: v.page, pageSize: v.pageSize, total: v.total };
}

export const MARKETPLACE_FRESH_MS = 60 * 1000;
export const MARKETPLACE_STALE_MS = 24 * 60 * 60 * 1000;
const TIMEOUT_MS = 2500;
const MAX_ENTRIES = 500;

export type MarketplaceDeps = {
  /** The backend base URL (`GAME_API_BASE_URL`); undefined or "" = not connected (no products). */
  baseUrl: () => string | undefined;
  fetch?: typeof fetch;
  now?: () => number;
  /** The visitor's IP, forwarded so the backend's per-IP limit counts each visitor (lib/visitor-ip.ts). */
  clientIp?: () => Promise<string | undefined>;
};

/**
 * Reads the backend's anonymous Marketplace routes (`GET /v1/public/marketplace/...`, API 0.38.0), forwarding the
 * visitor's IP for the backend's per-IP limit. Each URL is cached in-process for 60 s; on failure (network, 429, 5xx,
 * bad body) the last good copy is served for up to a day, and with none the page shows as empty / not found.
 */
export function createMarketplaceReader(deps: MarketplaceDeps) {
  const now = deps.now ?? Date.now;
  const cache = new Map<string, { value: unknown; okAt: number; checkAt: number }>();
  const inFlight = new Map<string, Promise<void>>();

  /** Re-inserts, so the Map's order is oldest-written first and pages people keep reading stay at the young end. */
  function put(url: string, value: unknown, okAt: number) {
    cache.delete(url);
    // shortcut: drops the least recently refreshed of 500 URLs; random search URLs can still push out a quiet page's
    // stale copy. Upgrade to a separate search cache if that shows up.
    if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value!);
    cache.set(url, { value, okAt, checkAt: now() + MARKETPLACE_FRESH_MS });
  }

  async function refresh<T>(url: string, parse: (body: unknown) => T | null) {
    const entry = cache.get(url);
    // A failure with nothing cached is remembered (one try a minute) only while there is room: failed random URLs
    // never push out a good copy.
    const keep = () => void ((entry || cache.size < MAX_ENTRIES) && put(url, entry?.value, entry?.okAt ?? 0));
    let response: Response;
    try {
      response = await (deps.fetch ?? fetch)(url, {
        headers: publicReadHeaders(await deps.clientIp?.()),
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      return keep();
    }
    const value = response.status === 404 ? null : response.status === 200 ? parse(await response.json().catch(() => null)) : undefined;
    if (value === undefined || (value === null && response.status !== 404)) return keep();
    put(url, value, now());
  }

  async function read<T>(path: string, parse: (body: unknown) => T | null): Promise<T | null> {
    const base = deps.baseUrl();
    if (!base) return null;
    const url = `${base.replace(/\/+$/, "")}/v1/public/marketplace/${path}`;
    const before = cache.get(url);
    if (now() >= (before?.checkAt ?? 0)) {
      const started = !inFlight.has(url);
      if (started) inFlight.set(url, refresh(url, parse).finally(() => inFlight.delete(url)));
      // A usable copy is served at once and refreshed in the background (stale-while-revalidate).
      if (before && now() - before.okAt < MARKETPLACE_STALE_MS) inFlight.get(url)!.catch(() => {});
      else await inFlight.get(url);
    }
    const entry = cache.get(url);
    return entry && now() - entry.okAt < MARKETPLACE_STALE_MS ? ((entry.value as T | null) ?? null) : null;
  }

  /**
   * Published photos by media id (`GET /v1/public/media`). The website's server shares one per-IP budget, so each
   * ImageRef is kept until an hour before its signed link expires and asked for in batches of up to 50; an id the
   * backend leaves out (not published) is remembered for 60 s. On failure the cached refs are served until they expire.
   */
  const photos = new Map<string, { image: ProductImage | null; checkAt: number; expiresAt: number }>();
  async function withImages(products: MarketplaceProduct[]): Promise<MarketplaceProduct[]> {
    const base = deps.baseUrl();
    const ids = [...new Set(products.map((p) => p.imageMediaId).filter((id): id is string => !!id))];
    const due = ids.filter((id) => now() >= (photos.get(id)?.checkAt ?? 0)).slice(0, 50);
    if (base && due.length) {
      // Claim the ids for a minute before asking: a failed or slow answer, or a concurrent view, asks no sooner.
      for (const id of due) {
        const old = photos.get(id);
        photos.set(id, { image: old?.image ?? null, expiresAt: old?.expiresAt ?? Infinity, checkAt: now() + MARKETPLACE_FRESH_MS });
      }
      try {
        const response = await (deps.fetch ?? fetch)(`${base.replace(/\/+$/, "")}/v1/public/media?ids=${due.join(",")}`, {
          headers: publicReadHeaders(await deps.clientIp?.()),
          redirect: "manual",
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        const body: unknown = response.status === 200 ? await response.json().catch(() => null) : null;
        const list = isObject(body) && Array.isArray(body.images) ? body.images : null;
        if (list) {
          const signed = new Set<string>();
          for (const item of list) {
            const ref = imageRefSchema.safeParse(item);
            if (!ref.success || !ref.data.url || !ref.data.expiresAt || !due.includes(ref.data.mediaId)) continue;
            const { mediaId, url, width, height, licence } = ref.data;
            const until = Date.parse(ref.data.expiresAt);
            if (!(until > now())) continue;
            signed.add(mediaId);
            photos.set(mediaId, { image: { url, width, height, credit: licence.credit ?? null }, checkAt: until - 60 * 60 * 1000, expiresAt: until });
          }
          // Not published, or no signed link (no CDN): show the Bookshop widget and ask again in a minute.
          for (const id of due)
            if (!signed.has(id)) photos.set(id, { image: null, checkAt: now() + MARKETPLACE_FRESH_MS, expiresAt: Infinity });
        }
      } catch {
        // keep serving the cached refs
      }
      // shortcut: the map only grows by published photos staff attach, a few hundred at most; prune if that changes.
    }
    const shown = (id: string | null) => {
      const entry = id ? photos.get(id) : undefined;
      return entry?.image && now() < entry.expiresAt ? entry.image : null;
    };
    return products.map((p) => ({ ...p, image: shown(p.imageMediaId) }));
  }
  const pageWithImages = async (page: ProductPage) => ({ ...page, products: await withImages(page.products) });

  return {
    categories: async (): Promise<MarketplaceCategory[]> => (await read("categories", parseCategories)) ?? [],
    page: async (category: string, subcategory: string, page: number): Promise<ProductPage> => {
      const current = Number.isInteger(page) && page >= 1 && page <= 9999 ? page : 1;
      const empty = { products: [], page: current, pageSize: PAGE_SIZE, total: 0 };
      if (!SLUG.test(category) || !SLUG.test(subcategory)) return empty;
      const query = new URLSearchParams({ category, subcategory, page: String(current), pageSize: String(PAGE_SIZE) });
      const result = await read(`products?${query}`, parsePage);
      return result ? pageWithImages(result) : empty;
    },
    product: async (slug: string): Promise<MarketplaceProduct | null> => {
      const product = SLUG.test(slug) && slug.length <= 100 ? await read(`products/${slug}`, parseProduct) : null;
      return product && (await withImages([product]))[0];
    },
    /**
     * Search (API 0.39.0): every word of `q` must appear in the title, author or description, server side.
     * `within` is "", "<category>" or "<category>/<subcategory>"; anything else searches everything.
     */
    search: async (q: string, within: string, page: number): Promise<ProductPage> => {
      const current = Number.isInteger(page) && page >= 1 && page <= 9999 ? page : 1;
      const empty = { products: [], page: current, pageSize: PAGE_SIZE, total: 0 };
      const [category, subcategory, extra] = within.split("/");
      const query = new URLSearchParams({ page: String(current), pageSize: String(PAGE_SIZE) });
      const text = q.trim();
      // Over-long text, or neither text nor a category, is not worth a backend call or a cache entry.
      if (text.length > 100) return empty;
      if (text) query.set("q", text);
      if (extra === undefined && category && SLUG.test(category)) {
        query.set("category", category);
        if (subcategory && SLUG.test(subcategory)) query.set("subcategory", subcategory);
      }
      if (!query.has("q") && !query.has("category")) return empty;
      const result = await read(`products?${query}`, parsePage);
      return result ? pageWithImages(result) : empty;
    },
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
