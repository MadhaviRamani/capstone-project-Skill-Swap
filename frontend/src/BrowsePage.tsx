import { useState, type FormEvent } from "react";
import useSWR from "swr";

import { fetcher, getErrorMessage, usersKey, type Profile } from "./api";
import UserPage from "./UserPage";

/**
 * Other users and their skills, with a search by offered skill. Clicking a card opens that user's
 * profile here, so the search is still there after going back.
 */
export default function BrowsePage() {
  const [query, setQuery] = useState("");
  const [skill, setSkill] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const { data, error, isLoading } = useSWR<Profile[]>(
    usersKey(skill),
    fetcher
  );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSkill(query.trim());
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
        <button type="submit">Search</button>
      </form>

      {isLoading && <p>Loading users…</p>}
      {error && <p role="alert">❌ {getErrorMessage(error)}</p>}
      {data?.length === 0 && (
        <p>{skill ? `No one offers "${skill}" yet.` : "No users found."}</p>
      )}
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
      <p>
        <strong>Offers:</strong> {user.offered.join(", ") || "—"}
      </p>
      <p>
        <strong>Wants:</strong> {user.wanted.join(", ") || "—"}
      </p>
    </li>
  );
}
