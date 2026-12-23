// Runs after `vite build` on Netlify. Writes dist/_redirects so that:
//   /api/*  is proxied to the Express API on alwaysdata (API_URL, set in Netlify's environment variables)
//   /*      falls back to index.html, so React Router pages survive a refresh.
import { writeFileSync } from "node:fs";

const raw = (process.env.API_URL || "").trim().replace(/\/+$/, "");
let api;
try {
  api = new URL(raw);
} catch {
  console.error('API_URL is missing or invalid. In Netlify set it to your alwaysdata address, e.g. "https://myaccount.alwaysdata.net".');
  process.exit(1);
}
if (api.protocol !== "https:") {
  console.error("API_URL must start with https:// so logins stay encrypted.");
  process.exit(1);
}

const rules = [`/api/*  ${api.origin}/api/:splat  200!`, "/*  /index.html  200"];
writeFileSync(new URL("../dist/_redirects", import.meta.url), rules.join("\n") + "\n");
console.log(`Wrote dist/_redirects: /api/* -> ${api.origin}/api/`);
