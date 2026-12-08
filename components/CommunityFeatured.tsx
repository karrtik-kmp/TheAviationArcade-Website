import { SiteLink as Link } from "@/components/SiteLink";
import { CommunityEntryCard } from "@/components/CommunityEntryCard";
import { aviationCommunity } from "@/lib/aviation-community-server";

/** Featured Aviation Community entries for the homepage (WB-HOM-07). Renders nothing unless there is at least one. */
export async function CommunityFeatured() {
  const result = await aviationCommunity.featured();
  if (result.state !== "ok" || result.entries.length === 0) return null;
  return (
    <section className="wrap section community-home" aria-labelledby="community-home-title">
      <div className="section-top">
        <h2 id="community-home-title">Aviation Community</h2>
        <Link href="/aviation-community" className="text-link">
          See the full Aviation Community
        </Link>
      </div>
      <div className="community-home-list">
        {result.entries.map((entry) => (
          <CommunityEntryCard key={entry.id} entry={entry} />
        ))}
      </div>
    </section>
  );
}
