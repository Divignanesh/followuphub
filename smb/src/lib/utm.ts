/**
 * Carries a visitor's campaign tags (utm_*, gclid, fbclid, msclkid) from the
 * page they landed on through to the signup form and the payment links, so
 * FollowUpHub (GoHighLevel) records which campaign each new contact came from.
 * Google Analytics reads the tags from the landing URL by itself and needs none of this.
 *
 * The tags are kept for 30 days in localStorage, which a new tab (the
 * checkout page opens in one) can read. The latest tagged visit wins.
 * The same file is used by both sites.
 */
export const UTM_KEY = "fuh_utm";
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;
const TAGS = /^(utm_[a-z]+|gclid|gbraid|wbraid|fbclid|msclkid)$/;

function pick(search: string) {
  const out = new URLSearchParams();
  new URLSearchParams(search).forEach((v, k) => { if (TAGS.test(k) && v) out.set(k, v); });
  return out;
}

/** The current page's tags, or else the saved ones (if under 30 days old). */
export function currentUtms(): URLSearchParams {
  const here = pick(location.search);
  if ([...here.keys()].length) return here;
  try {
    const saved = JSON.parse(localStorage.getItem(UTM_KEY) ?? "null") as { t: number; q: string } | null;
    if (saved && Date.now() - saved.t < KEEP_MS) return new URLSearchParams(saved.q);
  } catch { /* storage blocked or bad JSON: no tags */ }
  return new URLSearchParams();
}

/** url plus the visitor's tags, without overwriting any the url already has. */
export function withUtms(url: string): string {
  const tags = currentUtms();
  if (![...tags.keys()].length) return url;
  const u = new URL(url, location.href);
  tags.forEach((v, k) => { if (!u.searchParams.has(k)) u.searchParams.set(k, v); });
  return u.href;
}

const carriesTags = (a: HTMLAnchorElement) => a.href.includes("/payment-link/") || a.pathname.endsWith("/small-business/checkout");

export function initUtms() {
  const here = pick(location.search);
  if ([...here.keys()].length) {
    try { localStorage.setItem(UTM_KEY, JSON.stringify({ t: Date.now(), q: here.toString() })); } catch { /* storage blocked */ }
  }
  // Add the tags to checkout and payment links just before they are followed (left, middle or ctrl click).
  const tag = (e: MouseEvent) => {
    const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (a && carriesTags(a)) a.href = withUtms(a.href);
  };
  document.addEventListener("click", tag, { capture: true });
  document.addEventListener("auxclick", tag, { capture: true });
}
