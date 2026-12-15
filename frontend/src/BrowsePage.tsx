import { useState, type FormEvent } from "react";
import useSWR from "swr";

import {
  fetcher,
  getErrorMessage,
  usersKey,
  type ModeFilter,
  type Profile,
} from "./api";
import MeetingModeBadges from "./MeetingModeBadges";
import UserPage from "./UserPage";

/** The choices of the "Meet" filter. */
const MODE_FILTERS: [ModeFilter, string][] = [
  ["", "Any"],
  ["online", "Online"],
  ["in-person", "In person"],
];

/** The message when the search finds no one, e.g. `No one offers "Guitar" online yet.` */
function emptyMessage(skill: string, mode: ModeFilter): string {
  if (!skill && !mode) {
    return "No users found.";
  }
  const what = skill ? `offers "${skill}"` : "meets";
  const how = { "": "", online: " online", "in-person": " in person" }[mode];
  return `No one ${what}${how} yet.`;
}

/**
 * Other users and their skills, with a search by offered skill and how they meet. Clicking a card opens that user's
 * profile here, so the search is still there after going back.
 */
export default function BrowsePage() {
  const [query, setQuery] = useState("");
  const [skill, setSkill] = useState("");
  // The "Meet" choice in the form, and the one the shown list was searched with.
  const [modeQuery, setModeQuery] = useState<ModeFilter>("");
  const [mode, setMode] = useState<ModeFilter>("");
  const [openId, setOpenId] = useState<string | null>(null);
  const { data, error, isLoading } = useSWR<Profile[]>(
    usersKey(skill, mode),
    fetcher
  );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSkill(query.trim());
    setMode(modeQuery);
  }

  if (openId) {
    return <UserPage id={openId} onBack={() => setOpenId(null)} />;
  }

  return (
    <section className="browse">
      <h2>Browse skills</h2>
      <form className="search" role="search" onSubmit={handleSubmit}>
        <label>
          Skill
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="e.g. Guitar"
          />
        </label>
        <label>
          Meet
          <select
            value={modeQuery}
            onChange={(event) => setModeQuery(event.target.value as ModeFilter)}
          >
            {MODE_FILTERS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit">Search</button>
      </form>

      {isLoading && <p>Loading users…</p>}
      {error && <p role="alert">❌ {getErrorMessage(error)}</p>}
      {data?.length === 0 && <p>{emptyMessage(skill, mode)}</p>}
      {data && data.length > 0 && (
        <ul className="user-cards">
          {data.map((user) => (
            <UserCardItem
              key={user.id}
              user={user}
              onOpen={() => setOpenId(user.id)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

type UserCardItemProps = { user: Profile; onOpen: () => void };

/** One card. The name is a button whose click area covers the whole card (see .user-card-open). */
function UserCardItem({ user, onOpen }: Readonly<UserCardItemProps>) {
  return (
    <li className="user-card">
      <h3>
        <button
          type="button"
          className="user-card-open"
          onClick={onOpen}
          aria-label={`Open ${user.name}'s profile`}
        >
          {user.name}
        </button>
      </h3>
      {user.location && <p className="user-location">{user.location}</p>}
      <MeetingModeBadges mode={user.meetingMode} />
      <p>
        <strong>Offers:</strong> {user.offered.join(", ") || "—"}
      </p>
      <p>
        <strong>Wants:</strong> {user.wanted.join(", ") || "—"}
      </p>
    </li>
  );
}
