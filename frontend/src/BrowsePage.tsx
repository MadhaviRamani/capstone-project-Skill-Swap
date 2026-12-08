import { useState, type FormEvent } from "react";
import useSWR from "swr";

import { fetcher, getErrorMessage, usersKey, type Profile } from "./api";

/** Other users and their skills, with a search by offered skill. */
export default function BrowsePage() {
  const [query, setQuery] = useState("");
  const [skill, setSkill] = useState("");
  const { data, error, isLoading } = useSWR<Profile[]>(
    usersKey(skill),
    fetcher
  );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSkill(query.trim());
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
            <UserCardItem key={user.id} user={user} />
          ))}
        </ul>
      )}
    </section>
  );
}

function UserCardItem({ user }: Readonly<{ user: Profile }>) {
  return (
    <li className="user-card">
      <h3>{user.name}</h3>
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
