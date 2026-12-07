import { fireEvent, render, screen } from "@testing-library/react";
import { SWRConfig } from "swr";
import { expect, test, vi } from "vitest";

import AuthBar from "./AuthBar";

const user = {
  id: "user-1",
  name: "Ada Lovelace",
  email: "ada@example.com",
  image: null,
};

/** Answers fetch by path: each value is the Response for URLs ending with that key. */
function stubFetch(routes: Record<string, () => Response>) {
  const fetchMock = vi.fn((url: string) => {
    const key = Object.keys(routes).find((path) => url.endsWith(path));
    return Promise.resolve(
      key
        ? routes[key]()
        : Response.json({ error: "Not found" }, { status: 404 })
    );
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

// A fresh SWR cache per test, so one test's user does not leak into the next.
function renderAuthBar() {
  return render(
    <SWRConfig value={{ provider: () => new Map() }}>
      <AuthBar />
    </SWRConfig>
  );
}

const notLoggedIn = () =>
  Response.json({ error: "Not logged in" }, { status: 401 });

test("shows a Log in button when not logged in", async () => {
  stubFetch({ "/me": notLoggedIn });

  renderAuthBar();

  expect(screen.getByText("Checking login…")).toBeInTheDocument();
  expect(
    await screen.findByRole("button", { name: "Log in" })
  ).toBeInTheDocument();
});

test("shows the user's name and a Log out button when logged in", async () => {
  stubFetch({ "/me": () => Response.json(user) });

  renderAuthBar();

  expect(await screen.findByText("Ada Lovelace")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Log out" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Log in" })).toBeNull();
});

test("shows an error when the server cannot be reached", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed")));

  renderAuthBar();

  expect(
    await screen.findByText(/Cannot reach the server/)
  ).toBeInTheDocument();
});

test("Log in asks the API for the GitHub login and goes there", async () => {
  const fetchMock = stubFetch({
    "/me": notLoggedIn,
    "/auth/sign-in/social": () =>
      Response.json({
        url: "https://github.com/login/oauth/authorize?client_id=abc",
      }),
  });
  // jsdom cannot leave the page: it reports "Not implemented: navigation" on console.error.
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  renderAuthBar();

  fireEvent.click(await screen.findByRole("button", { name: "Log in" }));

  await vi.waitFor(() =>
    expect(String(consoleError.mock.calls[0]?.[0])).toContain("navigation")
  );
  consoleError.mockRestore();
  expect(screen.queryByRole("alert")).toBeNull();
  const [url, init] = fetchMock.mock.calls[1] as unknown as [
    string,
    RequestInit,
  ];
  expect(url).toBe("/api/auth/sign-in/social");
  expect(init.method).toBe("POST");
  expect(JSON.parse(init.body as string)).toMatchObject({
    provider: "github",
  });
});

test("Log in refuses to go to a URL that is not GitHub's login", async () => {
  stubFetch({
    "/me": notLoggedIn,
    "/auth/sign-in/social": () =>
      Response.json({ url: "https://evil.example.com/login" }),
  });
  renderAuthBar();

  fireEvent.click(await screen.findByRole("button", { name: "Log in" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Unexpected login URL"
  );
  expect(window.location.href).toBe("http://localhost:3000/");
});

test("Log out ends the session and shows Log in again", async () => {
  const fetchMock = stubFetch({
    "/me": () => Response.json(user),
    "/auth/sign-out": () => Response.json({ success: true }),
  });
  renderAuthBar();

  fireEvent.click(await screen.findByRole("button", { name: "Log out" }));

  expect(
    await screen.findByRole("button", { name: "Log in" })
  ).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith(
    "/api/auth/sign-out",
    expect.objectContaining({ method: "POST" })
  );
});

test("shows the API's error when logging out fails", async () => {
  stubFetch({
    "/me": () => Response.json(user),
    "/auth/sign-out": () =>
      Response.json({ error: "Something broke" }, { status: 500 }),
  });
  renderAuthBar();

  fireEvent.click(await screen.findByRole("button", { name: "Log out" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Something broke");
  expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
});
