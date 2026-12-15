import { notFound } from "next/navigation";
import { PublicShell } from "@/components/PublicShell";
import { SiteLink as Link } from "@/components/SiteLink";
import { Byline, FeaturedLabel, Licence, PotdImage } from "@/components/PotdParts";
import { toFeaturedPhoto } from "@/lib/plane-of-the-day";
import { planeOfTheDayGallery } from "@/lib/plane-of-the-day-server";
import { localDay } from "@/lib/rules";
import { excerpt, pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };
// The viewer's zone isn't known to the server: UTC, so every feature the archive lists is also readable here.
const load = async (params: Props["params"]) => planeOfTheDayGallery.byId((await params).id, "UTC", localDay("UTC"));

export async function generateMetadata({ params }: Props) {
  const result = await load(params);
  if (result.state !== "ok") return pageMetadata({ title: "Plane of the Day", description: "One Plane. One Story. Every Day." });
  const f = result.value;
  return pageMetadata({ title: `${f.title} · Plane of the Day`, description: excerpt(f.description), path: `/plane-of-the-day/${encodeURIComponent((await params).id)}` });
}

export default async function PotdDetailPage({ params }: Props) {
  const result = await load(params);
  if (result.state === "not_found") notFound();
  return (
    <PublicShell>
      <main id="main">
        <div className="wrap section pt-8">
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            <Link href="/plane-of-the-day">Plane of the Day</Link>
            <span aria-hidden="true">/</span>
            <Link href="/plane-of-the-day/archive">Archive</Link>
          </nav>
          {result.state === "ok" ? (
            <Detail photo={toFeaturedPhoto(result.value)} />
          ) : (
            <p role="status" className="info-note">
              This feature is unavailable right now. Please check back soon.
            </p>
          )}
        </div>
      </main>
    </PublicShell>
  );
}

function Detail({ photo }: { photo: ReturnType<typeof toFeaturedPhoto> }) {
  return (
    <div className="feature-grid">
      <figure>
        <PotdImage photo={photo} eager />
        <figcaption className="photo-credit">
          {photo.credit && <span>{photo.credit}</span>}
          <span>{photo.date}</span>
        </figcaption>
      </figure>
      <div className="feature-copy">
        <div className="photo-preview-label">Plane of the Day</div>
        <h1>{photo.title}</h1>
        <FeaturedLabel photo={photo} />
        {photo.aircraft && <div className="photo-aircraft">{photo.aircraft}</div>}
        <p>{photo.description}</p>
        <Byline photo={photo} />
        <Licence photo={photo} />
        <Link className="text-link" href="/plane-of-the-day/archive">
          Back to the archive
        </Link>
      </div>
    </div>
  );
}
