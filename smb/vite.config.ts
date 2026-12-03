import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Served from followuphub.ai/small-business: the main site's build copies
// dist/ into its own dist/small-business (see ../scripts/build-smb.mjs).
const assignedPort = Number(process.env.PORT) || undefined;

export default defineConfig({
  base: "/small-business/",
  plugins: [react(), tailwindcss()],
  server: { port: assignedPort ?? 5174 },
  preview: { port: assignedPort ?? 4174 },
});
