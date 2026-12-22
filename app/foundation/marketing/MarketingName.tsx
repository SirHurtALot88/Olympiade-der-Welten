"use client";

import { NamenLink } from "@/components/foundation/broadcast/NamenLink";

/** Spielername im Marketing als Link zum Profil (22.12.); ohne Rückruf bleibt er Text. */
export function MarketingName({ id, name, onOpenPlayer }: { id: string; name: string; onOpenPlayer?: (playerId: string) => void }) {
  if (!onOpenPlayer) return <>{name}</>;
  return (
    <NamenLink als="span" onOpen={() => onOpenPlayer(id)} titel={`${name} · Spielerprofil öffnen`} testId="mk-spielername">
      {name}
    </NamenLink>
  );
}
