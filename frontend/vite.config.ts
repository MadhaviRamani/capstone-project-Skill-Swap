import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    // The backend allows exactly this origin (CORS), so do not change the port.
    port: 5173,
    strictPort: true,
    // In development, send /api requests to the backend.
    proxy: {
      "/api": "http://localhost:3001",
    },
  },
  // Vitest settings live here. Do not add a vitest.config.ts: it would take priority over this file.
  test: {
    environment: "jsdom",
    setupFiles: "./src/setupTests.ts",
    include: ["src/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      reportsDirectory: "./coverage",
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/**/*.test.{ts,tsx}",
        "src/setupTests.ts",
        "src/vite-env.d.ts",
      ],
    },
  },
});
