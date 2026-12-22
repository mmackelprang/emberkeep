import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig({
  // Preact's JSX runtime, without the Preact preset (which would add Babel).
  oxc: { jsx: { importSource: "preact" } },
  plugins: [cloudflare()],
});
