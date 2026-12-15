import { ContactForm } from "@/components/ContactForm";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PublicShell } from "@/components/PublicShell";
import { CONTACT_UNAVAILABLE } from "@/lib/contact";
import { sitePath } from "@/lib/paths";
import { pageMetadata } from "@/lib/seo";
import { setting } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata = pageMetadata({ title: "Contact", description: "Send a message to the Airplane Games team.", path: "/contact" });

export default function ContactPage() {
  return (
    <PublicShell>
      <main id="main">
        <header className="wrap page-intro">
          <span className="eyebrow">Contact</span>
          <h1>Contact us.</h1>
          <p>Send a message to the Airplane Games team.</p>
          {/* The client's banner photograph (placeholder, 2026-11-23, as on the homepage), sized to outweigh the cookie banner as LCP (NFR-04). */}
          <img
            className="intro-photo"
            src={sitePath("/media/flight-line.webp")}
            srcSet={`${sitePath("/media/flight-line-640.webp")} 640w, ${sitePath("/media/flight-line.webp")} 1280w`}
            sizes="(max-width:767px) 100vw, 1264px"
            alt=""
            width="1280"
            height="410"
            fetchPriority="high"
          />
        </header>
        <div className="wrap prose">
          {setting("GAME_API_BASE_URL") ? (
            <ContactForm />
          ) : (
            <Alert role={undefined}>
              <AlertDescription>{CONTACT_UNAVAILABLE}</AlertDescription>
            </Alert>
          )}
        </div>
      </main>
    </PublicShell>
  );
}
