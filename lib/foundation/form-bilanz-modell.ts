/**
 * FORM-BILANZ (29.11.). Vorlage: public/mockups/form-bilanz-28-11.html, Erklaerung docs/design/form-last-kadergroesse-28-11.md Abschnitt 4,
 * Bau docs/design/seiten-formbilanz-scouting-einstellungen-29-11.md.
 *
 * Reine Rechenstelle der Form-Bilanz (Reiter im Taktik-Bereich): zerlegt den gespeicherten Form-Verlauf
 * (`playerFormState[].verlauf`) jedes Spielers in seine Ursachen, GENAU so, wie `advancePlayerFormState` /
 * `advancePlayerFormDetail` (lib/morale/form-moral-modifikator.ts) ihn gebucht hat -- gezeigt = gebucht, nichts erfunden:
 *
 *   gespielt:  neu = alt + 0,3 x (Ziel - alt) - Verletzung - Trainings-Ueberlastung,  Ziel = 50 + 50 x clamp(R / 0,22) - Erschoepfung
 *     Leistung      = 0,3 x 50 x clamp(R / 0,22)                      (R = Rang-Residuum des Spieltags, Regel v1 oder v2)
 *     Zug zur Mitte = 0,3 x (50 - alt)
 *     Erschoepfung  = -0,3 x Abzug                                    (Bremse "e" im Verlauf)
 *   nicht gespielt:  Ruhe = 0,15 x (50 - alt)                         (auch zur Mitte gezaehlt)
 *   Verletzung = -10 je Verletzungs-Bremse "v"; Training = -u (Ueberlastung).
 *
 * Das Residuum R wird aus den gebuchten `playerDisciplinePerformances` NEU gerechnet (dieselbe Funktion
 * `buildMatchdayLeistungDetails`, mit der Regressions-Korrektur genau dann, wenn die Saison unter Form-Regel v2 laeuft), weil der Verlauf
 * nur die Disziplin mit dem groessten Abstand speichert. Fehlt die Zeile (alter Spielstand), faellt es auf (Leistung - Erwartung) / 100 aus
 * dem Verlauf zurueck. Was die Zerlegung nicht erklaert (Rundung auf eine Stelle, Grenze 0/100), steht als `rest` und wird gezeigt.
 *
 * Liga-Vergleich: Mittel der KI-Teams (Teams ohne menschlichen Manager) -- Summen je Spieler, gemittelt je Team, dann ueber die Teams.
 * Einzelne Spieler fremder Teams kommen NICHT vor (Scouting-Nebel); nur Team-Mittel und die Kadertiefe-Gruppen (Mittel ueber mehrere Teams).
 */
import type { GameState, PlayerFormState } from "@/lib/data/olyDataTypes";
import {
  FORM_LERN_RATE,
  FORM_MORAL_NEUTRAL,
  FORM_RESIDUUM_SAETTIGUNG,
  FORM_RUHE_RUECKFALL,
  FORM_VERLETZUNG_ABZUG,
  buildMatchdayLeistungDetails,
} from "@/lib/morale/form-moral-modifikator";
import { spieltagStand } from "@/lib/season/spieltag-stand";
import { ligaVonAusSpielstand } from "@/lib/season/liga-raenge";
import { formRegelFuer, type FormRegelVersion } from "@/lib/resolve/form-regel";

export type FormUrsache = "leistung" | "verletzung" | "training" | "erschoepfung" | "mitte" | "gelenkt";

export const FORM_URSACHEN: ReadonlyArray<{ id: FormUrsache; name: string }> = [
  { id: "leistung", name: "Leistung gegen Erwartung" },
  { id: "verletzung", name: "Verletzungen" },
  { id: "training", name: "Training zu hart" },
  { id: "erschoepfung", name: "Erschöpfung über 60" },
  { id: "mitte", name: "Zug zur Mitte" },
  // FORM LENKEN (26.12.): nur gezeigt, wenn im Spiel ein Hebel gewirkt hat (s. FormBilanzModern).
  { id: "gelenkt", name: "Selbst gelenkt" },
];

export type FormTeile = Record<FormUrsache, number> & { rest: number };

export type FormTag = {
  matchdayId: string;
  form: number;
  eingesetzt: boolean;
  /** Verletzungs-Abzug an diesem Spieltag (Bremse "v"). */
  verletzt: boolean;
  /** Gesperrt (Form-Regel v2: Folgetage einer Verletzung tragen nur diese Marke). */
  gesperrt: boolean;
  /** Abzug durch Trainings-Ueberlastung (Punkte > 0), sonst 0. */
  ueberlastung: number;
};

export type FormBilanzSpieler = {
  playerId: string;
  name: string;
  className: string;
  trainingsStufe: "leicht" | "mittel" | "hart" | null;
  formMittel: number;
  formEnde: number;
  einsaetze: number;
  tage: number;
  verletzungsFaelle: number;
  /** Spieltage mit Status verletzt (Abzug oder Sperre). */
  verletzungsTage: number;
  ueberlastTage: number;
  bremsenErschoepfung: number;
  teile: FormTeile;
  /** Mittleres Erwartungs- bzw. Leistungs-Perzentil der Einsaetze (0..100), null ohne Einsatz. */
  erwartung: number | null;
  leistung: number | null;
  verlauf: FormTag[];
};

export type FormBilanzTeam = {
  teamId: string;
  spieler: number;
  kader: number;
  mensch: boolean;
  formMittel: number;
  formEnde: number;
  /** Anteil der Spieltage mit Form-Stufe unten (Form <= 42,5). */
  anteilSchlecht: number;
  einsaetzeJeSpieler: number;
  verletzungsFaelleGesamt: number;
  /** Mittel der Summen je Spieler. */
  teileJeSpieler: FormTeile;
};

export type FormBilanzKadertiefe = {
  id: string;
  label: string;
  teams: number;
  einsaetzeJeSpieler: number;
  formMittel: number;
  verletzungsFaelleJeTeam: number;
  eigen: boolean;
};

export type FormBilanz = {
  teamId: string;
  seasonId: string;
  regel: FormRegelVersion;
  /** Gebuchte Spieltage der Saison, an denen die Form fortgeschrieben wurde (laengster Verlauf im eigenen Team). */
  spieltage: number;
  /** Tage, die fertig gewertet sind, und der Tag, der gerade laeuft (gleiche Zaehlung wie Kopf, Finanzen, Home). */
  spieltagAbgeschlossen: number;
  spieltagLaeuft: number | null;
  tabellenRang: number | null;
  teamAnzahl: number;
  kader: number;
  eigen: FormBilanzTeam;
  /** Mittel der KI-Teams; null, wenn es keine gibt. */
  liga: FormBilanzTeam | null;
  kiTeams: number;
  spieler: FormBilanzSpieler[];
  kadertiefe: FormBilanzKadertiefe[];
  /** Mittlere |Abweichung| der Zerlegung je Spieltag in Formpunkten (Pruefzahl). */
  pruefAbweichung: number;
  /** Es gibt gespeicherte Form-Verlaeufe der laufenden Saison. */
  hatVerlauf: boolean;
};

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const mittel = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const leerTeile = (): FormTeile => ({ leistung: 0, verletzung: 0, training: 0, erschoepfung: 0, mitte: 0, gelenkt: 0, rest: 0 });

type ZerlegterSpieler = Omit<FormBilanzSpieler, "name" | "className" | "trainingsStufe">;

function zerlegeVerlauf(
  zeile: PlayerFormState,
  residuumJeTag: Map<string, Map<string, number>>,
): { spieler: ZerlegterSpieler; pruefSumme: number; pruefN: number } | null {
  const verlauf = zeile.verlauf ?? [];
  if (!verlauf.length) return null;
  const teile = leerTeile();
  let alt = verlauf[0].v ?? FORM_MORAL_NEUTRAL;
  const tage: FormTag[] = [];
  const xs: number[] = [];
  const ls: number[] = [];
  let einsaetze = 0;
  let faelle = 0;
  let vTage = 0;
  let uTage = 0;
  let eBremsen = 0;
  let pruefSumme = 0;
  for (const e of verlauf) {
    const verletzt = e.b?.a === "v";
    const u = e.u ?? 0;
    const gelenkt = (e.s?.l ?? 0) + (e.s?.f ?? 0) + (e.s?.p ?? 0) + (e.s?.w ?? 0);
    let erwartet: number;
    let mitteTeil: number;
    if (e.e === 1) {
      einsaetze += 1;
      if (e.x != null) xs.push(e.x);
      if (e.l != null) ls.push(e.l);
      const residuum = residuumJeTag.get(e.m)?.get(zeile.playerId) ?? (e.l != null && e.x != null ? (e.l - e.x) / 100 : 0);
      const c = clamp(residuum / FORM_RESIDUUM_SAETTIGUNG, -1, 1);
      const leistung = FORM_LERN_RATE * FORM_MORAL_NEUTRAL * c;
      mitteTeil = FORM_LERN_RATE * (FORM_MORAL_NEUTRAL - alt);
      const ohneErsch = alt + leistung + mitteTeil - (verletzt ? FORM_VERLETZUNG_ABZUG : 0) - u + gelenkt;
      const ersch = e.b?.a === "e" ? -FORM_LERN_RATE * e.b.p : verletzt ? Math.min(0, e.f - ohneErsch) : 0;
      if (e.b?.a === "e") eBremsen += 1;
      teile.leistung += leistung;
      teile.erschoepfung += ersch;
      erwartet = ohneErsch + ersch;
    } else {
      mitteTeil = FORM_RUHE_RUECKFALL * (FORM_MORAL_NEUTRAL - alt);
      erwartet = alt + mitteTeil - (verletzt ? FORM_VERLETZUNG_ABZUG : 0) - u + gelenkt;
    }
    teile.mitte += mitteTeil;
    teile.gelenkt += gelenkt;
    if (verletzt) {
      teile.verletzung -= FORM_VERLETZUNG_ABZUG;
      faelle += 1;
    }
    if (verletzt || e.w === 1) vTage += 1;
    if (u > 0) {
      teile.training -= u;
      uTage += 1;
    }
    const abw = e.f - erwartet;
    teile.rest += abw;
    // Ansprache (`g`) ist bekannt und zaehlt nicht als Abweichung der Zerlegung.
    pruefSumme += Math.abs(abw - (e.g ?? 0));
    tage.push({ matchdayId: e.m, form: e.f, eingesetzt: e.e === 1, verletzt, gesperrt: e.w === 1, ueberlastung: u });
    alt = e.f;
  }
  return {
    spieler: {
      playerId: zeile.playerId,
      formMittel: mittel(tage.map((t) => t.form)),
      formEnde: zeile.form,
      einsaetze,
      tage: verlauf.length,
      verletzungsFaelle: faelle,
      verletzungsTage: vTage,
      ueberlastTage: uTage,
      bremsenErschoepfung: eBremsen,
      teile,
      erwartung: xs.length ? mittel(xs) : null,
      leistung: ls.length ? mittel(ls) : null,
      verlauf: tage,
    },
    pruefSumme,
    pruefN: verlauf.length,
  };
}

function teamZeile(teamId: string, spieler: ZerlegterSpieler[], kader: number, mensch: boolean): FormBilanzTeam {
  const summe = leerTeile();
  for (const s of spieler) for (const k of Object.keys(summe) as (keyof FormTeile)[]) summe[k] += s.teile[k];
  const n = Math.max(1, spieler.length);
  for (const k of Object.keys(summe) as (keyof FormTeile)[]) summe[k] /= n;
  const tage = spieler.flatMap((s) => s.verlauf);
  return {
    teamId,
    spieler: spieler.length,
    kader,
    mensch,
    formMittel: mittel(spieler.map((s) => s.formMittel)),
    formEnde: mittel(spieler.map((s) => s.formEnde)),
    anteilSchlecht: tage.length ? tage.filter((t) => t.form <= 42.5).length / tage.length : 0,
    einsaetzeJeSpieler: mittel(spieler.map((s) => s.einsaetze)),
    verletzungsFaelleGesamt: spieler.reduce((a, s) => a + s.verletzungsFaelle, 0),
    teileJeSpieler: summe,
  };
}

/** Kadertiefe-Gruppen (Mockup): Kadergroesse -> Gruppe. */
export function kadertiefeGruppe(kader: number): { id: string; label: string } {
  if (kader <= 9) return { id: "9", label: "bis 9" };
  if (kader === 10) return { id: "10", label: "10" };
  if (kader <= 12) return { id: "11-12", label: "11–12" };
  return { id: "13", label: "13 und mehr" };
}

export function baueFormBilanz(gameState: GameState, teamId: string): FormBilanz | null {
  const seasonId = gameState.season?.id;
  if (!seasonId || !teamId) return null;
  const regel = formRegelFuer(gameState);
  const zeilen = (gameState.playerFormState ?? []).filter((z) => z.lastSeasonId === seasonId && (z.verlauf?.length ?? 0) > 0);

  // Residuum je Spieltag NEU rechnen (nur die Tage, die in einem Verlauf vorkommen).
  const tagVonErgebnis = new Map(
    (gameState.seasonState.matchdayResults ?? []).filter((e) => e.seasonId === seasonId).map((e) => [e.id, e.matchdayId] as const),
  );
  const zeilenJeTag = new Map<string, NonNullable<GameState["seasonState"]["playerDisciplinePerformances"]>>();
  for (const z of gameState.seasonState.playerDisciplinePerformances ?? []) {
    const tag = tagVonErgebnis.get(z.matchdayResultId);
    if (!tag) continue;
    const liste = zeilenJeTag.get(tag) ?? [];
    liste.push(z);
    zeilenJeTag.set(tag, liste);
  }
  const residuumJeTag = new Map<string, Map<string, number>>();
  for (const [tag, liste] of zeilenJeTag) {
    residuumJeTag.set(
      tag,
      new Map([...buildMatchdayLeistungDetails(liste, { regressionsKorrektur: regel === "v2" })].map(([id, d]) => [id, d.residuum] as const)),
    );
  }

  const kaderGroesse = new Map<string, number>();
  const seen = new Set<string>();
  for (const r of gameState.rosters) {
    if (seen.has(r.playerId)) continue;
    seen.add(r.playerId);
    kaderGroesse.set(r.teamId, (kaderGroesse.get(r.teamId) ?? 0) + 1);
  }
  const menschTeams = new Set(gameState.teams.filter((t) => t.humanControlled).map((t) => t.teamId));

  const jeTeam = new Map<string, ZerlegterSpieler[]>();
  let pruefSumme = 0;
  let pruefN = 0;
  for (const zeile of zeilen) {
    const z = zerlegeVerlauf(zeile, residuumJeTag);
    if (!z) continue;
    pruefSumme += z.pruefSumme;
    pruefN += z.pruefN;
    const liste = jeTeam.get(zeile.teamId) ?? [];
    liste.push(z.spieler);
    jeTeam.set(zeile.teamId, liste);
  }

  const eigeneRohspieler = jeTeam.get(teamId) ?? [];
  const spielerInfo = new Map(gameState.players.map((p) => [p.id, p]));
  const spieler: FormBilanzSpieler[] = eigeneRohspieler.map((s) => {
    const p = spielerInfo.get(s.playerId);
    return {
      ...s,
      name: p?.name ?? s.playerId,
      className: p?.className ?? "",
      trainingsStufe: p?.trainingMode ?? null,
    };
  });

  const teamZeilen = [...jeTeam.entries()].map(([id, liste]) => teamZeile(id, liste, kaderGroesse.get(id) ?? 0, menschTeams.has(id)));
  const eigen = teamZeilen.find((z) => z.teamId === teamId) ?? teamZeile(teamId, [], kaderGroesse.get(teamId) ?? 0, menschTeams.has(teamId));
  const ki = teamZeilen.filter((z) => !z.mensch);
  let liga: FormBilanzTeam | null = null;
  if (ki.length) {
    const summe = leerTeile();
    for (const z of ki) for (const k of Object.keys(summe) as (keyof FormTeile)[]) summe[k] += z.teileJeSpieler[k] / ki.length;
    liga = {
      teamId: "liga",
      spieler: mittel(ki.map((z) => z.spieler)),
      kader: mittel(ki.map((z) => z.kader)),
      mensch: false,
      formMittel: mittel(ki.map((z) => z.formMittel)),
      formEnde: mittel(ki.map((z) => z.formEnde)),
      anteilSchlecht: mittel(ki.map((z) => z.anteilSchlecht)),
      einsaetzeJeSpieler: mittel(ki.map((z) => z.einsaetzeJeSpieler)),
      verletzungsFaelleGesamt: mittel(ki.map((z) => z.verletzungsFaelleGesamt)),
      teileJeSpieler: summe,
    };
  }

  // Kadertiefe: Teams nach Kadergroesse gruppiert (alle Teams der Saison, nur Gruppen-Mittel).
  const gruppen = new Map<string, { label: string; teams: FormBilanzTeam[]; reihenfolge: number }>();
  for (const z of teamZeilen) {
    if (!z.kader) continue;
    const g = kadertiefeGruppe(z.kader);
    const eintrag = gruppen.get(g.id) ?? { label: g.label, teams: [], reihenfolge: z.kader };
    eintrag.teams.push(z);
    eintrag.reihenfolge = Math.min(eintrag.reihenfolge, z.kader);
    gruppen.set(g.id, eintrag);
  }
  const eigeneGruppe = eigen.kader ? kadertiefeGruppe(eigen.kader).id : null;
  const kadertiefe: FormBilanzKadertiefe[] = [...gruppen.entries()]
    .sort((a, b) => a[1].reihenfolge - b[1].reihenfolge)
    .map(([id, g]) => ({
      id,
      label: g.label,
      teams: g.teams.length,
      einsaetzeJeSpieler: mittel(g.teams.map((t) => t.einsaetzeJeSpieler)),
      formMittel: mittel(g.teams.map((t) => t.formMittel)),
      verletzungsFaelleJeTeam: mittel(g.teams.map((t) => t.verletzungsFaelleGesamt)),
      eigen: id === eigeneGruppe,
    }));

  // Tabellenrang nur in der eigenen Liga (Runde 6, 20.12.): bei 2 × 20 Teams stand „Rang 30 von 40“, die Tabelle zeigt Platz 16 von 20.
  const ligaVon = ligaVonAusSpielstand(gameState);
  const eigeneLiga = ligaVon?.(teamId) ?? null;
  const rangListe = (Object.entries(gameState.seasonState.standings ?? {}) as Array<[string, { points?: number; rank?: number | null }]>).filter(
    ([id]) => !ligaVon || eigeneLiga == null || ligaVon(id) === eigeneLiga,
  );
  // Gleiche Punkte trennt der gebuchte Tabellenplatz, sonst stünde hier ein anderer Platz als in der Tabelle.
  const meine = gameState.seasonState.standings?.[teamId] as { points?: number; rank?: number | null } | undefined;
  const meinPlatz = meine?.rank;
  const meinePunkte = meine?.points;
  const tabellenRang =
    meinPlatz != null
      ? 1 + rangListe.filter(([, s]) => s.rank != null && s.rank < meinPlatz).length
      : meinePunkte == null
        ? null
        : 1 + rangListe.filter(([, s]) => (s.points ?? 0) > meinePunkte).length;

  return {
    teamId,
    seasonId,
    regel,
    spieltage: Math.max(0, ...eigeneRohspieler.map((s) => s.tage)),
    spieltagAbgeschlossen: spieltagStand(gameState).abgeschlossen,
    spieltagLaeuft: spieltagStand(gameState).laeuft,
    tabellenRang,
    teamAnzahl: rangListe.length || gameState.teams.length,
    kader: kaderGroesse.get(teamId) ?? 0,
    eigen,
    liga,
    kiTeams: ki.length,
    spieler,
    kadertiefe,
    pruefAbweichung: pruefN ? pruefSumme / pruefN : 0,
    hatVerlauf: zeilen.length > 0,
  };
}
