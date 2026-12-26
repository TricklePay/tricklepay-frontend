// The API client is the sole channel for browser-to-backend communication.
// All requests are routed to the base URL provided by `config.apiUrl`.
// Connection issues, timeouts, and malformed responses are surfaced as
// rejected Promises, expecting callers to handle and display those errors.
//
// # Balance accuracy vs. load: why balances are interpolated locally
//
// Stream balances are not polled from the backend on a timer. Instead, the
// client fetches authoritative stream data once and then advances the displayed
// balance locally between fetches. This is a deliberate trade-off between
// accuracy and load:
//
// - Accuracy: a polling loop would need to run on the order of once per
//   second to keep the displayed balance visually current, because streams
//   accrue continuously. That is one request per stream per second for every
//   open tab, which multiplies into a load spike that grows with the number of
//   viewers and the number of streams they are watching.
// - Load: between fetches the client interpolates the balance from the last
//   authoritative snapshot using the stream's rate and the elapsed time,
//   so the number keeps moving without any additional requests.
//
// Authoritative data is fetched on demand, not on a polling interval:
// - when a stream is first opened or its view is mounted,
// - when the user explicitly refreshes, and
// - when a mutation (create/update/cancel) succeeds and the cache is
//   invalidated.
// The interval between those fetches is therefore driven by user action and
// by the cache strategy, not by a fixed timer.
//
// The ledger clock is the source of truth. Interpolation is an estimate for
// display only; the authoritative balance is what the ledger reports at a
// given ledger time. When the client and the ledger disagree -- a stream was
// cancelled, a transfer settled, the clock drifted -- the next fetch wins and
// the interpolated value is discarded. Nothing in this module treats a locally
// advanced balance as authoritative.
import {
  ApiResponseError,
  parseAccountSummary,
  parseStreamEvents,
  parseStreamListResponse,
  parseStreamView,
} from "@/lib/api-schema";
import { config } from "@/lib/config";
import {
  mockGetAccountSummary,
  mockGetStream,
  mockGetStreamEvents,
  mockListStreams,
} from "@/lib/mock-api";
import { isValidStreamId } from "@/lib/validation";
import type {
  AccountSummary,
  StreamEvent,
  StreamListResponse,
  StreamView,
} from "@/types/stream";

export { ApiResponseError } from "@/lib/api-schema";

export interface ListStreamsParams {
  sender?: string;
  recipient?: string;
  limit?: number;
  offset?: number;
  cursor?: string;
  includeTotal?: boolean;
  status?: "pending" | "streaming" | "completed" | "cancelled";
  token?: string;
  /** Restricts the list to these stream ids. */
  ids?: string[];
  /** Filter streams by external reference / invoice number. */
  reference?: string;
}

/** Shared contract for stream reads. Both the real backend client below and
 * the mock client in `lib/mock-api.ts` satisfy this type, so a signature or
 * shape change to one becomes a typecheck failure on the other. */
export interface StreamApiClient {
  listStreams(
    params?: ListStreamsParams,
    options?: RequestOptions,
  ): Promise<StreamListResponse>;
  getStream(id: string, options?: RequestOptions): Promise<StreamView | null>;
  getStreamEvents(id: string, options?: RequestOptions): Promise<StreamEvent[]>;
  getAccountSummary(address: string, options?: RequestOptions): Promise<AccountSummary>;
}
/** Per-request options shared by every call in this module. */
export interface RequestOptions {
  /**
   * Aborts the request when signalled. Callers pass the signal of a controller
   * they abort when the result stops being wanted — the query changed, the
   * component unmounted — so the browser drops the connection instead of
   * decoding a response nobody will read.
   */
  signal?: AbortSignal;
  /**
   * Overrides `config.apiTimeoutMs` for this one call. 0 disables the timeout.
   * Callers rarely need this; it exists for the odd request that is expected to
   * be slower (or faster to give up on) than the app-wide default.
   */
  timeoutMs?: number;
}

/**
 * True for the error a `fetch` rejects with once its signal is aborted.
 *
 * An abort is a normal outcome, not a failure: callers use this to swallow it
 * rather than flashing "Failed to load streams" for a request they cancelled
 * themselves. Identified by `name` rather than by instanceof DOMException`
 * because Node's undici and jsdom each reject with their own error class.
 */
export function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { name?: unknown }).name === "AbortError"
  );
}

/**
 * Thrown when a request outlives its timeout budget.
 *
 * Deliberately *not* an abort: a timeout is a failure the user should see
 * ("the backend is not answering"), whereas a caller-driven abort is one they
 * should never see. `isAbortError` returns false for it, so the callers that
 * swallow cancellations still surface this.
 */
export class ApiTimeoutError extends Error {
  constructor(
    readonly timeoutMs: number,
    what: string,
  ) {
    super(
      `Timed out loading ${what} after ${Math.round(timeoutMs / 100) / 10}s. ` +
      "The backend may be unreachable or overloaded — check it is running, then try again.",
    );
    this.name = "ApiTimeoutError";
  }
}

/** True for the error thrown when a request exceeds its timeout. */
export function isTimeoutError(error: unknown): error is ApiTimeoutError {
  return error instanceof ApiTimeoutError;
}

// RFC 9110 §5.6.7 HTTP-date formats accepted in Retry-After:
// - IMF-fixdate: "Wed, 21 Oct 2015 07:28:00 GMT"
// - obs RFC 850: "Sunday, 06-Nov-94 08:49:37 GMT"
// - obs asctime: "Sun Nov  6 08:49:37 1994"
const IMF_FIXDATE_RE =
  /^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun), \d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4} \d{2}:\d{2}:\d{2} (?:GMT|UTC)$/i;
const RFC850_DATE_RE =
  /^(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), \d{1,2}-(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)-\d{2} \d{2}:\d{2}:\d{2} (?:GMT|UTC)$/i;
const ASCTIME_DATE_RE =
  /^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (?: \d|\d{1,2}) \d{2}:\d{2}:\d{2} \d{4}$/i;

/**
 * Parses an HTTP `Retry-After` header value into a non-negative delay in seconds.
 * Supports both the `delay-seconds` numeric form and HTTP-date forms (RFC 9110 §10.2.3).
 * Returns `undefined` when the header is absent or malformed, and `0` for dates in the past.
 */
export function parseRetryAfter(
  headerValue: string | null | undefined,
  nowMs: number = Date.now(),
): number | undefined {
  if (typeof headerValue !== "string") return undefined;
  const trimmed = headerValue.trim();
  if (!trimmed) return undefined;

  if (/^\d+$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return Number.isSafeInteger(seconds) ? seconds : undefined;
  }

  let targetMs: number;
  if (IMF_FIXDATE_RE.test(trimmed) || RFC850_DATE_RE.test(trimmed)) {
    targetMs = Date.parse(trimmed);
  } else if (ASCTIME_DATE_RE.test(trimmed)) {
    targetMs = Date.parse(`${trimmed} GMT`);
  } else {
    return undefined;
  }

  if (!Number.isFinite(targetMs)) return undefined;
  const diffMs = targetMs - nowMs;
  return diffMs <= 0 ? 0 : Math.ceil(diffMs / 1000);
}

/**
 * Thrown when the backend responds with a non-OK status.
 * Preserves the backend's error code, error message, requestId, and parsed
 * Retry-After delay (in seconds, from either header form) when present.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly backendError?: string;
  readonly requestId?: string;
  /** Seconds until a retry is allowed, from the Retry-After header (delay-seconds or HTTP-date). */
  readonly retryAfter?: number;

  constructor(
    message: string,
    options: {
      status: number;
      code?: string;
      error?: string;
      requestId?: string;
      retryAfter?: number;
    },
  ) {
    super(message);
    this.name = "ApiError";
    this.status = options.status;
    this.code = options.code;
    this.backendError = options.error;
    this.requestId = options.requestId;
    this.retryAfter = options.retryAfter;
  }

  get error(): string | undefined {
    return this.backendError;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

function readRetryAfterHeader(res: Response): string | null {
  if (typeof res.headers?.get !== "function") return null;
  return res.headers.get("Retry-After") ?? res.headers.get("retry-after");
}

async function createApiError(res: Response, fallbackPrefix: string): Promise<ApiError> {
  const retryAfter = parseRetryAfter(readRetryAfterHeader(res));
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    body = null;
  }

  const payload =
    typeof body === "object" && body !== null
      ? (body as Record<string, unknown>)
      : undefined;

  const code = typeof payload?.code === "string" ? payload.code : undefined;
  const backendError = typeof payload?.error === "string" ? payload.error : undefined;
  const requestId = typeof payload?.requestId === "string" ? payload.requestId : undefined;

  let message: string;
  if (res.status === 429) {
    message =
      retryAfter !== undefined && retryAfter > 0
        ? `Too many requests — please wait ${retryAfter}s before retrying.`
        : "Too many requests — please wait a moment before retrying.";
  } else {
    message = backendError || `${fallbackPrefix} (${res.status})`;
  }

  return new ApiError(message, {
    status: res.status,
    code,
    error: backendError,
    requestId,
    retryAfter,
  });
}

// Reads the response body as JSON. A body that is not JSON at all (an HTML
// error page from a proxy, an empty 200) is reported the same way a
// structurally wrong payload is, so callers only have one failure mode to
// handle for "the backend did not answer with what it promised".
async function readJson(res: Response, what: string): Promise<unknown> {
  try {
    return await res.json();
  } catch (error) {
    // Aborting mid-body rejects the `json()` read too; that is a cancellation,
    // not a malformed payload, so let it through unchanged.
    if (isAbortError(error)) throw error;
    throw new ApiResponseError(`Malformed API response: ${what} was not valid JSON.`);
  }
}

// Runs one backend read under both the caller's cancellation signal and the
// configured timeout.
//
// The two are merged into a single internal controller rather than handed to
// fetch separately, because a request has one signal: aborting either source
// aborts the request. They are kept distinguishable afterwards — a timeout
// becomes an ApiTimeoutError the user sees, a caller abort stays an AbortError
// the caller swallows — which is why this does not simply use
// `AbortSignal.timeout()`, whose rejection is indistinguishable from any other
// abort at the catch site. The whole exchange is covered, body decoding
// included, so a backend that sends headers promptly and then stalls mid-body
// still times out.
async function request<T>(
  url: URL,
  what: string,
  options: RequestOptions,
  handle: (res: Response) => Promise<T>,
): Promise<T> {
  const callerSignal = options.signal;
  // Every request is bounded by the timeout, including those that carry a
  // caller signal: the caller's abort is forwarded into the internal
  // controller below rather than handed to fetch on its own, so passing a
  // signal never opts a request out of `config.apiTimeoutMs`.
  const timeoutMs = options.timeoutMs ?? config.apiTimeoutMs;
  const controller = new AbortController();
  const forwardAbort = () => controller.abort();

  if (callerSignal) {
    if (callerSignal.aborted) controller.abort();
    else callerSignal.addEventListener("abort", forwardAbort);
  }

  let timedOut = false;
  const timer =
    timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, timeoutMs)
      : undefined;

  try {
    const res = await fetch(url, { cache: "no-store", signal: controller.signal });
    return await handle(res);
  } catch (error) {
    // Only the timer's own abort becomes a timeout; a caller abort that landed
    // in the same tick is still the caller's cancellation.
    if (timedOut && isAbortError(error)) throw new ApiTimeoutError(timeoutMs, what);
    throw error;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    callerSignal?.removeEventListener("abort", forwardAbort);
  }
}

// Treat the configured pathname as a directory, with or without a trailing slash.
function apiEndpoint(path: string): URL {
  const base = new URL(config.apiUrl);
  base.pathname = base.pathname.replace(/\/+$/, "") + "/";
  return new URL(path, base);
}

// Fetches a page of streams from the backend, optionally filtered by party. The
// whole envelope is returned rather than just the rows so callers can page
// through a result set larger than the backend's default limit. Results are not
// cached so the list reflects the latest indexed state. The payload is checked
// against the documented shape before it is handed back (see lib/api-schema.ts).
//
// This is the authoritative read that feeds the local balance interpolation
// described at the top of this module: the results are the ledger's view, and
// anything derived from them between calls is an estimate.
export async function listStreams(
  params: ListStreamsParams = {},
  options: RequestOptions = {},
): Promise<StreamListResponse> {
  if (config.mockApi) return mockListStreams(params);

  const url = apiEndpoint("streams");
  if (params.sender) url.searchParams.set("sender", params.sender);
  if (params.recipient) url.searchParams.set("recipient", params.recipient);
  if (params.limit !== undefined) url.searchParams.set("limit", String(params.limit));
  if (params.offset !== undefined) url.searchParams.set("offset", String(params.offset));
  if (params.cursor !== undefined) url.searchParams.set("cursor", params.cursor);
  if (params.ids && params.ids.length > 0) url.searchParams.set("ids", params.ids.join(","));
  if (params.reference) url.searchParams.set("reference", params.reference);
  if (params.status) url.searchParams.set("status", params.status);
  if (params.token) url.searchParams.set("token", params.token);
  if (params.includeTotal !== undefined) {
    url.searchParams.set("includeTotal", String(params.includeTotal));
  }

  return request(url, "the stream list", options, async (res) => {
    if (!res.ok) {
      throw await createApiError(res, "Failed to load streams");
    }
    const json = await readJson(res, "the stream list");
    try {
      return parseStreamListResponse(json);
    } catch (err) {
      if (err instanceof ApiResponseError) {
        console.error(err);
        const reqId =
          res.headers.get("x-request-id") ||
          (typeof json === "object" && json !== null && typeof (json as { requestId?: unknown }).requestId === "string"
            ? (json as { requestId: string }).requestId
            : undefined);
        throw new ApiError("Failed to parse streams from server. Please try again later.", {
          status: res.status,
          requestId: reqId,
        });
      }
      throw err;
    }
  });
}

// Fetches a single stream by id, or null if it does not exist.
//
// This is the authoritative snapshot used to seed and resync the locally
// interpolated balance. The ledger clock carried in the response is the
// source of truth; the client never invents a balance that disagrees with it
// once a fresh response arrives.
export async function getStream(
  id: string,
  options: RequestOptions = {},
): Promise<StreamView | null> {
  if (!isValidStreamId(id)) return null;
  if (config.mockApi) return mockGetStream(id);

  const url = apiEndpoint(`streams/${id}`);

  return request(url, `stream ${id}`, options, async (res) => {
    if (res.status === 404) return null;
    if (!res.ok) {
      throw await createApiError(res, `Failed to load stream ${id}`);
    }
    return parseStreamView(await readJson(res, `stream ${id}`));
  });
}

// Fetches the indexed event history for a single stream in ascending chain
// order (GET /streams/:id/events).
export async function getStreamEvents(
  id: string,
  options: RequestOptions = {},
): Promise<StreamEvent[]> {
  if (!isValidStreamId(id)) return [];
  if (config.mockApi) return mockGetStreamEvents(id);

  const url = apiEndpoint(`streams/${id}/events`);

  return request(url, `events for stream ${id}`, options, async (res) => {
    if (res.status === 404) return [];
    if (!res.ok) {
      throw await createApiError(res, `Failed to load events for stream ${id}`);
    }
    return parseStreamEvents(await readJson(res, `events for stream ${id}`));
  });
}

// Fetches incoming and outgoing stream counts and amount totals for one address
// (GET /accounts/:address/summary). Unlike summing the loaded pages, these
// cover every stream the account has. The payload is validated before it is
// returned (see lib/api-schema.ts).
export async function getAccountSummary(
  address: string,
  options: RequestOptions = {},
): Promise<AccountSummary> {
  if (config.mockApi) return mockGetAccountSummary(address);

  const url = apiEndpoint(`accounts/${encodeURIComponent(address)}/summary`);

  return request(url, "the account summary", options, async (res) => {
    if (!res.ok) {
      throw await createApiError(res, "Failed to load account summary");
    }
    return parseAccountSummary(await readJson(res, "the account summary"));
  });
}

// A health probe that has not answered in this long counts as unreachable.
// Shorter than the app-wide read timeout: /health does no database work, so a
// slow answer is itself the signal, and the probe should not linger.
const HEALTH_CHECK_TIMEOUT_MS = 5_000;

// Liveness probe for the backend (GET /health). Resolves true on a 2xx and false
// for anything else the backend or network can do wrong — a non-2xx status, a
// refused connection, a timeout — because the caller only wants "reachable or
// not". A caller-driven abort is the one exception and still rejects, so a
// cancelled probe is never mistaken for an outage.
export async function checkApiHealth(options: RequestOptions = {}): Promise<boolean> {
  const url = apiEndpoint("health");
  try {
    return await request(
      url,
      "the API health check",
      { timeoutMs: HEALTH_CHECK_TIMEOUT_MS, ...options },
      async (res) => res.ok,
    );
  } catch (error) {
    if (isAbortError(error)) throw error;
    return false;
  }
}

// How many ledgers the backend's indexer is behind the chain (GET /status), or
// null when that is not known: the request failed, the body was not what the
// endpoint documents, or the indexer has not completed its first poll. The
// figure is advisory, so every failure collapses to "unknown" instead of an
// error; only a caller-driven abort still rejects.
export async function getIndexerLag(options: RequestOptions = {}): Promise<number | null> {
  const url = apiEndpoint("status");
  try {
    return await request(url, "the indexer status", options, async (res) => {
      if (!res.ok) return null;
      const body = await readJson(res, "the indexer status");
      const lag = (body as { lagLedgers?: unknown } | null)?.lagLedgers;
      return typeof lag === "number" && Number.isInteger(lag) && lag >= 0 ? lag : null;
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    return null;
  }
}

// Real backend client, typed against the shared contract so a signature drift
// against the mock in `lib/mock-api.ts` fails the typecheck.
export const apiClient: StreamApiClient = {
  listStreams,
  getStream,
  getStreamEvents,
  getAccountSummary,
};
