/** Exact page paths that the App Router serves. Unknown paths must 404. */
const EXACT_PAGE_PATHS = new Set([
  "/",
  "/welcome",
  "/signin",
  "/signup",
  "/onboarding",
  "/pricing",
  "/brand",
  "/privacy",
  "/terms",
  "/share",
  "/trends",
  "/coach",
  "/community",
  "/connectors",
  "/focus",
  "/more",
  "/vital-id",
  "/wellness",
  "/checkout/cancel",
  "/checkout/success",
]);

function normalizePath(pathname: string): string {
  if (!pathname) return "/";
  if (pathname.length > 1) return pathname.replace(/\/+$/, "") || "/";
  return pathname;
}

function segmentCount(pathname: string): number {
  return pathname.split("/").filter(Boolean).length;
}

/**
 * True when `pathname` is a real Vital ID page. Guest and member chrome must
 * not treat unknown paths as the welcome experience.
 */
export function isKnownPagePath(pathname: string): boolean {
  const path = normalizePath(pathname);
  if (EXACT_PAGE_PATHS.has(path)) return true;
  if (path.startsWith("/shared/") && segmentCount(path) === 2) return true;
  if (path.startsWith("/deck/") && segmentCount(path) === 2) return true;
  if (path.startsWith("/demo/connectors/") && segmentCount(path) === 3) return true;
  return false;
}
