// Browsers send Sec-Fetch-Site on every request; another site's page must not drive local write routes
export function isCrossSiteRequest(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  return site !== null && site !== "same-origin" && site !== "none";
}
