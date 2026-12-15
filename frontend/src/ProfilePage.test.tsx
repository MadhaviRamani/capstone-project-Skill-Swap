import { fireEvent, render, screen, within } from "@testing-library/react";
import { SWRConfig } from "swr";
import { expect, test, vi } from "vitest";

import ProfilePage from "./ProfilePage";

const profile = {
  id: "p1",
  name: "Ada Lovelace",
  bio: "I teach math",
  location: "London",
  offered: ["Math"],
  wanted: [],
  meetingMode: "both",
};

type Handler = (init?: RequestInit) => Response;

/** Answers fetch by method and path, e.g. "GET /api/profile/me". */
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
      <ProfilePage />
    </SWRConfig>
  );
}

test("shows the form with my loaded profile", async () => {
  stubFetch({ "GET /api/profile/me": () => Response.json(profile) });

  renderPage();

  expect(screen.getByText("Loading profile…")).toBeInTheDocument();
  expect(await screen.findByLabelText("Name")).toHaveValue("Ada Lovelace");
  expect(screen.getByLabelText("Bio")).toHaveValue("I teach math");
  expect(screen.getByLabelText("Location")).toHaveValue("London");
});

test("shows an error when the profile cannot be loaded", async () => {
  stubFetch({
    "GET /api/profile/me": () =>
      Response.json({ error: "Not logged in" }, { status: 401 }),
  });

  renderPage();

  expect(await screen.findByRole("alert")).toHaveTextContent("Not logged in");
});

test("saves the changed fields and shows Saved", async () => {
  const fetchMock = stubFetch({
    "GET /api/profile/me": () => Response.json(profile),
    "PUT /api/profile/me": (init) =>
      Response.json({ ...profile, ...JSON.parse(init?.body as string) }),
  });
  renderPage();

  fireEvent.change(await screen.findByLabelText("Bio"), {
    target: { value: "I teach math and chess" },
  });
  fireEvent.change(screen.getByLabelText("Location"), {
    target: { value: "Berlin" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByRole("status")).toHaveTextContent("Saved");
  const put = fetchMock.mock.calls.find(([, init]) => init?.method === "PUT");
  expect(JSON.parse(put?.[1]?.body as string)).toEqual({
    name: "Ada Lovelace",
    bio: "I teach math and chess",
    location: "Berlin",
    meetingMode: "both",
  });
  expect(screen.getByLabelText("Location")).toHaveValue("Berlin");
});

test("shows my meeting mode and saves a new one", async () => {
  const fetchMock = stubFetch({
    "GET /api/profile/me": () => Response.json(profile),
    "PUT /api/profile/me": (init) =>
      Response.json({ ...profile, ...JSON.parse(init?.body as string) }),
  });
  renderPage();

  const modes = await screen.findByRole("group", { name: "How I swap" });
  expect(within(modes).getByLabelText("Both")).toBeChecked();
  fireEvent.click(within(modes).getByLabelText("Online"));
  expect(within(modes).getByLabelText("Online")).toBeChecked();
  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByRole("status")).toHaveTextContent("Saved");
  const put = fetchMock.mock.calls.find(([, init]) => init?.method === "PUT");
  expect(JSON.parse(put?.[1]?.body as string)).toMatchObject({
    meetingMode: "online",
  });
  expect(within(modes).getByLabelText("Online")).toBeChecked();
});

test("hides Saved again when the meeting mode changes", async () => {
  stubFetch({
    "GET /api/profile/me": () => Response.json(profile),
    "PUT /api/profile/me": () => Response.json(profile),
  });
  renderPage();

  fireEvent.click(await screen.findByRole("button", { name: "Save" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Saved");

  fireEvent.click(screen.getByLabelText("In person"));

  expect(screen.queryByRole("status")).toBeNull();
});

test("shows the API's error when saving fails", async () => {
  stubFetch({
    "GET /api/profile/me": () => Response.json(profile),
    "PUT /api/profile/me": () =>
      Response.json({ error: "Name is required" }, { status: 400 }),
  });
  renderPage();

  fireEvent.change(await screen.findByLabelText("Name"), {
    target: { value: " " },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Name is required"
  );
  expect(screen.queryByRole("status")).toBeNull();
});

test("shows both skill lists", async () => {
  stubFetch({ "GET /api/profile/me": () => Response.json(profile) });
  renderPage();

  const offered = await screen.findByRole("region", { name: "Skills I offer" });
  expect(within(offered).getByText("Math")).toBeInTheDocument();
  const wanted = screen.getByRole("region", { name: "Skills I want" });
  expect(within(wanted).getByText("No skills yet.")).toBeInTheDocument();
});

test("adds a skill to the wanted list", async () => {
  const fetchMock = stubFetch({
    "GET /api/profile/me": () => Response.json(profile),
    "POST /api/profile/me/skills/wanted": () =>
      Response.json({ ...profile, wanted: ["Spanish"] }, { status: 201 }),
  });
  renderPage();

  fireEvent.change(await screen.findByLabelText("New skill I want"), {
    target: { value: "Spanish" },
  });
  const wanted = screen.getByRole("region", { name: "Skills I want" });
  fireEvent.click(within(wanted).getByRole("button", { name: "Add" }));

  expect(await within(wanted).findByText("Spanish")).toBeInTheDocument();
  const post = fetchMock.mock.calls.find(([, init]) => init?.method === "POST");
  expect(JSON.parse(post?.[1]?.body as string)).toEqual({ name: "Spanish" });
  expect(screen.getByLabelText("New skill I want")).toHaveValue("");
});

test("removes a skill from the offered list", async () => {
  stubFetch({
    "GET /api/profile/me": () => Response.json(profile),
    "DELETE /api/profile/me/skills/offered/Math": () =>
      Response.json({ ...profile, offered: [] }),
  });
  renderPage();

  fireEvent.click(await screen.findByRole("button", { name: "Remove Math" }));

  const offered = screen.getByRole("region", { name: "Skills I offer" });
  expect(
    await within(offered).findByText("No skills yet.")
  ).toBeInTheDocument();
});
