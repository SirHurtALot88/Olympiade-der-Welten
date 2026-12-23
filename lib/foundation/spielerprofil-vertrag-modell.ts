/**
 * REITER „VERTRAG“ DES SPIELERPROFILS (23.12., Mockup `public/mockups/profil-rest-22-12/vertrag.html`, Doku `docs/design/profil-rest-22-12.md`).
 *
 * Reine Lese-Rechnung fuer die neue Seite: Fahrplan (was geht wann), Verkaufswert und Abfindung je Spieltag, Gehalt im Vergleich, Leistung fuers Geld.
 * Sie aendert keine Regel und ruft nur die Pruefungen, die auch die Knoepfe und der Server lesen (gezeigt = gebucht). Werte fuer spaetere Spieltage sind mit
 * dem Marktwert von heute gerechnet; das steht im Hover. Ohne Spielstand oder Vertrag bleibt das Ergebnis `null`.
 */
import { istJeSpieltagSaison, summeSpieltagBuchungen } from "@/lib/finance/finanzen-je-spieltag";
import { gehaltAusJahresplan } from "@/lib/foundation/player-economy-contract";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { gesamtSpieltage, gespielteSpieltage, verlaengernSperrText } from "@/lib/contracts/verlaengerung-in-saison";
import { fruehMindestLaufzeit, fruehStatus } from "@/lib/contracts/frueh-verlaengern";
import { verlaengernStatus } from "@/lib/foundation/team-seite-karten";
import { darfFreigegebenWerden, istFreigegeben } from "@/lib/contracts/vertrag-freigeben";
import { vertragsEndSaisonFuerSpieler } from "@/lib/contracts/vertragsende";
import { aufloesungsKostenFuer } from "@/lib/market/abgabe-aufloesung";
import { ABLOESE_VERTRAG_STUETZEN, NORMAL_VERTRAG_STUETZEN, abloeseVertragFaktor, type AbloeseAnzeige } from "@/lib/market/abloese-modell";
import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { istMittelFensterOffen, mittelSpieltagNummer, transferMitteAktiv } from "@/lib/market/transfer-mitte-fenster";
import { vorvertragZugesagt } from "@/lib/market/vorvertrag-lesen";
import { normalPreisAktivFuer } from "@/lib/resolve/normal-preis";
import { verlaengerungPlanAktivFuer } from "@/lib/resolve/verlaengerung-plan";
import { vorvertragAktivFuer } from "@/lib/resolve/vorvertrag";
import { getLeagueOf, getLeagueTeamIds, isLeagueSplitActive } from "@/lib/season/league-split";

export type BahnArt = "geht" | "gezahlt" | "offen" | "fenster" | "vor" | "andere" | "zu" | "ende" | "kost" | "kost-wert" | "kost-fern";

export type BahnSegment = {
  /** Spaltenschluessel: "1".."N", "wf" (Winterfenster), "sw" (Saisonwechsel), "S<nr>", "sw<nr>", "nach". */
  von: string;
  bis: string;
  art: BahnArt;
  text: string;
  /** Titel und Zeilen des Hovers; ohne gibt es keinen. */
  tip?: { titel: string; zeilen?: Array<[string, string]>; hinweis?: string };
};

export type Bahn = { name: string; tip?: BahnSegment["tip"]; segmente: BahnSegment[] };

export type Fahrplan = { spalten: string[]; bahnen: Bahn[]; heute: string | null; mitte: number | null; spieltage: number; saisonNr: number | null };

const de = (wert: number, stellen = 1) => wert.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
const c = (wert: number, stellen = 1) => `${de(wert, stellen)} C`;

export type VertragsZeit = {
  spieltage: number;
  gespielt: number;
  /** Spieltage, fuer die das Gehalt schon gebucht ist (dieselbe Zaehlung wie beim Aufloesen); ohne Buchung je Spieltag die gespielten. */
  bezahlt: number;
  /** Naechster offener Spieltag (1-basiert), `null` wenn die Saison durchgespielt ist. */
  heute: number | null;
  mitte: number | null;
  saisonNr: number | null;
  endSaison: number | null;
  /** Volle Saisons Restlaufzeit einschliesslich der laufenden. */
  vollRest: number;
  /** Spaetere Saisons im Vertrag mit ihrem Jahresgehalt (Staffel ab Index 1). */
  spaeter: Array<{ saisonNr: number; gehalt: number }>;
  letztesJahr: boolean;
};

export function vertragsZeit(gameState: GameState, entry: RosterEntry): VertragsZeit {
  const spieltage = Math.max(1, gesamtSpieltage(gameState));
  const gespielt = Math.min(spieltage, gespielteSpieltage(gameState));
  const saisonNr = getCurrentSeasonNumber(gameState);
  const endSaison = vertragsEndSaisonFuerSpieler(gameState, entry.playerId, entry.teamId);
  const vollRest = endSaison != null && saisonNr != null ? Math.max(1, endSaison - saisonNr + 1) : Math.max(1, entry.contractLength || 1);
  const plan = entry.yearlySalarySchedule ?? [];
  const spaeter = Array.from({ length: vollRest - 1 }, (_, i) => ({
    saisonNr: (saisonNr ?? 0) + i + 1,
    gehalt: plan[i + 1]?.salary ?? gehaltAusJahresplan(entry.yearlySalarySchedule, entry.salary),
  }));
  const mitte = transferMitteAktiv(gameState) ? mittelSpieltagNummer(gameState) : null;
  const bezahlt = istJeSpieltagSaison(gameState) ? Math.min(spieltage, summeSpieltagBuchungen(gameState, entry.teamId).anzahl) : gespielt;
  return { spieltage, gespielt, bezahlt, heute: gespielt < spieltage ? gespielt + 1 : null, mitte, saisonNr, endSaison, vollRest, spaeter, letztesJahr: vollRest <= 1 };
}

/**
 * Gespielt, aber noch nicht abgerechnet: das Gehalt wird erst beim Weiterschalten gebucht, deshalb kann ein Spieltag mehr Gehalt offen sein
 * als noch zu spielen ist. `null`, wenn alles gebucht ist.
 */
export function offeneAbrechnung(zeit: Pick<VertragsZeit, "gespielt" | "bezahlt">): { anzahl: number; wort: string; satz: string } | null {
  const anzahl = zeit.gespielt - zeit.bezahlt;
  if (anzahl <= 0) return null;
  const wort = anzahl === 1 ? `Spieltag ${zeit.gespielt}` : `Spieltage ${zeit.bezahlt + 1} bis ${zeit.gespielt}`;
  return { anzahl, wort, satz: `${wort} ${anzahl === 1 ? "ist" : "sind"} gespielt, aber noch nicht abgerechnet.` };
}

/**
 * Verkaufswert an Spieltag `t` (1-basiert, vor dessen Wertung) bei heutigem Marktwert: heutiger Richtpreis mal Verhaeltnis der Vertragslage.
 * `restHeute` ist die Restlaufzeit, mit der der Richtpreis gerechnet wurde. Ohne Vertragslage (0) bleibt `null`.
 */
export function verkaufswertAm(
  gameState: GameState,
  richtpreis: number,
  restHeute: number,
  vollRest: number,
  spieltage: number,
  t: number,
): number | null {
  const stuetzen = normalPreisAktivFuer(gameState) ? NORMAL_VERTRAG_STUETZEN : ABLOESE_VERTRAG_STUETZEN;
  const heute = abloeseVertragFaktor(restHeute, stuetzen);
  if (!(heute > 0)) return null;
  const rest = Math.max(0, vollRest - (t - 1) / spieltage);
  return (richtpreis * abloeseVertragFaktor(rest, stuetzen)) / heute;
}

export type AufloesungsReihe = {
  heute: number;
  anteil: number;
  /** Abfindung vor dem Spieltag `t` der laufenden Saison. */
  am: (t: number) => number;
  /** Abfindung zu Beginn und Ende einer spaeteren Saison (Index 0 = naechste). */
  saison: (i: number) => { von: number; bis: number };
};

/** Abfindung beim Aufloesen (`aufloesungsKostenFuer`, dieselbe Zahl wie im Verkaufsfenster); `null`, wenn das Spiel kein Aufloesen kennt. */
export function aufloesungsReihe(gameState: GameState, entry: RosterEntry, zeit: VertragsZeit): AufloesungsReihe | null {
  const kosten = aufloesungsKostenFuer(gameState, entry);
  if (!kosten) return null;
  const anteil = kosten.anteil ?? 0.8;
  const gehalt = gehaltAusJahresplan(entry.yearlySalarySchedule, entry.salary);
  const jetzt = zeit.heute ?? zeit.spieltage + 1;
  const runde = (x: number) => Math.round(Math.max(0, x) * 100) / 100;
  const am = (t: number) => runde(kosten.abfindung - (anteil * gehalt * (t - jetzt)) / zeit.spieltage);
  const saison = (i: number) => {
    const rest = zeit.spaeter.slice(i);
    const von = anteil * rest.reduce((a, s) => a + s.gehalt, 0);
    return { von: runde(von), bis: runde(von - anteil * (rest[0]?.gehalt ?? 0)) };
  };
  return { heute: kosten.abfindung, anteil, am, saison };
}

export type FahrplanEingabe = {
  gameState: GameState;
  entry: RosterEntry;
  playerName: string;
  klubName: string;
  /** Betrachter sieht den eigenen Kader (Vertragsdaten genau) oder einen fremden Spieler (Gehalt verdeckt). */
  eigen: boolean;
  darfHandeln: boolean;
  abloese: AbloeseAnzeige | null;
  /** Was er heute etwa fordern wuerde (nur eigene, nur wenn das Spiel die Zahl kennt). */
  forderung: number | null;
  pronomen: { key: string; er: string; Er: string; ihn: string };
};

/** Der Fahrplan: eine Zeile je Moeglichkeit, eine Spalte je Spieltag, dazu Winterfenster, Saisonwechsel und spaetere Saisons. */
export function baueFahrplan(input: FahrplanEingabe): Fahrplan {
  const { gameState, entry, eigen, abloese, pronomen: pr, klubName } = input;
  const zeit = vertragsZeit(gameState, entry);
  const { spieltage: N, gespielt, bezahlt, heute, mitte, spaeter, letztesJahr } = zeit;
  const tage = Array.from({ length: N }, (_, i) => String(i + 1));
  const spalten: string[] = [];
  for (let t = 1; t <= N; t++) {
    spalten.push(String(t));
    if (mitte != null && t === mitte) spalten.push("wf");
  }
  spalten.push("sw");
  for (const s of spaeter) spalten.push(`S${s.saisonNr}`, `sw${s.saisonNr}`);
  spalten.push("nach");

  const bahnen: Bahn[] = [];
  const ab = heute != null ? String(heute) : null;
  const letzterTag = String(N);
  const ende = spaeter.length ? `sw${spaeter[spaeter.length - 1]!.saisonNr}` : "sw";
  const ausland = istAuslandKlubId(entry.teamId);
  const zugesagt = vorvertragZugesagt(gameState, entry.playerId);
  const vorvertrag = vorvertragAktivFuer(gameState) && !ausland;
  const winterOffen = istMittelFensterOffen(gameState);
  const vorWinter = mitte != null && gespielt <= mitte && heute != null;
  const gehalt = gehaltAusJahresplan(entry.yearlySalarySchedule, entry.salary);
  const jeSpieltag = gehalt / N;
  const nach: BahnSegment = { von: "nach", bis: "nach", art: "zu", text: "ohne Vertrag" };

  /* 1. Vertrag und Gehalt */
  {
    const segmente: BahnSegment[] = [];
    const offen = offeneAbrechnung(zeit);
    if (eigen && bezahlt > 0) segmente.push({ von: "1", bis: String(Math.min(bezahlt, gespielt)), art: "gezahlt", text: bezahlt > 2 ? `${c(jeSpieltag * bezahlt)} gezahlt` : de(jeSpieltag * bezahlt) });
    if (eigen && offen) segmente.push({ von: String(bezahlt + 1), bis: String(gespielt), art: "offen", text: de(jeSpieltag * offen.anzahl), tip: { titel: offen.wort, zeilen: [["Gehalt dafür", c(jeSpieltag * offen.anzahl, 2)]], hinweis: offen.satz } });
    if (ab) {
      segmente.push({
        von: ab,
        bis: letzterTag,
        art: "offen",
        text: eigen ? `${c(jeSpieltag * (N - gespielt))} offen · ${c(jeSpieltag, 2)} je Spieltag` : `läuft bei ${klubName} · Gehalt verdeckt`,
        tip: eigen ? { titel: "Gehalt je Spieltag", zeilen: [["Je Saison", c(gehalt)], ["Je Spieltag", c(jeSpieltag, 2)], [`Offen für ${N - gespielt} Spieltage`, c(jeSpieltag * (N - gespielt))], ...(offen ? [[`Offen für ${offen.wort}`, c(jeSpieltag * offen.anzahl, 2)] as [string, string]] : [])], hinweis: offen?.satz } : undefined,
      });
    }
    for (const s of spaeter) segmente.push({ von: `S${s.saisonNr}`, bis: `S${s.saisonNr}`, art: "offen", text: eigen ? c(s.gehalt) : "Vertrag läuft" });
    segmente.push({ von: ende, bis: ende, art: "ende", text: "endet" });
    segmente.push(nach);
    bahnen.push({ name: eigen ? "Vertrag und Gehalt" : pr.key === "m" ? "Sein Vertrag" : pr.key === "f" ? "Ihr Vertrag" : "Vertrag", segmente });
  }

  const letzteSaisonSpalte = spaeter.length ? `S${spaeter[spaeter.length - 1]!.saisonNr}` : null;

  /* 2. Verlaengern (nur eigene) */
  if (eigen && !ausland) {
    const segmente: BahnSegment[] = [];
    const frei = istFreigegeben(gameState, entry);
    const sperr = verlaengernSperrText(gameState, entry);
    const frueh = letztesJahr ? null : fruehStatus(gameState, entry);
    if (frueh) {
      // VORZEITIG (Stempel `fruehVerlaengern`): jede Restlaufzeit geht, ausser die Hoechstlaenge ist erreicht oder gerade erst unterschrieben.
      const zu = zugesagt ? "nicht mehr möglich" : (frueh.sperrText ?? sperr);
      if (ab) {
        if (zu) segmente.push({ von: ab, bis: letzterTag, art: "zu", text: zu });
        else segmente.push({ von: ab, bis: letzterTag, art: "geht", text: "vorzeitig möglich", tip: { titel: "Vorzeitig verlängern", zeilen: [["Vertrag", `bis Saison ${zeit.endSaison ?? "–"}`], ["Neue Laufzeit", `${fruehMindestLaufzeit(entry)} bis 5 Saisons`]], hinweis: "Unter dem heutigen Gehalt unterschreibt niemand früh. Danach erst nächste Saison wieder." } });
      }
      segmente.push({ von: "sw", bis: "sw", art: zu ? "zu" : "fenster", text: zu ? "–" : "auch hier" });
      segmente.push({ von: "nach", bis: "nach", art: "zu", text: "–" });
    } else if (letztesJahr) {
      const status = verlaengernStatus({
        restSaisons: entry.contractLength,
        darfVerwalten: input.darfHandeln,
        aktionenFrei: true,
        inSaisonOffen: true,
        beschaeftigt: false,
        phasenHinweis: null,
        sperrText: sperr,
      });
      if (ab) {
        if (zugesagt) segmente.push({ von: ab, bis: letzterTag, art: "zu", text: `zu spät · ${pr.er} hat anderswo zugesagt` });
        else if (frei) segmente.push({ von: ab, bis: letzterTag, art: "zu", text: "freigegeben · erst zurücknehmen" });
        else if (sperr) segmente.push({ von: ab, bis: letzterTag, art: "zu", text: sperr });
        else
          segmente.push({
            von: ab,
            bis: letzterTag,
            art: "geht",
            text: input.forderung != null ? `geht jetzt · ${pr.er} fordert etwa ${c(input.forderung)} je Saison` : "geht jetzt",
            tip: { titel: "Verlängern", zeilen: [["Möglich", "ab sofort bis zum Saisonwechsel"], ["Laufzeit", "2 bis 5 Saisons"]], hinweis: status.titel },
          });
      }
      segmente.push(zugesagt ? { von: "sw", bis: "sw", art: "zu", text: "–" } : { von: "sw", bis: "sw", art: "fenster", text: sperr === "erst am Saisonende möglich" ? "hier geht es" : "letzte Chance" });
      segmente.push({ von: "nach", bis: "nach", art: "zu", text: "zu spät" });
    } else {
      if (ab) segmente.push({ von: ab, bis: spaeter.length > 1 ? `sw${spaeter[spaeter.length - 2]!.saisonNr}` : "sw", art: "zu", text: "erst im letzten Vertragsjahr", tip: { titel: "Verlängern", zeilen: [["Möglich", `ab Saison ${zeit.endSaison ?? "–"}`]], hinweis: "Vorzeitig verlängern gibt es nicht." } });
      if (letzteSaisonSpalte) segmente.push({ von: letzteSaisonSpalte, bis: ende, art: "vor", text: `ab Saison ${zeit.endSaison}` });
      segmente.push({ von: "nach", bis: "nach", art: "zu", text: "zu spät" });
    }
    bahnen.push({ name: "Verlängern", segmente });
  }

  /* 3. Gegen Abloese: verkaufen bzw. Angebot an den Klub */
  {
    const segmente: BahnSegment[] = [];
    const wort = "jetzt einigen";
    /** Im letzten Vertragsjahr mit Vorvertrag gibt es nach dem Winterfenster keine Abloese mehr. */
    const nachWinterZu = vorvertrag && letztesJahr;
    if (zugesagt) {
      if (ab) segmente.push({ von: ab, bis: "nach", art: "zu", text: `nicht mehr möglich · ${pr.er} geht ablösefrei` });
    } else if (ab) {
      if (mitte != null && gespielt < mitte) segmente.push({ von: ab, bis: String(mitte), art: "vor", text: wort, tip: { titel: eigen ? "Verkauf einigen" : `Angebot an ${klubName}`, zeilen: [["Jetzt", "verbindlich einigen"], ["Wechsel", "im Winterfenster"]] } });
      if (mitte != null && vorWinter) segmente.push({ von: "wf", bis: "wf", art: "fenster", text: winterOffen ? "offen" : "Wechsel" });
      const nachAb = mitte != null ? String(Math.min(N, Math.max(gespielt + 1, mitte + 1))) : ab;
      if (nachWinterZu && mitte != null) {
        segmente.push({ von: nachAb, bis: "nach", art: "zu", text: `keine Ablöse mehr · ${eigen ? "der Vertrag läuft aus" : "nur noch Vorvertrag"}` });
      } else {
        segmente.push({ von: nachAb, bis: letzterTag, art: "vor", text: wort });
        segmente.push({ von: "sw", bis: "sw", art: "fenster", text: "Wechsel" });
        spaeter.forEach((s, i) => {
          const istLetzte = i === spaeter.length - 1;
          segmente.push({ von: `S${s.saisonNr}`, bis: `S${s.saisonNr}`, art: "vor", text: istLetzte && vorvertrag ? "bis Winter" : "zwei Fenster" });
          if (!(istLetzte && vorvertrag)) segmente.push({ von: `sw${s.saisonNr}`, bis: `sw${s.saisonNr}`, art: "fenster", text: "Wechsel" });
        });
        if (spaeter.length && vorvertrag) segmente.push({ von: ende, bis: "nach", art: "zu", text: "keine Ablöse" });
        else segmente.push({ von: "nach", bis: "nach", art: "zu", text: "keine Ablöse" });
      }
    }
    bahnen.push({ name: eigen ? "Verkaufen gegen Ablöse" : "Angebot an den Klub", segmente });
  }

  /* 4. Verkaufswert bzw. Abloese je Spieltag */
  if (abloese && !abloese.abloesefrei && ab && !zugesagt) {
    const segmente: BahnSegment[] = [];
    const wert = (t: number, basis: number) => verkaufswertAm(gameState, basis, abloese.restSaisons, zeit.vollRest, N, t);
    const text = (t: number): string | null => {
      if (abloese.spanne) {
        const von = wert(t, abloese.spanne.von);
        const bis = wert(t, abloese.spanne.bis);
        return von == null || bis == null ? null : `${de(von, 0)}–${de(bis, 0)}`;
      }
      const w = wert(t, abloese.richtpreis);
      return w == null ? null : de(w);
    };
    const tip = (t: number): BahnSegment["tip"] => ({
      titel: eigen ? `Verkaufswert vor Spieltag ${t}` : `Ablöse vor Spieltag ${t}`,
      zeilen: [["Restlaufzeit", `${de(Math.max(0, zeit.vollRest - (t - 1) / N), 2)} Saisons`], [eigen ? "Verkaufswert etwa" : "Ablöse etwa", `${text(t) ?? "–"} C`]],
      hinweis: "Gerechnet mit dem Marktwert von heute. Einigst du dich an diesem Spieltag, gilt dieser Preis.",
    });
    const nachWinterNull = vorvertrag && letztesJahr && mitte != null;
    for (const t of tage.map(Number)) {
      if (heute == null || t < heute) continue;
      const nachWinter = mitte != null && t > mitte;
      const v = nachWinterNull && nachWinter ? "0" : text(t);
      if (v != null) segmente.push({ von: String(t), bis: String(t), art: nachWinterNull && nachWinter ? "kost-fern" : eigen ? "kost-wert" : "kost", text: v, tip: nachWinterNull && nachWinter ? undefined : tip(t) });
    }
    if (mitte != null && vorWinter) {
      const v = text(mitte + 1);
      if (v != null) segmente.push({ von: "wf", bis: "wf", art: eigen ? "kost-wert" : "kost", text: v, tip: { titel: eigen ? "Verkaufswert im Winterfenster" : "Ablöse im Winterfenster", zeilen: [["Etwa", `${v} C`]], hinweis: nachWinterNull ? "Die letzte Gelegenheit für eine Ablöse." : "Gerechnet mit dem Marktwert von heute." } });
    }
    // Spaetere Saisons: Anfang und Ende der Saison, solange er noch Ablöse bringt.
    spaeter.forEach((s, i) => {
      const restStart = zeit.vollRest - (i + 1);
      const beiRest = (rest: number) => verkaufswertAm(gameState, abloese.richtpreis, abloese.restSaisons, rest, N, 1);
      const von = beiRest(restStart);
      const bis = beiRest(Math.max(0, restStart - 1));
      if (von != null && bis != null && !abloese.spanne) {
        segmente.push({ von: `S${s.saisonNr}`, bis: `S${s.saisonNr}`, art: "kost-wert", text: bis !== von ? `${de(von, 0)}–${de(bis, 0)}` : de(von, 0), tip: { titel: `Verkaufswert in Saison ${s.saisonNr}`, zeilen: [["Zu Beginn", c(von)], ["Am Ende", c(bis)]], hinweis: "Gerechnet mit dem Marktwert von heute." } });
      }
    });
    bahnen.push({ name: eigen ? "Verkauf bringt" : "Ablöse etwa", segmente });
  }

  /* 5. Vorvertrag (andere Klubs bei eigenen, unsere Chance bei fremden) */
  if (vorvertrag && mitte != null) {
    const segmente: BahnSegment[] = [];
    const nachMitte = String(Math.min(N, mitte + 1));
    const tipV: BahnSegment["tip"] = {
      titel: "Vorvertrag",
      zeilen: [["Ab", `Spieltag ${mitte + 1}`], ["Ablöse", "keine"], ["Wechsel", "zum Saisonende"]],
      hinweis: eigen ? "Jeder Klub darf dann direkt mit dem Spieler reden. Dein Gegenmittel: vorher verlängern oder mehr bieten." : "Gespräch direkt mit dem Spieler, der Klub wird nicht gefragt.",
    };
    if (zugesagt) {
      if (ab) segmente.push({ von: ab, bis: "sw", art: "ende", text: "zugesagt · geht zum Saisonende" });
    } else if (letztesJahr) {
      if (ab) {
        if (gespielt < mitte) segmente.push({ von: ab, bis: "wf", art: "zu", text: `erst ab Spieltag ${mitte + 1}` });
        const von = gespielt < mitte ? nachMitte : ab;
        segmente.push({ von, bis: letzterTag, art: eigen ? "andere" : "geht", text: eigen ? `Vorvertrag erlaubt · ${pr.er} entscheidet selbst` : "Gehalt und Laufzeit direkt · keine Ablöse", tip: tipV });
      }
      segmente.push({ von: "sw", bis: "sw", art: "fenster", text: "Wechsel" });
    } else {
      if (ab) segmente.push({ von: ab, bis: spaeter.length > 1 ? `sw${spaeter[spaeter.length - 2]!.saisonNr}` : "sw", art: "zu", text: "erst im letzten Vertragsjahr" });
      if (letzteSaisonSpalte) segmente.push({ von: letzteSaisonSpalte, bis: letzteSaisonSpalte, art: eigen ? "andere" : "vor", text: `ab Spieltag ${mitte + 1}` });
    }
    bahnen.push({ name: eigen ? "Andere Klubs sprechen an" : "Vorvertrag mit uns", tip: tipV, segmente });
  }

  /* 6. Freigeben (nur eigene) bzw. Klub verlaengert (nur fremde) */
  if (eigen && verlaengerungPlanAktivFuer(gameState) && !ausland) {
    const segmente: BahnSegment[] = [];
    if (letztesJahr) {
      const frei = istFreigegeben(gameState, entry);
      if (ab) {
        if (frei) segmente.push({ von: ab, bis: letzterTag, art: "andere", text: "freigegeben · alle wissen es" });
        else if (darfFreigegebenWerden(gameState, entry) && !zugesagt) segmente.push({ von: ab, bis: letzterTag, art: "geht", text: "geht jetzt · sagt allen: wird nicht verlängert" });
        else segmente.push({ von: ab, bis: letzterTag, art: "zu", text: "gerade nicht möglich" });
      }
      segmente.push({ von: "sw", bis: "nach", art: "zu", text: "ohne Vertrag" });
    } else {
      if (ab) segmente.push({ von: ab, bis: spaeter.length > 1 ? `sw${spaeter[spaeter.length - 2]!.saisonNr}` : "sw", art: "zu", text: "erst im letzten Vertragsjahr" });
      if (letzteSaisonSpalte) segmente.push({ von: letzteSaisonSpalte, bis: letzteSaisonSpalte, art: "vor", text: "möglich" });
      segmente.push({ von: ende, bis: "nach", art: "zu", text: "ohne Vertrag" });
    }
    bahnen.push({ name: "Freigeben", segmente });
  } else if (!eigen && !ausland && letztesJahr && ab) {
    bahnen.push({
      name: `${klubName} verlängert`,
      segmente: [
        { von: ab, bis: letzterTag, art: "andere", text: `jederzeit möglich · dann ist ${pr.er} vom Markt` },
        { von: "sw", bis: "sw", art: "andere", text: "letzte Chance" },
      ],
    });
    bahnen.push({
      name: "Ablösefrei am Markt",
      segmente: [
        { von: ab, bis: "sw", art: "zu", text: "erst nach dem Vertragsende" },
        { von: "nach", bis: "nach", art: "geht", text: "wenn keiner zusagt" },
      ],
    });
  }

  /* 7. Aufloesen (nur eigene und wenn das Spiel es kennt) */
  const aufloesen = eigen ? aufloesungsReihe(gameState, entry, zeit) : null;
  if (aufloesen && heute != null) {
    const segmente: BahnSegment[] = [];
    for (let t = heute; t <= N; t++) {
      segmente.push({
        von: String(t),
        bis: String(t),
        art: "kost",
        text: de(aufloesen.am(t)),
        tip: { titel: `Auflösen vor Spieltag ${t}`, zeilen: [["Offene Spieltage", String(N - t + 1)], [`${Math.round(aufloesen.anteil * 100)} % vom Restgehalt`, c(aufloesen.am(t))]] },
      });
    }
    spaeter.forEach((s, i) => {
      const { von, bis } = aufloesen.saison(i);
      segmente.push({ von: `S${s.saisonNr}`, bis: `S${s.saisonNr}`, art: "kost-fern", text: `${de(von, 0)}–${de(bis, 0)}` });
    });
    bahnen.push({ name: "Auflösen kostet", segmente });
  }

  return { spalten, bahnen, heute: ab, mitte, spieltage: N, saisonNr: zeit.saisonNr };
}

/* ------------------------------------------------------------------ Gehalt im Vergleich */

export type GehaltsFeld = {
  /** Gehaelter je Spieler im Kader (unser Team). */
  kader: number[];
  kaderTeamId: string;
  /** Je Klub der Liga: Gehaltssumme geteilt durch Kadergroesse (oeffentlich). */
  liga: Array<{ teamId: string; name: string; jeSpieler: number }>;
};

export function gehaltsFeld(gameState: GameState, teamId: string): GehaltsFeld {
  const je = new Map<string, number[]>();
  for (const r of gameState.rosters) {
    const g = gehaltAusJahresplan(r.yearlySalarySchedule, r.salary);
    if (!Number.isFinite(g)) continue;
    const liste = je.get(r.teamId) ?? [];
    liste.push(g);
    je.set(r.teamId, liste);
  }
  const tier = isLeagueSplitActive(gameState) ? getLeagueOf(gameState, teamId) : null;
  const erlaubt = tier ? new Set(getLeagueTeamIds(gameState, tier)) : null;
  const namen = new Map(gameState.teams.map((t) => [t.teamId, t.name] as const));
  const liga = [...je.entries()]
    .filter(([id]) => (erlaubt ? erlaubt.has(id) : !istAuslandKlubId(id)) && namen.has(id))
    .map(([id, werte]) => ({ teamId: id, name: namen.get(id)!, jeSpieler: werte.reduce((a, x) => a + x, 0) / werte.length }))
    .sort((a, b) => a.jeSpieler - b.jeSpieler);
  return { kader: je.get(teamId) ?? [], kaderTeamId: teamId, liga };
}

/* ------------------------------------------------------------------ Leistung fuers Geld */

export type LeistungsZeile = { playerId: string; name: string; pp: number; gezahlt: number; gehalt: number; marktwert: number | null };

export type LeistungFuersGeld = {
  zeilen: LeistungsZeile[];
  ich: LeistungsZeile;
  ppJeC: number | null;
  ppJeCSchnitt: number | null;
  ppJeCRang: number | null;
  anteilPp: number | null;
  anteilGehalt: number | null;
  gehaltZuMw: number | null;
  gehaltZuMwSchnitt: number | null;
  rangAnteilPp: number | null;
  rangAnteilGehalt: number | null;
  /** Satz zur noch ausstehenden Abrechnung (`offeneAbrechnung`), sonst `null`. */
  abrechnung: string | null;
};

/** Player Points je 1 C Gehalt und die Anteile am Kader. Nur fuer den eigenen Kader (dort sind alle Gehaelter bekannt). */
export function leistungFuersGeld(gameState: GameState, teamId: string, playerId: string, marktwertVon: (id: string) => number | null): LeistungFuersGeld | null {
  const spieltage = Math.max(1, gesamtSpieltage(gameState));
  const gespielt = Math.min(spieltage, gespielteSpieltage(gameState));
  /** „Gezahlt“ ist ueberall auf der Seite dasselbe: die schon abgerechneten Spieltage (`vertragsZeit().bezahlt`). */
  const bezahlt = istJeSpieltagSaison(gameState) ? Math.min(spieltage, summeSpieltagBuchungen(gameState, teamId).anzahl) : gespielt;
  const namen = new Map(gameState.players.map((p) => [p.id, p.name] as const));
  /** Player Points aus demselben Buch wie „PP gesamt“ im Profil-Ueberblick. */
  const ppJeSpieler = new Map<string, number>();
  for (const e of buildSeasonPointsLedger(gameState).pointEntries) {
    if (Number.isFinite(e.points)) ppJeSpieler.set(e.playerId, (ppJeSpieler.get(e.playerId) ?? 0) + e.points);
  }
  const zeilen: LeistungsZeile[] = gameState.rosters
    .filter((r) => r.teamId === teamId)
    .map((r) => {
      const gehalt = gehaltAusJahresplan(r.yearlySalarySchedule, r.salary);
      return {
        playerId: r.playerId,
        name: namen.get(r.playerId) ?? r.playerId,
        pp: ppJeSpieler.get(r.playerId) ?? 0,
        gezahlt: (gehalt * bezahlt) / spieltage,
        gehalt,
        marktwert: marktwertVon(r.playerId),
      };
    });
  const ich = zeilen.find((z) => z.playerId === playerId);
  if (!ich) return null;
  const summePp = zeilen.reduce((a, z) => a + z.pp, 0);
  const summeGehalt = zeilen.reduce((a, z) => a + z.gehalt, 0);
  const summeGezahlt = zeilen.reduce((a, z) => a + z.gezahlt, 0);
  const jeC = (z: LeistungsZeile) => (z.gezahlt > 0 ? z.pp / z.gezahlt : null);
  const zuMw = (z: LeistungsZeile) => (z.marktwert && z.marktwert > 0 ? (z.gehalt / z.marktwert) * 100 : null);
  const rang = (wertVon: (z: LeistungsZeile) => number | null) => {
    const mein = wertVon(ich);
    return mein == null ? null : 1 + zeilen.filter((z) => (wertVon(z) ?? -Infinity) > mein).length;
  };
  const zuMwAlle = zeilen.map(zuMw).filter((x): x is number => x != null);
  return {
    zeilen,
    ich,
    ppJeC: jeC(ich),
    ppJeCSchnitt: summeGezahlt > 0 ? summePp / summeGezahlt : null,
    ppJeCRang: rang(jeC),
    anteilPp: summePp > 0 ? (ich.pp / summePp) * 100 : null,
    anteilGehalt: summeGehalt > 0 ? (ich.gehalt / summeGehalt) * 100 : null,
    gehaltZuMw: zuMw(ich),
    gehaltZuMwSchnitt: zuMwAlle.length ? zuMwAlle.reduce((a, x) => a + x, 0) / zuMwAlle.length : null,
    rangAnteilPp: rang((z) => z.pp),
    rangAnteilGehalt: rang((z) => z.gehalt),
    abrechnung: offeneAbrechnung({ gespielt, bezahlt })?.satz ?? null,
  };
}
