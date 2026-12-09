import { useState } from "react";
import useSWR from "swr";

import {
  answerSwap,
  fetcher,
  getErrorMessage,
  SWAPS_KEY,
  type SwapListItem,
} from "./api";

const STATUS_LABELS: Record<SwapListItem["status"], string> = {
  pending: "⏳ Pending",
  accepted: "✅ Accepted",
  declined: "❌ Declined",
};

/** My swaps. For now: the requests I received, with Accept and Decline for pending ones. */
export default function SwapsPage() {
  const { data, error, isLoading, mutate } = useSWR<SwapListItem[]>(
    SWAPS_KEY,
    fetcher
  );
  const received = data?.filter((swap) => swap.direction === "received");

  async function handleAnswer(id: string, status: "accepted" | "declined") {
    const updated = await answerSwap(id, status);
    await mutate(
      (current) =>
        current?.map((swap) => (swap.id === updated.id ? updated : swap)),
      { revalidate: false }
    );
  }

  return (
    <section className="swaps">
      <h2>My swaps</h2>
      {isLoading && <p>Loading swaps…</p>}
      {error && <p role="alert">❌ {getErrorMessage(error)}</p>}
      {received && (
        <section aria-label="Received">
          <h3>Received</h3>
          {received.length === 0 ? (
            <p>No requests received yet.</p>
          ) : (
            <ul className="swap-list">
              {received.map((swap) => (
                <ReceivedSwap
                  key={swap.id}
                  swap={swap}
                  onAnswer={handleAnswer}
                />
              ))}
            </ul>
          )}
        </section>
      )}
    </section>
  );
}

type ReceivedSwapProps = {
  swap: SwapListItem;
  onAnswer: (id: string, status: "accepted" | "declined") => Promise<void>;
};

/** One request I received: who, which skills, the message, the status and, while pending, the buttons. */
function ReceivedSwap({ swap, onAnswer }: Readonly<ReceivedSwapProps>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function answer(status: "accepted" | "declined") {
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
        <strong>{swap.fromName}</strong> teaches you{" "}
        <strong>{swap.offeredSkill}</strong>, you teach{" "}
        <strong>{swap.wantedSkill}</strong>
      </p>
      {swap.message && <p className="swap-message">“{swap.message}”</p>}
      <p className="swap-status">{STATUS_LABELS[swap.status]}</p>
      {swap.status === "pending" && (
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
    </li>
  );
}
