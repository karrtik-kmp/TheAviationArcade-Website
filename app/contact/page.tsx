import { ContactForm } from "@/components/ContactForm";
import { PublicShell } from "@/components/PublicShell";
import { CONTACT_UNAVAILABLE } from "@/lib/contact";
import { pageMetadata } from "@/lib/seo";
import { setting } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata = pageMetadata({ title: "Contact", description: "Send a message to the Airplane Games team." });

export default function ContactPage() {
  return (
    <PublicShell>
      <main id="main">
        <header className="wrap page-intro">
          <span className="eyebrow">Contact</span>
          <h1>Contact us.</h1>
          <p>Send a message to the Airplane Games team.</p>
        </header>
        <div className="wrap prose">{setting("GAME_API_BASE_URL") ? <ContactForm /> : <p className="notice">{CONTACT_UNAVAILABLE}</p>}</div>
      </main>
    </PublicShell>
  );
}
