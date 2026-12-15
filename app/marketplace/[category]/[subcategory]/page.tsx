import { notFound } from "next/navigation";
import { AffiliateDisclosure, MarketplaceCrumbs, MarketplaceGrid, MarketplacePages, MarketplaceSearch } from "@/components/Marketplace";
import { PublicShell } from "@/components/PublicShell";
import { getMarketplaceCategories, getMarketplacePage } from "@/lib/marketplace-server";
import { pageMetadata, SITE_DESCRIPTION } from "@/lib/seo";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ category: string; subcategory: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function find(params: Props["params"]) {
  const { category, subcategory } = await params;
  const categories = await getMarketplaceCategories();
  const cat = categories.find((c) => c.slug === category);
  const sub = cat?.subcategories.find((s) => s.slug === subcategory);
  return cat && sub ? { categories, cat, sub } : null;
}

export async function generateMetadata({ params }: Props) {
  const found = await find(params);
  // No listing copy beyond the names, so the root description stands.
  return pageMetadata({
    title: found ? `${found.sub.name} · ${found.cat.name} · Marketplace` : "Not found",
    description: SITE_DESCRIPTION,
    path: found ? `/marketplace/${found.cat.slug}/${found.sub.slug}` : undefined,
  });
}

/** One subcategory, paginated (?page=N) so a full subcategory never puts every widget on one page. */
export default async function MarketplaceListing({ params, searchParams }: Props) {
  const found = await find(params);
  if (!found) notFound();
  const { categories, cat, sub } = found;
  const raw = (await searchParams).page;
  const requested = typeof raw === "string" && /^\d{1,4}$/.test(raw) ? Number(raw) : 1;
  const result = await getMarketplacePage(cat.slug, sub.slug, requested);
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize));
  if (requested > pages) notFound();
  const base = `/marketplace/${cat.slug}/${sub.slug}`;
  const pageHref = (n: number) => (n === 1 ? base : `${base}?page=${n}`);
  return (
    <PublicShell>
      <main id="main" className="marketplace">
        <header className="wrap page-intro">
          <MarketplaceCrumbs trail={[["Marketplace", "/marketplace"], [cat.name], [sub.name]]} />
          <span className="eyebrow">{cat.name}</span>
          <h1>{sub.name}</h1>
          <p>
            {result.total} {result.total === 1 ? "item" : "items"}
            {pages > 1 && `, page ${result.page} of ${pages}`}.
          </p>
          <AffiliateDisclosure />
        </header>
        <div className="wrap">
          <MarketplaceSearch categories={categories} within={`${cat.slug}/${sub.slug}`} />
          <MarketplaceGrid products={result.products} />
          <MarketplacePages page={result.page} pages={pages} href={pageHref} />
        </div>
      </main>
    </PublicShell>
  );
}
