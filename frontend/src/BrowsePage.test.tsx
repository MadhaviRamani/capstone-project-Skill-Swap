import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { SWRConfig } from "swr";
import { expect, test, vi } from "vitest";

import BrowsePage from "./BrowsePage";

const bob = {
  id: "p2",
  name: "Bob",
  bio: "",
  location: "Berlin",
  offered: ["Guitar", "Chess"],
  wanted: ["Spanish"],
  meetingMode: "in-person",
};
const cleo = {
  id: "p3",
  name: "Cleo",
  bio: "",
  location: "",
  offered: [],
  wanted: [],
  meetingMode: "both",
};

/** Answers fetch by URL; unknown URLs answer 404. */
function stubFetch(routes: Record<string, () => Response>) {
  const fetchMock = vi.fn((url: string) =>
    Promise.resolve(
      routes[url]?.() ?? Response.json({ error: "Not found" }, { status: 404 })
    )
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderPage() {
  return render(
    <SWRConfig value={{ provider: () => new Map() }}>
      <BrowsePage />
    </SWRConfig>
  );
}

function search(text: string) {
  fireEvent.change(screen.getByLabelText("Skill"), {
    target: { value: text },
  });
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
}

test("shows a card for every user with name, location and skills", async () => {
  stubFetch({ "/api/users": () => Response.json([bob, cleo]) });
  renderPage();

  expect(screen.getByText("Loading users…")).toBeInTheDocument();
  const cards = await screen.findAllByRole("listitem");
  expect(cards).toHaveLength(2);
  expect(within(cards[0]).getByRole("heading")).toHaveTextContent("Bob");
  expect(cards[0]).toHaveTextContent("Berlin");
  expect(cards[0]).toHaveTextContent("Offers: Guitar, Chess");
  expect(cards[0]).toHaveTextContent("Wants: Spanish");
  expect(cards[1]).toHaveTextContent("Offers: —");
  expect(within(cards[0]).getByLabelText("Meets")).toHaveTextContent(
    "🤝 In person"
  );
  expect(within(cards[0]).queryByText("💻 Online")).toBeNull();
  expect(within(cards[1]).getByLabelText("Meets")).toHaveTextContent(
    "💻 Online🤝 In person"
  );
  expect(screen.queryByText("Loading users…")).toBeNull();
});

test("searches by skill when the form is sent", async () => {
  const fetchMock = stubFetch({
    "/api/users": () => Response.json([bob, cleo]),
    "/api/users?skill=C%2B%2B+%26+Go": () => Response.json([cleo]),
  });
  renderPage();
  await screen.findByText("Bob");

  search("  C++ & Go ");

  expect(await screen.findByText("Cleo")).toBeInTheDocument();
  expect(screen.queryByText("Bob")).toBeNull();
  expect(fetchMock).toHaveBeenCalledWith(
    "/api/users?skill=C%2B%2B+%26+Go",
    expect.anything()
  );
});

test("shows 'no results' for a search without matches", async () => {
  stubFetch({
    "/api/users": () => Response.json([bob]),
    "/api/users?skill=Piano": () => Response.json([]),
  });
  renderPage();
  await screen.findByText("Bob");

  search("Piano");

  expect(
    await screen.findByText('No one offers "Piano" yet.')
  ).toBeInTheDocument();
  expect(screen.queryByRole("list")).toBeNull();
});

test("filters by how users meet only when the form is sent", async () => {
  const fetchMock = stubFetch({
    "/api/users": () => Response.json([bob, cleo]),
    "/api/users?mode=online": () => Response.json([cleo]),
  });
  renderPage();
  await screen.findByText("Bob");

  fireEvent.change(screen.getByLabelText("Meet"), {
    target: { value: "online" },
  });
  expect(screen.getByText("Bob")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Search" }));

  await waitFor(() => expect(screen.queryByText("Bob")).toBeNull());
  expect(screen.getByText("Cleo")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith(
    "/api/users?mode=online",
    expect.anything()
  );
});

test.each([
  ["Guitar", "in-person", 'No one offers "Guitar" in person yet.'],
  ["", "in-person", "No one meets in person yet."],
  ["", "online", "No one meets online yet."],
])(
  "says so when skill %j and mode %j find no one",
  async (skill, mode, message) => {
    stubFetch({
      "/api/users": () => Response.json([bob]),
      [`/api/users?${new URLSearchParams(
        Object.entries({ skill, mode }).filter(([, value]) => value !== "")
      ).toString()}`]: () => Response.json([]),
    });
    renderPage();
    await screen.findByText("Bob");

    fireEvent.change(screen.getByLabelText("Skill"), {
      target: { value: skill },
    });
    fireEvent.change(screen.getByLabelText("Meet"), {
      target: { value: mode },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(await screen.findByText(message)).toBeInTheDocument();
  }
);

test("shows 'No users found.' when nobody is there yet", async () => {
  stubFetch({ "/api/users": () => Response.json([]) });
  renderPage();

  expect(await screen.findByText("No users found.")).toBeInTheDocument();
});

test("shows the API's error", async () => {
  stubFetch({
    "/api/users": () =>
      Response.json({ error: "Internal server error" }, { status: 500 }),
  });
  renderPage();

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Internal server error"
  );
});

test("opens a user's profile from the card and goes back to the same search", async () => {
  stubFetch({
    "/api/users": () => Response.json([bob, cleo]),
    "/api/users?skill=Guitar": () => Response.json([bob]),
    "/api/users/p2": () => Response.json({ ...bob, bio: "I play in a band." }),
  });
  renderPage();
  await screen.findByText("Cleo");
  search("Guitar");
  // Wait for the search result: only Bob, no loading text.
  await vi.waitFor(() => {
    expect(screen.queryByText("Loading users…")).toBeNull();
    expect(screen.queryByText("Cleo")).toBeNull();
  });

  fireEvent.click(screen.getByRole("button", { name: "Open Bob's profile" }));

  expect(await screen.findByText("I play in a band.")).toBeInTheDocument();
  expect(screen.queryByRole("search")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "← Back to list" }));

  expect(screen.getByLabelText("Skill")).toHaveValue("Guitar");
  expect(
    await screen.findByRole("button", { name: "Open Bob's profile" })
  ).toBeInTheDocument();
  expect(screen.queryByText("Cleo")).toBeNull();
});
