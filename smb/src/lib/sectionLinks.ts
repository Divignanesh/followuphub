/**
 * Section links ("/#pricing") scroll to the section but never leave "#pricing"
 * in the address bar, so the URL people copy and share is always the page itself.
 * The hrefs stay in the HTML for crawlers and for visitors without JavaScript.
 */
const target = (hash: string) => (hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null);
const clearHash = () => history.replaceState(history.state, "", location.pathname + location.search);

export function initSectionLinks() {
  // Arrived from another page with a section in the URL: go to it, then drop the hash.
  if (location.hash) {
    const go = () => { target(location.hash)?.scrollIntoView(); clearHash(); };
    if (document.readyState === "complete") requestAnimationFrame(go);
    else addEventListener("load", go, { once: true });
  }

  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!a || !a.hash || a.target === "_blank" || a.origin !== location.origin) return;
    if (a.pathname.replace(/\/$/, "") !== location.pathname.replace(/\/$/, "")) return; // another page: let it load
    const el = target(a.hash);
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView();
    if (a.hash === "#main") el.focus({ preventScroll: true }); // skip link
    if (location.hash) clearHash();
  });
}
