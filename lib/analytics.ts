// Custom GA4 events for the funnel (upload → generate → download / subscribe → pay).
// Safe everywhere: no-op on the server, before gtag loads, or when GA is off.
// Consent Mode still applies - without consent GA only gets cookieless pings.
export type AnalyticsEvent =
  | "upload_image" // picked a file in the settings screen
  | "line_art_used" // photo → line-art modal finished (how: lines | original)
  | "preview_3d" // free 3D preview from settings / workshop
  | "generate_pattern" // pattern generated successfully (key event)
  | "generate_blocked" // generate answered 402 → no active pass
  | "generate_error"
  | "download_pdf" // layout: table | map
  | "print_pattern"
  | "subscribe_view" // subscribe modal shown (source)
  | "begin_checkout" // clicked the Grow payment link (key event)
  | "login"
  | "sign_up";

type Params = Record<string, string | number | boolean | undefined>;

export function track(event: AnalyticsEvent, params: Params = {}) {
  if (typeof window === "undefined") return;
  try {
    const w = window as unknown as { gtag?: (...args: unknown[]) => void };
    w.gtag?.("event", event, params);
  } catch {
    // analytics must never break the app
  }
}
