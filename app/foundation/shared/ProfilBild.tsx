"use client";

import type { ReactNode } from "react";

import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";

import "./profil-bild.css";

/**
 * BILD-LINKS (02.01., Chris): Porträt bzw. Wappen anklickbar, ohne das Layout zu ändern. Die Hülle hat keinen eigenen Kasten
 * (`display: contents`), das Bild behält Größe und Position seines Rahmens. Per Tastatur bleibt der Weg über den Namen daneben.
 */
export function SpielerBildLink({ id, children }: { id: string | null | undefined; children: ReactNode }) {
  return (
    <SpielerLink id={id} als="span" className="pl-bild">
      {children}
    </SpielerLink>
  );
}

export function TeamBildLink({ id, children }: { id: string | null | undefined; children: ReactNode }) {
  return (
    <TeamLink id={id} als="span" className="pl-bild">
      {children}
    </TeamLink>
  );
}
