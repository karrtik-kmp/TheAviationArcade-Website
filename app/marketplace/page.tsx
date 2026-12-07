import { ComingSoonPage } from "@/components/ComingSoonPage";
import { AffiliateDisclosure, MarketplaceSearch } from "@/components/Marketplace";
import { PublicShell } from "@/components/PublicShell";
import { SiteLink as Link } from "@/components/SiteLink";
import { CLIENT_CATEGORIES } from "@/lib/marketplace";
import { getMarketplaceCategories } from "@/lib/marketplace-server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Aviation Marketplace" };

/**
 * Category menu: categories with products link to their subcategories; the rest of Josh's list says
 * "coming soon" (no placeholder products). No products at all = the "coming soon" page.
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
  const names = [...new Set([...live.map((c) => c.name), ...CLIENT_CATEGORIES])];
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
          <ul className="mkt-categories">
            {names.map((name) => {
              const category = live.find((c) => c.name === name);
              return (
                <li key={name} className="mkt-category">
                  <h2>{name}</h2>
                  {category ? (
                    <ul>
                      {category.subcategories.map((sub) => (
                        <li key={sub.slug}>
                          <Link href={`/marketplace/${category.slug}/${sub.slug}`}>
                            {sub.name} ({sub.count})
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="soon">Coming soon.</p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </main>
    </PublicShell>
  );
}
