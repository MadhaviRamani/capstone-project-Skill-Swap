import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import type { Session, SwapListItem } from "./api";
import SwapSessions from "./SwapSessions";

/** An accepted swap Ada (p1) sent to Bob (p2): I am Ada. */
const swap: SwapListItem = {
  id: "s1",
  from: "p1",
  to: "p2",
  offeredSkill: "Guitar",
  wantedSkill: "Spanish",
  message: "",
  status: "accepted",
  createdAt: "2026-12-09T10:00:00.000Z",
  sessions: [],
  fromName: "Ada",
  toName: "Bob",
  direction: "sent",
};

const byBob: Session = {
  id: "x1",
  proposedBy: "p2",
  startsAt: "2027-01-10T18:00:00.000Z",
  type: "online",
  link: "https://meet.google.com/abc-defg-hij",
  place: "",
  status: "proposed",
};
const byMe: Session = {
  ...byBob,
  id: "x2",
  proposedBy: "p1",
  type: "in-person",
  link: "",
  place: "Café Central",
};

/** Answers fetch with `body` (status 200 unless given) and returns the mock. */
function stubFetch(body: unknown, status = 200) {
  const fetchMock = vi.fn<
    (url: string, init?: RequestInit) => Promise<Response>
  >(() => Promise.resolve(Response.json(body, { status })));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderSessions(sessions: Session[]) {
  const onUpdate = vi.fn<(updated: SwapListItem) => Promise<void>>(() =>
    Promise.resolve()
  );
  render(<SwapSessions swap={{ ...swap, sessions }} onUpdate={onUpdate} />);
  return onUpdate;
}

function sessionItems() {
  return within(screen.getByRole("list", { name: "Sessions" })).getAllByRole(
    "listitem"
  );
}

test("says so when no session is booked yet", () => {
  renderSessions([]);

  expect(screen.getByText("No sessions booked yet.")).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Book a session" })
  ).toBeInTheDocument();
});

test("lists sessions with type, place, who proposed them and their status", () => {
  renderSessions([byBob, { ...byMe, status: "declined" }]);

  const [online, inPerson] = sessionItems();
  expect(online).toHaveTextContent("💻 Online");
  expect(online).toHaveTextContent("Proposed by Bob · ⏳ Proposed");
  expect(within(online).getByRole("time")).toHaveAttribute(
    "datetime",
    "2027-01-10T18:00:00.000Z"
  );
  expect(inPerson).toHaveTextContent("📍 Café Central");
  expect(inPerson).toHaveTextContent("Proposed by you · ❌ Declined");
});

test("offers Confirm and Decline only for sessions the other person proposed", () => {
  renderSessions([byBob, byMe]);

  const [fromBob, fromMe] = sessionItems();
  expect(
    within(fromBob).getByRole("button", { name: "Confirm" })
  ).toBeEnabled();
  expect(
    within(fromBob).getByRole("button", { name: "Decline" })
  ).toBeEnabled();
  expect(within(fromMe).queryByRole("button")).toBeNull();
});

test("shows Join meeting, opening in a new tab, only for a confirmed online session", () => {
  renderSessions([
    { ...byBob, status: "confirmed" },
    { ...byBob, id: "x3" },
    { ...byMe, status: "confirmed" },
  ]);

  const links = screen.getAllByRole("link", { name: "Join meeting" });
  expect(links).toHaveLength(1);
  expect(links[0]).toHaveAttribute(
    "href",
    "https://meet.google.com/abc-defg-hij"
  );
  expect(links[0]).toHaveAttribute("target", "_blank");
  expect(links[0]).toHaveAttribute("rel", "noopener noreferrer");
  expect(within(sessionItems()[0]).queryByRole("button")).toBeNull();
});

test.each([
  ["Confirm", "confirmed"],
  ["Decline", "declined"],
])(
  "%s sends the answer and passes on the updated swap",
  async (button, status) => {
    const updated = { ...swap, sessions: [{ ...byBob, status }] };
    const fetchMock = stubFetch(updated);
    const onUpdate = renderSessions([byBob]);

    fireEvent.click(screen.getByRole("button", { name: button }));

    await vi.waitFor(() => expect(onUpdate).toHaveBeenCalledWith(updated));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/swaps/s1/sessions/x1");
    expect(init?.method).toBe("PUT");
    expect(JSON.parse(init?.body as string)).toEqual({ status });
  }
);

test("shows the API's error when answering a session fails", async () => {
  stubFetch({ error: "This session was already answered" }, 409);
  renderSessions([byBob]);

  fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "This session was already answered"
  );
  expect(screen.getByRole("button", { name: "Confirm" })).toBeEnabled();
});

function openForm() {
  fireEvent.click(screen.getByRole("button", { name: "Book a session" }));
  return screen.getByRole("form", { name: "Book a session" });
}

test("books an online session with date, time and meeting link", async () => {
  const updated = { ...swap, sessions: [byMe] };
  const fetchMock = stubFetch(updated, 201);
  const onUpdate = renderSessions([]);

  const form = openForm();
  expect(screen.getByRole("radio", { name: "Online" })).toBeChecked();
  fireEvent.change(screen.getByLabelText("Date and time"), {
    target: { value: "2027-01-10T18:00" },
  });
  fireEvent.change(screen.getByLabelText("Meeting link"), {
    target: { value: "https://zoom.us/j/123" },
  });
  fireEvent.submit(form);

  await vi.waitFor(() => expect(onUpdate).toHaveBeenCalledWith(updated));
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("/api/swaps/s1/sessions");
  expect(init?.method).toBe("POST");
  expect(JSON.parse(init?.body as string)).toEqual({
    startsAt: new Date("2027-01-10T18:00").toISOString(),
    type: "online",
    link: "https://zoom.us/j/123",
    place: "",
  });
  expect(screen.queryByRole("form")).toBeNull();
});

test("books an in-person session with a place instead of a link", async () => {
  const fetchMock = stubFetch({ ...swap, sessions: [byMe] }, 201);
  const onUpdate = renderSessions([]);

  const form = openForm();
  fireEvent.click(screen.getByRole("radio", { name: "In person" }));
  expect(screen.queryByLabelText("Meeting link")).toBeNull();
  fireEvent.change(screen.getByLabelText("Date and time"), {
    target: { value: "2027-01-10T18:00" },
  });
  fireEvent.change(screen.getByLabelText("Place"), {
    target: { value: "Café Central" },
  });
  fireEvent.submit(form);

  await vi.waitFor(() => expect(onUpdate).toHaveBeenCalled());
  expect(JSON.parse(fetchMock.mock.calls[0][1]?.body as string)).toMatchObject({
    type: "in-person",
    link: "",
    place: "Café Central",
  });
});

test("asks for a date and time before sending anything", () => {
  const fetchMock = stubFetch({});
  renderSessions([]);

  fireEvent.submit(openForm());

  expect(screen.getByRole("alert")).toHaveTextContent("Choose a date and time");
  expect(fetchMock).not.toHaveBeenCalled();
});

test("shows the API's error and keeps the form when booking fails", async () => {
  stubFetch({ error: "Start must be in the future" }, 400);
  const onUpdate = renderSessions([]);

  const form = openForm();
  fireEvent.change(screen.getByLabelText("Date and time"), {
    target: { value: "2020-01-10T18:00" },
  });
  fireEvent.change(screen.getByLabelText("Meeting link"), {
    target: { value: "https://zoom.us/j/123" },
  });
  fireEvent.submit(form);

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Start must be in the future"
  );
  expect(form).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Book session" })).toBeEnabled();
  expect(onUpdate).not.toHaveBeenCalled();
});

test("Cancel closes the form", () => {
  renderSessions([]);

  openForm();
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

  expect(screen.queryByRole("form")).toBeNull();
  expect(
    screen.getByRole("button", { name: "Book a session" })
  ).toBeInTheDocument();
});
