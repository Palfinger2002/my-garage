// Sends one request to the API. It gets the address and the key as arguments and reads no
// environment variables: only api.ts does that. This way node:test can run it.

const CANT_REACH_API = "Can't reach the API. Is it running on port 3000?";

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

function hasErrorMessage(body: unknown): body is { error: string } {
  return typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string';
}

// Sends JSON and returns the parsed JSON. On an error status it throws an ApiError whose message
// is the API's { error } text, so components can show err.message as it is.
export async function callApi<T>(
  api: ApiConfig,
  path: string,
  init: { method?: string; body?: string } = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${api.url}${path}`, {
      ...init,
      cache: 'no-store', // always fresh data
      headers: { 'Content-Type': 'application/json', 'X-API-Key': api.key },
    });
  } catch {
    throw new Error(CANT_REACH_API);
  }

  if (res.status === 204) return undefined as T;

  let body: unknown;
  try {
    body = await res.json();
  } catch {
    body = undefined;
  }

  if (!res.ok) {
    if (hasErrorMessage(body)) throw new ApiError(body.error, res.status);
    throw new ApiError(`Request failed (${res.status})`, res.status);
  }
  return body as T;
}
