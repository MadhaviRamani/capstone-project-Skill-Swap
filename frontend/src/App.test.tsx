import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import App from "./App";

test("shows the heading Skill Swap", () => {
  // No backend in tests: answer the health check with a fake response.
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json({ status: "ok" }))
  );

  render(<App />);

  expect(
    screen.getByRole("heading", { name: "Skill Swap" })
  ).toBeInTheDocument();
});
