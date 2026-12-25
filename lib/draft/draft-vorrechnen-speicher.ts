/**
 * VORGERECHNETE KI-BEWERTUNGEN IM DRAFT (24.12., Chris: „unter 10 Sekunden“). Der teure Teil eines KI-Picks ist die Bewertung
 * (`bewerteKiPick`, rund 0,3 s), das Buchen kostet ein Zehntel davon. Während der Mensch überlegt, rechnet `draft-vorrechnen.ts` die
 * Bewertungen der folgenden KI-Züge vor; der echte Lauf geht denselben Weg wie immer und schlägt sie hier nur nach. Wahl, Kauf und
 * Buchung bleiben unverändert.
 *
 * GLEICHES ERGEBNIS, zwei Riegel:
 *  1. KETTE: die Werte gelten nur, solange am Spielstand seit dem Vorrechnen nichts anderes geschrieben wurde als die eigenen Draft-Züge
 *     (Pick des Menschen, KI-Happen). Jeder andere Schreibvorgang ändert die Stand-Kennung, dann wird normal gerechnet.
 *  2. SCHLÜSSEL je Zug: Reihenfolge und Spieler aller bisherigen Einträge, alle Kassen und Kader, die Apron-Linien und die Verträge des
 *     Teams am Zug. Ein anderer Pick des Menschen trifft nie. Gehalt und Länge SEINES Vertrags stehen bewusst nicht darin: die Bewertung
 *     eines anderen Teams liest sie nicht (Wächter `tests/draft-vorrechnen.test.ts`), sie wirken nur über die Apron-Linien.
 */
import { createHash } from "node:crypto";

import type { GameState, LigaDraftZustand } from "@/lib/data/olyDataTypes";
import type { VorgerechneterLauf } from "@/lib/draft/draft-lauf-uebernahme";
import { draftVorrechnungStand as zaehler } from "@/lib/draft/draft-vorrechnen-stand";
import { bewerteKiPick, type LigaDraftKiBewertung } from "@/lib/draft/liga-draft-ki";
import { istNurImSpeicher } from "@/lib/persistence/gesammelt-speichern";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { resolveSeasonApronLinesForTeam } from "@/lib/season/apron-service";

export type DraftBewerten = (eingabe: { gameState: GameState; saveId: string; draft: LigaDraftZustand; teamId: string; topN?: number }) => LigaDraftKiBewertung;

export type DraftVorrechnung = {
  saveId: string;
  /** Stand-Kennung, zu der die Werte gehören. */
  kennung: string;
  bewertungen: Map<string, LigaDraftKiBewertung>;
  /** Was gerade bzw. zuletzt gerechnet wurde (Team und angenommener Pick). */
  auftrag: DraftAuftrag | null;
  abbrechen: (() => void) | null;
  /** Fertig vorgerechnete Züge zum Übernehmen (`draft-lauf-uebernahme.ts`); hält zwei Spielstände, deshalb so kurz wie möglich. */
  lauf: VorgerechneterLauf | null;
};

export type DraftAuftrag = {
  teamId: string;
  playerId: string;
  /** Angenommene Konditionen als Text; `null`: Pick zu Festkonditionen (Anfrage ohne Konditionen). */
  konditionen: string | null;
  /** Was der Pick damit bucht (`draftKaufSchluessel`); `null`, solange unbekannt. */
  ergebnis: string | null;
};

/** Mehr als eine volle Runde je Auswahl; ältere fallen heraus. */
const MAX_BEWERTUNGEN = 300;

/**
 * Höchstens eine Vorrechnung im Prozess (Speicher des Servers). An `globalThis`, weil der Server jede Route einzeln baut: die
 * Verhandlung bucht den Pick über eine andere Route als die, die vorrechnet, und beide müssen denselben Speicher sehen.
 */
const ablage = ((globalThis as Record<symbol, unknown>)[Symbol.for("oly.draftVorrechnung")] ??= { vorrechnung: null }) as { vorrechnung: DraftVorrechnung | null };

/** Was ein Pick bucht; gleicher Text = gleicher Vertrag (Vorschau am Tisch und Buchung liefern dieselben Felder). */
export function draftKaufSchluessel(kauf: {
  offeredSalary?: number | null;
  salary?: number | null;
  gehaltMitKlausel?: number | null;
  contractLength?: number | null;
  contractShape?: string | null;
  klausel?: { gewaehlt: number } | null;
  handgeld?: { betrag: number; aufschlag?: number } | null;
  vertragsPunkte?: { kennung: string } | null;
}): string {
  return JSON.stringify([
    cent(kauf.gehaltMitKlausel ?? kauf.offeredSalary ?? kauf.salary),
    kauf.contractLength ?? null,
    kauf.contractShape ?? null,
    kauf.klausel?.gewaehlt ?? null,
    cent(kauf.handgeld?.betrag),
    cent(kauf.handgeld?.aufschlag),
    kauf.vertragsPunkte?.kennung ?? null,
  ]);
}

export function draftStandKennung(saveId: string): string | null {
  const meta = createSaveRepository().getSaveVersionMetadata(saveId);
  return meta ? `${meta.saveVersion}|${meta.updatedAt}|${meta.contentSignature}` : null;
}

export function laufendeDraftVorrechnung(): DraftVorrechnung | null {
  return ablage.vorrechnung;
}

/** Die Vorrechnung für diesen Stand; passt die vorhandene nicht, wird sie verworfen. */
export function draftVorrechnungFuer(saveId: string, kennung: string): DraftVorrechnung {
  const da = ablage.vorrechnung;
  if (da && (da.saveId !== saveId || da.kennung !== kennung)) verwirfDraftVorrechnung();
  return (ablage.vorrechnung ??= { saveId, kennung, bewertungen: new Map(), auftrag: null, abbrechen: null, lauf: null });
}

/** Ohne `saveId` jede; mit nur die dieses Spielstands. */
export function verwirfDraftVorrechnung(saveId?: string): void {
  const da = ablage.vorrechnung;
  if (!da || (saveId != null && da.saveId !== saveId)) return;
  da.abbrechen?.();
  ablage.vorrechnung = null;
}

/** Geld auf Cent: nach dem Speichern steht es gerundet im Stand, im laufenden Happen noch nicht. */
const cent = (wert: number | null | undefined) => Math.round((wert ?? 0) * 100);

export function bewertungsSchluessel({ gameState, draft, teamId, topN }: { gameState: GameState; draft: LigaDraftZustand; teamId: string; topN?: number }): string {
  const linien = resolveSeasonApronLinesForTeam(gameState, teamId);
  return createHash("sha1")
    .update(
      JSON.stringify([
        teamId,
        topN ?? 3,
        draft.status,
        draft.runde,
        draft.seed,
        draft.verlauf.map((e) => [e.teamId, e.art, e.playerId ?? null, e.grund ?? null]),
        Object.values(draft.teams).map((t) => [t.teamId, t.status]),
        gameState.teams.map((t) => [t.teamId, cent(t.cash)]),
        gameState.rosters.map((r) => `${r.teamId}:${r.playerId}`).sort(),
        [linien.line1, linien.line2],
        gameState.rosters.filter((r) => r.teamId === teamId).map((r) => [r.playerId, cent(r.salary), r.contractLength ?? 0]),
      ]),
    )
    .digest("hex");
}

/** Nachschlagen oder rechnen; `merken` hebt das Gerechnete auf (nur beim Vorrechnen). */
export function bewertenMit(eintraege: DraftVorrechnung, merken: boolean): DraftBewerten {
  return (eingabe) => {
    const schluessel = bewertungsSchluessel(eingabe);
    const da = eintraege.bewertungen.get(schluessel);
    if (da) {
      if (!merken) zaehler.getroffen += 1;
      return da;
    }
    const neu = bewerteKiPick(eingabe);
    if (!merken) zaehler.gerechnet += 1;
    else {
      eintraege.bewertungen.set(schluessel, neu);
      if (eintraege.bewertungen.size > MAX_BEWERTUNGEN) eintraege.bewertungen.delete(eintraege.bewertungen.keys().next().value!);
    }
    return neu;
  };
}

/** Für Messung und Tests: wie oft der echte Lauf nachschlagen konnte bzw. selbst gerechnet hat, und was er übernommen hat. */
export function draftVorrechnungZaehler(): Readonly<typeof zaehler> {
  return zaehler;
}

/** Die Züge sind geschrieben oder passen nicht: die gemerkten Stände freigeben. */
export function verbraucheVorgerechnetenLauf(saveId: string): void {
  const da = ablage.vorrechnung;
  if (da?.saveId === saveId) da.lauf = null;
}

/**
 * Jeder schreibende Draft-Zug läuft hier durch: ein laufendes Vorrechnen hört auf, und passt die Vorrechnung noch zum Stand, bekommt der
 * Zug ihre Werte und sie wandert auf den neuen Stand mit. `zug` muss synchron sein, dann ist sein Schreiben das einzige dazwischen.
 * `weiterrechnen`: `true`, wenn der Schreibvorgang nichts ändert, was die KI liest (Preisauskunft, Verhandlungsrunde am Tisch); als
 * Funktion (Pick des Menschen) entscheidet sie nach dem Zug, ob er genau der angenommene war.
 */
export function mitVorrechnungsKette<T>(
  saveId: string,
  zug: (bewerten: DraftBewerten, lauf: VorgerechneterLauf | null) => T,
  weiterrechnen: boolean | ((auftrag: DraftAuftrag, ergebnis: T) => boolean) = false,
): T {
  const aktuell = ablage.vorrechnung;
  // Das Vorrechnen selbst (nur im Speicher) geht an der Kette vorbei.
  if (istNurImSpeicher() || !aktuell || aktuell.saveId !== saveId) return zug(bewerteKiPick, null);
  const halteAn = () => {
    aktuell.abbrechen?.();
    aktuell.auftrag = null;
  };
  if (weiterrechnen === false) halteAn();
  if (aktuell.kennung !== draftStandKennung(saveId)) {
    verwirfDraftVorrechnung();
    return zug(bewerteKiPick, null);
  }
  const vorher = { ...zaehler };
  const lauf = aktuell.lauf;
  let weiter = weiterrechnen === true;
  try {
    const ergebnis = zug(bewertenMit(aktuell, false), lauf);
    if (typeof weiterrechnen === "function") weiter = aktuell.auftrag != null && weiterrechnen(aktuell.auftrag, ergebnis);
    return ergebnis;
  } finally {
    if (typeof weiterrechnen === "function" && !weiter) {
      halteAn();
      aktuell.lauf = null;
    }
    const getroffen = zaehler.getroffen - vorher.getroffen;
    const gerechnet = zaehler.gerechnet - vorher.gerechnet;
    // Nur KI-Züge zählen (ein Pick des Menschen bewertet nichts): so steht im Server-Protokoll, ob das Vorrechnen gegriffen hat.
    const bericht = lauf?.bericht;
    if (lauf) lauf.bericht = undefined;
    if (getroffen + gerechnet > 0 || bericht) {
      console.info(`[draft-vorrechnen] ${saveId}: ${bericht ? `${bericht}; ` : ""}${getroffen} Bewertungen nachgeschlagen, ${gerechnet} neu gerechnet`);
    }
    const danach = draftStandKennung(saveId);
    if (danach) aktuell.kennung = danach;
    else verwirfDraftVorrechnung();
  }
}
