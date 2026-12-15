import { notFound } from "next/navigation";
import { AffiliateDisclosure, MarketplaceCrumbs, MarketplaceGrid, MarketplacePages, MarketplaceSearch } from "@/components/Marketplace";
import { PublicShell } from "@/components/PublicShell";
import { SiteLink as Link } from "@/components/SiteLink";
import { getMarketplaceCategories, searchMarketplace } from "@/lib/marketplace-server";
import { pageMetadata, SITE_DESCRIPTION } from "@/lib/seo";

export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

/** The query in the title: screen readers announce it on load, where the role="status" count is not. */
export async function generateMetadata({ searchParams }: Props) {
  const q = one((await searchParams).q).trim().slice(0, 100);
  return {
    ...pageMetadata({ title: q ? `“${q}” · Search · Marketplace` : "Search · Marketplace", description: SITE_DESCRIPTION, path: "/marketplace/search" }),
    robots: { index: false },
  };
}

/** Search and category filter, done by the backend (?q=&in=<cat>[/<sub>]&page=N). */
export default async function MarketplaceSearchPage({ searchParams }: Props) {
  const params = await searchParams;
  const q = one(params.q).trim().slice(0, 100);
  const rawIn = one(params.in);
  const within = /^[a-z0-9-]{1,80}(\/[a-z0-9-]{1,80})?$/.test(rawIn) ? rawIn : "";
  const rawPage = one(params.page);
  const requested = /^\d{1,4}$/.test(rawPage) ? Math.max(1, Number(rawPage)) : 1;

  const [categories, result] = await Promise.all([getMarketplaceCategories(), searchMarketplace(one(params.q), within, requested)]);
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize));
  if (requested > pages) notFound();
  const href = (n: number) => {
    const query = new URLSearchParams({ ...(q && { q }), ...(within && { in: within }), ...(n > 1 && { page: String(n) }) });
    return `/marketplace/search${query.size ? `?${query}` : ""}`;
  };

  return (
    <PublicShell>
      <main id="main" className="marketplace">
        <header className="wrap page-intro">
          <MarketplaceCrumbs trail={[["Marketplace", "/marketplace"], ["Search"]]} />
          <span className="eyebrow">Marketplace</span>
          <h1>Search the Marketplace.</h1>
          <AffiliateDisclosure />
        </header>
        <div className="wrap">
          <MarketplaceSearch categories={categories} q={q} within={within} />
          <p role="status">
            {result.total} {result.total === 1 ? "item" : "items"}
            {q && ` for “${q}”`}
            {pages > 1 && `, page ${requested} of ${pages}`}.
          </p>
          {result.total === 0 ? (
            <p>
              Nothing matches. <Link href="/marketplace">Browse the categories</Link>.
            </p>
          ) : (
            <MarketplaceGrid products={result.products} />
          )}
          <MarketplacePages page={requested} pages={pages} href={href} />
        </div>
      </main>
    </PublicShell>
  );
}
