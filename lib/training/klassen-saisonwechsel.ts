/**
 * KLASSEN-AUSGLEICH am Saisonwechsel (Stempel `klassenAusgleich`): schreibt Klassen, Akte, Ereignisse und das Buch. Genau einmal je Saison.
 * Die reine Rechnung steht in `klassen-balance.ts`.
 */
import type { GameState, Player, PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";
import { klassenAusgleichFuer } from "@/lib/resolve/klassen-ausgleich";
import { normalizeProgressionClassName, type ProgressionClassName } from "@/lib/training/class-progression-config";
import {
  ausgleicheKlassen,
  besetzungVon,
  KLASSEN_AUSGLEICH_ZAHLEN,
  klasseFuerNeueFigur,
  rangfolge,
  treiber,
  verschiebung,
  werteVektor,
  type KlassenSpieler,
  type KlassenWechsel,
  type KlassenWerte,
} from "@/lib/training/klassen-balance";
import { PROGRESSION_ATTRIBUTE_LABEL } from "@/lib/training/klassen-texte";

/** Ein Satz: warum dieser Wechsel. */
export function wechselGrund(w: KlassenWechsel, werte: KlassenWerte, anker: KlassenWerte): string {
  const teile = treiber(werte, anker, w.von, w.nach)
    .filter((t) => Math.round(t.nach) !== Math.round(t.von))
    .map((t) => `${PROGRESSION_ATTRIBUTE_LABEL[t.attribut]} ${Math.round(t.von)} → ${Math.round(t.nach)}`);
  const anlass = teile.length ? teile.join(", ") : "Werte haben sich verschoben";
  return w.art === "klar"
    ? `${anlass}. Die Werte passen jetzt deutlich zu ${w.nach}.`
    : `${anlass}. ${w.von} und ${w.nach} liegen eng beieinander, ${w.nach} war schwächer besetzt.`;
}

export function wendeKlassenAusgleichAn(gameState: GameState, saisonId: string): GameState {
  if (klassenAusgleichFuer(gameState) !== "neu") return gameState;
  if (gameState.seasonState.klassenBuch?.saisonId === saisonId) return gameState;
  const liste: KlassenSpieler[] = [];
  for (const p of gameState.players) {
    const werte = werteVektor(p.attributeSheetStats);
    const klasse = normalizeProgressionClassName(p.className);
    if (!werte || !klasse) continue;
    const letzter = p.classHistory?.[p.classHistory.length - 1];
    liste.push({ id: p.id, klasse, werte, anker: p.klassenAnker ?? werte, gesperrt: letzter?.reason === "klassen_ausgleich" && saisonNummer(saisonId) - saisonNummer(letzter.seasonId) <= 1 });
  }
  const { wechsel, zuschlag } = ausgleicheKlassen(liste);
  const vonId = new Map(liste.map((s) => [s.id, s] as const));
  const buchZeilen = wechsel.map((w) => {
    const s = vonId.get(w.id)!;
    return { playerId: w.id, von: w.von, nach: w.nach, art: w.art, grund: wechselGrund(w, s.werte, s.anker) };
  });
  const jeSpieler = new Map(buchZeilen.map((z) => [z.playerId, z] as const));
  const createdAt = new Date().toISOString();
  const players = gameState.players.map((p): Player => {
    const z = jeSpieler.get(p.id);
    if (!z) return p.klassenAnker || !vonId.has(p.id) ? p : { ...p, klassenAnker: [...vonId.get(p.id)!.werte] };
    return {
      ...p,
      className: z.nach,
      // Stand das Training auf der alten Klasse, zieht es mit (sonst trainiert er sich sofort zurueck).
      ...(p.trainingClass === z.von ? { trainingClass: z.nach } : {}),
      klassenAnker: [...vonId.get(p.id)!.werte],
      classHistory: [...(p.classHistory ?? []), { seasonId: saisonId, previousClassName: z.von, className: z.nach, reason: "klassen_ausgleich" as const, begruendung: z.grund, createdAt }],
      ...(p.lastOrganicProgression ? { lastOrganicProgression: { ...p.lastOrganicProgression, classBefore: z.von, classAfter: z.nach } } : {}),
    };
  });
  const playerProgressionEvents = gameState.playerProgressionEvents?.map((e) => {
    const z = e.seasonId === saisonId && e.organicMeta ? jeSpieler.get(e.playerId) : undefined;
    return z ? { ...e, organicMeta: { ...e.organicMeta!, classBefore: z.von, classAfter: z.nach } } : e;
  });
  return {
    ...gameState,
    players,
    ...(playerProgressionEvents ? { playerProgressionEvents } : {}),
    seasonState: { ...gameState.seasonState, klassenBuch: { saisonId, zuschlaege: zuschlag, wechsel: buchZeilen } },
  };
}

const saisonNummer = (saisonId: string) => Number(saisonId.match(/(\d+)$/)?.[1] ?? 0);

/** Klasse und Anker für eine neue Figur im laufenden Spiel (Wiedergeburt, Nachfolger, Werkstatt). Ohne Regel: unverändert. */
export function ordneNeueFigurEin(gameState: GameState, spieler: Player): Player {
  if (klassenAusgleichFuer(gameState) !== "neu") return spieler;
  const werte = werteVektor(spieler.attributeSheetStats);
  if (!werte) return spieler;
  const besetzung = besetzungVon(gameState.players.flatMap((p) => {
    const klasse = p.id === spieler.id ? null : normalizeProgressionClassName(p.className);
    return klasse ? [klasse] : [];
  }));
  const className = klasseFuerNeueFigur(spieler.attributeSheetStats as never, besetzung, gameState.seasonState.klassenBuch?.zuschlaege);
  return { ...spieler, className, klassenAnker: werte };
}

export type KlassenPrognose =
  | { art: "wechselt"; nach: ProgressionClassName }
  | { art: "kippe"; nach: ProgressionClassName }
  | null;

/**
 * PROGNOSE im Training: was der Ausgleich am Saisonende mit diesen Werten täte. „wechselt“ = klarer Fall; „kippe“ = knapper Fall,
 * ob er wechselt, entscheidet die Besetzung der Klassen.
 */
export function klassenPrognose(gameState: Pick<GameState, "seasonState" | "season" | "scenarioMeta">, spieler: Player, werteDanach: Partial<Record<PlayerGeneratorAttributeName, number | null>> | null | undefined): KlassenPrognose {
  if (klassenAusgleichFuer(gameState as never) !== "neu") return null;
  const klasse = normalizeProgressionClassName(spieler.className);
  const werte = werteVektor(werteDanach);
  const buch = gameState.seasonState.klassenBuch;
  if (!klasse || !werte || !buch || !spieler.klassenAnker) return null;
  const letzter = spieler.classHistory?.[spieler.classHistory.length - 1];
  if (letzter?.reason === "klassen_ausgleich" && saisonNummer(gameState.season.id) - saisonNummer(letzter.seasonId) <= 1) return null;
  const z = KLASSEN_AUSGLEICH_ZAHLEN;
  const r = rangfolge(werte, buch.zuschlaege);
  const eins = r[0]!;
  const klar = eins.punkte - r[1]!.punkte >= z.klar;
  if (klar && eins.klasse === klasse) return null;
  if (klar && verschiebung(werte, spieler.klassenAnker, klasse, eins.klasse) >= z.schubKlar) return { art: "wechselt", nach: eins.klasse };
  const kandidat = r
    .slice(0, 3)
    .filter((e) => e.klasse !== klasse && eins.punkte - e.punkte <= z.nah)
    .map((e) => ({ k: e.klasse, wert: verschiebung(werte, spieler.klassenAnker!, klasse, e.klasse) - (eins.punkte - e.punkte), schub: verschiebung(werte, spieler.klassenAnker!, klasse, e.klasse) }))
    .filter((e) => e.schub >= z.schubKnapp)
    .sort((a, b) => b.wert - a.wert)[0];
  return kandidat ? { art: "kippe", nach: kandidat.k } : null;
}
