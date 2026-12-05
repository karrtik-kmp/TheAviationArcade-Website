import { SiteLink as Link } from "@/components/SiteLink";
import { AFFILIATE_DISCLOSURE, bookshopFrameUrl, type MarketplaceProduct } from "@/lib/marketplace";
import "@/components/marketplace.css";

/** Bookshop's own widget (cover, title, its price and buy link), lazy and fixed-size (M2). No script of ours. */
export function BookshopFrame({ product }: { product: MarketplaceProduct }) {
  const src = bookshopFrameUrl(product);
  if (!src) return null;
  return (
    <iframe
      className="bookshop-frame"
      src={src}
      title={`${product.title} on Bookshop.org`}
      loading="lazy"
      width="450"
      height="268"
      sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
    />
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
        <span key={label}>
          {i > 0 && <span aria-hidden="true">/ </span>}
          {href ? <Link href={href}>{label}</Link> : <span aria-current="page">{label}</span>}
        </span>
      ))}
    </nav>
  );
}
