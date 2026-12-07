import { fireEvent, render, screen } from "@testing-library/react";
import { SWRConfig } from "swr";
import { expect, test, vi } from "vitest";

import ProfilePage from "./ProfilePage";

const profile = {
  id: "p1",
  name: "Ada Lovelace",
  bio: "I teach math",
  location: "London",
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
      Response.json({ id: "p1", ...JSON.parse(init?.body as string) }),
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
  });
  expect(screen.getByLabelText("Location")).toHaveValue("Berlin");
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
