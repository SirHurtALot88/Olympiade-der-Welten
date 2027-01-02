/**
 * WAS DER BROWSER VOM SPIELER-TISCH SIEHT (28.12., Schritt 6b). Eine schmale Antwort, Feld fuer Feld zusammengesetzt: keine Schwellen, keine
 * „Zusage ab“-Zahl, keine Karrierejahre, kein Potenzial, keine Vorschau und kein Spielstand. Server-seitig; der Browser importiert nur die Typen.
 */
import { tischBringt, type TischBringt } from "@/lib/contracts/spieler-tisch-bringt";
import { spielerTischLesen, type SpielerTischAngebot, type SpielerTischGrund } from "@/lib/contracts/spieler-tisch";
import { SPIELER_TISCH, FENSTER_NAME, type SpielerTischAntwort, type SpielerTischStand } from "@/lib/contracts/spieler-tisch-kern";
import { spielerTischLage } from "@/lib/contracts/spieler-tisch-stand";
import { AUFSCHLAG_IN_ICH_FORM, eroeffnungsSatz, grundInIchForm, inGeschlecht, tischGeld } from "@/lib/contracts/spieler-tisch-texte";
import type { ContractActionPreview } from "@/lib/contracts/contract-renewal-service";
import type { VertragsPunkteAnsicht, VertragsPunkteWahl } from "@/lib/contracts/vertrags-punkte";
import type { GameState } from "@/lib/data/olyDataTypes";
import { klauselGehaltFaktor, type Werbeklausel } from "@/lib/marketing/marketing-modell";
import { buildSharedRankMap } from "@/lib/foundation/player-discipline-rank-core";
import { tischWuensche, type TischWuensche } from "@/lib/contracts/spieler-wuensche-ansicht";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { alleTraitsVon } from "@/lib/marketing/marketing-klausel";
import { vertragsCharakterText, vertragsCharakterVon, type VertragsCharakter } from "@/lib/persoenlichkeit/vertrags-charakter";
import type { PersistedSaveGame } from "@/lib/persistence/types";
import { pronomen, type PronomenKey } from "@/lib/text/pronomen";

export type TischGrundZeile = { satz: string; dafuer: boolean };

export type TischAnsichtDaten = {
  /** Aendert sich mit jeder gemerkten Runde; ein Gebot zu einem alten Stand wird nicht noch einmal gebucht. */
  marke: string;
  offen: boolean;
  grundZu: "schon_einig" | "gespraech_beendet" | "geduld_verbraucht" | null;
  fenster: string;
  geduld: number;
  geduldHoechstens: number;
  /** Sein letztes Wort, wenn das Gespraech zu ist. */
  schlussSatz: string | null;
  hoechstesGebot: number | null;
  verlauf: Array<{ fenster: string; spieltag: number; gehalt: number; laufzeit: number; antwort: SpielerTischAntwort; verlangt: number }>;
  charakter: { wort: string; satz: string } | null;
  /** Fuer „er/sie/es“ in den Texten am Tisch. */
  geschlecht: PronomenKey;
  eroeffnung: string | null;
  gruende: TischGrundZeile[];
  heute: number;
  restSaisons: number;
  marktwert: number | null;
  /** Kasten „Nutzen fürs Team“: Werte, Disziplinen mit Kaderrang, Alter, Form. */
  bringt: TischBringt | null;
  kaderRang: { rang: number; von: number } | null;
  /** Gewaehltes Paket (der Server setzt die Ausgangslage). */
  paket: { laufzeit: number; wahl: VertragsPunkteWahl | null; werbeklausel: Werbeklausel; form: "balanced" | "front_loaded" | "back_loaded" };
  verlangt: number | null;
  /** Sein erster Wunsch, wenn er feststeht (Gehaltsgespraech); sonst merkt ihn sich die Oberflaeche. */
  ersterWunsch?: number;
  laufzeiten: Array<{ laufzeit: number; forderung: number | null; nurZumVollenPreis: boolean; gesperrt: string[] }>;
  vertragsPunkte: VertragsPunkteAnsicht | null;
  /** Nur mit der Regel `spielerWuensche`. */
  wuensche: TischWuensche | null;
  /** Nur wo die Werbeklausel je Vertrag waehlbar ist. */
  werbeklauselWaehlbar: Array<{ wert: Werbeklausel; faktor: number }> | null;
  /** Faktor, mit dem das verhandelte Gehalt im Vertrag steht (Werbung); 1 = unveraendert. */
  gehaltFaktor: number;
  abSpieltag: number | null;
  /** Haengt es am Klub (Kasse, Vorstand, Regeln): kostet keine Geduld. */
  klubSperren: string[];
  gehenLassen: { verkaufswert: number | null } | null;
  /** Gehalts-Poker: Grund, Bausteine (Hover) und was er ohne Poker verlangte. Nie der Bluff. */
  poker: { grund: string; bausteine: string[]; wert: number; forderung: number; kurzZumWert: boolean } | null;
};

const marke = (s: SpielerTischStand) => `${s.seasonId}:${s.fenster}:${s.phase}:${s.geduld}:${s.verlauf.length}`;
export const standMarke = marke;

/** Sperren, die am Angebot haengen: die zeigt der Tisch nicht als Klub-Hindernis, sie sind seine Antwort. */
const ANGEBOT_ODER_ER = new Set([
  "morale_refuses_extension",
  "morale_soeldner_preis",
  "zwei_ja_spieler_nein",
  "early_renewal_player_unhappy",
  "negotiation_verdict_rejected",
  "early_renewal_salary_below_current",
  "unter_schmerzgrenze",
  "offer_below_expected_salary",
]);

export function gruendeAus(vorschau: ContractActionPreview): { zeilen: TischGrundZeile[]; ichForm: string | null } {
  const zeilen: TischGrundZeile[] = [];
  const ich: string[] = [];
  if (vorschau.wechselWunschHinweis) zeilen.push({ satz: vorschau.wechselWunschHinweis, dafuer: false });
  // GEHALTS_POKER: der Grund zuerst, sonst geht er in den drei Zeilen unter.
  const poker = vorschau.negotiationPreview?.gehaltsPoker;
  if (poker) {
    zeilen.push({ satz: poker.grund, dafuer: false });
    ich.push("Ich weiß, was ich draußen bekommen kann.");
  }
  const zweiJa = [...(vorschau.zweiJa?.spieler.gruende ?? [])].sort((a, b) => Number(a.dafuer) - Number(b.dafuer) || b.staerke - a.staerke);
  for (const g of zweiJa) {
    zeilen.push({ satz: g.satz, dafuer: g.dafuer });
    const s = !g.dafuer ? grundInIchForm(g.satz) : null;
    if (s) ich.push(s);
  }
  for (const a of vorschau.negotiationPreview?.forderungAufschlaege?.zeilen ?? []) {
    zeilen.push({ satz: a.grund, dafuer: false });
    const s = AUFSCHLAG_IN_ICH_FORM[a.key];
    if (s) ich.push(s);
  }
  const eindeutig = zeilen.filter((z, i) => zeilen.findIndex((x) => x.satz === z.satz) === i);
  return { zeilen: eindeutig.slice(0, 3), ichForm: ich[0] ?? null };
}

export function charakterVon(gameState: GameState, playerId: string): { typ: VertragsCharakter; anzeige: { wort: string; satz: string } | null } {
  const spieler = gameState.players.find((p) => p.id === playerId);
  if (!spieler) return { typ: "profi", anzeige: null };
  const typ = vertragsCharakterVon(spieler);
  return { typ, anzeige: vertragsCharakterText(typ, pronomen(spieler).key === "f") };
}

export type TischWunsch = Partial<Omit<SpielerTischAngebot, "gehalt" | "laufzeit">> & { laufzeit?: number | null };

/** Das Paket, mit dem der Tisch aufmacht: die zuletzt gebotene Laufzeit, sonst 2 (vorzeitig: die kuerzeste erlaubte). */
function startLaufzeit(save: PersistedSaveGame, teamId: string, playerId: string): number {
  const letzte = spielerTischLage(save.gameState, teamId, playerId).stand.verlauf.at(-1)?.laufzeit;
  if (letzte) return letzte;
  const rest = save.gameState.rosters.find((r) => r.teamId === teamId && r.playerId === playerId)?.contractLength ?? 1;
  return Math.min(5, Math.max(2, rest > 1 ? rest + 1 : 2));
}

export function tischAnsicht(e: { save: PersistedSaveGame; teamId: string; playerId: string; wunsch?: TischWunsch }): { ok: true; daten: TischAnsichtDaten } | { ok: false; grund: SpielerTischGrund } {
  const { save, teamId, playerId } = e;
  const gameState = save.gameState;
  const w = e.wunsch ?? {};
  const laufzeit = Math.min(5, Math.max(1, Math.round(w.laufzeit ?? startLaufzeit(save, teamId, playerId))));
  const form = w.form ?? "balanced";
  const werbeklausel = w.werbeklausel ?? 0;
  const lese = (wahl: VertragsPunkteWahl | null, mitOptionen: boolean) =>
    spielerTischLesen({ save, teamId, playerId, angebot: { laufzeit, form, wahl, werbeklausel }, mitOptionen });
  let wahl = w.wahl ?? null;
  if (!wahl) {
    // Die Ausgangslage am Tisch (erwartete Rolle, verlangte Klauseln) festhalten, damit Lesen und Bieten dasselbe Paket meinen.
    const vorab = lese(null, false);
    if (!vorab.ok) return vorab;
    wahl = vorab.ansicht.vorschau.vertragsPunkte?.wahl ?? null;
  }
  const antwort = lese(wahl, true);
  if (!antwort.ok) return antwort;
  const { lage, optionen, verlangt, vorschau } = antwort.ansicht;
  const stand = lage.stand;
  const eintrag = gameState.rosters.find((r) => r.teamId === teamId && r.playerId === playerId)!;
  const spieler = gameState.players.find((p) => p.id === playerId);
  const charakter = charakterVon(gameState, playerId);
  const geschlecht = pronomen(spieler).key;
  const { zeilen, ichForm } = gruendeAus(vorschau);
  const kaderSpieler = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const ovr = buildSharedRankMap(gameState.players.filter((p) => kaderSpieler.has(p.id)).map((p) => ({ playerId: p.id, value: typeof p.ovr === "number" ? p.ovr : null })));
  const ovrRang = ovr.get(playerId);
  const klausel = vorschau.klausel;
  const traits = spieler ? alleTraitsVon(spieler) : [];
  const abgang = vorschau.abgang;
  const wuensche = vorschau.negotiationPreview?.wuensche
    ? tischWuensche(vorschau.negotiationPreview.wuensche, { alter: spieler ? alterVonSpieler(gameState, spieler.id) : null, traits, geschlecht })
    : null;
  // Kostet die gewuenschte Laufzeit trotz Wunsch mehr als die gewaehlte, steht das als Haken da.
  for (const w of wuensche?.liste ?? []) {
    const dort = w.saisons != null && !w.erfuellt ? optionen.find((o) => o.laufzeit === w.saisons)?.forderung : null;
    if (dort != null && verlangt != null && dort > verlangt + 0.005) w.haken = `Bei ${w.saisons} Saisons verlangt ${inGeschlecht("er", geschlecht)} trotzdem ${tischGeld(dort)} statt ${tischGeld(verlangt)}.`;
  }
  return {
    ok: true,
    daten: {
      marke: marke(stand),
      offen: lage.offen,
      grundZu: lage.offen ? null : lage.grund,
      fenster: FENSTER_NAME[stand.fenster],
      geduld: stand.geduld,
      geduldHoechstens: SPIELER_TISCH.geduld,
      schlussSatz: lage.offen ? null : (stand.satz ?? null),
      hoechstesGebot: stand.hoechstesGebot,
      verlauf: stand.verlauf.map((r) => ({ fenster: FENSTER_NAME[r.fenster], spieltag: r.spieltag, gehalt: r.gehalt, laufzeit: r.laufzeit, antwort: r.antwort, verlangt: r.verlangt })),
      charakter: charakter.anzeige,
      geschlecht,
      // Der Satz passt zum staerksten Grund: wer unbedingt bleiben will, eroeffnet nicht mit einem Vorbehalt.
      eroeffnung:
        verlangt == null
          ? null
          : wuensche && wuensche.bleibeBetrag > 0
            ? `${eroeffnungsSatz(charakter.typ, verlangt, null)} ${wuensche.bleibeTitel.startsWith("Bleibt gern") ? "Ich bleibe gern hier." : "Ich will unbedingt hier bleiben."}`
            : eroeffnungsSatz(charakter.typ, verlangt, ichForm),
      gruende: zeilen.map((z) => ({ ...z, satz: inGeschlecht(z.satz, geschlecht) })),
      heute: eintrag.salary ?? 0,
      restSaisons: eintrag.contractLength ?? 1,
      marktwert: abgang?.marktwert ?? null,
      bringt: tischBringt(gameState, teamId, playerId),
      kaderRang: ovrRang ? { rang: ovrRang, von: kaderSpieler.size } : null,
      paket: { laufzeit, wahl, werbeklausel, form },
      verlangt,
      laufzeiten: optionen.map((o) => ({ ...o, gesperrt: o.gesperrt.filter((g) => !ANGEBOT_ODER_ER.has(g)) })),
      vertragsPunkte: vorschau.vertragsPunkte ?? null,
      wuensche,
      werbeklauselWaehlbar:
        klausel && !klausel.teamSatz
          ? ([-1, 0, 1] as Werbeklausel[])
              .filter((k) => klausel.zeilen.some((z) => z.klausel === k && z.erlaubt))
              .map((k) => ({ wert: k, faktor: klauselGehaltFaktor(k, traits) }))
          : null,
      gehaltFaktor: klausel && klausel.basisGehalt > 0 ? klauselGehaltFaktor(klausel.teamSatz ? 0 : werbeklausel, traits) : 1,
      abSpieltag: vorschau.inSaison?.abSpieltag ?? null,
      klubSperren: vorschau.blockingReasons.filter((g) => !ANGEBOT_ODER_ER.has(g)),
      poker: (() => {
        const p = vorschau.negotiationPreview?.gehaltsPoker;
        return p ? { grund: p.grund, bausteine: p.bausteine, wert: p.wert, forderung: p.forderung, kurzZumWert: p.kurzZumWert } : null;
      })(),
      gehenLassen: abgang?.freigabeMoeglich ? { verkaufswert: abgang.verkaufswert } : null,
    },
  };
}
