"use client";
import { useEffect, useState } from "react";
import { bookshopFrameUrl, type MarketplaceProduct } from "@/lib/marketplace";

/**
 * Bookshop's widget is a third party that sets cookies and runs Google Tag Manager inside its frame, so it never
 * loads before consent (user ruling 2026-12-08). The server renders only the placeholder. The frame appears once
 * Usercentrics reports consent for a service named Bookshop (none is configured in the client's settings yet), or
 * when the visitor asks for it here; that choice holds for the tab and loads every widget on the page.
 */
const KEY = "bookshop-preview";
const EVENT = "bookshop-preview";

type UcService = { name?: string; consent?: { status?: boolean } };
function consented(): boolean {
  try {
    if (sessionStorage.getItem(KEY) === "1") return true;
  } catch {}
  const ui = (window as unknown as { UC_UI?: { getServicesBaseInfo?: () => UcService[] } }).UC_UI;
  return !!ui?.getServicesBaseInfo?.().some((s) => /bookshop/i.test(s.name ?? "") && s.consent?.status === true);
}

export function BookshopFrame({ product }: { product: MarketplaceProduct }) {
  const src = bookshopFrameUrl(product);
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    const check = () => consented() && setAllowed(true);
    check();
    const events = [EVENT, "UC_UI_INITIALIZED", "UC_UI_CMP_EVENT"];
    for (const e of events) window.addEventListener(e, check);
    return () => events.forEach((e) => window.removeEventListener(e, check));
  }, []);
  if (!src) return null;
  if (allowed)
    return (
      <iframe
        className="bookshop-frame"
        src={src}
        title={`${product.title} on Bookshop.org`}
        loading="lazy"
        width="450"
        height="268"
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      />
    );
  return (
    <div className="bookshop-frame bookshop-consent">
      <p>This preview loads from Bookshop.org, which may set cookies.</p>
      <button
        type="button"
        className="btn secondary"
        onClick={() => {
          try {
            sessionStorage.setItem(KEY, "1");
          } catch {}
          window.dispatchEvent(new Event(EVENT));
        }}
      >
        Show Bookshop.org preview
      </button>
    </div>
  );
}
