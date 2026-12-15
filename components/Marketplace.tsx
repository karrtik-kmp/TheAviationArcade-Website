import { SiteLink as Link } from "@/components/SiteLink";
import { AFFILIATE_DISCLOSURE, type MarketplaceCategory, type MarketplaceProduct } from "@/lib/marketplace";
import { BookshopFrame } from "@/components/BookshopFrame";
import { sitePath } from "@/lib/paths";
import { Field } from "@/components/layout/primitives";
import "@/components/marketplace.css";

export { BookshopFrame } from "@/components/BookshopFrame";

/**
 * The product's picture: the published photo staff chose (AD-MKT-04) with its credit, or else Bookshop's widget.
 * `alt` is empty on cards, where the title follows as a link; the product page names the photo.
 */
export function ProductVisual({ product, alt = "" }: { product: MarketplaceProduct; alt?: string }) {
  const image = product.image;
  if (!image) return <BookshopFrame product={product} />;
  return (
    <figure className="mkt-photo">
      <img src={image.url} alt={alt} width={image.width} height={image.height} loading="lazy" decoding="async" />
      {image.credit && <figcaption>Photo: {image.credit}</figcaption>}
    </figure>
  );
}

export function AffiliateDisclosure() {
  return <p className="affiliate-disclosure">{AFFILIATE_DISCLOSURE}</p>;
}

/** Breadcrumb trail; the last item is the current page. */
export function MarketplaceCrumbs({ trail }: { trail: [string, string?][] }) {
  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      {trail.map(([label, href], i) => (
        <span key={i}>
          {i > 0 && <span aria-hidden="true">/ </span>}
          {href ? <Link href={href}>{label}</Link> : <span aria-current="page">{label}</span>}
        </span>
      ))}
    </nav>
  );
}

/** Plain GET form to /marketplace/search: works without JavaScript. `within` is "", "cat" or "cat/sub". */
export function MarketplaceSearch({ categories, q = "", within = "" }: { categories: MarketplaceCategory[]; q?: string; within?: string }) {
  return (
    <form
      className="mkt-search mb-8 grid grid-cols-1 items-end gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto]"
      role="search" action={sitePath("/marketplace/search")} method="get">
      <Field>
        <label htmlFor="mkt-q">Search the Marketplace</label>
        <input id="mkt-q" name="q" type="search" defaultValue={q} maxLength={100} autoComplete="off" />
      </Field>
      <Field>
        <label htmlFor="mkt-in">Category</label>
        <select id="mkt-in" name="in" defaultValue={within}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <optgroup key={c.slug} label={c.name}>
              <option value={c.slug}>All {c.name}</option>
              {c.subcategories.map((s) => (
                <option key={s.slug} value={`${c.slug}/${s.slug}`}>
                  {s.name} ({s.count})
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </Field>
      <button type="submit" className="btn">
        Search
      </button>
    </form>
  );
}

/** Numbered page links; nothing when there is one page. */
export function MarketplacePages({ page, pages, href }: { page: number; pages: number; href: (n: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav className="mkt-pages" aria-label="Pages">
      {page > 1 && <Link href={href(page - 1)}>Previous</Link>}
      {Array.from({ length: pages }, (_, i) => i + 1).map((n) =>
        n === page ? (
          <span key={n} aria-current="page">
            <span className="mkt-sr">Page </span>
            {n}
          </span>
        ) : (
          <Link key={n} href={href(n)}>
            <span className="mkt-sr">Page </span>
            {n}
          </Link>
        ),
      )}
      {page < pages && <Link href={href(page + 1)}>Next</Link>}
    </nav>
  );
}

/** The product cards grid used by listings and search. */
export function MarketplaceGrid({ products, titleTag: Title = "h2" }: { products: MarketplaceProduct[]; titleTag?: "h2" | "h3" }) {
  return (
    <ul className="mkt-grid">
      {products.map((product) => (
        <li key={product.slug} className="mkt-card">
          <ProductVisual product={product} />
          <Title>
            <Link href={`/marketplace/item/${product.slug}`}>{product.title}</Link>
          </Title>
          <p>{product.author}</p>
        </li>
      ))}
    </ul>
  );
}
