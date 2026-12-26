export const runtime = "nodejs";
// Der Schalter wird erst zur Laufzeit gelesen.
export const dynamic = "force-dynamic";

import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import { isAuthEnabled } from "@/lib/auth/config";
import { getSessionUser } from "@/lib/auth/session";
import { pcAbgleichRolle } from "@/lib/pc-abgleich/schalter";

/** Eigene Figuren liegen nur auf dem Server: am PC öffnet sich deshalb die Website, sonst blieben sie auf dem PC zurück. */
const WEBSITE = (process.env.OLY_LOKAL_WEBSITE ?? "https://olympiade.duckdns.org").replace(/\/$/, "");

export default async function WerkstattLayout({ children }: { children: ReactNode }) {
  if (pcAbgleichRolle() === "pc") redirect(`${WEBSITE}/werkstatt`);
  if (isAuthEnabled() && !(await getSessionUser())) redirect("/login");
  return children;
}
