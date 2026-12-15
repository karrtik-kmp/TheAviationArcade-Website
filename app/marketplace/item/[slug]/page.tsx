import { notFound } from "next/navigation";
import { AffiliateDisclosure, MarketplaceCrumbs, ProductVisual } from "@/components/Marketplace";
import { PublicShell } from "@/components/PublicShell";
import { paragraphs, safeOutbound } from "@/lib/marketplace";
import { getMarketplaceProduct } from "@/lib/marketplace-server";
import { excerpt, pageMetadata, SITE_DESCRIPTION } from "@/lib/seo";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const product = await getMarketplaceProduct((await params).slug);
  // The product's own description (Josh's text), cut to ~160 characters.
  return pageMetadata({
    title: product ? `${product.title} · Marketplace` : "Not found",
    description: product ? excerpt(product.description) : SITE_DESCRIPTION,
    path: product ? `/marketplace/item/${product.slug}` : undefined,
  });
}

/** One product: Bookshop's widget, Josh's text as plain paragraphs (M4), the affiliate link (M3). No price, no checkout. */
export default async function MarketplaceItem({ params }: Props) {
  const product = await getMarketplaceProduct((await params).slug);
  if (!product) notFound();
  const { category, subcategory } = product;
  const href = safeOutbound(product.affiliateUrl);
  return (
    <PublicShell>
      <main id="main" className="marketplace">
        <header className="wrap page-intro">
          <MarketplaceCrumbs
            trail={[
              ["Marketplace", "/marketplace"],
              [category.name],
              [subcategory.name, `/marketplace/${category.slug}/${subcategory.slug}`],
              [product.title],
            ]}
          />
          <h1>{product.title}</h1>
          <p className="page-subheading">by {product.author}</p>
        </header>
        <div className="wrap mkt-product">
          <div>
            <ProductVisual product={product} alt={`Photo for ${product.title}`} />
            {href && (
              <a className="btn" href={href} rel="sponsored noopener" target="_blank">
                Check it out<span className="mkt-sr"> (opens Bookshop.org in a new tab)</span>
              </a>
            )}
            <AffiliateDisclosure />
          </div>
          <div className="prose">
            {paragraphs(product.description).map((text, i) => (
              <p key={i}>{text}</p>
            ))}
          </div>
        </div>
      </main>
    </PublicShell>
  );
}
