"use client";
// Runs INSIDE the builder's iframe. Renders the real public page and swaps in the config
// the studio posts over postMessage, so the preview updates on every keystroke with true
// device-width media queries (the iframe's width is what makes "Mobile" really mobile).
import { useEffect, useState } from "react";
import { LandingRenderer, type PublicEvent } from "@/components/landing/landing-renderer";
import { RegistrationWidget, type TicketView } from "@/components/landing/registration-widget";
import type { RegState } from "@/lib/availability";
import type { FormField } from "@/lib/form-schema";
import type { LandingConfig } from "@/lib/landing";

export function PreviewFrame({ event, slug, initial, tickets, fields, state }: {
  event: PublicEvent; slug: string; initial: LandingConfig; tickets: TicketView[]; fields: FormField[]; state: RegState;
}) {
  const [config, setConfig] = useState(initial);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return; // same-origin only
      if (e.data?.type === "landing-config") setConfig(e.data.config as LandingConfig);
    };
    window.addEventListener("message", onMsg);
    window.parent.postMessage({ type: "preview-ready" }, window.location.origin);
    return () => window.removeEventListener("message", onMsg);
  }, []);

  const dark = config.background === "dark";
  return (
    <LandingRenderer
      event={event} config={config} showEmpty
      registration={
        <RegistrationWidget
          slug={slug} tickets={tickets} fields={fields} state={state} brand={config.themeColor}
          previewNote="Preview — registration is disabled inside the editor."
          surface={dark ? "#141b29" : "#ffffff"} fg={dark ? "#e8ecf3" : "#161a22"} line={dark ? "rgba(255,255,255,.14)" : "rgba(0,0,0,.12)"} muted={dark ? "#9aa4b5" : "#566070"}
        />
      }
    />
  );
}
