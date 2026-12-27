import { loadImportedPlayerStats } from "@/lib/data/playerStatsAdapter";
import { traitAnzeige } from "@/lib/traits/trait-anzeige";
import {
  CANONICAL_NEGATIVE_TRAITS,
  CANONICAL_POSITIVE_TRAITS,
  PROGRESSION_CLASS_ORDER,
} from "@/lib/training/class-progression-config";
import type { Player } from "@/lib/data/olyDataTypes";
import { mitRamonaPersoenlichkeit } from "@/lib/werkstatt/ramona-bestand";
import type { WerkstattListen } from "@/lib/werkstatt/typen";

/** Datenmüll bzw. Einzelfall im Bestand, nicht zur Auswahl. */
const MUELL = new Set(["Klasse", "Aquatic"]);

let bestand: Player[] | null = null;
/** Die Spielerliste, wie ein neues Spiel sie bekommt (ohne Chris' Änderungen), nur lesend und je Prozess einmal geladen. */
export function werkstattBestand(): Player[] {
  bestand ??= loadImportedPlayerStats().map(mitRamonaPersoenlichkeit);
  return bestand;
}

function nachHaeufigkeit(werte: Array<string | null | undefined>): string[] {
  const zahl = new Map<string, number>();
  for (const w of werte) if (w) zahl.set(w, (zahl.get(w) ?? 0) + 1);
  return [...zahl].sort((a, b) => b[1] - a[1]).map(([w]) => w);
}

export const GESINNUNG: Record<string, string> = {
  "R-G": "rechtschaffen gut", "R-N": "rechtschaffen neutral", "R-B": "rechtschaffen böse",
  "N-G": "neutral gut", N: "neutral", "N-B": "neutral böse",
  "C-G": "chaotisch gut", "C-N": "chaotisch neutral", "C-B": "chaotisch böse",
};

let listen: WerkstattListen | null = null;
export function werkstattListen(): WerkstattListen {
  const spieler = werkstattBestand();
  listen ??= {
    klassen: [...PROGRESSION_CLASS_ORDER],
    rassen: nachHaeufigkeit(spieler.map((p) => p.race)),
    unterklassen: nachHaeufigkeit(spieler.flatMap((p) => p.subclasses ?? [])).filter((u) => !MUELL.has(u)),
    gesinnung: GESINNUNG,
    geschlecht: { m: "männlich", f: "weiblich", n: "neutral/ohne" },
    guteTraits: Object.fromEntries(CANONICAL_POSITIVE_TRAITS.map((t) => [t, traitAnzeige(t)])),
    schlechteTraits: Object.fromEntries(CANONICAL_NEGATIVE_TRAITS.map((t) => [t, traitAnzeige(t)])),
  };
  return listen;
}
