import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { Logo } from "../components/ui";
import { PLAN, TRIAL_DAYS } from "../lib/content";
import { FORM, loadEmbedScript } from "../lib/form";
import { track } from "../lib/analytics";
import { UTM_KEY } from "../lib/utm";

/** Show the page after this long even if the form never reports that it loaded (slow network, blocked script). */
const LOAD_TIMEOUT_MS = 8_000;
/** After the form's iframe loads, give the form inside a moment to paint before revealing the page. */
const SETTLE_MS = 350;
/** Fired by FORM_LOAD_SCRIPT when the form's iframe has loaded. */
const FORM_LOADED = "fuh-form-loaded";
/**
 * Runs as the HTML is parsed, right after the iframe, so the form's load is
 * caught even if it finishes before React has hydrated the page.
 */
/**
 * Passes the visitor's campaign tags (see lib/utm.ts) to the form, so the new
 * contact in FollowUpHub carries its source. Tags from this page's URL first,
 * else the ones saved on the landing page. Runs at parse time, so the form
 * switches to the tagged address before it has got far loading.
 */
const FORM_UTM_SCRIPT = `try{var re=/^(utm_[a-z]+|gclid|gbraid|wbraid|fbclid|msclkid)$/,q=new URLSearchParams(),add=function(s){new URLSearchParams(s).forEach(function(v,k){if(re.test(k)&&v)q.set(k,v)})};add(location.search);if(!q.toString()){var s=JSON.parse(localStorage.getItem("${UTM_KEY}")||"null");if(s&&Date.now()-s.t<2592e6)add(s.q)}if(q.toString())f.src=f.src+(f.src.indexOf("?")<0?"?":"&")+q}catch(e){}`;
const FORM_LOAD_SCRIPT = `(function(){var f=document.getElementById("inline-${FORM.id}");if(!f)return;f.addEventListener("load",function(){window.__fuhFormLoaded=1;window.dispatchEvent(new Event("${FORM_LOADED}"));});${FORM_UTM_SCRIPT}})();`;

/**
 * The signup page every "Start free trial" button opens in a new tab.
 * Everything stays behind a loader until the page (logo, fonts) and the
 * FollowUpHub form have loaded, then appears in one go.
 *
 * "Ready" for the form is the iframe's own load event. form_embed.js would
 * also hide the iframe until a size message comes back from the form, but
 * that handshake is slow and sometimes never arrives, which left the loader
 * up for the full timeout; .checkout-frame (index.css) stops it hiding the form.
 *
 * The iframe is in the prerendered HTML so the browser starts fetching the
 * form straight away, instead of after the site's JavaScript has loaded.
 */
export function Checkout() {
  const [pageReady, setPageReady] = useState(false);
  const [formReady, setFormReady] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const ready = (pageReady && formReady) || timedOut;

  // How long people wait for the form, and how often it never loads.
  useEffect(() => {
    if (ready) track("checkout_form_loaded", { seconds: Math.round(performance.now() / 100) / 10, timed_out: !formReady });
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    // Fonts only, not the window load event: that one also waits for the form's own payment widgets.
    (document.fonts?.ready ?? Promise.resolve()).then(() => setPageReady(true));
    // The form starts loading with the HTML, so it may already be done by the time React runs.
    let settle: ReturnType<typeof setTimeout>;
    const loaded = () => { settle = setTimeout(() => setFormReady(true), SETTLE_MS); };
    if ((window as Window & { __fuhFormLoaded?: number }).__fuhFormLoaded) loaded();
    else window.addEventListener(FORM_LOADED, loaded, { once: true });
    const t = setTimeout(() => setTimedOut(true), LOAD_TIMEOUT_MS);
    // form_embed.js still sizes the iframe to the form and handles cookie consent.
    loadEmbedScript();
    return () => { window.removeEventListener(FORM_LOADED, loaded); clearTimeout(t); clearTimeout(settle); };
  }, []);

  return (
    <>
      <div
        role="status"
        aria-hidden={ready || undefined}
        className="checkout-loader fixed inset-0 z-[60] grid place-items-center bg-page transition-opacity duration-300"
        style={{ opacity: ready ? 0 : 1, pointerEvents: ready ? "none" : "auto" }}
      >
        <span className="flex flex-col items-center gap-3 text-[14.5px] font-medium text-ink-soft">
          <span aria-hidden="true" className="size-11 animate-spin rounded-full border-[3px] border-brand/20 border-t-brand" />
          Loading checkout…
        </span>
      </div>

      <div aria-busy={!ready} className="lg:flex lg:h-svh lg:flex-col lg:overflow-hidden" style={{ opacity: ready ? 1 : 0, transition: "opacity .4s ease" }}>
        <header className="sticky top-0 z-50 bg-white/85 backdrop-blur-md lg:static lg:shrink-0">
          <div className="container-x">
            <nav aria-label="FollowUpHub" className="flex h-[76px] items-center justify-center">
              <Logo eager />
            </nav>
          </div>
        </header>

        <main className="lg:min-h-0 lg:flex-1">
          <section aria-labelledby="checkout-title" className="mx-auto w-full px-4 pb-10 pt-2 sm:w-[94%] sm:px-0 sm:pb-14 lg:h-full lg:pb-6 xl:w-[90%]">
            <div className="hero-wash relative overflow-hidden rounded-[1.75rem] ring-1 ring-inset ring-brand/15 lg:h-full">
              <div aria-hidden="true" className="grid-lines pointer-events-none absolute inset-0 opacity-40" />
              {/* Two columns on desktop: the pitch on the left, the form on the right scrolling in its own card. Phones stack them. */}
              <div className="relative grid gap-8 px-4 pb-4 pt-10 sm:px-10 sm:pb-10 sm:pt-14 lg:h-full lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-stretch lg:gap-12 lg:py-8">
                <div className="text-center lg:self-center lg:text-left">
                  <h1 id="checkout-title" className="t-display max-sm:text-[clamp(1.85rem,8.6vw,2.2rem)] lg:text-[2.9rem] xl:text-[3.4rem]">
                    <span className="block">Never miss another customer.</span>
                    <span className="block text-brand">No contract. Cancel any time.</span>
                  </h1>
                  <p className="t-lede mx-auto mt-5 max-w-md text-ink-soft lg:mx-0">
                    {TRIAL_DAYS} days free with every feature switched on. Cancel before it ends and you won’t be charged.
                  </p>
                  <ul className="mx-auto mt-6 hidden max-w-md gap-2.5 text-left lg:mx-0 lg:grid">
                    {PLAN.features.slice(0, 6).map((f) => (
                      <li key={f} className="flex items-start gap-2.5 text-[15px]">
                        <Check aria-hidden="true" className="mt-0.5 size-[17px] shrink-0 text-brand" strokeWidth={2.5} />
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="no-scrollbar mx-auto w-full max-w-[42rem] overscroll-contain rounded-2xl bg-page p-3 text-left shadow-float sm:p-4 lg:h-full lg:min-h-0 lg:overflow-y-auto">
                  <>
                    <iframe
                      src={FORM.src}
                      id={`inline-${FORM.id}`}
                      title={FORM.name}
                      // No parent height to fill, so the form's own data-height is the floor.
                      // While form_embed.js hides the form it moves it off-screen with
                      // position:absolute; checkout-frame (index.css) keeps it in the card instead.
                      className="checkout-frame"
                      style={{ width: "100%", height: "100%", minHeight: FORM.height, border: "none", borderRadius: 8, display: "block" }}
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
                    <script dangerouslySetInnerHTML={{ __html: FORM_LOAD_SCRIPT }} />
                  </>
                </div>
              </div>
            </div>
          </section>
        </main>
      </div>
    </>
  );
}
