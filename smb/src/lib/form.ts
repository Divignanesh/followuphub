/** The FollowUpHub (GoHighLevel) signup form, embedded on the checkout page. It takes the lead and the payment. */
export const FORM = {
  id: "6J9i3TPWblAvm4nrgCFa",
  name: "FollowUpHub AI Front Desk FORM ",
  src: "https://api.followuphub.ai/widget/form/6J9i3TPWblAvm4nrgCFa",
  script: "https://api.followuphub.ai/js/form_embed.js",
  height: 1528, // what the embed reports; form_embed.js resizes the iframe to fit
};

/** form_embed.js resizes the iframe and handles cookie consent. Load it once, after the iframe is on the page. */
export function loadEmbedScript() {
  if (document.querySelector(`script[src="${FORM.script}"]`)) return;
  const el = document.createElement("script");
  el.src = FORM.script;
  el.async = true;
  document.body.appendChild(el);
}
