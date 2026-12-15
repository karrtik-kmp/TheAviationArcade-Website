import { CommunityEntryCard } from "@/components/CommunityEntryCard";
import { PublicShell } from "@/components/PublicShell";
import { groupByCategory } from "@/lib/aviation-community";
import { aviationCommunity } from "@/lib/aviation-community-server";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const metadata = pageMetadata({
  title: "Aviation Community",
  description: "Aviation sites, simulators, forums, events and apps that plane people recommend.",
  path: "/aviation-community",
});

/** The partner directory staff publish from the Admin, grouped by the client's seven categories. */
export default async function AviationCommunityPage() {
  const result = await aviationCommunity.list();
  const groups = result.state === "ok" ? groupByCategory(result.entries) : [];
  return (
    <PublicShell>
      <main id="main">
        <header className="wrap page-intro">
          <span className="eyebrow">Community</span>
          <h1>Aviation Community</h1>
        </header>
        <div className="wrap prose">
          {result.state === "unavailable" ? (
            <p role="status">This page is unavailable right now. Please check back soon.</p>
          ) : groups.length === 0 ? (
            <p>Aviation Community entries are coming soon.</p>
          ) : (
            groups.map((group) => (
              <section key={group.id} aria-labelledby={`community-${group.id}`} className="community-group">
                <h2 id={`community-${group.id}`}>{group.label}</h2>
                {group.entries.map((entry) => (
                  <CommunityEntryCard key={entry.id} entry={entry} />
                ))}
              </section>
            ))
          )}
        </div>
      </main>
    </PublicShell>
  );
}
