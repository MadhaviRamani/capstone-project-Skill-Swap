import { useState } from "react";
import useSWR from "swr";

import {
  fetcher,
  getErrorMessage,
  getMe,
  PROFILE_KEY,
  userKey,
  type Profile,
  type User,
} from "./api";
import MeetingModeBadges from "./MeetingModeBadges";
import SwapRequestForm from "./SwapRequestForm";

type UserPageProps = {
  /** The profile id, as GET /api/users lists it. */
  id: string;
  onBack: () => void;
};

/** Another user's profile: bio, location and skills, so I can decide whether to swap with them. */
export default function UserPage({ id, onBack }: Readonly<UserPageProps>) {
  const { data, error, isLoading } = useSWR<Profile>(userKey(id), fetcher);
  // A swap request needs a login and my offered skills: load my profile only when logged in.
  const { data: me } = useSWR<User | null>("/me", getMe);
  const { data: myProfile } = useSWR<Profile>(me ? PROFILE_KEY : null, fetcher);
  const [requesting, setRequesting] = useState(false);
  const [sent, setSent] = useState(false);
  const canRequest = Boolean(data && myProfile && myProfile.id !== data.id);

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
          <MeetingModeBadges mode={data.meetingMode} />
          <p className="user-bio">{data.bio || "No bio yet."}</p>
          <SkillSection title="Skills they offer" skills={data.offered} />
          <SkillSection title="Skills they want" skills={data.wanted} />
          {sent && <p role="status">✅ Request sent to {data.name}</p>}
          {canRequest && myProfile && requesting && (
            <SwapRequestForm
              receiver={data}
              myOffered={myProfile.offered}
              onSent={() => {
                setRequesting(false);
                setSent(true);
              }}
              onCancel={() => setRequesting(false)}
            />
          )}
          {canRequest && !requesting && (
            <button
              type="button"
              onClick={() => {
                setRequesting(true);
                setSent(false);
              }}
            >
              Request swap
            </button>
          )}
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
