import { useState } from "react";
import useSWR from "swr";

import {
  answerSwap,
  fetcher,
  getErrorMessage,
  SWAPS_KEY,
  type SwapListItem,
} from "./api";
import SwapSessions from "./SwapSessions";

type Answer = "accepted" | "declined";

const STATUS_LABELS: Record<SwapListItem["status"], string> = {
  pending: "⏳ Pending",
  accepted: "✅ Accepted",
  declined: "❌ Declined",
};

/**
 * My swaps in three sections. Each swap is in exactly one: accepted swaps
 * (sent or received) under "Accepted", the rest under "Received" or "Sent".
 */
export default function SwapsPage() {
  const { data, error, isLoading, mutate } = useSWR<SwapListItem[]>(
    SWAPS_KEY,
    fetcher
  );

  /** Puts a swap the API answered into the list, without loading the list again. */
  async function replaceSwap(updated: SwapListItem) {
    await mutate(
      (current) =>
        current?.map((swap) => (swap.id === updated.id ? updated : swap)),
      { revalidate: false }
    );
  }

  async function handleAnswer(id: string, status: Answer) {
    await replaceSwap(await answerSwap(id, status));
  }

  const open = data?.filter((swap) => swap.status !== "accepted");

  return (
    <section className="swaps">
      <h2>My swaps</h2>
      {isLoading && <p>Loading swaps…</p>}
      {error && <p role="alert">❌ {getErrorMessage(error)}</p>}
      {data && open && (
        <>
          <SwapSection
            title="Received"
            empty="No requests received yet."
            swaps={open.filter((swap) => swap.direction === "received")}
            onAnswer={handleAnswer}
            onUpdate={replaceSwap}
          />
          <SwapSection
            title="Sent"
            empty="No requests sent yet."
            swaps={open.filter((swap) => swap.direction === "sent")}
            onAnswer={handleAnswer}
            onUpdate={replaceSwap}
          />
          <SwapSection
            title="Accepted"
            empty="No accepted swaps yet."
            swaps={data.filter((swap) => swap.status === "accepted")}
            onAnswer={handleAnswer}
            onUpdate={replaceSwap}
          />
        </>
      )}
    </section>
  );
}

type SwapSectionProps = {
  title: string;
  empty: string;
  swaps: SwapListItem[];
  onAnswer: (id: string, status: Answer) => Promise<void>;
  onUpdate: (updated: SwapListItem) => Promise<void>;
};

/** One section of the page: a heading and its swaps, or a message when it has none. */
function SwapSection({
  title,
  empty,
  swaps,
  onAnswer,
  onUpdate,
}: Readonly<SwapSectionProps>) {
  return (
    <section aria-label={title}>
      <h3>{title}</h3>
      {swaps.length === 0 ? (
        <p>{empty}</p>
      ) : (
        <ul className="swap-list">
          {swaps.map((swap) => (
            <SwapItem
              key={swap.id}
              swap={swap}
              onAnswer={onAnswer}
              onUpdate={onUpdate}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

type SwapItemProps = {
  swap: SwapListItem;
  onAnswer: (id: string, status: Answer) => Promise<void>;
  onUpdate: (updated: SwapListItem) => Promise<void>;
};

/**
 * One swap from my point of view: the other person, what they teach me, what
 * I teach them, the message and the status. A pending request I received
 * also gets Accept and Decline, an accepted swap its sessions.
 */
function SwapItem({ swap, onAnswer, onUpdate }: Readonly<SwapItemProps>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const received = swap.direction === "received";
  const other = received ? swap.fromName : swap.toName;
  const theyTeach = received ? swap.offeredSkill : swap.wantedSkill;
  const iTeach = received ? swap.wantedSkill : swap.offeredSkill;

  async function answer(status: Answer) {
    setBusy(true);
    setError(null);
    try {
      await onAnswer(swap.id, status);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="swap-item">
      <p>
        <strong>{other}</strong> teaches you <strong>{theyTeach}</strong>, you
        teach <strong>{iTeach}</strong>
      </p>
      <p className="swap-direction">
        {received ? "From" : "To"} {other}
      </p>
      {swap.message && <p className="swap-message">“{swap.message}”</p>}
      <p className="swap-status">{STATUS_LABELS[swap.status]}</p>
      {received && swap.status === "pending" && (
        <div className="swap-buttons">
          <button
            type="button"
            disabled={busy}
            onClick={() => void answer("accepted")}
          >
            Accept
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
      {swap.status === "accepted" && (
        <SwapSessions swap={swap} onUpdate={onUpdate} />
      )}
    </li>
  );
}
