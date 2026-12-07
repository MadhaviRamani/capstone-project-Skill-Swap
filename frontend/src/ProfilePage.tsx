import { useState, type FormEvent } from "react";
import useSWR from "swr";

import {
  fetcher,
  getErrorMessage,
  PROFILE_KEY,
  saveProfile,
  type Profile,
  type ProfileInput,
} from "./api";

/** My profile: loads it, then shows the form to edit it. */
export default function ProfilePage() {
  const { data, error, isLoading, mutate } = useSWR<Profile>(
    PROFILE_KEY,
    fetcher
  );

  async function handleSave(input: ProfileInput) {
    const saved = await saveProfile(input);
    await mutate(saved, { revalidate: false });
  }

  return (
    <section className="profile">
      <h2>My profile</h2>
      {isLoading && <p>Loading profile…</p>}
      {error && <p role="alert">❌ {getErrorMessage(error)}</p>}
      {data && <ProfileForm profile={data} onSave={handleSave} />}
    </section>
  );
}

type ProfileFormProps = {
  profile: Profile;
  onSave: (input: ProfileInput) => Promise<void>;
};

type SaveState =
  | { status: "idle" }
  | { status: "saving" }
  | { status: "saved" }
  | { status: "error"; message: string };

function ProfileForm({ profile, onSave }: Readonly<ProfileFormProps>) {
  const [input, setInput] = useState<ProfileInput>({
    name: profile.name,
    bio: profile.bio,
    location: profile.location,
  });
  const [save, setSave] = useState<SaveState>({ status: "idle" });

  function change(field: keyof ProfileInput, value: string) {
    setInput((current) => ({ ...current, [field]: value }));
    setSave({ status: "idle" });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSave({ status: "saving" });
    try {
      await onSave(input);
      setSave({ status: "saved" });
    } catch (err) {
      setSave({ status: "error", message: getErrorMessage(err) });
    }
  }

  return (
    <form className="profile-form" onSubmit={handleSubmit}>
      <label>
        Name
        <input
          value={input.name}
          onChange={(event) => change("name", event.target.value)}
          maxLength={100}
          required
        />
      </label>
      <label>
        Bio
        <textarea
          value={input.bio}
          onChange={(event) => change("bio", event.target.value)}
          maxLength={500}
          rows={4}
        />
      </label>
      <label>
        Location
        <input
          value={input.location}
          onChange={(event) => change("location", event.target.value)}
          maxLength={100}
        />
      </label>
      <button type="submit" disabled={save.status === "saving"}>
        {save.status === "saving" ? "Saving…" : "Save"}
      </button>
      {save.status === "saved" && <p role="status">✅ Saved</p>}
      {save.status === "error" && <p role="alert">❌ {save.message}</p>}
    </form>
  );
}
