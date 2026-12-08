import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import SkillList from "./SkillList";

function renderList(
  overrides: Partial<{
    skills: string[];
    onAdd: (name: string) => Promise<void>;
    onRemove: (name: string) => Promise<void>;
  }> = {}
) {
  const props = {
    skills: ["Guitar", "C++ & Rust"],
    onAdd: vi.fn(() => Promise.resolve()),
    onRemove: vi.fn(() => Promise.resolve()),
    ...overrides,
  };
  render(
    <SkillList
      title="Skills I offer"
      inputLabel="New skill I offer"
      {...props}
    />
  );
  return props;
}

test("shows the skills with a Remove button each", () => {
  renderList();

  expect(
    screen.getByRole("heading", { name: "Skills I offer" })
  ).toBeInTheDocument();
  expect(screen.getByText("Guitar")).toBeInTheDocument();
  expect(screen.getByText("C++ & Rust")).toBeInTheDocument();
  expect(screen.getAllByRole("button", { name: /^Remove / })).toHaveLength(2);
});

test("says so when the list is empty", () => {
  renderList({ skills: [] });

  expect(screen.getByText("No skills yet.")).toBeInTheDocument();
  expect(screen.queryByRole("list")).toBeNull();
});

test("adds the typed skill and clears the field", async () => {
  const { onAdd } = renderList();

  fireEvent.change(screen.getByLabelText("New skill I offer"), {
    target: { value: "Chess" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add" }));

  expect(onAdd).toHaveBeenCalledWith("Chess");
  await vi.waitFor(() =>
    expect(screen.getByLabelText("New skill I offer")).toHaveValue("")
  );
});

test("shows the API's error and keeps the text when adding fails", async () => {
  renderList({
    onAdd: () => Promise.reject(new Error("Skill already in this list")),
  });

  fireEvent.change(screen.getByLabelText("New skill I offer"), {
    target: { value: "guitar" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Skill already in this list"
  );
  expect(screen.getByLabelText("New skill I offer")).toHaveValue("guitar");
});

test("removes a skill with its button", () => {
  const { onRemove } = renderList();

  fireEvent.click(screen.getByRole("button", { name: "Remove C++ & Rust" }));

  expect(onRemove).toHaveBeenCalledWith("C++ & Rust");
});

test("shows the API's error when removing fails", async () => {
  renderList({
    onRemove: () => Promise.reject(new Error("Not logged in")),
  });

  fireEvent.click(screen.getByRole("button", { name: "Remove Guitar" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Not logged in");
});
