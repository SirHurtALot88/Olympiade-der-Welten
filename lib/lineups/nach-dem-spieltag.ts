/**
 * NACH DEM SPIELTAG (18.11., Vorlage: Ansicht 4 in public/mockups/form-moral-modern-17-11.html).
 *
 * Reine Ableitungen aus gespeicherten Daten, keine zweite Rechnung: Form-Meldungen kommen aus
 * `baueFormMeldungen` (Form-Verlauf), das Ergebnis je Disziplin aus den gebuchten `disciplineResults`,
 * Moral aus `playerMoraleState` (gespeicherter Wert und gespeicherte Gruende), Erschoepfung aus
 * `Player.fatigue`. Fehlt ein Wert, bleibt der Teil leer statt etwas zu erfinden ("gezeigt = gebucht").
 *
 * Bekannte Luecke: ein Vorher-Wert der Moral wird nirgends gespeichert (der Stand wird je Spieltag
 * ueberschrieben). Die Moral-Tafel zeigt deshalb den heutigen Wert und den staerksten gespeicherten
 * Grund mit seiner Punktwirkung, nicht "vorher -> nachher".
 */
import { verletzungsAngabeFuer } from "@/lib/verletzung/verletzungs-anzeige";
import { duellErgebnisAnzeige, duellErgebnisText, gruppenWertText } from "@/lib/foundation/ergebnis-anzeige";
import type { DisciplineResultRecord, GameState } from "@/lib/data/olyDataTypes";
import { getPlayerAvailabilityView } from "@/lib/fatigue/fatigue-injury-service";
import { moralGrundText } from "@/lib/morale/moral-grund-text";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import {
  FORM_ERSCHOEPFUNG_SCHWELLE,
  FORM_LERN_RATE,
  FORM_MORAL_NEUTRAL,
  FORM_RUHE_RUECKFALL,
  FORM_VERLETZUNG_ABZUG,
  formToStufe,
} from "@/lib/morale/form-moral-modifikator";
import { moralStufe } from "@/lib/morale/moral-anzeige";
import { FORM_STUFEN_WORT, baueFormMeldungen, formBegruendung, type FormMeldung, FORM_LENKUNG_NAMEN } from "@/lib/lineups/form-moral-anzeige";

export type SpieltagsDisziplin = {
  side: "d1" | "d2";
  disciplineId: string;
  name: string;
  art: "duell" | "pod" | "platz";
  ausgang: "sieg" | "remis" | "niederlage" | null;
  /** Grosses Wort im Reiter: "Sieg", "Remis", "Niederlage", "Platz 3". */
  wort: string;
  /** Zeile darunter: "412 : 396", "von 4", "gegen X". */
  detail: string;
  gegnerName: string | null;
  teamPunkte: number | null;
};

/** Verletzt: nicht einsetzbar, solange die gespeicherte Sperre laeuft (Anzeige; die Spielregel liegt in der Wertung). */
export type VerletzungsStand = { nichtEinsetzbar: boolean; nochSpieltage: number | null; /** „noch 8 bis 14 Spieltage“ bei benannter Verletzung */ restText?: string };

export type SpielerPp = {
  /** Player Points dieses Spieltags (Summe der gebuchten Zeilen, wie der Saison-Ledger). */
  pp: number;
  rangTag: number;
  vonTag: number;
  /** Saison-PP bis einschliesslich dieses Spieltags und Rang darin. */
  ppSaison: number;
  rangSaison: number;
  vonSaison: number;
};

export type FormAnteil = { id: "leistung" | "mitte" | "erschoepfung" | "verletzung" | "training" | "ansprache" | "lieblingsdisziplin" | "frisch" | "pause" | "formwoche"; label: string; wert: number };

export type FormZeile = FormMeldung & {
  /** Alle Anteile, die zusammen den Wert ergeben (ganze Zahlen, Summe = gerundeter Wert). */
  anteile: FormAnteil[];
  /** Satz fuer die Spalte "Warum" (bei Verletzung nach Einsatz: Leistung UND Abzug). */
  warum: string;
  verletzung: VerletzungsStand | null;
  pp: SpielerPp | null;
  disziplinName: string | null;
  /** Kurzzeile unter dem Namen: "Basketball +19", "kein Einsatz", "verletzt". */
  kurz: string;
  /** Erschoepfung, die an diesem Spieltag gebremst hat (0 = keine Bremse). */
  erschoepfungBremse: number;
  /** Kopfzeile der Bauchbinde. */
  kopf: string;
  titel: string;
};

export type MoralZeile = {
  playerId: string;
  name: string;
  moral: number;
  wort: string;
  grund: string | null;
  /** Veraenderung seit dem Spieltag davor (`vorher`), sonst Punktwirkung des staerksten Grundes, `null` ohne beides. */
  delta: number | null;
  /** Gespeicherter Wert vor diesem Spieltag; `null` bei Staenden ohne das Feld. */
  vorher: number | null;
};

export type HeissKaltEintrag = { playerId: string; name: string; form: number; formPct: number | null };

export type SpieltagsHinweis = { id: string; text: string; namen: string[] };

export type NachDemSpieltag = {
  matchdayId: string;
  disziplinen: SpieltagsDisziplin[];
  form: FormZeile[];
  moral: MoralZeile[];
  heiss: HeissKaltEintrag[];
  kalt: HeissKaltEintrag[];
  hinweise: SpieltagsHinweis[];
};

const FORM_STUFE_HEISS = 1;
const FORM_STUFE_KALT = -1;
const MORAL_UNZUFRIEDEN_BIS = 40;
const MORAL_GRUND_MIN = 1;


/** "Kati, Aerin und Gram" */
export function nameListe(namen: readonly string[]): string {
  if (namen.length <= 1) return namen[0] ?? "";
  return `${namen.slice(0, -1).join(", ")} und ${namen[namen.length - 1]}`;
}

/** "von 4 · Zielzeit 3:12,4 · Wertung 8": Platz-Zusatz einer Vierergruppe aus der gebuchten Zeile (Zeit bei der Staffel, Punkte sonst). */
function podDetail(z: DisciplineResultRecord): string {
  const teile = ["von 4"];
  const gruppenWert = gruppenWertText(z.disciplineId, z.miniDmPod?.teamWert);
  if (gruppenWert) teile.push(`${z.disciplineId === "staffel" ? "Zielzeit" : "Punkte"} ${gruppenWert}`);
  // ERGEBNISSKALA (18.11.): der gebuchte 0-10-Wert des Teams in seiner Vierergruppe.
  if (z.ergebnisSkala === "e1" && typeof z.miniDmPod?.wert === "number") teile.push(`Wertung ${z.miniDmPod.wert}`);
  return teile.join(" · ");
}

/** Ergebnis je Disziplin des eigenen Teams aus den GEBUCHTEN Zeilen (Sieg/Remis/Niederlage bzw. Platz). */
export function baueSpieltagsDisziplinen(
  gameState: GameState | null | undefined,
  teamId: string,
  matchdayId: string,
): SpieltagsDisziplin[] {
  if (!gameState) return [];
  const ergebnis = (gameState.seasonState.matchdayResults ?? []).find(
    (r) => r.seasonId === gameState.season.id && r.matchdayId === matchdayId && r.status === "preview_applied",
  );
  if (!ergebnis) return [];
  const zeilen = (gameState.seasonState.disciplineResults ?? []).filter((z) => z.matchdayResultId === ergebnis.id);
  const teamName = (id: string) => gameState.teams.find((t) => t.teamId === id)?.name ?? id;
  const dName = (id: string) => gameState.disciplines.find((d) => d.id === id)?.name ?? id;
  const eigene = zeilen.filter((z) => z.teamId === teamId).sort((a, b) => a.disciplineSide.localeCompare(b.disciplineSide));
  return eigene.map((z): SpieltagsDisziplin => {
    const gleiche = zeilen.filter((x) => x.disciplineSide === z.disciplineSide);
    const name = dName(z.disciplineId);
    const punkte = typeof z.teamPoints === "number" ? z.teamPoints : null;
    if (z.miniDmPod) {
      // ERGEBNISSKALA (18.11.): der gebuchte 0-10-Wert des Teams in seiner Vierergruppe.
      return { side: z.disciplineSide, disciplineId: z.disciplineId, name, art: "pod", ausgang: null, wort: `Platz ${z.miniDmPod.platz}`, detail: podDetail(z), gegnerName: null, teamPunkte: punkte };
    }
    if (z.opponentTeamId) {
      const gegner = zeilen.find((x) => x.teamId === z.opponentTeamId && x.disciplineSide === z.disciplineSide) ?? null;
      const gegnerPunkte = typeof gegner?.teamPoints === "number" ? gegner.teamPoints : null;
      let ausgang: SpieltagsDisziplin["ausgang"] = null;
      if (punkte != null && gegnerPunkte != null) ausgang = punkte > gegnerPunkte ? "sieg" : punkte < gegnerPunkte ? "niederlage" : "remis";
      else if (z.duellSeiten) ausgang = z.duellSeiten[0] > z.duellSeiten[1] ? "sieg" : z.duellSeiten[0] < z.duellSeiten[1] ? "niederlage" : "remis";
      const wort = ausgang === "sieg" ? "Sieg" : ausgang === "niederlage" ? "Niederlage" : ausgang === "remis" ? "Remis" : "Ergebnis";
      // ERGEBNISSKALA (18.11.): native Zahl und gebuchte Skala, "87 : 79 → 7 : 4" (lib/resolve/ergebnis-skala.ts).
      // Nur bei E1-Zeilen mit Skala; Zeilen der laufenden (alten) Saison zeigen wie vor E1 nur die native Zahl.
      // ANZEIGE (21.11.): Zeitfahren/Staffel zeigen die Zeiten, Breaking die besiegten Gegner statt "1 : 0".
      const stand = duellErgebnisText(
        duellErgebnisAnzeige({
          disciplineId: z.disciplineId,
          seiten: z.duellSeiten ?? null,
          anzeige: z.ergebnisAnzeige ?? null,
          skala: z.ergebnisSkala === "e1" ? z.ergebnisNormiert ?? null : null,
          wertungsModus: z.wertungsModus ?? null,
          gewichthebenFormat: z.gewichthebenFormat ?? null,
        }),
      );
      return { side: z.disciplineSide, disciplineId: z.disciplineId, name, art: "duell", ausgang, wort, detail: stand || `gegen ${teamName(z.opponentTeamId)}`, gegnerName: teamName(z.opponentTeamId), teamPunkte: punkte };
    }
    return { side: z.disciplineSide, disciplineId: z.disciplineId, name, art: "platz", ausgang: null, wort: `Platz ${z.rank}`, detail: `von ${gleiche.length}`, gegnerName: null, teamPunkte: punkte };
  });
}

/**
 * Zerlegt die Formaenderung eines Spieltags in ihre Anteile, nach derselben Reihenfolge wie
 * `advancePlayerFormDetail`: erst Leistung (gespielt) bzw. Zug zur Mitte (nicht gespielt), dann der
 * Verletzungsabzug. Die Erschoepfungsbremse wirkt auf das Ziel, ihr Anteil ist `LERN_RATE * Abzug`.
 * Was die Modelle nicht erklaeren (Begrenzung auf 0..100, Rundung) landet im Hauptanteil, damit die
 * Summe immer genau der gebuchten Aenderung entspricht.
 */
export function zerlegeFormAenderung(m: Pick<FormMeldung, "vorher" | "nachher" | "eingesetzt" | "bremse" | "ueberlastung" | "ansprache" | "steuerung">): FormAnteil[] {
  // FORM LENKEN (26.12.): die Hebel stehen als eigene Anteile; die uebrige Zerlegung rechnet ohne sie.
  const hebel = (
    [
      ["l", "lieblingsdisziplin"],
      ["f", "frisch"],
      ["p", "pause"],
      ["w", "formwoche"],
    ] as const
  ).flatMap(([art, id]) => ((m.steuerung?.[art] ?? 0) > 0 ? [{ id, label: FORM_LENKUNG_NAMEN[art], wert: m.steuerung![art]! }] : []));
  // Auch die Ansprache kommt nach dem Schritt dazu; ohne eigenen Anteil landete sie in „Leistung" bzw. „Zug zur Mitte".
  const ansprache = m.ansprache ?? 0;
  const delta = m.nachher - m.vorher - ansprache - hebel.reduce((a, x) => a + x.wert, 0);
  const verletzt = m.bremse?.art === "verletzung";
  // Trainings-Ueberlastung (Regel E): wird nach dem Schritt abgezogen; ohne eigenen Anteil landete sie in „Leistung" bzw. „Zug zur Mitte".
  const training = m.ueberlastung ? -m.ueberlastung : 0;
  const roh: FormAnteil[] = [];
  if (m.eingesetzt === false) {
    const mitte = verletzt || training !== 0 || ansprache !== 0 ? FORM_RUHE_RUECKFALL * (FORM_MORAL_NEUTRAL - m.vorher) : delta;
    roh.push({ id: "mitte", label: "Zug zur Mitte", wert: mitte });
    if (verletzt) roh.push({ id: "verletzung", label: "Verletzt (Formabzug)", wert: delta - mitte - training });
  } else {
    const erschoepfung = m.bremse?.art === "erschoepfung" ? -FORM_LERN_RATE * m.bremse.punkte : 0;
    const verletzung = verletzt ? -FORM_VERLETZUNG_ABZUG : 0;
    roh.push({ id: "leistung", label: "Leistung gegen Erwartung", wert: delta - erschoepfung - verletzung - training });
    if (erschoepfung !== 0) roh.push({ id: "erschoepfung", label: "Erschöpfung", wert: erschoepfung });
    if (verletzung !== 0) roh.push({ id: "verletzung", label: "Verletzt (Formabzug)", wert: verletzung });
  }
  if (training !== 0) roh.push({ id: "training", label: "Training zu hart", wert: training });
  if (ansprache !== 0) roh.push({ id: "ansprache", label: "Ansprache", wert: ansprache });
  roh.push(...hebel);
  // Ganze Zahlen; die Rundungsdifferenz geht an den groessten Anteil, damit Summe == Math.round(gebuchte Aenderung).
  const ziel = Math.round(m.nachher - m.vorher);
  const ganz = roh.map((x) => ({ ...x, wert: Math.round(x.wert) }));
  const rest = ziel - ganz.reduce((a, x) => a + x.wert, 0);
  if (rest !== 0) {
    const gross = ganz.reduce((best, x, i) => (Math.abs(roh[i].wert) > Math.abs(roh[best].wert) ? i : best), 0);
    ganz[gross].wert += rest;
  }
  const sichtbar = ganz.filter((x) => x.wert !== 0);
  return sichtbar.length > 0 ? sichtbar : [ganz[0]];
}

/** Eine Form-Meldung als Zeile: Disziplin, Kurzzeile, Kopf und Titel der Bauchbinde. */
export function formZeile(m: FormMeldung, disziplinName: (id: string) => string | null, stand: VerletzungsStand | null = null, pp: SpielerPp | null = null): FormZeile {
  const dn = m.disziplinId ? disziplinName(m.disziplinId) : null;
  const erschoepfungBremse = m.bremse?.art === "erschoepfung" ? m.bremse.punkte : 0;
  let kurz: string;
  const dauer = stand?.restText ? ` (${stand.restText})` : stand?.nochSpieltage != null ? ` (noch ${stand.nochSpieltage} ${stand.nochSpieltage === 1 ? "Spieltag" : "Spieltage"})` : "";
  const sperre = stand?.nichtEinsetzbar ? `nicht einsetzbar${dauer}` : null;
  if (m.bremse?.art === "verletzung") {
    const leistung = m.eingesetzt !== false && dn && m.abstand != null ? `${dn} ${m.abstand > 0 ? "+" : m.abstand < 0 ? "\u2212" : "\u00b1"}${Math.abs(m.abstand)} \u00b7 ` : "";
    kurz = `${leistung}verletzt${sperre ? ` \u00b7 ${sperre}` : ""}`;
  }
  else if (m.eingesetzt === false) kurz = "kein Einsatz";
  else if (dn && m.abstand != null) kurz = `${dn} ${m.abstand > 0 ? "+" : m.abstand < 0 ? "−" : "±"}${Math.abs(m.abstand)}`;
  else kurz = dn ?? "Einsatz";
  const kopf = m.stufeNachher > m.stufeVorher ? "Form gestiegen" : m.stufeNachher < m.stufeVorher ? "Form gefallen" : m.delta > 1 ? "Form leicht gestiegen" : m.delta < -1 ? "Form leicht gefallen" : "Form unverändert";
  const titel =
    m.stufeNachher === m.stufeVorher
      ? `${m.name} bleibt ${FORM_STUFEN_WORT[m.stufeNachher]}`
      : `${m.name}: von ${FORM_STUFEN_WORT[m.stufeVorher]} auf ${FORM_STUFEN_WORT[m.stufeNachher]}`;
  // Verletzt: Sperre vor Formabzug. Nach einem Einsatz steht zuerst die Leistung (formBegruendung nennt sonst nur den Abzug).
  let warum = m.grund;
  if (m.bremse?.art === "verletzung") {
    const sperrSatz = `Verletzt: ${sperre ?? "ausgefallen"}. Die Form verliert zusätzlich ${m.bremse.punkte} Punkte.`;
    const leistungsSatz =
      m.eingesetzt !== false && m.leistungPerz != null && m.erwartungPerz != null
        ? `${formBegruendung({ seasonId: "", matchdayId: "", form: m.nachher, vorher: m.vorher, eingesetzt: true, leistungPerz: m.leistungPerz, erwartungPerz: m.erwartungPerz, disziplinId: m.disziplinId }, dn)} `
        : "";
    warum = `${leistungsSatz}${sperrSatz}`;
  }
  return { ...m, anteile: zerlegeFormAenderung(m), warum, verletzung: stand, pp, disziplinName: dn, kurz, erschoepfungBremse, kopf, titel };
}

/** Wer ist heiss, wer kalt: aus der Form NACH dem Spieltag (Stufe +1/+2 bzw. -1/-2), staerkste Ausschlaege zuerst. */
export function baueHeissKalt(zeilen: readonly FormMeldung[], anzahl = 3): { heiss: HeissKaltEintrag[]; kalt: HeissKaltEintrag[] } {
  const eintrag = (m: FormMeldung): HeissKaltEintrag => ({ playerId: m.playerId, name: m.name, form: m.nachher, formPct: null });
  const heiss = zeilen.filter((m) => formToStufe(m.nachher) >= FORM_STUFE_HEISS).sort((a, b) => b.nachher - a.nachher).slice(0, anzahl).map(eintrag);
  const kalt = zeilen.filter((m) => formToStufe(m.nachher) <= FORM_STUFE_KALT).sort((a, b) => a.nachher - b.nachher).slice(0, anzahl).map(eintrag);
  return { heiss, kalt };
}

/**
 * Moral der eigenen Spieler: gespeicherter Wert, Wert vor dem Spieltag (additives Feld `vorher`) und staerkster
 * gespeicherter Grund. Mit Vorwert zaehlt, wer sich bewegt hat (>= 0,5 Punkte), groesste Bewegung zuerst.
 * Staende ohne Vorwert zeigen wie bisher die staerksten Gruende ohne vorher -> nachher.
 */
export function baueMoralZeilen(gameState: GameState | null | undefined, teamId: string, matchdayId?: string, limit = 12): MoralZeile[] {
  if (!gameState) return [];
  const namen = new Map(gameState.players.map((p) => [p.id, p.name]));
  const eigene = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const zeilen: MoralZeile[] = [];
  for (const z of gameState.playerMoraleState ?? []) {
    if (!eigene.has(z.playerId)) continue;
    // Der Vorwert gilt nur, wenn er zu DIESEM Spieltag gehoert (sonst waere es die Bewegung eines anderen Tages).
    const vorher = z.vorher && (!matchdayId || z.vorher.matchdayId === matchdayId) ? z.vorher.morale : null;
    // Die Gründe sind dauerhafte Einflüsse, keine Bewegung des Tages: genannt wird nur einer, der zur Richtung passt.
    const richtung = vorher != null ? Math.sign(Number((z.morale - vorher).toFixed(1))) : 0;
    const grund =
      [...(z.reasons ?? [])]
        .filter((r) => Math.abs(r.valueDelta) >= MORAL_GRUND_MIN && (richtung === 0 || Math.sign(r.valueDelta) === richtung))
        .sort((a, b) => Math.abs(b.valueDelta) - Math.abs(a.valueDelta))[0] ?? null;
    zeilen.push({
      playerId: z.playerId,
      name: namen.get(z.playerId) ?? z.playerId,
      moral: z.morale,
      wort: moralStufe(z.morale).wort,
      grund: grund ? moralGrundText(grund.reasonId, grund.label) : null,
      delta: vorher != null ? Number((z.morale - vorher).toFixed(1)) : grund ? grund.valueDelta : null,
      vorher,
    });
  }
  const mitVorher = zeilen.some((z) => z.vorher != null);
  return zeilen
    .filter((z) => (mitVorher ? z.vorher != null && Math.abs(z.delta ?? 0) >= 0.5 : z.delta != null))
    .sort((a, b) => Math.abs(b.delta ?? 0) - Math.abs(a.delta ?? 0))
    .slice(0, limit);
}

/** "Was jetzt zu tun ist": nur Saetze, die ein gespeicherter Wert wirklich traegt. */
export function baueHinweise(input: {
  form: readonly FormZeile[];
  moral: readonly MoralZeile[];
  kalt: readonly HeissKaltEintrag[];
}): SpieltagsHinweis[] {
  const hinweise: SpieltagsHinweis[] = [];
  const dauerText = (liste: readonly FormZeile[]) => {
    const tage = liste.map((z) => z.verletzung?.nochSpieltage).filter((x): x is number => x != null);
    if (tage.length === 0) return "";
    const max = Math.max(...tage);
    return liste.length > 1 ? ` (bis zu ${max} ${max === 1 ? "Spieltag" : "Spieltage"})` : ` (noch ${max} ${max === 1 ? "Spieltag" : "Spieltage"})`;
  };
  const viele = (namen: readonly string[]) => namen.length > 1;
  const muede = input.form.filter((z) => z.erschoepfungBremse > 0 && z.nachher <= z.vorher + 0.05);
  if (muede.length > 0) {
    const namen = muede.map((z) => z.name);
    hinweise.push({
      id: "erschoepfung",
      namen,
      text: `${nameListe(namen)} ${viele(namen) ? "sind" : "ist"} erschöpft (über ${FORM_ERSCHOEPFUNG_SCHWELLE}) und ${viele(namen) ? "rutschen" : "rutscht"} ab. Eine Pause hilft doppelt: weniger Last, und die Form erholt sich.`,
    });
  }
  const verletzt = input.form.filter((z) => z.bremse?.art === "verletzung");
  if (verletzt.length > 0) {
    const namen = verletzt.map((z) => z.name);
    hinweise.push({
      id: "verletzung",
      namen,
      text: `${nameListe(namen)} ${viele(namen) ? "sind" : "ist"} verletzt und nicht einsetzbar${dauerText(verletzt)}. Die Form verliert zusätzlich ${FORM_VERLETZUNG_ABZUG} Punkte.`,
    });
  }
  const bereitsGenannt = new Set([...muede, ...verletzt].map((m) => m.playerId));
  const kalteOhneMuede = input.kalt.filter((k) => !bereitsGenannt.has(k.playerId));
  if (kalteOhneMuede.length > 0) {
    const namen = kalteOhneMuede.map((k) => k.name);
    hinweise.push({
      id: "kalt",
      namen,
      text: `${nameListe(namen)} ${viele(namen) ? "sind" : "ist"} kalt: nicht auf Schlüsselplätze setzen, bis die Form zurück ist.`,
    });
  }
  const unzufrieden = input.moral.filter((z) => z.moral < MORAL_UNZUFRIEDEN_BIS && (z.delta ?? 0) < 0 && z.grund != null);
  if (unzufrieden.length > 0) {
    const namen = unzufrieden.map((z) => z.name);
    const grund = unzufrieden[0].grund;
    hinweise.push({
      id: "moral",
      namen,
      text: `Bei ${nameListe(namen)} liegt die Moral unter ${MORAL_UNZUFRIEDEN_BIS}${grund ? ` (${grund})` : ""}. Das drückt auf den Wert, solange der Grund bleibt.`,
    });
  }
  return hinweise;
}

export type HinweisZeile = { playerId: string; name: string; art: "verletzung" | "erschoepfung" | "kalt" | "moral"; text: string };

/** „Was jetzt zu tun ist“ kurz: eine Zeile je Spieler, aus denselben Werten wie `baueHinweise`. */
export function baueHinweisZeilen(daten: Pick<NachDemSpieltag, "form" | "moral" | "hinweise">): HinweisZeile[] {
  const zeilen = new Map<string, HinweisZeile>();
  for (const h of daten.hinweise) {
    for (const name of h.namen) {
      const form = daten.form.find((z) => z.name === name);
      const moral = daten.moral.find((z) => z.name === name);
      const playerId = form?.playerId ?? moral?.playerId;
      if (!playerId) continue;
      const art = h.id as HinweisZeile["art"];
      const tage = form?.verletzung?.nochSpieltage;
      const text =
        art === "verletzung"
          ? `verletzt${tage != null ? `, noch ${tage} ${tage === 1 ? "Spieltag" : "Spieltage"}` : ""}`
          : art === "erschoepfung"
            ? "erschöpft: Pause geben"
            : art === "kalt"
              ? "kalt: nicht auf Schlüsselplätze"
              : `Moral unter ${MORAL_UNZUFRIEDEN_BIS}${moral?.grund ? `: ${moral.grund}` : ""}`;
      const da = zeilen.get(playerId);
      if (da) da.text = `${da.text} · ${text}`;
      else zeilen.set(playerId, { playerId, name, art, text });
    }
  }
  return [...zeilen.values()];
}

/** Wie lange ein Spieler noch gesperrt ist, aus der gespeicherten Verfuegbarkeit (`getPlayerAvailabilityView`, naechster Spieltag). */
export function verletzungsStand(gameState: GameState, playerId: string, teamId: string): VerletzungsStand | null {
  const naechster = gameState.matchdayState.matchdayId;
  if (!naechster) return null;
  const sicht = getPlayerAvailabilityView(gameState, playerId, teamId, naechster);
  if (!sicht.isUnavailable) return { nichtEinsetzbar: false, nochSpieltage: null };
  // Karten-Sperre (16.12.): genau ein Spieltag, kein Verletzungsende im Spielstand.
  if (sicht.gesperrt && sicht.injuryStatus !== "injured") return { nichtEinsetzbar: true, nochSpieltage: 1 };
  const angabe = verletzungsAngabeFuer(gameState, playerId);
  if (angabe) return { nichtEinsetzbar: true, nochSpieltage: angabe.spanne?.max ?? null, restText: angabe.restText };
  const ids = gameState.season.matchdayIds ?? [];
  const bis = sicht.injuryUntilMatchday ? ids.indexOf(sicht.injuryUntilMatchday) : -1;
  const jetzt = ids.indexOf(naechster);
  return { nichtEinsetzbar: true, nochSpieltage: bis >= 0 && jetzt >= 0 && bis >= jetzt ? bis - jetzt + 1 : null };
}

const ppRunde = (x: number) => Number(x.toFixed(2));

/** Rang (Wettkampf-Rang: Gleichstand teilt den Platz) von `wert` in `werte` (hoeher = besser). */
function rangIn(werte: readonly number[], wert: number): number {
  return 1 + werte.filter((w) => ppRunde(w) > ppRunde(wert)).length;
}

/**
 * Player Points der eigenen Spieler an diesem Spieltag, ihr Rang an diesem Spieltag unter allen Spielern mit
 * gebuchtem PP und ihr Saison-PP-Rang (bis einschliesslich dieses Spieltags). Quelle ist derselbe Saison-Ledger,
 * den Saisonstand und Spieltagsergebnis lesen (`points` = Anteil + Mutator-Bonus): keine zweite PP-Rechnung.
 */
export function baueSpielerPp(gameState: GameState | null | undefined, teamId: string, matchdayId: string): Map<string, SpielerPp> {
  const aus = new Map<string, SpielerPp>();
  if (!gameState) return aus;
  const ledger = buildSeasonPointsLedger(gameState, gameState.season.id);
  const ids = gameState.season.matchdayIds ?? [];
  const index = ids.indexOf(matchdayId);
  const tag = new Map<string, number>();
  const saison = new Map<string, number>();
  for (const e of ledger.pointEntries) {
    const i = e.matchdayId ? ids.indexOf(e.matchdayId) : -1;
    if (index >= 0 && i > index) continue;
    saison.set(e.playerId, (saison.get(e.playerId) ?? 0) + e.points);
    if (e.matchdayId === matchdayId) tag.set(e.playerId, (tag.get(e.playerId) ?? 0) + e.points);
  }
  const tagWerte = [...tag.values()];
  const saisonWerte = [...saison.values()];
  const eigene = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  for (const [playerId, pp] of tag) {
    if (!eigene.has(playerId)) continue;
    const ppS = saison.get(playerId) ?? pp;
    aus.set(playerId, { pp: ppRunde(pp), rangTag: rangIn(tagWerte, pp), vonTag: tagWerte.length, ppSaison: ppRunde(ppS), rangSaison: rangIn(saisonWerte, ppS), vonSaison: saisonWerte.length });
  }
  return aus;
}

export function baueNachDemSpieltag(
  gameState: GameState | null | undefined,
  teamId: string | null | undefined,
  matchdayId: string,
): NachDemSpieltag | null {
  if (!gameState || !teamId) return null;
  const disziplinName = (id: string) => gameState.disciplines.find((d) => d.id === id)?.name ?? null;
  const meldungen = baueFormMeldungen(gameState, teamId, matchdayId, (id) => disziplinName(id));
  const pp = baueSpielerPp(gameState, teamId, matchdayId);
  const form = meldungen.map((m) =>
    formZeile(m, disziplinName, m.bremse?.art === "verletzung" ? verletzungsStand(gameState, m.playerId, teamId) : null, pp.get(m.playerId) ?? null),
  );
  const { heiss, kalt } = baueHeissKalt(meldungen);
  const moral = baueMoralZeilen(gameState, teamId, matchdayId);
  const hinweise = baueHinweise({ form, moral, kalt });
  return { matchdayId, disziplinen: baueSpieltagsDisziplinen(gameState, teamId, matchdayId), form, moral, heiss, kalt, hinweise };
}
