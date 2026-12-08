import useSWR from "swr";

import { fetcher, getErrorMessage, userKey, type Profile } from "./api";

type UserPageProps = {
  /** The profile id, as GET /api/users lists it. */
  id: string;
  onBack: () => void;
};

/** Another user's profile: bio, location and skills, so I can decide whether to swap with them. */
export default function UserPage({ id, onBack }: Readonly<UserPageProps>) {
  const { data, error, isLoading } = useSWR<Profile>(userKey(id), fetcher);

  return (
    <article className="user-page">
      <button type="button" onClick={onBack}>
        ← Back to list
      </button>
      {isLoading && <p>Loading profile…</p>}
      {error && <p role="alert">❌ {getErrorMessage(error)}</p>}
      {data && (
        <>
          <h2>{data.name}</h2>
          {data.location && <p className="user-location">{data.location}</p>}
          <p className="user-bio">{data.bio || "No bio yet."}</p>
          <SkillSection title="Skills they offer" skills={data.offered} />
          <SkillSection title="Skills they want" skills={data.wanted} />
        </>
      )}
    </article>
  );
}

function SkillSection({
  title,
  skills,
}: Readonly<{ title: string; skills: string[] }>) {
  return (
    <section aria-label={title}>
      <h3>{title}</h3>
      {skills.length === 0 ? (
        <p>None yet.</p>
      ) : (
        <ul>
          {skills.map((skill) => (
            <li key={skill}>{skill}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
