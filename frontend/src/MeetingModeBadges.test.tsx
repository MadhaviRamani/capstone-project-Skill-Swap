import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import MeetingModeBadges from "./MeetingModeBadges";

test.each([
  ["online", ["💻 Online"]],
  ["in-person", ["🤝 In person"]],
  ["both", ["💻 Online", "🤝 In person"]],
] as const)("shows the badges for %s", (mode, badges) => {
  render(<MeetingModeBadges mode={mode} />);

  const shown = screen.getByLabelText("Meets").querySelectorAll(".badge");
  expect([...shown].map((badge) => badge.textContent)).toEqual(badges);
});
