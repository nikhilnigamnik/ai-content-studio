import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: ["./lib/db-schema.ts", "./lib/db-schema-platform.ts"],
  out: "./drizzle",
});
