import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import type { Profile } from "./api";
import SwapRequestForm from "./SwapRequestForm";

const bob: Profile = {
  id: "p2",
  name: "Bob",
  bio: "",
  location: "",
  offered: ["Spanish", "Chess"],
  wanted: [],
  meetingMode: "both",
};

function renderForm(
  overrides: Partial<{ myOffered: string[]; receiver: typeof bob }> = {}
) {
  const props = {
    receiver: bob,
    myOffered: ["Guitar", "Math"],
    onSent: vi.fn(),
    onCancel: vi.fn(),
    ...overrides,
  };
  render(<SwapRequestForm {...props} />);
  return props;
}

function stubFetch(response: () => Response) {
  const fetchMock = vi.fn(() => Promise.resolve(response()));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

test("offers my skills and their skills to choose from", () => {
  renderForm();

  const teach = screen.getByLabelText("I teach");
  expect(teach).toHaveValue("Guitar");
  expect(
    screen.getAllByRole("option").map((option) => option.textContent)
  ).toEqual(["Guitar", "Math", "Spanish", "Chess"]);
  expect(screen.getByLabelText("I want to learn")).toHaveValue("Spanish");
  expect(screen.getByLabelText("Message (optional)")).toHaveValue("");
});

test("sends the chosen skills and the message", async () => {
  const fetchMock = stubFetch(() =>
    Response.json({ id: "s1", status: "pending" }, { status: 201 })
  );
  const { onSent } = renderForm();

  fireEvent.change(screen.getByLabelText("I teach"), {
    target: { value: "Math" },
  });
  fireEvent.change(screen.getByLabelText("I want to learn"), {
    target: { value: "Chess" },
  });
  fireEvent.change(screen.getByLabelText("Message (optional)"), {
    target: { value: "Hi Bob!" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send request" }));

  await vi.waitFor(() => expect(onSent).toHaveBeenCalled());
  expect(fetchMock).toHaveBeenCalledWith(
    "/api/swaps",
    expect.objectContaining({ method: "POST" })
  );
  const init = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
  expect(JSON.parse(init[1].body as string)).toEqual({
    to: "p2",
    offeredSkill: "Math",
    wantedSkill: "Chess",
    message: "Hi Bob!",
  });
});

test("shows the API's error and lets me try again", async () => {
  stubFetch(() =>
    Response.json(
      { error: "Wanted skill must be one of their offered skills" },
      { status: 400 }
    )
  );
  const { onSent } = renderForm();

  fireEvent.click(screen.getByRole("button", { name: "Send request" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Wanted skill must be one of their offered skills"
  );
  expect(screen.getByRole("button", { name: "Send request" })).toBeEnabled();
  expect(onSent).not.toHaveBeenCalled();
});

test("Cancel closes the form", () => {
  const { onCancel } = renderForm();

  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

  expect(onCancel).toHaveBeenCalled();
});

test("asks me to add a skill first when I offer none", () => {
  const { onCancel } = renderForm({ myOffered: [] });

  expect(
    screen.getByText("Add a skill you offer on My profile first.")
  ).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Send request" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onCancel).toHaveBeenCalled();
});

test("says so when they offer no skills", () => {
  renderForm({ receiver: { ...bob, offered: [] } });

  expect(screen.getByText("Bob offers no skills yet.")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Send request" })).toBeNull();
});
