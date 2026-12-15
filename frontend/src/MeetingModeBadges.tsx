import type { MeetingMode } from "./api";

/** How someone can swap, as badges: 💻 Online and/or 🤝 In person. */
export default function MeetingModeBadges({
  mode,
}: Readonly<{ mode: MeetingMode }>) {
  return (
    <p className="meeting-modes" aria-label="Meets">
      {mode !== "in-person" && <span className="badge">💻 Online</span>}
      {mode !== "online" && <span className="badge">🤝 In person</span>}
    </p>
  );
}
