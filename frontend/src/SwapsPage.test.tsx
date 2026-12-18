import { fireEvent, render, screen, within } from "@testing-library/react";
import { SWRConfig } from "swr";
import { expect, test, vi } from "vitest";

import SwapsPage from "./SwapsPage";

const fromBob = {
  id: "s1",
  from: "p2",
  to: "p1",
  offeredSkill: "Spanish",
  wantedSkill: "Guitar",
  message: "Hola!",
  status: "pending",
  createdAt: "2026-12-09T10:00:00.000Z",
  sessions: [],
  fromName: "Bob",
  toName: "Ada",
  direction: "received",
};
const fromClara = {
  ...fromBob,
  id: "s2",
  from: "p3",
  offeredSkill: "Piano",
  message: "",
  status: "accepted",
  fromName: "Clara",
};
const sentToBob = {
  ...fromBob,
  id: "s3",
  from: "p1",
  to: "p2",
  fromName: "Ada",
  toName: "Bob",
  direction: "sent",
};

type Handler = (init?: RequestInit) => Response;

/** Answers fetch by method and path, e.g. "PUT /api/swaps/s1". */
function stubFetch(routes: Record<string, Handler>) {
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    const handler = routes[`${init?.method ?? "GET"} ${url}`];
    return Promise.resolve(
      handler
        ? handler(init)
        : Response.json({ error: "Not found" }, { status: 404 })
    );
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderPage() {
  return render(
    <SWRConfig value={{ provider: () => new Map() }}>
      <SwapsPage />
    </SWRConfig>
  );
}

const sentToDavid = {
  ...sentToBob,
  id: "s4",
  to: "p4",
  offeredSkill: "Guitar",
  wantedSkill: "Chess",
  status: "declined",
  toName: "David",
};
const acceptedFromAda = {
  ...sentToBob,
  id: "s5",
  to: "p5",
  offeredSkill: "Guitar",
  wantedSkill: "Yoga",
  status: "accepted",
  toName: "Emma",
};

/** The list items of one section of the page. */
function itemsIn(section: string) {
  return within(screen.getByRole("region", { name: section })).queryAllByRole(
    "listitem"
  );
}

test("lists received requests with name, skills, message and status", async () => {
  stubFetch({
    "GET /api/swaps": () => Response.json([fromBob, fromClara, sentToBob]),
  });
  renderPage();

  expect(screen.getByText("Loading swaps…")).toBeInTheDocument();
  await screen.findByRole("region", { name: "Received" });
  const items = itemsIn("Received");
  expect(items).toHaveLength(1);
  expect(items[0]).toHaveTextContent(
    "Bob teaches you Spanish, you teach Guitar"
  );
  expect(items[0]).toHaveTextContent("From Bob");
  expect(items[0]).toHaveTextContent("“Hola!”");
  expect(items[0]).toHaveTextContent("Pending");
});

test("lists sent requests from my point of view, without buttons", async () => {
  stubFetch({
    "GET /api/swaps": () => Response.json([fromBob, sentToBob, sentToDavid]),
  });
  renderPage();

  await screen.findByRole("region", { name: "Sent" });
  const items = itemsIn("Sent");
  expect(items).toHaveLength(2);
  expect(items[0]).toHaveTextContent(
    "Bob teaches you Guitar, you teach Spanish"
  );
  expect(items[0]).toHaveTextContent("To Bob");
  expect(items[0]).toHaveTextContent("Pending");
  expect(items[1]).toHaveTextContent(
    "David teaches you Chess, you teach Guitar"
  );
  expect(items[1]).toHaveTextContent("Declined");
  for (const item of items) {
    expect(within(item).queryByRole("button")).toBeNull();
  }
});

test("puts accepted swaps, sent and received, only under Accepted", async () => {
  stubFetch({
    "GET /api/swaps": () =>
      Response.json([fromBob, fromClara, sentToBob, acceptedFromAda]),
  });
  renderPage();

  await screen.findByRole("region", { name: "Accepted" });
  const items = itemsIn("Accepted");
  expect(items).toHaveLength(2);
  expect(items[0]).toHaveTextContent(
    "Clara teaches you Piano, you teach Guitar"
  );
  expect(items[0]).toHaveTextContent("From Clara");
  expect(items[0]).toHaveTextContent("Accepted");
  expect(items[1]).toHaveTextContent("Emma teaches you Yoga, you teach Guitar");
  expect(items[1]).toHaveTextContent("To Emma");
  expect(itemsIn("Received")).toHaveLength(1);
  expect(itemsIn("Sent")).toHaveLength(1);
});

test("shows Accept and Decline only for pending requests", async () => {
  stubFetch({
    "GET /api/swaps": () => Response.json([fromBob, fromClara]),
  });
  renderPage();

  const items = await screen.findAllByRole("listitem");
  expect(
    within(items[0]).getByRole("button", { name: "Accept" })
  ).toBeEnabled();
  expect(
    within(items[0]).getByRole("button", { name: "Decline" })
  ).toBeEnabled();
  expect(within(items[1]).queryByRole("button", { name: "Accept" })).toBeNull();
  expect(
    within(items[1]).queryByRole("button", { name: "Decline" })
  ).toBeNull();
});

test.each([
  ["Accept", "accepted", "Accepted", "✅ Accepted"],
  ["Decline", "declined", "Received", "❌ Declined"],
])(
  "%s sends the answer and shows the new status",
  async (button, status, section, label) => {
    const fetchMock = stubFetch({
      "GET /api/swaps": () => Response.json([fromBob]),
      "PUT /api/swaps/s1": (init) =>
        Response.json({ ...fromBob, ...JSON.parse(init?.body as string) }),
    });
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: button }));

    expect(await screen.findByText(label)).toBeInTheDocument();
    const items = itemsIn(section);
    expect(items).toHaveLength(1);
    expect(items[0]).toHaveTextContent("Bob teaches you Spanish");
    expect(screen.queryByRole("button", { name: "Accept" })).toBeNull();
    const put = fetchMock.mock.calls.find(([, init]) => init?.method === "PUT");
    expect(JSON.parse(put?.[1]?.body as string)).toEqual({ status });
  }
);

test("shows the API's error when answering fails", async () => {
  stubFetch({
    "GET /api/swaps": () => Response.json([fromBob]),
    "PUT /api/swaps/s1": () =>
      Response.json(
        { error: "This request was already answered" },
        { status: 409 }
      ),
  });
  renderPage();

  fireEvent.click(await screen.findByRole("button", { name: "Accept" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "This request was already answered"
  );
  expect(screen.getByRole("button", { name: "Accept" })).toBeEnabled();
});

test("says so when no requests were received", async () => {
  stubFetch({ "GET /api/swaps": () => Response.json([sentToBob]) });
  renderPage();

  expect(
    await screen.findByText("No requests received yet.")
  ).toBeInTheDocument();
});

test("says so in every section when there are no swaps", async () => {
  stubFetch({ "GET /api/swaps": () => Response.json([]) });
  renderPage();

  expect(
    await screen.findByText("No requests received yet.")
  ).toBeInTheDocument();
  expect(screen.getByText("No requests sent yet.")).toBeInTheDocument();
  expect(screen.getByText("No accepted swaps yet.")).toBeInTheDocument();
});

test("shows the API's error when the swaps cannot be loaded", async () => {
  stubFetch({
    "GET /api/swaps": () =>
      Response.json({ error: "Not logged in" }, { status: 401 }),
  });
  renderPage();

  expect(await screen.findByRole("alert")).toHaveTextContent("Not logged in");
});

test("an accepted swap can book a session, which then shows under it", async () => {
  const session = {
    id: "x1",
    proposedBy: "p1",
    startsAt: "2027-01-10T18:00:00.000Z",
    type: "in-person",
    link: "",
    place: "Café Central",
    status: "proposed",
  };
  stubFetch({
    "GET /api/swaps": () => Response.json([fromBob, fromClara]),
    "POST /api/swaps/s2/sessions": () =>
      Response.json({ ...fromClara, sessions: [session] }, { status: 201 }),
  });
  renderPage();

  await screen.findByRole("region", { name: "Accepted" });
  const [accepted] = itemsIn("Accepted");
  expect(
    within(itemsIn("Received")[0]).queryByText("Book a session")
  ).toBeNull();
  fireEvent.click(
    within(accepted).getByRole("button", { name: "Book a session" })
  );
  fireEvent.change(within(accepted).getByLabelText("Date and time"), {
    target: { value: "2027-01-10T18:00" },
  });
  fireEvent.click(within(accepted).getByRole("radio", { name: "In person" }));
  fireEvent.change(within(accepted).getByLabelText("Place"), {
    target: { value: "Café Central" },
  });
  fireEvent.click(
    within(accepted).getByRole("button", { name: "Book session" })
  );

  expect(
    await screen.findByText("📍 Café Central", { exact: false })
  ).toBeInTheDocument();
});
