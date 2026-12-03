/**
 * The site is served from a folder of followuphub.ai, not the domain root:
 * followuphub.ai/small-business. Vite's `base` (vite.config.ts) sets the
 * folder for built assets; this does the same for links and images written
 * in the code, which all use root-relative paths like "/terms".
 */
const BASE = import.meta.env.BASE_URL.replace(/\/$/, ""); // "/small-business" ("" at the root)

/** "/" -> "/small-business", "/#pricing" -> "/small-business#pricing", "/terms" -> "/small-business/terms". */
export function url(path: string): string {
  if (path === "/") return BASE || "/";
  if (path.startsWith("/#")) return `${BASE || "/"}${path.slice(1)}`;
  return `${BASE}${path}`;
}

/** The inverse, for the router: "/small-business/terms" -> "/terms". */
export function stripBase(pathname: string): string {
  if (BASE && (pathname === BASE || pathname.startsWith(`${BASE}/`))) return pathname.slice(BASE.length) || "/";
  return pathname;
}
