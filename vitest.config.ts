import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    // Selalu database khusus uji, tidak pernah database asli.
    env: { DATABASE_URL: process.env.TEST_DATABASE_URL ?? "mysql://root@127.0.0.1:3306/inventaris_test" },
    fileParallelism: false,
    testTimeout: 20_000,
  },
});
