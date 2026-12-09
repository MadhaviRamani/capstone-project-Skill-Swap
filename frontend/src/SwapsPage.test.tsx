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

test("lists only the received requests with name, skills, message and status", async () => {
  stubFetch({
    "GET /api/swaps": () => Response.json([fromBob, fromClara, sentToBob]),
  });
  renderPage();

  expect(screen.getByText("Loading swaps…")).toBeInTheDocument();
  const received = await screen.findByRole("region", { name: "Received" });
  const items = within(received).getAllByRole("listitem");
  expect(items).toHaveLength(2);
  expect(items[0]).toHaveTextContent(
    "Bob teaches you Spanish, you teach Guitar"
  );
  expect(items[0]).toHaveTextContent("“Hola!”");
  expect(items[0]).toHaveTextContent("Pending");
  expect(items[1]).toHaveTextContent("Clara teaches you Piano");
  expect(items[1]).toHaveTextContent("Accepted");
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
  expect(within(items[1]).queryByRole("button")).toBeNull();
});

test.each([
  ["Accept", "accepted", "Accepted"],
  ["Decline", "declined", "Declined"],
])(
  "%s sends the answer and shows the new status",
  async (button, status, label) => {
    const fetchMock = stubFetch({
      "GET /api/swaps": () => Response.json([fromBob]),
      "PUT /api/swaps/s1": (init) =>
        Response.json({ ...fromBob, ...JSON.parse(init?.body as string) }),
    });
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: button }));

    expect(await screen.findByText(new RegExp(label))).toBeInTheDocument();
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

test("shows the API's error when the swaps cannot be loaded", async () => {
  stubFetch({
    "GET /api/swaps": () =>
      Response.json({ error: "Not logged in" }, { status: 401 }),
  });
  renderPage();

  expect(await screen.findByRole("alert")).toHaveTextContent("Not logged in");
});
