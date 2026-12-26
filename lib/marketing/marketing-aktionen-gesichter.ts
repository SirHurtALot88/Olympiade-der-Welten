/**
 * MARKETING-AKTIONEN, Gesichter (26.12.): NUR ANZEIGE. Die Kader-Aktionen zeigen statt des Wappens je einen eigenen Spieler mit einem Satz,
 * nach Wesenszuegen gewaehlt (dieselbe Haltung wie bei den Ereignis-Briefen). Keine Wirkung haengt daran. Je Aktion ein anderer Spieler,
 * im Abschnitt gleichbleibend (Saat aus Saison, Team, Abschnitt und Aktion).
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { haltungVon, type Anlass, type Haltung } from "@/lib/ereignisse/charakter";
import { aktuelleSaisonId } from "@/lib/ereignisse/buch";
import type { MarketingAktionId } from "@/lib/marketing/marketing-aktionen-buch";

export type AktionsGesicht = { playerId: string; satz: string };

type Rolle = {
  anlass: Anlass;
  /** Wen die Aktion zuerst zeigt. */
  reihenfolge: Haltung[];
  satz: (name: string, haltung: Haltung, grund: string) => string;
};

/** Reihenfolge der Vergabe; das Derbyfest zuletzt, damit sein Erscheinen die anderen Gesichter nicht verschiebt. */
const ROLLEN: ReadonlyArray<[MarketingAktionId, Rolle]> = [
  [
    "sponsorenabend",
    {
      anlass: "auftritt",
      reihenfolge: ["stoert", "neutral", "mag"],
      // Ohne den Grund der Haltung: der spricht von Fans, hier geht es um Sponsoren.
      satz: (n, h) => (h === "stoert" ? `${n} mault schon jetzt über den Abend im Anzug.` : `${n} muss dafür in den Anzug.`),
    },
  ],
  [
    "familientag",
    {
      anlass: "auftritt",
      reihenfolge: ["mag", "neutral", "stoert"],
      satz: (n, h, g) => (h === "mag" ? `${n} geht vorneweg: ${g}.` : `${n} steht am Autogrammtisch.`),
    },
  ],
  [
    "schulen",
    {
      anlass: "auftritt",
      reihenfolge: ["mag", "neutral", "stoert"],
      satz: (n, h, g) => (h === "mag" ? `${n} ist als Erstes dabei: ${g}.` : `${n} stellt sich den Fragen der Kinder.`),
    },
  ],
  [
    "derbyfest",
    {
      anlass: "rede",
      reihenfolge: ["mag", "neutral", "stoert"],
      satz: (n, h, g) => (h === "mag" ? `${n} heizt die Menge an: ${g}.` : `${n} soll auf die Bühne.`),
    },
  ],
];

/** Kleine feste Streuung aus einem Text (FNV-1a, kein Zufall). */
function streu(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function aktionsGesichter(gameState: GameState, teamId: string, block: number, vergeben: ReadonlyArray<string>): Partial<Record<MarketingAktionId, AktionsGesicht>> {
  const imKader = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const kader = gameState.players.filter((p: Player) => imKader.has(p.id));
  const belegt = new Set(vergeben);
  const saat = `${aktuelleSaisonId(gameState)}|${teamId}|${block}`;
  const aus: Partial<Record<MarketingAktionId, AktionsGesicht>> = {};
  for (const [aktion, rolle] of ROLLEN) {
    const beste = kader
      .filter((p) => !belegt.has(p.id))
      .map((p) => ({ p, ...haltungVon(p, rolle.anlass) }))
      .sort((a, b) => rolle.reihenfolge.indexOf(a.haltung) - rolle.reihenfolge.indexOf(b.haltung) || streu(`${saat}|${aktion}|${a.p.id}`) - streu(`${saat}|${aktion}|${b.p.id}`))[0];
    if (!beste) continue;
    belegt.add(beste.p.id);
    aus[aktion] = { playerId: beste.p.id, satz: rolle.satz(beste.p.name, beste.haltung, beste.grund) };
  }
  return aus;
}
