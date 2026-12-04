import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vitest/config";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    environment: "node", // the code under test is pure; tests stub the few browser APIs they need
    include: ["src/**/*.test.ts"],
  },
});
