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
  meetingMode: "online",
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
  expect(screen.getByLabelText("Meets")).toHaveTextContent("💻 Online");
  expect(screen.queryByText("🤝 In person")).toBeNull();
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

const ada = {
  id: "p1",
  name: "Ada",
  bio: "",
  location: "",
  offered: ["Guitar"],
  wanted: [],
  meetingMode: "both",
};

/** Answers fetch by method and path; `me` is the logged-in user or null. */
function stubApi(me: object | null, myProfile = ada) {
  const routes: Record<string, () => Response> = {
    "GET /api/users/p2": () => Response.json(bob),
    "GET /api/me": () =>
      me
        ? Response.json(me)
        : Response.json({ error: "Not logged in" }, { status: 401 }),
    "GET /api/profile/me": () => Response.json(myProfile),
    "POST /api/swaps": () =>
      Response.json({ id: "s1", status: "pending" }, { status: 201 }),
  };
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init?: RequestInit) =>
      Promise.resolve(routes[`${init?.method ?? "GET"} ${url}`]())
    )
  );
}

const adaUser = {
  id: "u1",
  name: "Ada",
  email: "ada@example.com",
  image: null,
};

test("shows no Request swap button when not logged in", async () => {
  stubApi(null);
  renderPage();

  await screen.findByRole("heading", { name: "Bob" });
  await screen.findByText("I play in a band.");
  expect(screen.queryByRole("button", { name: "Request swap" })).toBeNull();
});

test("shows no Request swap button on my own profile", async () => {
  stubApi(adaUser, { ...ada, id: "p2" });
  renderPage();

  await screen.findByRole("heading", { name: "Bob" });
  await vi.waitFor(() =>
    expect(screen.queryByRole("button", { name: "Request swap" })).toBeNull()
  );
});

test("Request swap opens the form, and sending it shows Request sent", async () => {
  stubApi(adaUser);
  renderPage();

  fireEvent.click(await screen.findByRole("button", { name: "Request swap" }));

  expect(
    screen.getByRole("form", { name: "Swap request to Bob" })
  ).toBeInTheDocument();
  expect(screen.getByLabelText("I teach")).toHaveValue("Guitar");
  expect(screen.getByLabelText("I want to learn")).toHaveValue("Guitar");

  fireEvent.click(screen.getByRole("button", { name: "Send request" }));

  expect(await screen.findByRole("status")).toHaveTextContent(
    "Request sent to Bob"
  );
  expect(screen.queryByRole("form")).toBeNull();
});

test("Cancel closes the form again", async () => {
  stubApi(adaUser);
  renderPage();

  fireEvent.click(await screen.findByRole("button", { name: "Request swap" }));
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

  expect(screen.queryByRole("form")).toBeNull();
  expect(
    screen.getByRole("button", { name: "Request swap" })
  ).toBeInTheDocument();
});
