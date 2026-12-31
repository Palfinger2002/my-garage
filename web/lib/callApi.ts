// Sends one request to the API. It gets the address and the key as arguments and reads no
// environment variables: only api.ts does that. This way node:test can run it.

export interface ApiConfig {
  url: string;
  key: string;
}

// The API answered with an error status. The message is its { error } text.
export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

// The API is asleep, starting or stopped: no connection, no answer in time, or an answer that is not
// from the API itself. The reason is in the server log.
// The text is for a change that was already sent: nobody knows if the API got it.
export class ApiUnavailableError extends Error {
  constructor() {
    super('The demo is not answering. Check if the change was saved before you try again.');
  }
}

// What the hosting answers while the API is not up. The API itself sends 503 only from /health.
const UNAVAILABLE_STATUSES = [502, 503, 504];

function unavailable(url: string, reason: unknown): ApiUnavailableError {
  console.error(`The API does not answer at ${url}:`, reason);
  return new ApiUnavailableError();
}

function hasErrorMessage(body: unknown): body is { error: string } {
  return typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string';
}

// Sends JSON and returns the parsed JSON. On an error status it throws an ApiError whose message
// is the API's { error } text, so components can show err.message as it is.
// timeoutMs: how long to wait for the whole answer. Without it there is no limit.
export async function callApi<T>(
  api: ApiConfig,
  path: string,
  { timeoutMs, ...init }: { method?: string; body?: string; timeoutMs?: number } = {},
): Promise<T> {
  const url = `${api.url}${path}`;
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      cache: 'no-store', // always fresh data
      headers: { 'Content-Type': 'application/json', 'X-API-Key': api.key },
      signal: timeoutMs === undefined ? undefined : AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    throw unavailable(url, err);
  }

  if (UNAVAILABLE_STATUSES.includes(res.status)) throw unavailable(url, `status ${res.status}`);

  if (res.status === 204) return undefined as T;

  let body: unknown;
  try {
    body = await res.json();
  } catch (err) {
    // The API always sends JSON, so this is a loading page of the hosting or a broken connection.
    if (res.ok) throw unavailable(url, err);
    body = undefined;
  }

  if (!res.ok) {
    if (hasErrorMessage(body)) throw new ApiError(body.error, res.status);
    throw new ApiError(`Request failed (${res.status})`, res.status);
  }
  return body as T;
}
