import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// Vitest globals are off, so Testing Library cannot clean up by itself: unmount after every test.
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
