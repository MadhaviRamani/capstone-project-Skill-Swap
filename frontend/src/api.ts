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
    // "include" sends the session cookie, also when the API runs on another origin.
    return await fetch(`${API_URL}${path}`, {
      credentials: "include",
      ...init,
    });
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

/** The logged-in user, from GET /api/me. */
export type User = {
  id: string;
  name: string;
  email: string;
  image: string | null;
};

/** Fetcher for `useSWR("/me", getMe)`: the logged-in user, or null when nobody is logged in (401). */
export async function getMe(): Promise<User | null> {
  const response = await request("/me");
  if (response.status === 401) {
    return null;
  }
  if (!response.ok) {
    return throwApiError(response);
  }
  return response.json() as Promise<User>;
}

/** Sends JSON to the API (POST by default) and throws the API's error message when it fails. */
async function postJson(
  path: string,
  body: object,
  method: "POST" | "PUT" = "POST"
): Promise<Response> {
  const response = await request(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    return throwApiError(response);
  }
  return response;
}

/** The only place `logIn` may send the browser to. */
const GITHUB_LOGIN_URL = "https://github.com/login/oauth/authorize";

/**
 * Starts the GitHub login. Returns the GitHub URL the browser must go to.
 * Never redirects to a URL we did not expect (open redirect): only the query of the
 * API's answer is kept, the address itself is always GitHub's login page.
 */
export async function logIn(): Promise<string> {
  const response = await postJson("/auth/sign-in/social", {
    provider: "github",
    // Where GitHub sends the user back after logging in.
    callbackURL: window.location.href,
  });
  const body = (await response.json()) as { url?: unknown };
  const target = typeof body.url === "string" ? URL.parse(body.url) : null;
  if (!target || target.origin + target.pathname !== GITHUB_LOGIN_URL) {
    throw new Error("Unexpected login URL");
  }
  const query = new URLSearchParams(target.search);
  return `${GITHUB_LOGIN_URL}?${query.toString()}`;
}

/** Ends the session. */
export async function logOut(): Promise<void> {
  await postJson("/auth/sign-out", {});
}

/** How someone can swap: online (video call), in person, or both. */
export type MeetingMode = "online" | "in-person" | "both";

/** My profile, from GET /api/profile/me. */
export type Profile = {
  id: string;
  name: string;
  bio: string;
  location: string;
  /** Skills I can teach. */
  offered: string[];
  /** Skills I want to learn. */
  wanted: string[];
  meetingMode: MeetingMode;
};

/** The fields PUT /api/profile/me saves. */
export type ProfileInput = Pick<
  Profile,
  "name" | "bio" | "location" | "meetingMode"
>;

/** SWR key for my profile. */
export const PROFILE_KEY = "/profile/me";

/** Saves my profile and returns it as the API stored it. */
export async function saveProfile(input: ProfileInput): Promise<Profile> {
  const response = await postJson(PROFILE_KEY, input, "PUT");
  return response.json() as Promise<Profile>;
}

/** The two skill lists of a profile. */
export type SkillList = "offered" | "wanted";

/** Adds a skill to one of my lists and returns my updated profile. */
export async function addSkill(
  list: SkillList,
  name: string
): Promise<Profile> {
  const response = await postJson(`${PROFILE_KEY}/skills/${list}`, { name });
  return response.json() as Promise<Profile>;
}

/** Removes a skill from one of my lists and returns my updated profile. */
export async function removeSkill(
  list: SkillList,
  name: string
): Promise<Profile> {
  const response = await request(
    `${PROFILE_KEY}/skills/${list}/${encodeURIComponent(name)}`,
    { method: "DELETE" }
  );
  if (!response.ok) {
    return throwApiError(response);
  }
  return response.json() as Promise<Profile>;
}

/** What Browse can filter by: everyone (""), or who can meet online or in person. */
export type ModeFilter = "" | Exclude<MeetingMode, "both">;

/**
 * SWR key for the user list (GET /api/users, a list of `Profile`): all users, or only those who
 * offer `skill` and/or can meet the `mode` way.
 */
export function usersKey(skill: string, mode: ModeFilter = ""): string {
  const params = new URLSearchParams();
  const search = skill.trim();
  if (search !== "") {
    params.set("skill", search);
  }
  if (mode !== "") {
    params.set("mode", mode);
  }
  const query = params.toString();
  return query === "" ? "/users" : `/users?${query}`;
}

/** SWR key for one user's profile (GET /api/users/:id, a `Profile`). */
export function userKey(id: string): string {
  return `/users/${encodeURIComponent(id)}`;
}

/** What POST /api/swaps needs: "I teach you `offeredSkill`, you teach me `wantedSkill`". */
export type SwapInput = {
  /** The receiver's profile id. */
  to: string;
  offeredSkill: string;
  wantedSkill: string;
  message: string;
};

/** How a session takes place: a video call or in person. */
export type SessionType = "online" | "in-person";

/** A session of an accepted swap: one person proposes it, the other confirms or declines it. */
export type Session = {
  id: string;
  /** Profile id of the person who proposed it. */
  proposedBy: string;
  /** ISO date and time. */
  startsAt: string;
  type: SessionType;
  /** Meeting link of an online session, "" otherwise. */
  link: string;
  /** Place of an in-person session, "" otherwise. */
  place: string;
  status: "proposed" | "confirmed" | "declined";
};

/** What POST /api/swaps/:id/sessions needs. */
export type SessionInput = {
  /** ISO date and time. */
  startsAt: string;
  type: SessionType;
  link: string;
  place: string;
};

/** A swap request as the API sends it. */
export type Swap = Omit<SwapInput, "to"> & {
  id: string;
  /** Profile ids of the sender and the receiver. */
  from: string;
  to: string;
  status: "pending" | "accepted" | "declined";
  createdAt: string;
  sessions: Session[];
};

/** Sends a swap request and returns it as the API stored it. */
export async function sendSwapRequest(input: SwapInput): Promise<Swap> {
  const response = await postJson("/swaps", input);
  return response.json() as Promise<Swap>;
}

/** A swap in GET /api/swaps: the swap plus both names and whether I sent or received it. */
export type SwapListItem = Swap & {
  fromName: string;
  toName: string;
  direction: "sent" | "received";
};

/** SWR key for my swaps. */
export const SWAPS_KEY = "/swaps";

/** Accepts or declines a request I received and returns the updated swap. */
export async function answerSwap(
  id: string,
  status: "accepted" | "declined"
): Promise<SwapListItem> {
  const response = await postJson(
    `${SWAPS_KEY}/${encodeURIComponent(id)}`,
    { status },
    "PUT"
  );
  return response.json() as Promise<SwapListItem>;
}

/** Proposes a session for an accepted swap and returns the updated swap. */
export async function bookSession(
  swapId: string,
  input: SessionInput
): Promise<SwapListItem> {
  const response = await postJson(
    `${SWAPS_KEY}/${encodeURIComponent(swapId)}/sessions`,
    input
  );
  return response.json() as Promise<SwapListItem>;
}

/** Confirms or declines a session the other person proposed and returns the updated swap. */
export async function answerSession(
  swapId: string,
  sessionId: string,
  status: "confirmed" | "declined"
): Promise<SwapListItem> {
  const response = await postJson(
    `${SWAPS_KEY}/${encodeURIComponent(swapId)}/sessions/${encodeURIComponent(sessionId)}`,
    { status },
    "PUT"
  );
  return response.json() as Promise<SwapListItem>;
}

/** One accepted swap with a partner, from my point of view. */
export type PartnerSwap = { id: string; theyTeach: string; iTeach: string };

/** A swap partner in GET /api/partners: someone I share an accepted swap with. */
export type Partner = {
  id: string;
  name: string;
  location: string;
  swaps: PartnerSwap[];
};

/** SWR key for my swap partners. */
export const PARTNERS_KEY = "/partners";
