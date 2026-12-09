import { fireEvent, render, screen } from "@testing-library/react";
import { SWRConfig } from "swr";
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

/** Answers fetch by path; logged in as Ada unless `user` is null. */
function stubApi(user: object | null) {
  const routes: Record<string, () => Response> = {
    "/api/health": () => Response.json({ status: "ok" }),
    "/api/me": () =>
      user
        ? Response.json(user)
        : Response.json({ error: "Not logged in" }, { status: 401 }),
    "/api/profile/me": () =>
      Response.json({
        id: "p1",
        name: "Ada",
        bio: "",
        location: "",
        offered: [],
        wanted: [],
      }),
    "/api/swaps": () => Response.json([]),
    "/api/users": () =>
      Response.json([
        {
          id: "p2",
          name: "Bob",
          bio: "",
          location: "",
          offered: ["Guitar"],
          wanted: [],
        },
      ]),
  };
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) => Promise.resolve(routes[url]()))
  );
}

function renderApp() {
  return render(
    <SWRConfig value={{ provider: () => new Map() }}>
      <App />
    </SWRConfig>
  );
}

test("a logged-in user can open My profile and go back Home", async () => {
  stubApi({ id: "u1", name: "Ada", email: "ada@example.com", image: null });
  renderApp();

  fireEvent.click(await screen.findByRole("button", { name: "My profile" }));

  expect(
    screen.getByRole("heading", { name: "My profile" })
  ).toBeInTheDocument();
  expect(await screen.findByLabelText("Name")).toHaveValue("Ada");

  fireEvent.click(screen.getByRole("button", { name: "Home" }));

  expect(
    screen.getByRole("heading", { name: "Skill Swap" })
  ).toBeInTheDocument();
});

test("shows no My profile button when not logged in", async () => {
  stubApi(null);
  renderApp();

  expect(
    await screen.findByRole("button", { name: "Log in" })
  ).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "My profile" })).toBeNull();
});

test("anyone can open Browse and see the users", async () => {
  stubApi(null);
  renderApp();

  fireEvent.click(screen.getByRole("button", { name: "Browse" }));

  expect(
    screen.getByRole("heading", { name: "Browse skills" })
  ).toBeInTheDocument();
  expect(await screen.findByText("Bob")).toBeInTheDocument();
});

test("a logged-in user can open My swaps", async () => {
  stubApi({ id: "u1", name: "Ada", email: "ada@example.com", image: null });
  renderApp();

  fireEvent.click(await screen.findByRole("button", { name: "My swaps" }));

  expect(screen.getByRole("heading", { name: "My swaps" })).toBeInTheDocument();
  expect(
    await screen.findByText("No requests received yet.")
  ).toBeInTheDocument();
});
