/**
 * Google Analytics events, sent through the Google tag in index.html
 * (main site and small business site each have their own tag and property).
 * The same file is used by both sites.
 *
 * Funnel
 *   trial_click         { label, section }        any "Start free trial" button, or a link to the small business checkout
 *   checkout_click      { plan, billing }         a plan's payment link (main pricing cards)
 *   checkout_view       {}                        small business checkout page opened
 *   checkout_form_loaded{ seconds, timed_out }    the signup form finished loading on that page
 *   demo_click          { label, section }        "Book a demo"
 *   login_click         { section }               "Log in" (app.followuphub.ai)
 *
 * Engagement
 *   scroll_depth        { percent }               25 / 50 / 75 / 90 / 100, once each per page view
 *   section_view        { section }               a section reached the middle of the screen, once each
 *   faq_open            { question }              an FAQ answer opened
 *   billing_toggle      { billing }               monthly / yearly switch on main pricing
 *   menu_open           {}                        mobile menu opened
 *
 * Navigation
 *   nav_click           { label, target }         a nav link (header)
 *   footer_click        { label, target }         a footer link
 *   section_link_click  { label, target, section} an in-page link to a section, elsewhere on the page
 *   switch_site_click   { label, target }         between the real estate site and the small business site
 *   link_click          { label, target, section} any other link on followuphub.ai
 *   outbound_click      { label, url, section }   a link to another website
 *   email_click / phone_click { section }
 *   button_click        { label, section }        any other button
 */
type Gtag = (...args: unknown[]) => void;
type Params = Record<string, string | number | boolean>;

export function track(name: string, params: Params = {}) {
  (window as Window & { gtag?: Gtag }).gtag?.("event", name, params);
}

const APP = "app.followuphub.ai";
const SMB = "/small-business";
const label = (el: Element) =>
  (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 80);
const sectionOf = (el: Element) => {
  if (el.closest("footer")) return "footer";
  // The site header only: page headers and breadcrumbs inside <main> belong to their section.
  const top = el.closest("header, nav");
  if (top && !top.closest("main")) return "nav";
  const s = el.closest("section");
  return s?.id || s?.getAttribute("aria-labelledby")?.replace(/-title$/, "") || "page";
};
const isSmb = (path: string) => path === SMB || path.startsWith(`${SMB}/`);

function onClick(e: MouseEvent) {
  const el = (e.target as Element | null)?.closest?.("a[href], button, summary, [role=radio]");
  if (!el) return;
  const text = label(el);
  const section = sectionOf(el);

  if (el.matches("summary")) {
    if (!(el.parentElement as HTMLDetailsElement | null)?.open) track("faq_open", { question: text });
    return;
  }
  if (el.getAttribute("role") === "radio") {
    if (el.getAttribute("aria-checked") !== "true") track("billing_toggle", { billing: text });
    return;
  }
  if (el instanceof HTMLButtonElement) {
    const expanded = el.getAttribute("aria-expanded");
    if (expanded === "false" && el.closest("#faq")) track("faq_open", { question: text });
    else if (expanded === "false" && section === "nav") track("menu_open");
    else if (/free trial/i.test(text)) track("trial_click", { label: text, section });
    else if (/book a demo/i.test(text)) track("demo_click", { label: text, section });
    else track("button_click", { label: text, section });
    return;
  }

  const a = el as HTMLAnchorElement;
  const href = a.getAttribute("href") ?? "";
  if (href.startsWith("mailto:")) return track("email_click", { section });
  if (href.startsWith("tel:")) return track("phone_click", { section });
  if (a.href.includes("/payment-link/")) {
    const billing = document.querySelector("#pricing [role=radio][aria-checked=true]");
    return track("checkout_click", {
      plan: a.closest("li")?.querySelector("p")?.textContent?.replace(/ plan$/i, "") ?? "",
      billing: billing ? label(billing) : "",
    });
  }
  if (a.pathname.endsWith(`${SMB}/checkout`) || /free trial/i.test(text)) return track("trial_click", { label: text, section });
  if (a.host === APP) return track("login_click", { section });
  if (a.href.includes("/widget/bookings/") || /book a demo/i.test(text)) return track("demo_click", { label: text, section });

  const internal = a.host === location.host || a.host.endsWith("followuphub.ai");
  if (!internal) return track("outbound_click", { label: text, url: a.href, section });
  const target = a.pathname + a.hash;
  if (isSmb(a.pathname) !== isSmb(location.pathname)) return track("switch_site_click", { label: text, target });
  if (section === "nav") return track("nav_click", { label: text, target });
  if (section === "footer") return track("footer_click", { label: text, target });
  if (a.hash && a.pathname.replace(/\/$/, "") === location.pathname.replace(/\/$/, ""))
    return track("section_link_click", { label: text, target: a.hash.slice(1), section });
  track("link_click", { label: text, target, section });
}

function watchScroll() {
  const marks = [25, 50, 75, 90, 100];
  const onScroll = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    if (max <= 0) return;
    const pct = Math.ceil((scrollY / max) * 100);
    while (marks.length && pct >= marks[0]) track("scroll_depth", { percent: marks.shift()! });
    if (!marks.length) removeEventListener("scroll", onScroll);
  };
  addEventListener("scroll", onScroll, { passive: true });
}

function watchSections() {
  if (!("IntersectionObserver" in window)) return;
  // A section counts as seen when it crosses the middle line of the screen, which works for tall and short ones alike.
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      track("section_view", { section: e.target.id });
      io.unobserve(e.target);
    }
  }, { rootMargin: "-50% 0px -50% 0px" });
  document.querySelectorAll("main section[id]").forEach((s) => io.observe(s));
}

export function initAnalytics() {
  if (location.pathname.endsWith(`${SMB}/checkout`)) track("checkout_view");
  document.addEventListener("click", onClick, { capture: true });
  watchScroll();
  // After hydration, so the sections are the final ones.
  requestAnimationFrame(watchSections);
}
