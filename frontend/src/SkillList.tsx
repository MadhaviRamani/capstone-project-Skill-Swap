import { useState, type FormEvent } from "react";

import { getErrorMessage } from "./api";

type SkillListProps = {
  /** Heading of the list, e.g. "Skills I offer". */
  title: string;
  /** Label of the add field, e.g. "New skill I offer". */
  inputLabel: string;
  skills: string[];
  onAdd: (name: string) => Promise<void>;
  onRemove: (name: string) => Promise<void>;
};

/** One skill list of my profile: the skills, a Remove button for each, and a form to add one. */
export default function SkillList({
  title,
  inputLabel,
  skills,
  onAdd,
  onRemove,
}: Readonly<SkillListProps>) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Runs an add or remove and shows the API's error if it fails. Returns true on success. */
  async function run(action: () => Promise<void>): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      await action();
      return true;
    } catch (err) {
      setError(getErrorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (await run(() => onAdd(name))) {
      setName("");
    }
  }

  return (
    <section className="skill-list" aria-label={title}>
      <h3>{title}</h3>
      {skills.length === 0 ? (
        <p>No skills yet.</p>
      ) : (
        <ul>
          {skills.map((skill) => (
            <li key={skill}>
              <span>{skill}</span>
              <button
                type="button"
                onClick={() => void run(() => onRemove(skill))}
                disabled={busy}
                aria-label={`Remove ${skill}`}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={handleSubmit}>
        <label>
          {inputLabel}
          <input
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError(null);
            }}
            maxLength={50}
            required
          />
        </label>
        <button type="submit" disabled={busy}>
          Add
        </button>
      </form>
      {error && <p role="alert">❌ {error}</p>}
    </section>
  );
}
