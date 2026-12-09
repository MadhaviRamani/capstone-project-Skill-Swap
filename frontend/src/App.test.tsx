import { fireEvent, render, screen, within } from "@testing-library/react";
import { SWRConfig } from "swr";
import { expect, test, vi } from "vitest";

import App from "./App";

const ada = { id: "u1", name: "Ada", email: "ada@example.com", image: null };

const bobPartner = {
  id: "p2",
  name: "Bob",
  location: "Berlin",
  swaps: [
    { id: "s1", theyTeach: "Spanish", iTeach: "Guitar" },
    { id: "s2", theyTeach: "Cooking", iTeach: "Math" },
  ],
};

/**
 * Answers fetch by path; logged in as Ada unless `user` is null.
 * `partners` is the answer of GET /api/partners.
 */
function stubApi(
  user: object | null,
  partners: () => Response = () => Response.json([])
) {
  const routes: Record<string, () => Response> = {
    "/api/partners": partners,
    "/api/users/p2": () =>
      Response.json({
        id: "p2",
        name: "Bob",
        bio: "Hola!",
        location: "Berlin",
        offered: ["Spanish"],
        wanted: [],
      }),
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
    screen.getByRole("heading", { name: "My swap partners" })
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

test("Home shows my swap partners with the swaps from my point of view", async () => {
  stubApi(ada, () => Response.json([bobPartner]));
  renderApp();

  const partners = await screen.findByRole("region", {
    name: "My swap partners",
  });
  expect(await within(partners).findByText("Bob")).toBeInTheDocument();
  expect(within(partners).getByText("Berlin")).toBeInTheDocument();
  const swaps = within(partners).getAllByRole("listitem").slice(1);
  expect(swaps[0]).toHaveTextContent(
    "Bob teaches you Spanish, you teach Guitar"
  );
  expect(swaps[1]).toHaveTextContent("Bob teaches you Cooking, you teach Math");
  expect(within(partners).queryByRole("button", { name: /chat/i })).toBeNull();
});

test("View profile opens the partner's profile and Back returns to Home", async () => {
  stubApi(ada, () => Response.json([bobPartner]));
  renderApp();

  fireEvent.click(
    await screen.findByRole("button", { name: "View Bob's profile" })
  );

  expect(await screen.findByText("Hola!")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "← Back to list" }));

  expect(
    await screen.findByRole("button", { name: "View Bob's profile" })
  ).toBeInTheDocument();
});

test("Home says so when I have no swap partners yet", async () => {
  stubApi(ada);
  renderApp();

  expect(
    await screen.findByText(
      "No swap partners yet. Accept or send a request to get started."
    )
  ).toBeInTheDocument();
});

test("Home shows the API's error when the partners cannot be loaded", async () => {
  stubApi(ada, () =>
    Response.json({ error: "Something went wrong" }, { status: 500 })
  );
  renderApp();

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Something went wrong"
  );
});

test("Home shows no swap partners when not logged in", async () => {
  stubApi(null);
  renderApp();

  expect(
    await screen.findByRole("button", { name: "Log in" })
  ).toBeInTheDocument();
  expect(screen.queryByRole("region", { name: "My swap partners" })).toBeNull();
  expect(screen.queryByText("Loading partners…")).toBeNull();
});
