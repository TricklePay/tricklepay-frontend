/**
 * Builds the absolute URL of a stream's page, for links people copy and send
 * to someone else (a relative `/streams/12` is useless outside the app).
 *
 * @param id - The stream id.
 * @param origin - The site origin. Defaults to the current page's origin in
 *   the browser; on the server, where there is none, the path alone is returned.
 */
export function streamUrl(
  id: string,
  origin: string = typeof window !== "undefined" ? window.location.origin : "",
): string {
  return `${origin.replace(/\/+$/, "")}/streams/${encodeURIComponent(id)}`;
}
