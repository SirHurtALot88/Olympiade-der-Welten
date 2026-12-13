import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  // apps/LEC ist eine eigenstaendige App im Oly-Monorepo mit eigenem
  // package-lock.json -- ohne diese Angabe waehlt Next.js faelschlich den
  // Repo-Root (wegen des zweiten Lockfiles dort) als Workspace-Root.
  outputFileTracingRoot: __dirname,
  // Bauzeit der laufenden Version (Anzeige in der Seitenleiste und /api/health, Chris 02.12.2026): wird beim Bauen eingesetzt,
  // also genau dann, wenn der Stand auf dem Server ankommt. auto-deploy.sh darf sie ueberschreiben.
  env: { LEC_BUILT_AT: process.env.LEC_BUILT_AT || new Date().toISOString() },
  eslint: {
    ignoreDuringBuilds: true,
  },
  // Die App ist bewusst "unlisted" (eigene Subdomain ohne Verlinkung von der
  // Oly, siehe KONZEPT §4.2) -- zusaetzlich zu public/robots.txt und der
  // Middleware setzt das hier fuer ALLE Routen (auch statische Assets) den
  // Header, damit die URL nicht versehentlich indexiert wird.
  // Game Ranking (Chris 05.12.2026): die Seite liegt als statische Datei unter public/game-ranking/.
  async rewrites() {
    return [{ source: "/game-ranking", destination: "/game-ranking/index.html" }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      // Game Ranking (Chris 12.12.2026, „schneller laden“): die Schriftdateien ändern sich nie, der Browser darf sie behalten.
      {
        source: "/game-ranking/fonts/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
