import { PublicShell } from "@/components/PublicShell";
import { SiteLink as Link } from "@/components/SiteLink";
import { Byline, FeaturedLabel, Licence, PotdImage } from "@/components/PotdParts";
import { buildArchiveSearch, toFeaturedPhoto } from "@/lib/plane-of-the-day";
import { planeOfTheDayGallery } from "@/lib/plane-of-the-day-server";
import { localDay } from "@/lib/rules";
import { sitePath } from "@/lib/paths";
import { Field } from "@/components/layout/primitives";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
const read = async (searchParams: Props["searchParams"]) => {
  const p = await searchParams;
  return buildArchiveSearch({ aircraft: one(p.aircraft), photographer: one(p.photographer), airport: one(p.airport), cursor: one(p.cursor) });
};
const searching = (raw: Record<string, string | string[] | undefined>) => Boolean(one(raw.aircraft).trim() || one(raw.photographer).trim() || one(raw.airport).trim());

export async function generateMetadata({ searchParams }: Props) {
  const raw = await searchParams;
  const meta = pageMetadata({
    title: "Plane of the Day archive",
    description: "Every earlier Plane of the Day. Search by aircraft, airport or photographer.",
    path: "/plane-of-the-day/archive",
  });
  return searching(raw) ? { ...meta, robots: { index: false } } : meta;
}

const fields = [
  ["aircraft", "Aircraft", "e.g. Boeing 757"],
  ["airport", "Airport code", "e.g. EGLL or LHR"],
  ["photographer", "Photographer", "e.g. Jane"],
] as const;

/** Past features, newest first, with search. The viewer's zone isn't known to the server, so the archive reads as UTC. */
export default async function PotdArchivePage({ searchParams }: Props) {
  const raw = await searchParams;
  const { params, errors } = await read(searchParams);
  const invalid = Object.keys(errors).length > 0;
  const result = invalid ? null : await planeOfTheDayGallery.archive("UTC", localDay("UTC"), params);
  const filtered = Boolean(params.aircraft || params.photographer || params.airport);
  const { cursor, ...search } = params;
  const next = result?.state === "ok" && result.value.nextCursor ? new URLSearchParams({ ...search, cursor: result.value.nextCursor }) : null;
  const base = "/plane-of-the-day/archive";

  return (
    <PublicShell>
      <main id="main">
        <header className="wrap page-intro">
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            <Link href="/plane-of-the-day">Plane of the Day</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Archive</span>
          </nav>
          <h1>Plane of the Day archive.</h1>
          <p>Every earlier feature, newest first. Today&apos;s feature is on the Plane of the Day page.</p>
        </header>
        <section className="wrap section potd-archive pt-3">
          <form
            className="potd-search mb-6 grid grid-cols-1 items-start gap-4 lg:grid-cols-[repeat(3,minmax(0,1fr))_auto]"
            role="search" action={sitePath(base)} method="get">
            {fields.map(([name, label, hint]) => (
              <Field key={name}>
                <label htmlFor={`potd-${name}`}>{label}</label>
                <input
                  id={`potd-${name}`}
                  name={name}
                  type="search"
                  maxLength={80}
                  placeholder={hint}
                  autoComplete="off"
                  defaultValue={one(raw[name])}
                  aria-invalid={errors[name] ? true : undefined}
                  aria-describedby={errors[name] ? `potd-${name}-error` : undefined}
                />
                {errors[name] && (
                  <p className="field-error" id={`potd-${name}-error`}>
                    {errors[name]}
                  </p>
                )}
              </Field>
            ))}
            <button type="submit" className="btn justify-self-start lg:mt-7 lg:justify-self-auto">
              Search
            </button>
          </form>
          {(filtered || invalid) && (
            <p>
              <Link className="text-link" href={base}>
                Clear search
              </Link>
            </p>
          )}
          {result?.state === "unavailable" ? (
            <p role="status" className="info-note">
              The archive is unavailable right now. Please check back soon.
            </p>
          ) : result?.state === "ok" ? (
            result.value.features.length ? (
              <>
                <h2 className="potd-archive-heading">{filtered ? "Matching features" : "Past features"}</h2>
                <ul className="archive-grid potd-grid">
                  {result.value.features.map((f) => {
                    const p = toFeaturedPhoto(f);
                    return (
                      <li key={p.id}>
                        <PotdImage photo={p} />
                        <h3>
                          <Link href={`/plane-of-the-day/${p.id}`}>{p.title}</Link>
                        </h3>
                        <FeaturedLabel photo={p} />
                        {p.aircraft && <p>{p.aircraft}</p>}
                        <p>{p.date}</p>
                        <Byline photo={p} />
                        <Licence photo={p} />
                      </li>
                    );
                  })}
                </ul>
                {next && (
                  <p className="mt-8">
                    <Link className="btn secondary" href={`${base}?${next}`} rel="next">
                      Next page
                    </Link>
                  </p>
                )}
                {cursor && (
                  <p>
                    <Link className="text-link" href={`${base}${Object.keys(search).length ? `?${new URLSearchParams(search)}` : ""}`}>
                      Back to the first page
                    </Link>
                  </p>
                )}
              </>
            ) : (
              <p role="status" className="info-note">
                {filtered ? "No features match that search." : "Nothing has moved to the archive yet."}
              </p>
            )
          ) : null}
        </section>
      </main>
    </PublicShell>
  );
}
