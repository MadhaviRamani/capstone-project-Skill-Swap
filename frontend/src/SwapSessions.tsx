import { useState, type FormEvent } from "react";

import {
  answerSession,
  bookSession,
  getErrorMessage,
  type Session,
  type SessionInput,
  type SessionType,
  type SwapListItem,
} from "./api";

type SessionAnswer = "confirmed" | "declined";

const STATUS_LABELS: Record<Session["status"], string> = {
  proposed: "⏳ Proposed",
  confirmed: "✅ Confirmed",
  declined: "❌ Declined",
};

type SwapSessionsProps = {
  /** An accepted swap. */
  swap: SwapListItem;
  /** Puts the updated swap the API answered into the list. */
  onUpdate: (updated: SwapListItem) => Promise<void>;
};

/** The sessions of an accepted swap, and "Book a session" to propose a new one. */
export default function SwapSessions({
  swap,
  onUpdate,
}: Readonly<SwapSessionsProps>) {
  const [booking, setBooking] = useState(false);

  const sent = swap.direction === "sent";
  const myProfileId = sent ? swap.from : swap.to;
  const otherName = sent ? swap.toName : swap.fromName;

  async function handleAnswer(sessionId: string, status: SessionAnswer) {
    await onUpdate(await answerSession(swap.id, sessionId, status));
  }

  async function handleBook(input: SessionInput) {
    await onUpdate(await bookSession(swap.id, input));
    setBooking(false);
  }

  return (
    <div className="sessions">
      <h4>Sessions</h4>
      {swap.sessions.length === 0 ? (
        <p>No sessions booked yet.</p>
      ) : (
        <ul className="session-list" aria-label="Sessions">
          {swap.sessions.map((session) => (
            <SessionItem
              key={session.id}
              session={session}
              proposer={session.proposedBy === myProfileId ? "you" : otherName}
              canAnswer={
                session.status === "proposed" &&
                session.proposedBy !== myProfileId
              }
              onAnswer={handleAnswer}
            />
          ))}
        </ul>
      )}
      {booking ? (
        <BookSessionForm
          onBook={handleBook}
          onCancel={() => setBooking(false)}
        />
      ) : (
        <button type="button" onClick={() => setBooking(true)}>
          Book a session
        </button>
      )}
    </div>
  );
}

type SessionItemProps = {
  session: Session;
  /** "you" or the other person's name. */
  proposer: string;
  /** True when I may confirm or decline it: it is proposed, by the other person. */
  canAnswer: boolean;
  onAnswer: (sessionId: string, status: SessionAnswer) => Promise<void>;
};

/** One session: when, how and where, who proposed it, its status, and what I can do with it. */
function SessionItem({
  session,
  proposer,
  canAnswer,
  onAnswer,
}: Readonly<SessionItemProps>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function answer(status: SessionAnswer) {
    setBusy(true);
    setError(null);
    try {
      await onAnswer(session.id, status);
    } catch (err) {
      setError(getErrorMessage(err));
      setBusy(false);
    }
  }

  const when = new Date(session.startsAt).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });

  return (
    <li className="session-item">
      <p>
        <time dateTime={session.startsAt}>{when}</time> ·{" "}
        {session.type === "online" ? "💻 Online" : `📍 ${session.place}`}
      </p>
      <p className="session-meta">
        Proposed by {proposer} · {STATUS_LABELS[session.status]}
      </p>
      {session.status === "confirmed" && session.type === "online" && (
        <a href={session.link} target="_blank" rel="noopener noreferrer">
          Join meeting
        </a>
      )}
      {canAnswer && (
        <div className="swap-buttons">
          <button
            type="button"
            disabled={busy}
            onClick={() => void answer("confirmed")}
          >
            Confirm
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void answer("declined")}
          >
            Decline
          </button>
        </div>
      )}
      {error && <p role="alert">❌ {error}</p>}
    </li>
  );
}

type BookSessionFormProps = {
  onBook: (input: SessionInput) => Promise<void>;
  onCancel: () => void;
};

/** The form to propose a session: date and time, online or in person, and the link or place. */
function BookSessionForm({ onBook, onCancel }: Readonly<BookSessionFormProps>) {
  const [startsAt, setStartsAt] = useState("");
  const [type, setType] = useState<SessionType>("online");
  const [link, setLink] = useState("");
  const [place, setPlace] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // The input gives local time like "2027-01-10T18:00"; the API wants an ISO date.
    const start = new Date(startsAt);
    if (Number.isNaN(start.getTime())) {
      setError("Choose a date and time");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onBook({
        startsAt: start.toISOString(),
        type,
        link: type === "online" ? link : "",
        place: type === "in-person" ? place : "",
      });
    } catch (err) {
      setError(getErrorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form
      className="swap-form"
      aria-label="Book a session"
      onSubmit={(event) => void handleSubmit(event)}
    >
      <label>
        Date and time
        <input
          type="datetime-local"
          value={startsAt}
          onChange={(event) => setStartsAt(event.target.value)}
          required
        />
      </label>
      <fieldset className="session-type">
        <legend>How do you meet?</legend>
        <label>
          <input
            type="radio"
            name="session-type"
            checked={type === "online"}
            onChange={() => setType("online")}
          />
          Online
        </label>
        <label>
          <input
            type="radio"
            name="session-type"
            checked={type === "in-person"}
            onChange={() => setType("in-person")}
          />
          In person
        </label>
      </fieldset>
      {type === "online" ? (
        <label>
          Meeting link
          <input
            type="url"
            value={link}
            placeholder="https://meet.google.com/…"
            onChange={(event) => setLink(event.target.value)}
            required
          />
        </label>
      ) : (
        <label>
          Place
          <input
            type="text"
            value={place}
            maxLength={100}
            onChange={(event) => setPlace(event.target.value)}
            required
          />
        </label>
      )}
      <div className="swap-form-buttons">
        <button type="submit" disabled={busy}>
          Book session
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
      {error && <p role="alert">❌ {error}</p>}
    </form>
  );
}
