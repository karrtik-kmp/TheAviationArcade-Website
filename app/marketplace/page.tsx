import { ComingSoonPage } from "@/components/ComingSoonPage";
import { AffiliateDisclosure, MarketplaceGrid, MarketplaceSearch } from "@/components/Marketplace";
import { PublicShell } from "@/components/PublicShell";
import { SiteLink as Link } from "@/components/SiteLink";
import { CLIENT_CATEGORIES } from "@/lib/marketplace";
import { getMarketplaceCategories, searchMarketplace } from "@/lib/marketplace-server";
import { pageMetadata, SITE_DESCRIPTION } from "@/lib/seo";

export const dynamic = "force-dynamic";
const FEATURED_MAX = 6;
// The page has no copy beyond its heading and disclosure, so the root description stands.
export const metadata = pageMetadata({ title: "Aviation Marketplace", description: SITE_DESCRIPTION });

/**
 * Featured row (staff-marked products; the backend lists them first), then the category menu: categories with
 * products link to their subcategories, the rest of Josh's list is one "coming soon" line (no placeholder products).
 * No products at all = the "coming soon" page.
 */
export default async function MarketplacePage() {
  const live = await getMarketplaceCategories();
  if (live.length === 0)
    return (
      <ComingSoonPage
        eyebrow="Marketplace"
        title="Aviation Marketplace."
        intro="The Aviation Marketplace is on its way. Check back soon."
      />
    );
  const featured = (await searchMarketplace("", "", 1)).products.filter((p) => p.featured).slice(0, FEATURED_MAX);
  const soon = CLIENT_CATEGORIES.filter((name) => !live.some((c) => c.name === name));
  return (
    <PublicShell>
      <main id="main" className="marketplace">
        <header className="wrap page-intro">
          <span className="eyebrow">Marketplace</span>
          <h1>Aviation Marketplace.</h1>
          <AffiliateDisclosure />
        </header>
        <div className="wrap">
          <MarketplaceSearch categories={live} />
          {featured.length > 0 && (
            <section aria-labelledby="mkt-featured">
              <h2 id="mkt-featured" className="mkt-section-title">
                Featured
              </h2>
              <MarketplaceGrid products={featured} titleTag="h3" />
            </section>
          )}
          <section aria-labelledby="mkt-browse" className="mkt-browse">
            <h2 id="mkt-browse" className="mkt-section-title">
              Browse by category
            </h2>
            {live.map((category) => (
              <div key={category.slug} className="mkt-browse-row">
                <h3>{category.name}</h3>
                <ul className="mkt-chips">
                  {category.subcategories.map((sub) => (
                    <li key={sub.slug}>
                      <Link href={`/marketplace/${category.slug}/${sub.slug}`}>
                        {sub.name} <span className="mkt-chip-count">{sub.count}<span className="mkt-sr"> products</span></span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {soon.length > 0 && <p className="mkt-soon">Coming soon: {soon.join(", ")}.</p>}
          </section>
        </div>
      </main>
    </PublicShell>
  );
}
