import { fireEvent, render, screen, within } from "@testing-library/react";
import { SWRConfig } from "swr";
import { expect, test, vi } from "vitest";

import UserPage from "./UserPage";

const bob = {
  id: "p2",
  name: "Bob",
  bio: "I play in a band.",
  location: "Berlin",
  offered: ["Guitar", "Chess"],
  wanted: [],
};

function stubFetch(response: () => Response) {
  const fetchMock = vi.fn(() => Promise.resolve(response()));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderPage(onBack = vi.fn()) {
  render(
    <SWRConfig value={{ provider: () => new Map() }}>
      <UserPage id="p2" onBack={onBack} />
    </SWRConfig>
  );
  return onBack;
}

test("shows the user's name, location, bio and skills", async () => {
  const fetchMock = stubFetch(() => Response.json(bob));
  renderPage();

  expect(screen.getByText("Loading profile…")).toBeInTheDocument();
  expect(
    await screen.findByRole("heading", { name: "Bob" })
  ).toBeInTheDocument();
  expect(screen.getByText("Berlin")).toBeInTheDocument();
  expect(screen.getByText("I play in a band.")).toBeInTheDocument();
  const offered = screen.getByRole("region", { name: "Skills they offer" });
  expect(within(offered).getAllByRole("listitem")).toHaveLength(2);
  expect(within(offered).getByText("Guitar")).toBeInTheDocument();
  const wanted = screen.getByRole("region", { name: "Skills they want" });
  expect(within(wanted).getByText("None yet.")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith("/api/users/p2", expect.anything());
});

test("says so when the user has no bio", async () => {
  stubFetch(() => Response.json({ ...bob, bio: "", location: "" }));
  renderPage();

  expect(await screen.findByText("No bio yet.")).toBeInTheDocument();
  expect(screen.queryByText("Berlin")).toBeNull();
});

test("shows the API's error for an unknown user", async () => {
  stubFetch(() => Response.json({ error: "User not found" }, { status: 404 }));
  renderPage();

  expect(await screen.findByRole("alert")).toHaveTextContent("User not found");
});

test("goes back with the Back button", () => {
  stubFetch(() => Response.json(bob));
  const onBack = renderPage();

  fireEvent.click(screen.getByRole("button", { name: "← Back to list" }));

  expect(onBack).toHaveBeenCalled();
});
