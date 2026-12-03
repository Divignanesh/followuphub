import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { TRIAL_DAYS } from "../lib/content";
import { EASE_OUT, OPEN_TRIAL } from "./ui";

/**
 * The trial popup. It shows the FollowUpHub form embed (the client's
 * two-step GoHighLevel form), which takes the lead and handles payment.
 * Every "Start free trial" / buy button opens it. It also opens on its own, once,
 * on the triggers below, which follow common practice for lead popups:
 *
 *   - after the visitor has been on the page a while AND gone quiet (no
 *     scroll, pointer or key) for a few seconds: a natural pause, not an
 *     interruption mid-read;
 *   - on exit intent on desktop (pointer leaves through the top);
 *   - as a fallback, after a longer time on the page.
 *
 * Never more than once a session, never again for a few days after it is
 * closed. Google penalises popups that
 * cover content as soon as a mobile visitor lands, which the minimum time
 * on page avoids.
 */
const TIMING = {
  minOnPageMs: 8_000,   // nothing opens on its own before this
  idleMs: 6_000,        // quiet time that counts as a pause (client asked for 5 to 7 s)
  fallbackMs: 45_000,   // open anyway after this long on the page
  exitIntent: true,     // desktop only
  snoozeDays: 3,        // after closing it
};

const KEY = "fuh-trial";
const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
  sget: (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } },
  sset: (k: string, v: string) => { try { sessionStorage.setItem(k, v); } catch { /* private mode */ } },
};

function mayAutoOpen() {
  if (store.get(`${KEY}-done`)) return false;
  if (store.sget(`${KEY}-shown`)) return false;
  const snooze = Number(store.get(`${KEY}-snooze`) ?? 0);
  return Date.now() > snooze;
}

/** The FollowUpHub (GoHighLevel) form that replaces our own two-step form. */
const FORM = {
  id: "6J9i3TPWblAvm4nrgCFa",
  name: "FollowUpHub AI Front Desk FORM ",
  src: "https://api.followuphub.ai/widget/form/6J9i3TPWblAvm4nrgCFa",
  script: "https://api.followuphub.ai/js/form_embed.js",
  height: 1528, // what the embed reports; form_embed.js resizes the iframe to fit
};

/** Popup height: 95% of the screen. The form scrolls inside it. */
const POPUP_HEIGHT = "95dvh";
/** Show the form after this long even if it hasn't reported that it loaded. */
const LOAD_TIMEOUT_MS = 10_000;

/** form_embed.js resizes the iframe and handles cookie consent. Load it once, on first open. */
function loadEmbedScript() {
  if (document.querySelector(`script[src="${FORM.script}"]`)) return;
  const el = document.createElement("script");
  el.src = FORM.script;
  el.async = true;
  document.body.appendChild(el);
}

export function TrialPopup() {
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const dialog = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);

  const show = () => {
    opener.current = document.activeElement;
    store.sset(`${KEY}-shown`, "1");
    setLoaded(false); // the iframe mounts fresh on every open
    setOpen(true);
  };

  // Opened by any trial button.
  useEffect(() => {
    const on = () => show();
    window.addEventListener(OPEN_TRIAL, on);
    return () => window.removeEventListener(OPEN_TRIAL, on);
  }, []);

  // Opens on its own: a pause after the minimum time, exit intent, or the fallback.
  useEffect(() => {
    if (!mayAutoOpen()) return;
    const start = Date.now();
    let idle: ReturnType<typeof setTimeout>;
    let fired = false;
    const fire = () => { if (fired || !mayAutoOpen()) return; fired = true; cleanup(); show(); };
    const arm = () => {
      clearTimeout(idle);
      const wait = Math.max(TIMING.idleMs, TIMING.minOnPageMs - (Date.now() - start));
      idle = setTimeout(fire, wait);
    };
    const exit = (e: MouseEvent) => {
      if (TIMING.exitIntent && e.clientY <= 0 && Date.now() - start > 5_000) fire();
    };
    const fallback = setTimeout(fire, TIMING.fallbackMs);
    const events = ["scroll", "pointermove", "keydown", "touchstart"] as const;
    events.forEach((ev) => window.addEventListener(ev, arm, { passive: true }));
    document.documentElement.addEventListener("mouseleave", exit);
    arm();
    function cleanup() {
      clearTimeout(idle); clearTimeout(fallback);
      events.forEach((ev) => window.removeEventListener(ev, arm));
      document.documentElement.removeEventListener("mouseleave", exit);
    }
    return cleanup;
  }, []);

  // While open: lock the page, Escape closes, focus moves in and stays in.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    loadEmbedScript();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key !== "Tab" || !dialog.current) return;
      const f = Array.from(dialog.current.querySelectorAll<HTMLElement>("button, iframe")).filter((el) => !el.hasAttribute("disabled"));
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1)!.focus(); }
      else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
    };
    window.addEventListener("keydown", key);
    // If the form never reports that it loaded (slow network, blocked), show it anyway.
    const fallback = setTimeout(() => setLoaded(true), LOAD_TIMEOUT_MS);
    return () => { document.body.style.overflow = prev; clearTimeout(fallback); window.removeEventListener("keydown", key); };
  }, [open]);

  // Move focus into the form once the popup appears.
  useEffect(() => {
    if (!open || !loaded) return;
    const t = setTimeout(() => dialog.current?.querySelector<HTMLElement>("iframe")?.focus(), 50);
    return () => clearTimeout(t);
  }, [open, loaded]);

  function close() {
    setOpen(false);
    store.set(`${KEY}-snooze`, String(Date.now() + TIMING.snoozeDays * 86_400_000));
    (opener.current as HTMLElement | null)?.focus?.();
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[70] grid place-items-center bg-ink/55 px-4 backdrop-blur-sm"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && close()}
        >
          {/* While the form loads: only the dimmed screen and a loader. The popup appears once the form is ready. */}
          <AnimatePresence>
            {!loaded && (
              <motion.div
                key="loader"
                role="status"
                className="pointer-events-none fixed inset-0 grid place-items-center"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              >
                <span className="flex flex-col items-center gap-3 text-[14.5px] font-medium text-white">
                  <span className="size-12 animate-spin rounded-full border-[3px] border-white/25 border-t-white" aria-hidden="true" />
                  Loading your free trial form…
                </span>
              </motion.div>
            )}
          </AnimatePresence>
          <motion.div
            ref={dialog}
            role="dialog"
            aria-modal="true"
            aria-hidden={!loaded || undefined}
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={loaded ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 24, scale: 0.97 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            style={{ height: POPUP_HEIGHT, pointerEvents: loaded ? "auto" : "none" }}
            transition={{ duration: 0.35, ease: EASE_OUT }}
            aria-label={`Start your ${TRIAL_DAYS}-day free trial`}
            className="relative flex w-full max-w-[36rem] flex-col rounded-2xl bg-white shadow-float"
          >
            <button type="button" onClick={close} aria-label="Close" className="absolute -right-2 -top-2 z-10 grid size-9 place-items-center rounded-full bg-ink text-white shadow-float hover:bg-brand-deep">
              <X className="size-4" />
            </button>

            {/* Scrolls when the form is taller than the popup (form_embed.js may grow the iframe to the form's full height). */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-2xl">
              <iframe
                src={FORM.src}
                id={`inline-${FORM.id}`}
                title={FORM.name}
                onLoad={() => setLoaded(true)}
                style={{ width: "100%", height: "100%", border: "none", display: "block" }}
                data-layout="{'id':'INLINE'}"
                data-trigger-type="alwaysShow"
                data-trigger-value=""
                data-activation-type="alwaysActivated"
                data-activation-value=""
                data-deactivation-type="neverDeactivate"
                data-deactivation-value=""
                data-form-name={FORM.name}
                data-height={FORM.height}
                data-layout-iframe-id={`inline-${FORM.id}`}
                data-form-id={FORM.id}
                data-cookie-consent="true"
                data-cookie-consent-provider="auto"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
