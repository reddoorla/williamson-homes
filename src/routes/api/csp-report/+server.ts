import type { RequestHandler } from "./$types";

/** The most of one report that is logged; a real report is well under 2 KB. */
const MAX_LOGGED_CHARS = 8192;

/**
 * CSP violation reports land here. Browsers POST either the legacy
 * `application/csp-report` body or the modern `application/reports+json`
 * batched body when `report-uri` / `report-to` directives are set.
 *
 * The body is read once, as text: reading it as JSON and falling back to
 * text() on failure threw "Body has already been read", a 500 for any sender
 * of a body that is not JSON.
 *
 * In production, forward to a real sink (Sentry, Datadog, Logflare).
 */
export const POST: RequestHandler = async ({ request }) => {
  const raw = (await request.text()).slice(0, MAX_LOGGED_CHARS);
  let payload: unknown = raw;
  try {
    payload = JSON.parse(raw);
  } catch {
    // Not JSON (or cut short by the cap): log the text as it came.
  }
  console.warn("[csp-report]", JSON.stringify(payload));
  return new Response(null, { status: 204 });
};
