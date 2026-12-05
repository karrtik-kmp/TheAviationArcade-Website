import { notFound } from "next/navigation";
import { AffiliateDisclosure, BookshopFrame, MarketplaceCrumbs } from "@/components/Marketplace";
import { PublicShell } from "@/components/PublicShell";
import { SiteLink as Link } from "@/components/SiteLink";
import { getMarketplaceCategories, getMarketplacePage } from "@/lib/marketplace-server";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ category: string; subcategory: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function find(params: Props["params"]) {
  const { category, subcategory } = await params;
  const cat = (await getMarketplaceCategories()).find((c) => c.slug === category);
  const sub = cat?.subcategories.find((s) => s.slug === subcategory);
  return cat && sub ? { cat, sub } : null;
}

export async function generateMetadata({ params }: Props) {
  const found = await find(params);
  return { title: found ? `${found.sub.name} · ${found.cat.name} · Marketplace` : "Not found" };
}

/** One subcategory, paginated (?page=N) so a full subcategory never puts every widget on one page. */
export default async function MarketplaceListing({ params, searchParams }: Props) {
  const found = await find(params);
  if (!found) notFound();
  const { cat, sub } = found;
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
          <ul className="mkt-grid">
            {result.products.map((product) => (
              <li key={product.slug} className="mkt-card">
                <BookshopFrame product={product} />
                <h2>
                  <Link href={`/marketplace/item/${product.slug}`}>{product.title}</Link>
                </h2>
                <p>{product.author}</p>
              </li>
            ))}
          </ul>
          {pages > 1 && (
            <nav className="mkt-pages" aria-label="Pages">
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) =>
                n === result.page ? (
                  <span key={n} aria-current="page">
                    <span className="mkt-sr">Page </span>
                    {n}
                  </span>
                ) : (
                  <Link key={n} href={pageHref(n)}>
                    <span className="mkt-sr">Page </span>
                    {n}
                  </Link>
                ),
              )}
            </nav>
          )}
        </div>
      </main>
    </PublicShell>
  );
}
