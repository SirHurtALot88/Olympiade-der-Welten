"use client";

/** „Zu haben“ auf dem Markt: die Rechnung steht in `lib/market/zu-haben-eintraege.ts`, hier nur Nachladen und Auswahl. */
import { useMemo, useState } from "react";

import { useWunschGehaelter } from "@/app/foundation/transfermarkt-modern/wunsch-gehalt";
import type { useMarktFeed } from "@/app/foundation/transfermarkt-modern/tm-daten";
import type { WochenSeitenProps } from "@/app/foundation/saison-woche/types";
import { zuHabenEintraege, zuHabenLage, zuHabenVorauswahl } from "@/lib/market/zu-haben-eintraege";

export function useZuHaben(props: WochenSeitenProps, feed: ReturnType<typeof useMarktFeed>, saveStand: number) {
  const { gameState, teamId, saveId, source, halt } = props;
  const [offenId, setOffenId] = useState<string | null>(null);
  const lage = useMemo(() => zuHabenLage(gameState, teamId), [gameState, teamId]);
  const roh = useMemo(() => zuHabenVorauswahl(gameState, teamId, feed.items, lage), [gameState, teamId, feed.items, lage]);
  const vorauswahl = useMemo(() => roh.map((r) => r.item), [roh]);
  const { items: mitGehalt } = useWunschGehaelter({ items: vorauswahl, saveId, teamId, stand: saveStand, aktiv: source === "sqlite", alle: true });
  const gehaltOffen = mitGehalt.some((item) => "gehaltOffen" in item && item.gehaltOffen);
  const winterWoche = halt.woche.art === "winterpause" ? halt.woche.imBlock : 1;
  const eintraege = useMemo(
    () => (gehaltOffen ? [] : zuHabenEintraege(gameState, teamId, roh, mitGehalt, lage, winterWoche)),
    [gameState, teamId, roh, mitGehalt, gehaltOffen, lage, winterWoche],
  );
  const offen = eintraege.find((e) => e.item.playerId === offenId) ?? null;
  return { eintraege, offen, oeffnen: setOffenId, laedt: feed.busy || gehaltOffen, fehler: feed.fehler };
}
