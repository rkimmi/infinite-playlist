import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Matches the "@/*" path in tsconfig.json
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
});
