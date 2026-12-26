export const runtime = "nodejs";
// Der Schalter wird erst zur Laufzeit gelesen.
export const dynamic = "force-dynamic";

import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import { isAuthEnabled } from "@/lib/auth/config";
import { getSessionUser } from "@/lib/auth/session";

export default async function WerkstattLayout({ children }: { children: ReactNode }) {
  if (isAuthEnabled() && !(await getSessionUser())) redirect("/login");
  return children;
}
