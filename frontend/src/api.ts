// All functions that talk to the API live here, so that components never call `fetch` themselves.

// In development, Vite forwards /api to the backend (see vite.config.ts).
// In production, VITE_API_URL is the backend URL ending in /api.
export const API_URL: string = import.meta.env.VITE_API_URL ?? "/api";

/**
 * Calls the API. When the backend is down, `fetch` throws a TypeError like "Failed to fetch":
 * turn it into a message the user understands.
 */
async function request(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(`${API_URL}${path}`, init);
  } catch {
    throw new Error("Cannot reach the server. Is the backend running?");
  }
}

/** Throws an Error with the API's `{ "error": "..." }` message. */
async function throwApiError(response: Response): Promise<never> {
  const fallback = `Request failed with status ${response.status}`;
  let message = fallback;
  try {
    const body = (await response.json()) as { error?: string };
    message = body.error ?? fallback;
  } catch {
    // The body is not JSON: keep the fallback message.
  }
  throw new Error(message);
}

/** Turns anything a failed call threw into a message for the UI. */
export function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong";
}

/** Fetcher for `useSWR`: the key is the path after /api, e.g. "/health". */
export async function fetcher<T>(path: string): Promise<T> {
  const response = await request(path);
  if (!response.ok) {
    return throwApiError(response);
  }
  return response.json() as Promise<T>;
}
