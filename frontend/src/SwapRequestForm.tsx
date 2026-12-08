import { useState, type FormEvent } from "react";

import { getErrorMessage, sendSwapRequest, type Profile } from "./api";

type SwapRequestFormProps = {
  /** The user I send the request to. */
  receiver: Profile;
  /** My offered skills: what I can teach in return. */
  myOffered: string[];
  onSent: () => void;
  onCancel: () => void;
};

/** The form behind "Request swap": choose what I teach and what I want to learn, add a message. */
export default function SwapRequestForm({
  receiver,
  myOffered,
  onSent,
  onCancel,
}: Readonly<SwapRequestFormProps>) {
  const [offeredSkill, setOfferedSkill] = useState(myOffered[0] ?? "");
  const [wantedSkill, setWantedSkill] = useState(receiver.offered[0] ?? "");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cancelButton = (
    <button type="button" onClick={onCancel}>
      Cancel
    </button>
  );

  if (myOffered.length === 0) {
    return (
      <div className="swap-form">
        <p>Add a skill you offer on My profile first.</p>
        {cancelButton}
      </div>
    );
  }
  if (receiver.offered.length === 0) {
    return (
      <div className="swap-form">
        <p>{receiver.name} offers no skills yet.</p>
        {cancelButton}
      </div>
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setError(null);
    try {
      await sendSwapRequest({
        to: receiver.id,
        offeredSkill,
        wantedSkill,
        message,
      });
      onSent();
    } catch (err) {
      setError(getErrorMessage(err));
      setSending(false);
    }
  }

  return (
    <form
      className="swap-form"
      aria-label={`Swap request to ${receiver.name}`}
      onSubmit={handleSubmit}
    >
      <label>
        I teach
        <select
          value={offeredSkill}
          onChange={(event) => setOfferedSkill(event.target.value)}
        >
          {myOffered.map((skill) => (
            <option key={skill}>{skill}</option>
          ))}
        </select>
      </label>
      <label>
        I want to learn
        <select
          value={wantedSkill}
          onChange={(event) => setWantedSkill(event.target.value)}
        >
          {receiver.offered.map((skill) => (
            <option key={skill}>{skill}</option>
          ))}
        </select>
      </label>
      <label>
        Message (optional)
        <textarea
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          maxLength={500}
          rows={3}
        />
      </label>
      <div className="swap-form-buttons">
        <button type="submit" disabled={sending}>
          {sending ? "Sending…" : "Send request"}
        </button>
        {cancelButton}
      </div>
      {error && <p role="alert">❌ {error}</p>}
    </form>
  );
}
