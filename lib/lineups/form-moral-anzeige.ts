/**
 * FORM + MORAL FUER DIE ANZEIGE (18.11., Vorlage: public/mockups/form-moral-modern-17-11.html).
 *
 * Alles hier liest NUR gespeicherte Zahlen (`playerFormState`, `playerMoraleState`, `Player.fatigue`,
 * `playerDisciplinePerformances`) und rechnet die Wirkung mit denselben Funktionen, die auch die
 * Wertung benutzt (`calculateFormMoralSignal`, `formkartenZerlegungFuerSpieler`). Es erfindet nichts:
 * fehlt ein Wert (Spielstand ohne Form-Verlauf, Schalter aus), kommt `null` bzw. eine leere Liste
 * zurueck und die Oberflaeche blendet den Teil aus.
 */
import { schicksalFormZugaben } from "@/lib/schicksal/schicksal-kern";
import { wiedersehenZugaben } from "@/lib/klub/wiedersehen";
import type { GameState, PlayerFormHistoryEntry } from "@/lib/data/olyDataTypes";
import {
  FORM_ERSCHOEPFUNG_SCHWELLE,
  formMoralSignalMitWiedersehen,
  mitSchicksalZugabe,
  formMoralStaerkeAktiv,
  entpackeFormVerlauf,
  formToStufe,
  isFormMoralEnabled,
  resolveFormMoralDosisPct,
} from "@/lib/morale/form-moral-modifikator";
import { moralStufe } from "@/lib/morale/moral-anzeige";
import { buildPlayerMoralePerformanceMap } from "@/lib/morale/player-morale-performance";
import type { FormMoralRegeln } from "@/lib/morale/form-moral-regeln";
import { assessPlayerMorale } from "@/lib/morale/player-morale-service";

export const FORM_STUFEN_WORT: Record<number, string> = { [-2]: "eiskalt", [-1]: "kalt", 0: "normal", 1: "gut drauf", 2: "heiß" };

export type FormMoralAnzeige = {
  /** Welche Skala die Prozentwerte meinen (gebuchter Pfad). */
  pfad: MoralPfad;
  playerId: string;
  /** Gibt es einen gespeicherten Form-Wert? Sonst blendet die Oberflaeche den Pfeil aus. */
  formVerfuegbar: boolean;
  form: number | null;
  formStufe: number;
  formWort: string;
  formPct: number;
  moral: number | null;
  moralWort: string | null;
  moralPct: number;
  /** Form + Moral zusammen, Prozent auf die Eignung. */
  gesamtPct: number;
  /** Gilt in diesem Spiel die staerkere Kurve (Teil "staerke", nur neue Spiele)? */
  mehrGewicht?: boolean;
  erschoepfung: number | null;
  /** Abzug am Form-Ziel durch Erschoepfung (0 unter der Schwelle). */
  bremsePunkte: number;
  verlauf: PlayerFormHistoryEntry[];
  /** Die letzten bis zu drei Einsaetze (Perzentil Erwartung -> Leistung). */
  letzteEinsaetze: PlayerFormHistoryEntry[];
};

/**
 * Welche Moral-Skala gebucht wird (Review-Befund 1): `legacy` = Legacy-Wertung (+8 %/-10 %, `buildPlayerMoralePerformanceMap`),
 * `arena` = Arena-Eignung (`buildFormMoralMultipliers`; Staerke je nach Teil "staerke"). Siehe `wertungsPfad` in `formkarten-wirkung.ts`.
 */
export type MoralPfad = "legacy" | "arena";

/**
 * Nachschlage-Tabellen für Listen über tausende Spieler: sonst durchsucht jeder Aufruf alle Spieler, Form-, Moral- und Kaderzeilen.
 * Gilt nur für genau den Stand, aus dem sie gebaut ist; der Aufrufer baut sie je Durchgang neu (keine Zwischenablage über Änderungen hinweg).
 */
export type FormMoralIndex = ReturnType<typeof baueFormMoralIndex>;

export function baueFormMoralIndex(gameState: GameState) {
  // Wie `find`: der erste Treffer zählt.
  const erste = <T,>(liste: readonly T[], schluessel: (z: T) => string) => {
    const aus = new Map<string, T>();
    for (const z of liste) if (!aus.has(schluessel(z))) aus.set(schluessel(z), z);
    return aus;
  };
  return {
    form: erste(gameState.playerFormState ?? [], (z) => z.playerId),
    moral: erste(gameState.playerMoraleState ?? [], (z) => z.playerId),
    spieler: erste(gameState.players, (p) => p.id),
    kader: erste(gameState.rosters, (r) => r.playerId),
  };
}

export function baueFormMoralAnzeige(
  gameState: GameState | null | undefined,
  playerId: string,
  opts: { pfad?: MoralPfad; regeln?: FormMoralRegeln | null; index?: FormMoralIndex } = {},
): FormMoralAnzeige {
  const pfad = opts.pfad ?? "arena";
  const formAktiv = opts.regeln ? opts.regeln.formMoral : isFormMoralEnabled();
  const dosis = opts.regeln ? opts.regeln.dosisPct : resolveFormMoralDosisPct();
  const aus: FormMoralAnzeige = {
    pfad,
    playerId,
    formVerfuegbar: false,
    form: null,
    formStufe: 0,
    formWort: FORM_STUFEN_WORT[0],
    formPct: 0,
    moral: null,
    moralWort: null,
    moralPct: 0,
    gesamtPct: 0,
    erschoepfung: null,
    bremsePunkte: 0,
    verlauf: [],
    letzteEinsaetze: [],
  };
  if (!gameState) return aus;
  const { index } = opts;
  const formZeile = !formAktiv ? undefined : index ? index.form.get(playerId) : (gameState.playerFormState ?? []).find((z) => z.playerId === playerId);
  const moralZeile = index ? index.moral.get(playerId) : (gameState.playerMoraleState ?? []).find((z) => z.playerId === playerId);
  const spieler = index ? index.spieler.get(playerId) : gameState.players.find((p) => p.id === playerId);
  const mehrGewicht = formMoralStaerkeAktiv(gameState);
  const rosterEintrag = index ? index.kader.get(playerId) : gameState.rosters.find((r) => r.playerId === playerId);
  const teamId = rosterEintrag?.teamId;
  const signal = formMoralSignalMitWiedersehen(
    { form: formZeile?.form, morale: moralZeile?.morale, dosisPct: dosis, staerke: mehrGewicht },
    teamId ? mitSchicksalZugabe(wiedersehenZugaben(gameState, teamId).get(playerId), schicksalFormZugaben(gameState, teamId).get(playerId)) : null,
  );
  const erschoepfung = spieler ? spieler.fatigue : null;
  const bremsePunkte =
    erschoepfung != null && erschoepfung > FORM_ERSCHOEPFUNG_SCHWELLE
      ? Number((((erschoepfung - FORM_ERSCHOEPFUNG_SCHWELLE) / (100 - FORM_ERSCHOEPFUNG_SCHWELLE)) * 15).toFixed(1))
      : 0;
  const verlauf = formZeile && formZeile.lastSeasonId === gameState.season.id ? entpackeFormVerlauf(formZeile) : [];
  // Moral GEBUCHT: Legacy-Pfad = dieselbe Funktion wie die Wertung, Arena-Pfad = Form+Moral-Signal.
  let moralWert: number | null = moralZeile ? signal.morale : null;
  let moralPct = moralZeile ? signal.moralePct : 0;
  if (pfad === "legacy") {
    const legacy = rosterEintrag
      ? buildPlayerMoralePerformanceMap({ gameState, teamId: rosterEintrag.teamId, rosterEntries: [rosterEintrag] })?.[playerId]
      : undefined;
    if (legacy) {
      moralWert = legacy.morale;
      moralPct = legacy.modifierPct;
    }
  }
  const formPct = formZeile ? signal.formPct : 0;
  const gesamtPct =
    pfad === "legacy"
      ? Number((((1 + formPct / 100) * (1 + moralPct / 100) - 1) * 100).toFixed(3))
      : formZeile || moralZeile
        ? signal.modifierPct
        : 0;
  const form = formZeile ? signal.form : null;
  const stufe = formZeile ? formToStufe(formZeile.form) : 0;
  return {
    ...(mehrGewicht ? { mehrGewicht: true } : {}),
    pfad,
    playerId,
    formVerfuegbar: Boolean(formZeile),
    form,
    formStufe: stufe,
    formWort: FORM_STUFEN_WORT[stufe],
    formPct,
    moral: moralWert,
    moralWort: moralWert != null ? moralStufe(moralWert).wort : null,
    moralPct,
    gesamtPct,
    erschoepfung,
    bremsePunkte,
    verlauf,
    letzteEinsaetze: verlauf.filter((v) => v.eingesetzt).slice(-3),
  };
}

/** Satz zur Begruendung eines Spieltags (vier Bausteine: Erwartung, Bremse, kein Einsatz, verletzt). */
export function formBegruendung(eintrag: PlayerFormHistoryEntry, disziplinName?: string | null): string {
  return `${formBegruendungOhneLenkung(eintrag, disziplinName)}${lenkungSatz(eintrag)}`;
}

/** FORM LENKEN (26.12.): welche Hebel an diesem Spieltag Form gebracht haben; ohne Hebel nichts. */
export const FORM_LENKUNG_NAMEN = { l: "Lieblingsdisziplin", f: "Frisch", p: "Pause", w: "Formwoche" } as const;

function lenkungSatz(eintrag: PlayerFormHistoryEntry): string {
  const teile = (Object.keys(FORM_LENKUNG_NAMEN) as Array<keyof typeof FORM_LENKUNG_NAMEN>)
    .filter((art) => (eintrag.steuerung?.[art] ?? 0) > 0)
    .map((art) => `${FORM_LENKUNG_NAMEN[art]} +${eintrag.steuerung![art]!.toLocaleString("de-DE")}`);
  return teile.length ? ` Dazu ${teile.join(", ")}.` : "";
}

function formBegruendungOhneLenkung(eintrag: PlayerFormHistoryEntry, disziplinName?: string | null): string {
  // Trainings-Ueberlastung (Regel E) wird NACH dem Schritt abgezogen; sie gehoert in jeden Satz, sonst sieht sie aus wie schwache Leistung.
  const training = eintrag.ueberlastung ? ` Zu hartes Training kostet zusätzlich ${eintrag.ueberlastung.toLocaleString("de-DE")} Punkte.` : "";
  if (eintrag.bremse?.art === "verletzung") return `Verletzt: ${eintrag.bremse.punkte} Punkte Abzug auf die Form.${training}`;
  if (!eintrag.eingesetzt && eintrag.gesperrt) return `Verletzt und gesperrt: kein Einsatz, die Form nähert sich der Mitte.${training}`;
  if (!eintrag.eingesetzt) return `Kein Einsatz: die Form nähert sich der Mitte.${training}`;
  const bremse =
    eintrag.bremse?.art === "erschoepfung" ? ` Die Erschöpfung bremst zusätzlich (−${eintrag.bremse.punkte.toLocaleString("de-DE")}).` : "";
  if (eintrag.leistungPerz == null || eintrag.erwartungPerz == null) {
    return `Eingesetzt, aber zu wenige Teilnehmer für einen Vergleich mit der Erwartung.${bremse}${training}`;
  }
  const abstand = eintrag.leistungPerz - eintrag.erwartungPerz;
  const wo = disziplinName ? `${disziplinName}: ` : "";
  const art = abstand >= 10 ? "klar über" : abstand > 2 ? "leicht über" : abstand <= -10 ? "klar unter" : abstand < -2 ? "leicht unter" : "auf";
  // Auf Erwartung zieht die Form zur Mitte: wer heiß ist, muss klar darüber bleiben (und wer kalt ist, steigt).
  const mitte = art === "auf" && eintrag.form !== eintrag.vorher ? " Die Form nähert sich der Mitte." : "";
  return `${wo}Leistung ${eintrag.leistungPerz} gegen erwartete ${eintrag.erwartungPerz}, ${art} Erwartung.${mitte}${bremse}${training}`;
}

export type FormMeldung = {
  playerId: string;
  name: string;
  teamId: string;
  vorher: number;
  nachher: number;
  stufeVorher: number;
  stufeNachher: number;
  delta: number;
  richtung: "gestiegen" | "gefallen" | "gleich";
  grund: string;
  /** Additiv (18.11., Ansicht "Nach dem Spieltag"): dieselben Verlaufsdaten, nur ohne Umweg ueber den Satz. */
  eingesetzt?: boolean;
  disziplinId?: string | null;
  /** Leistungs- minus Erwartungs-Perzentil (nur bei Einsatz mit Vergleich). */
  abstand?: number | null;
  leistungPerz?: number | null;
  erwartungPerz?: number | null;
  bremse?: { art: "erschoepfung" | "verletzung"; punkte: number } | null;
  /** Abzug durch Trainings-Ueberlastung (Regel E), Punkte > 0; eigener Anteil in der Zerlegung (28.11.). */
  ueberlastung?: number | null;
  /** Formpunkte aus der Ansprache (lib/morale/ansprache.ts); eigener Anteil in der Zerlegung. */
  ansprache?: number | null;
  /** FORM LENKEN (26.12.): selbst beeinflusste Punkte; je Hebel ein eigener Anteil in der Zerlegung. */
  steuerung?: PlayerFormHistoryEntry["steuerung"];
};

/**
 * Form-Meldungen eines Spieltags fuer EIN Team: aus dem gespeicherten Verlauf, groesste Bewegung zuerst.
 * Leer, wenn der Spieltag keinen Verlaufseintrag hat (aelterer Spielstand, Schalter aus).
 */
export function baueFormMeldungen(
  gameState: GameState | null | undefined,
  teamId: string,
  matchdayId: string,
  disziplinName: (id: string) => string | null = () => null,
  regeln?: FormMoralRegeln | null,
): FormMeldung[] {
  // Datengetrieben: ohne Verlaufseintrag keine Meldung; nur ein ausdruecklich abgeschalteter Regelstand blendet aus.
  if (!gameState || (regeln && !regeln.formMoral)) return [];
  const namen = new Map(gameState.players.map((p) => [p.id, p.name]));
  const meldungen: FormMeldung[] = [];
  for (const zeile of gameState.playerFormState ?? []) {
    if (zeile.teamId !== teamId) continue;
    if (zeile.lastSeasonId !== gameState.season.id) continue;
    const eintrag = entpackeFormVerlauf(zeile).find((v) => v.matchdayId === matchdayId);
    if (!eintrag) continue;
    const delta = Number((eintrag.form - eintrag.vorher).toFixed(1));
    meldungen.push({
      playerId: zeile.playerId,
      name: namen.get(zeile.playerId) ?? zeile.playerId,
      teamId,
      vorher: eintrag.vorher,
      nachher: eintrag.form,
      stufeVorher: formToStufe(eintrag.vorher),
      stufeNachher: formToStufe(eintrag.form),
      delta,
      richtung: delta > 0.05 ? "gestiegen" : delta < -0.05 ? "gefallen" : "gleich",
      grund: formBegruendung(eintrag, eintrag.disziplinId ? disziplinName(eintrag.disziplinId) : null),
      eingesetzt: eintrag.eingesetzt,
      disziplinId: eintrag.disziplinId ?? null,
      leistungPerz: eintrag.leistungPerz ?? null,
      erwartungPerz: eintrag.erwartungPerz ?? null,
      abstand: eintrag.leistungPerz != null && eintrag.erwartungPerz != null ? eintrag.leistungPerz - eintrag.erwartungPerz : null,
      bremse: eintrag.bremse ?? null,
      ueberlastung: eintrag.ueberlastung ?? null,
      ansprache: eintrag.ansprache ?? null,
      ...(eintrag.steuerung ? { steuerung: eintrag.steuerung } : {}),
    });
  }
  return meldungen.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
}

/** Die staerksten Moral-Ursachen (nach Betrag), aus derselben Bewertung, die die Moral fortschreibt. */
export function moralUrsachen(
  gameState: GameState | null | undefined,
  playerId: string,
  teamId: string | null,
  anzahl = 3,
): Array<{ id: string; label: string; delta: number }> {
  if (!gameState) return [];
  try {
    const bewertung = assessPlayerMorale({ gameState, playerId, teamId });
    return (bewertung?.reasons ?? [])
      .filter((r) => Math.abs(r.valueDelta) >= 0.5)
      .sort((a, b) => Math.abs(b.valueDelta) - Math.abs(a.valueDelta))
      .slice(0, anzahl)
      .map((r) => ({ id: r.reasonId, label: r.label, delta: r.valueDelta }));
  } catch {
    return [];
  }
}
