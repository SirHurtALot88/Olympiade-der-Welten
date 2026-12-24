export const runtime = "nodejs";
// Der Schalter wird erst zur Laufzeit gelesen.
export const dynamic = "force-dynamic";

import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import { PcAbgleichAnzeige } from "@/components/pc-abgleich/PcAbgleichAnzeige";
import { isAuthEnabled } from "@/lib/auth/config";
import { getSessionUser } from "@/lib/auth/session";
import { pcAbgleichRolle } from "@/lib/pc-abgleich/schalter";

export default async function FoundationLayout({ children }: { children: ReactNode }) {
  if (isAuthEnabled()) {
    const user = await getSessionUser();
    if (!user) {
      redirect("/login");
    }
  }

  // PC-Abgleich: nur eingeschaltet im Baum (Standard aus, `lib/pc-abgleich/schalter.ts`).
  if (pcAbgleichRolle() === "aus") return children;
  return (
    <>
      {children}
      <PcAbgleichAnzeige />
    </>
  );
}
