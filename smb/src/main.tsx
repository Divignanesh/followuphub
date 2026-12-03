import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import App, { normalisePath } from "./App";
import "./index.css";
import { initSectionLinks } from "./lib/sectionLinks";
import { initAnalytics } from "./lib/analytics";
import { initUtms } from "./lib/utm";

const container = document.getElementById("root")!;
const app = (
  <StrictMode>
    <App path={normalisePath(window.location.pathname)} />
  </StrictMode>
);

// The build ships prerendered HTML to hydrate; the dev server does not.
if (container.firstElementChild) hydrateRoot(container, app);
else createRoot(container).render(app);

initUtms();
initSectionLinks();
initAnalytics();
