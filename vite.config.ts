import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Replit serves the dev server through an HTTPS proxy on a *.replit.dev host,
// so we allow that host and route the HMR socket through port 443 when on Replit.
// Locally these have no effect, so `npm run dev` works the same everywhere.
const onReplit = !!process.env.REPL_ID || !!process.env.REPLIT_DEV_DOMAIN;

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    allowedHosts: true,
    ...(onReplit ? { hmr: { clientPort: 443 } } : {}),
  },
});
