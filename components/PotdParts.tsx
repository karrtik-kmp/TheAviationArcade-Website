import { EXTERNAL_REL, instagramUrl } from "@/lib/plane-of-the-day";
import type { FeaturedPhoto } from "@/lib/types";

/** The licence, source and attribution lines, each only when the backend has it. */
export function Licence({ photo }: { photo: FeaturedPhoto }) {
  if (!photo.licenceName && !photo.sourceUrl && !photo.attribution) return null;
  return (
    <div className="photo-licence">
      {photo.licenceName &&
        (photo.licenceUrl ? (
          <a href={photo.licenceUrl} rel="noopener noreferrer">
            {photo.licenceName}
          </a>
        ) : (
          <span>{photo.licenceName}</span>
        ))}
      {photo.sourceUrl && (
        <a href={photo.sourceUrl} rel="noopener noreferrer">
          Source
        </a>
      )}
      {photo.attribution && <span>{photo.attribution}</span>}
    </div>
  );
}

function External({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel={EXTERNAL_REL}>
      {children}
      <span className="potd-sr"> (opens in a new tab)</span>
    </a>
  );
}

/** Staff's "featured" label (Backend 0.56.0): a star with the word, never colour alone. */
export function FeaturedLabel({ photo }: { photo: Pick<FeaturedPhoto, "featured"> }) {
  if (!photo.featured) return null;
  return (
    <p className="potd-featured">
      <span aria-hidden="true">★</span> Featured
    </p>
  );
}

type Facts = "airport" | "photographer" | "photographerLink" | "instagram" | "manufacturer" | "model" | "variant";
/** Aircraft text, airport, photographer and Instagram, each only when set (Backend 0.41.0 and 0.56.0 fields). Nothing at all when none is. */
export function Byline({ photo }: { photo: Pick<FeaturedPhoto, Facts> }) {
  const instagram = photo.instagram ? instagramUrl(photo.instagram) : null;
  const who = photo.photographerLink ? photo.photographerLink.name : photo.photographer;
  const aircraft = ([["Manufacturer", photo.manufacturer], ["Model", photo.model], ["Variant", photo.variant]] as const).filter(([, text]) => text);
  if (!aircraft.length && !photo.airport && !who && !instagram) return null;
  return (
    <dl className="photo-facts">
      {aircraft.map(([label, text]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{text}</dd>
        </div>
      ))}
      {photo.airport && (
        <div>
          <dt>Airport</dt>
          <dd>{photo.airport}</dd>
        </div>
      )}
      {who && (
        <div>
          <dt>Photographer</dt>
          <dd>{photo.photographerLink ? <External href={photo.photographerLink.url}>{who}</External> : who}</dd>
        </div>
      )}
      {instagram && (
        <div>
          <dt>Instagram</dt>
          <dd>
            <External href={instagram}>{photo.instagram}</External>
          </dd>
        </div>
      )}
    </dl>
  );
}

/** A feature's image for server-rendered pages; an empty frame (no image link, e.g. no CDN) keeps the layout. */
export function PotdImage({ photo, eager }: { photo: FeaturedPhoto; eager?: boolean }) {
  if (!photo.imageUrl) return <div className="photo-frame" aria-hidden="true" />;
  return (
    <img
      src={photo.imageUrl}
      alt={photo.aircraft || photo.title}
      width={photo.width}
      height={photo.height}
      loading={eager ? undefined : "lazy"}
    />
  );
}
