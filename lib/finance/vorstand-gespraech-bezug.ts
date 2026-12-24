/**
 * VORSTAND_GESPRAECH_REGEL „neu": die Texte und Zahlen der Gegenleistungen und Bitten fuer die Seite (Mockup
 * `public/mockups/vorstand-gespraech-13-12.html`: „Was ihm wichtig ist“ links, „Was du anbietest“ in der Mitte). Jede Gegenleistung
 * nennt, WORAUF sie sich bezieht und was bei einem Bruch passiert. Reine Anzeige-Texte; gerechnet wird in `vorstand-gespraech.ts`
 * (gezeigt = gebucht), hier wird nur gelesen.
 */
import { vorstandEinZielAktivFuer } from "@/lib/resolve/vorstand-ein-ziel";
import { lieblingFuerSaison } from "@/lib/board/vorstand-ziele-erweitert";
import { pronomen } from "@/lib/text/pronomen";
import type { GameState, VorstandBitteArt, VorstandZusageArt } from "@/lib/data/olyDataTypes";
import { berechneAnzeigeBudgetStand } from "@/lib/finance/draft-kassen-anzeige";
import { vorstandReglerAktivFuer } from "@/lib/resolve/vorstand-regler";
import { stufeFuerVertrauen, berechneVorstandBudgetStand, lesVorstandZustand, vorstandStufenFuer } from "@/lib/finance/vorstand-budgetfreigabe";
import {
  gespraecheFrei,
  gespraecheLimit,
  verbindlichesRangZiel,
  ZUSAGE_TEXT_NEU,
  ZUSAGE_WERT,
  type GespraechAntrag,
  type GespraechCharakter,
  type GespraechEinschaetzung,
} from "@/lib/finance/vorstand-gespraech";
import { EINFRIEREN_BRUCH_VERTRAUEN, ZUSATZZIEL_VERFEHLT_VERTRAUEN } from "@/lib/board/vorstand-ziele-erweitert";
import { lesVorstandGespraech } from "@/lib/finance/vorstand-gespraech-zustand";
import { wendeOfficeBudgetZusagen } from "@/lib/finance/vorstand-gespraech-budget-zusagen";
import { zielLohn } from "@/lib/board/ziel-latte";

/**
 * Im laufenden Startdraft gibt der Vorstand 100 % frei (Regler 21.12.); die Stufe greift erst danach. Für Texte über die Stufe
 * zählt deshalb der Stand nach dem Draft, sonst steht da „bleibt bei 100 %“, obwohl die Zusage gebucht wird.
 */
function nachDemDraft(gameState: GameState): GameState {
  const draft = gameState.seasonState.ligaDraft;
  return draft && draft.status !== "fertig" ? { ...gameState, seasonState: { ...gameState.seasonState, ligaDraft: { ...draft, status: "fertig" } } } : gameState;
}

/** Freigabe mit der Stufe von heute (ohne die 100 % des Startdrafts), und ob eine Änderung erst nach dem Draft zählt. */
function freigabeStufe(gameState: GameState, teamId: string): { anteil: number; erstNachDraft: boolean } {
  const basis = nachDemDraft(gameState);
  return { anteil: berechneVorstandBudgetStand(basis, teamId).anteil, erstNachDraft: basis !== gameState && vorstandReglerAktivFuer(gameState) };
}

function vorherigeStufe(gameState: GameState, teamId: string): { von: number; auf: number; erstNachDraft: boolean } | null {
  const basis = nachDemDraft(gameState);
  const probe: GameState = {
    ...basis,
    seasonState: { ...basis.seasonState, vorstandGespraeche: { ...(basis.seasonState.vorstandGespraeche ?? {}), [teamId]: { ...lesVorstandGespraech(basis, teamId), zusagen: [{ art: "stufeTiefer", seit: "" }] } } },
  };
  const { anteil: von, erstNachDraft } = freigabeStufe(gameState, teamId);
  const auf = berechneVorstandBudgetStand(wendeOfficeBudgetZusagen(probe, teamId), teamId).anteil;
  return auf < von - 1e-9 ? { von, auf, erstNachDraft } : null;
}

const de = (v: number, stellen = 1) => v.toFixed(stellen).replace(".", ",").replace("-", "−");

export type GegenleistungInfo = {
  art: VorstandZusageArt;
  titel: string;
  /** Punkte beim Charakter des Vorstands. */
  punkte: number;
  /** Eine Zeile mit dem konkreten Bezug (linke Spalte). */
  kurz: string;
  /** Der Bezug als Satz (Karte „Was du anbietest“). */
  bezug: string;
  /** Was bei Erfuellung bzw. Bruch passiert. */
  folge: string;
  neu: boolean;
  /** Grund, warum es gerade nicht geht (null = geht). */
  sperre: string | null;
};

export function gegenleistungInfo(
  gameState: GameState,
  teamId: string,
  charakter: GespraechCharakter,
  art: VorstandZusageArt,
  e: GespraechEinschaetzung | null,
): GegenleistungInfo {
  const stand = berechneAnzeigeBudgetStand(gameState, teamId);
  const sperre = e?.zusagenVerfuegbar[art] ?? null;
  const basis = { art, titel: ZUSAGE_TEXT_NEU[art].titel, punkte: ZUSAGE_WERT[art][charakter], neu: art === "zusatz" || art === "gespraech" || art === "stufeTiefer" || art === "ruecklageVoll", sperre };
  switch (art) {
    case "zielhoch": {
      const rang = verbindlichesRangZiel(gameState, teamId);
      const label = rang ? (gameState.seasonState.teamSeasonObjectives ?? []).find((o) => o.seasonId === gameState.season.id && o.teamId === teamId && o.objectiveId === rang.objectiveId)?.label ?? "dein Rangziel" : "dein Rangziel";
      return {
        ...basis,
        kurz: rang ? (rang.rang <= 1 ? "Rangziel steht schon auf Top 1" : `„${label}“ wird Top ${rang.rang - 1}`) : "kein verbindliches Rangziel",
        bezug: rang ? `Betrifft „${label}“: einen Platz besser, Top ${Math.max(1, rang.rang - 1)}.` : "Es gibt kein verbindliches Rangziel.",
        folge: vorstandEinZielAktivFuer(gameState) ? "Gewertet wird dann nur noch das neue Ziel." : "Verfehlt: −0,5 Vertrauen.",
      };
    }
    case "zusatz": {
      const z = e?.zusatzZiel ?? null;
      const lohn = z ? zielLohn(z) : null;
      return {
        ...basis,
        kurz: z ? `${z.label}${(z.rewardCash ?? 0) > 0 ? ` · +${de(z.rewardCash ?? 0, 0)} C` : ""}` : "gerade kein Zusatzziel zur Hand",
        bezug: z ? `Zusätzlich „${z.label}“.` : "Der Vorstand hat gerade kein Zusatzziel, das zu den übrigen passt.",
        folge: z
          ? `Erreicht: ${(z.rewardCash ?? 0) > 0 ? `+${de(z.rewardCash ?? 0, 0)} C, ` : ""}+${de(lohn!.ok, 2)} Vertrauen. Verfehlt: ${de(ZUSATZZIEL_VERFEHLT_VERTRAUEN, 2)} Vertrauen, kein Geld.`
          : "",
      };
    }
    case "deckel": {
      const budget = stand.gehalt.gesamt;
      const verzicht = Math.max(0, stand.umschichten.moeglichBis);
      return {
        ...basis,
        kurz: `bleibt bei ${de(budget)} C · kein Umschichten`,
        bezug: `Das Gehaltsbudget bleibt bei ${de(budget)} C: du verzichtest auf bis zu ${de(verzicht)} C Umschichten ins Gehalt.`,
        folge: `Freiwillig. Schichtest du doch um: ${de(EINFRIEREN_BRUCH_VERTRAUEN)} Vertrauen.`,
      };
    }
    case "vertrauen": {
      const v = stand.vertrauen;
      const nachher = v == null ? null : v - 0.25;
      const st = nachher == null ? null : stufeFuerVertrauen(nachher, vorstandStufenFuer(gameState));
      const heute = freigabeStufe(gameState, teamId);
      const sinkt = st != null && Math.abs(st.anteil - heute.anteil) > 1e-9;
      const prozent = (w: number) => Math.round(w * 100);
      const wann = sinkt && heute.erstNachDraft ? " nach dem Draft" : "";
      return {
        ...basis,
        kurz: v == null ? "−0,25 Vertrauen" : `${de(v)} → ${de(nachher!, 2)} · Freigabe ${sinkt ? `${prozent(heute.anteil)} → ${prozent(st.anteil)} %${wann}` : `bleibt ${prozent(heute.anteil)} %`}`,
        bezug: v == null ? "−0,25 Vertrauen, gebucht bei der nächsten Festlegung." : `−0,25 Vertrauen, gebucht bei der nächsten Festlegung: ${de(v)} → ${de(nachher!, 2)}.`,
        folge: `Die Freigabe ${sinkt ? `sinkt auf ${prozent(st.anteil)} %` : `bleibt bei ${prozent(heute.anteil)} %`}.`,
      };
    }
    case "binden": {
      const l = lieblingFuerSaison(gameState, teamId);
      const name = l?.playerName ?? "dein Lieblingsspieler";
      // Fürwort und Anrede kommen vom Spieler (Koordinator 22.12.).
      const pr = pronomen(l ? gameState.players.find((p) => p.id === l.playerId)?.gender : null);
      const roster = l ? gameState.rosters.find((r) => r.teamId === teamId && r.playerId === l.playerId) : null;
      const gehalt = roster ? roster.salary ?? 0 : null;
      return {
        ...basis,
        titel: l && pr.key === "f" ? basis.titel.replace("Lieblingsspieler", "Lieblingsspielerin") : basis.titel,
        kurz: l ? `${name}${gehalt != null ? ` · Gehalt ${de(gehalt, 2)} C je Saison` : ""}` : "kein Lieblingsspieler",
        bezug: l ? `${name} bis Saisonende verlängern${gehalt != null ? `: ${pr.sein()} Gehalt von heute ${de(gehalt, 2)} C je Saison wird neu verhandelt` : ""}.` : "Es gibt keinen Lieblingsspieler im Kader.",
        folge: "Erfüllt: +0,3 Vertrauen. Nicht verlängert: −0,5 Vertrauen.",
      };
    }
    case "stufeTiefer": {
      const q = stand.anteil;
      const schritt = e?.zusagenVerfuegbar.stufeTiefer == null ? vorherigeStufe(gameState, teamId) : null;
      const wann = schritt?.erstNachDraft ? " nach dem Draft" : "";
      const von = schritt ? `${Math.round(schritt.von * 100)} → ${Math.round(schritt.auf * 100)} %` : "";
      return {
        ...basis,
        kurz: schritt ? `${von}${wann}` : `bleibt bei ${Math.round(q * 100)} %`,
        bezug: schritt ? `Der Vorstand gibt diese Saison eine Stufe weniger frei: ${von}${wann}.` : "Der Vorstand gibt diese Saison eine Stufe weniger frei.",
        folge: "Kein Bruch möglich: gilt sofort, kein Vertrauensabzug.",
      };
    }
    case "ruecklageVoll": {
      return {
        ...basis,
        kurz: `${de(stand.herleitung.ruecklageZiel)} C bleiben unangetastet`,
        bezug: `Die Rücklage (${de(stand.herleitung.ruecklageZiel)} C) bleibt diese Saison voll: kein Anzapfen.`,
        folge: "Kein Bruch möglich: gilt sofort, kein Vertrauensabzug.",
      };
    }
    case "gespraech": {
      const limit = gespraecheLimit(gameState, teamId);
      const genutzt = limit - gespraecheFrei(gameState, teamId);
      const danach = Math.max(0, limit - 1 - (genutzt + 1));
      return {
        ...basis,
        kurz: `danach ${danach} von 2 frei in dieser Saison`,
        bezug: `Du gibst das zweite Gespräch dieser Saison ab: danach ${danach} von 2 frei.`,
        folge: "Kein Bruch möglich: gilt sofort.",
      };
    }
  }
}

export type BitteKopf = { titel: string; marke: "fin" | "sport" | "kader"; markeText: string; kurz: string; preisText: string };

/** Der echte Fall dieses Teams: heutige Freigabe und die eine Stufe darüber, gerechnet wie bei der Buchung. */
function stufeKurz(gameState: GameState, teamId: string, stand: ReturnType<typeof berechneVorstandBudgetStand>): string {
  const z = lesVorstandZustand(gameState, teamId);
  const danach = berechneVorstandBudgetStand(
    { ...gameState, seasonState: { ...gameState.seasonState, vorstandBudget: { ...(gameState.seasonState.vorstandBudget ?? {}), [teamId]: { ...z, stufenAnhebung: 1 } } } },
    teamId,
  );
  const prozent = (v: number) => Math.round(v * 100);
  return danach.wirksamerAnteil > stand.wirksamerAnteil + 1e-9
    ? `Eine Stufe mehr für die ganze Saison: ${prozent(stand.wirksamerAnteil)} → ${prozent(danach.wirksamerAnteil)} %.`
    : "Eine Stufe mehr für die ganze Saison.";
}

/** Die sechs Bitten fuer den Einstieg: Titel, Marke und Preis-Satz. */
export function bitteKopf(gameState: GameState, teamId: string, bitte: VorstandBitteArt, charakter: GespraechCharakter): BitteKopf {
  const stand = berechneAnzeigeBudgetStand(gameState, teamId);
  const l = lieblingFuerSaison(gameState, teamId);
  const faktor = { antreiber: 0.8, kaufmann: 1, kassenwart: 1.6 }[charakter];
  switch (bitte) {
    case "sonder":
      return { titel: "Sonderbudget Gehalt", marke: "fin", markeText: "Geld", kurz: "Einmalig Geld aus dem Vorbehalt in den Gehaltstopf.", preisText: `4 + bis zu 10 je nach Betrag (Vorbehalt ${de(stand.gehalt.gesperrt)} C)` };
    case "anzapf":
      return { titel: "Notrücklage anzapfen", marke: "fin", markeText: "Geld", kurz: "Bis zur Hälfte des Rücklage-Ziels zusätzlich in den Transfertopf. Kostet Vertrauen.", preisText: `${de(5 * faktor, 1)} je Viertel` };
    case "stufe":
      return { titel: "Freigabe anheben", marke: "fin", markeText: "Geld", kurz: stufeKurz(gameState, teamId, stand), preisText: "fest 14" };
    case "alles":
      return { titel: "Alles auf eine Karte", marke: "sport", markeText: "Risiko", kurz: "100 %, nur 5 % Puffer, dafür ein Ziel zwei Plätze besser.", preisText: "fest 20" };
    case "ziel":
      return { titel: "Ziel tauschen", marke: "sport", markeText: "Ziele", kurz: "Ein Saisonziel gegen ein anderes. Eigener Ablauf mit Ersatzangeboten.", preisText: "6 plus Aufschlag" };
    case "liebling":
      return { titel: "Lieblingsspieler freigeben", marke: "kader", markeText: "Kader", kurz: `${l?.playerName ?? "Den Lieblingsspieler"} verkaufen, ohne dass es Vertrauen kostet.`, preisText: "fest 8" };
  }
}

/** Welche Gegenleistungen es links zu sehen gibt (immer alle acht; gesperrte grau). */
export const GEGENLEISTUNGEN_REIHE: VorstandZusageArt[] = ["zielhoch", "zusatz", "vertrauen", "binden", "deckel", "stufeTiefer", "ruecklageVoll", "gespraech"];

export type { GespraechAntrag };
