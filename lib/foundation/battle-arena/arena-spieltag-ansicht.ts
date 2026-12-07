import { duellErgebnisAnzeige, duellErgebnisText } from "@/lib/foundation/ergebnis-anzeige";
import type { GameState } from "@/lib/data/olyDataTypes";
import type {
  DisciplineTeamResolvePreview,
  LegacyMatchdayResolvePreview,
} from "@/lib/resolve/legacy-matchday-resolve-types";
import { baueFixtureIndex, findeSpieltagsFixtures } from "@/lib/resolve/battle-mode-pps-duell";

/**
 * SPIELTAGS-ANSICHT DER BATTLE ARENA (02.11.) — reine Entscheidungslogik, kein React.
 *
 * Bis hierher fuehrte "Arena starten" im normalen Spieltagsablauf zur Disziplin-Buehne, deren
 * Pixel-Szene selbst sagte: "Vorschau mit Demo-Figuren — gewertet wird weiter unten auf der
 * Buehne". Die echte Battle Arena (der Motor mit den PixelLab-Figuren) stand nur als eigener
 * Entwurfsreiter daneben und buchte nichts — obwohl die gebuchten Zahlen in einem Battle-Save
 * laengst aus genau diesem Motor kommen (Hintergrund-Vorlauf, `lib/battle/arena-vorlauf-service.ts`).
 *
 * Diese Datei beantwortet fuer die Buehne EINE Frage: Ist das, was fuer DIESE Disziplin an DIESEM
 * Spieltag gebucht wird, ein Motor-Spiel, das sich in der Arena zeigen laesst — und wenn ja, welches?
 *
 *  - `resolutionSource === "arena"`: ein Zwei-Team-Duell aus dem Vorlauf. Gezeigt wird das Fixture
 *    des eigenen Teams in FIXTURE-ORIENTIERUNG (Heim = `fixture.homeTeamId`), denn genau so laeuft
 *    der zaehlende Lauf (`bereiteFixturesVor()` in arena-headless-runner.ts: SQUAD = Heim). Wer die
 *    Seiten vertauscht, bekommt mit derselben Saat ein anderes Spiel.
 *  - `resolutionSource === "mini_dm_pod"` mit Motor-Quelle (`"ffa"` Mini-DM/Battlefield, `"bahn"`
 *    Takeshi/Staffel): ein Vier-Team-Pod aus dem Motor. Die Arena sucht ihn fuer das eigene Team.
 *  - alles andere (`"pps"`, `"pps_duell"` = PPS-Duell-Bruecke, PPS-Pod, kein Snapshot, Vorlauf
 *    laeuft noch): KEIN Motor-Spiel gebucht. Die Arena wuerde dort ein Spiel zeigen, das nicht
 *    zaehlt — sie zeigt dann keins, sondern nur die gebuchte Wertung (die alte Buehne ist im
 *    Battle Mode abgeschaltet, s. docs/design/battle-arena-spieltag-anbindung-02-11.md).
 *
 * Die Wertung selbst wird hier nicht beruehrt: alles liest nur den Snapshot, den die Buehne ohnehin
 * zeigt und bucht.
 */

export type ArenaSpieltagAnsicht = {
  /** Die Disziplin, die der Motor zeigt. */
  disciplineId: string;
  /** Heim-/Gastteam in Fixture-Orientierung (beim Pod: eigenes Team / irgendein zweites). */
  heimTeamId: string;
  gastTeamId: string;
  /** Bezugsteam fuer die Pod-Suche — immer das eigene Team. */
  podTeamId: string;
  /**
   * Die GEBUCHTE Vierergruppe (Reihenfolge der Buchung) -- nur beim Pod, sonst `null`. Quelle ist die
   * Wertungszeile des eigenen Teams, nicht eine zweite Suche im Host: so kann die Anzeige (Kopf,
   * Vorstellung, Ergebnis) nie eine andere Gruppe nennen als die, die gebucht wird.
   */
  podTeamIds: string[] | null;
};

export type ArenaSpieltagEntscheidung = ArenaSpieltagAnsicht & {
  art: "duell" | "pod";
  eigeneZeile: DisciplineTeamResolvePreview;
  gegnerZeile: DisciplineTeamResolvePreview | null;
};

/**
 * WELCHE FLAECHE DIE SPIELTAGS-ARENA ZEIGT (11.11., "Keine Demos mehr").
 *
 *  - `"battle-motor"`: die echte Battle Arena mit dem gebuchten Motor-Spiel (echte Figuren, echter
 *    Lauf, Tick fuer Tick die gebuchte Simulation).
 *  - `"battle-ohne-motor"`: Battle-Save, aber fuer diese Disziplin ist kein Motor-Spiel gebucht
 *    (PPS-Duell-Bruecke, Vorlauf rechnet noch) -- ehrlicher Hinweis statt eines erfundenen Spiels.
 *  - `"buehne"`: die alte Disziplin-Buehne (Manager-Saves, Zufallsmodus).
 *
 * NEU GEGENUEBER 02.11.: der Admin-Testmodus (`?dev` bzw. localStorage `oly-stage-dev`) schaltet die
 * echte Battle Arena NICHT mehr ab. Vorher galt `battleModusArena = echt && !devMode && battleSave` --
 * wer das Flag einmal gesetzt hatte, sah in seinem Battle-Save fuer JEDE Disziplin die alte Buehne
 * samt Demo-Szene, obwohl fuer genau diesen Spieltag ein echtes Motor-Spiel gebucht war (so am 11.11.
 * bei Climbing, Spieltag 1 des Battle-Saves). Ohne gebuchtes Motor-Spiel bleibt der Testmodus bei der
 * Buehne (dort testet man sie), sonst gibt es nie beides zugleich -- also auch keine zweite Buchung.
 */
export type ArenaFlaeche = "battle-motor" | "battle-ohne-motor" | "buehne";

export function waehleArenaFlaeche(input: {
  istBattleSave: boolean;
  echteWerte: boolean;
  adminTestmodus: boolean;
  hatMotorSpiel: boolean;
}): ArenaFlaeche {
  if (!input.istBattleSave || !input.echteWerte) return "buehne";
  if (input.hatMotorSpiel) return "battle-motor";
  return input.adminTestmodus ? "buehne" : "battle-ohne-motor";
}

/** Dieselbe Pruefung wie `istMotorPodQuelle()` (lib/resolve/mini-dm-pod-resolve.ts) — dort mit
 *  schweren Referenz-Importen, die hier im Client-Bundle nichts verloren haben. */
export function istMotorPodQuelleClient(quelle: string | null | undefined): boolean {
  return quelle === "ffa" || quelle === "bahn";
}

export function bestimmeArenaSpieltagAnsicht(input: {
  gameState: Pick<GameState, "seasonState">;
  matchdayId: string | null | undefined;
  disciplineId: string | null | undefined;
  ownTeamId: string | null | undefined;
  preview: LegacyMatchdayResolvePreview | null | undefined;
}): ArenaSpieltagEntscheidung | null {
  const { gameState, matchdayId, disciplineId, ownTeamId, preview } = input;
  if (!matchdayId || !disciplineId || !ownTeamId || !preview) return null;
  if (preview.matchdayId && preview.matchdayId !== matchdayId) return null;
  const disziplin = preview.disciplinePreviews.find((eintrag) => eintrag.disciplineId === disciplineId);
  if (!disziplin) return null;
  const eigeneZeile = disziplin.teamResults.find((zeile) => zeile.teamId === ownTeamId);
  if (!eigeneZeile) return null;

  const fixture = baueFixtureIndex(findeSpieltagsFixtures(gameState, matchdayId)).get(ownTeamId) ?? null;

  if (eigeneZeile.resolutionSource === "arena") {
    const gegnerId = eigeneZeile.opponentTeamId ?? null;
    if (!fixture || !gegnerId) return null;
    const paar = new Set([fixture.homeTeamId, fixture.awayTeamId]);
    if (!paar.has(ownTeamId) || !paar.has(gegnerId)) return null;
    return {
      art: "duell",
      disciplineId,
      heimTeamId: fixture.homeTeamId,
      gastTeamId: fixture.awayTeamId,
      podTeamId: ownTeamId,
      podTeamIds: null,
      eigeneZeile,
      gegnerZeile: disziplin.teamResults.find((zeile) => zeile.teamId === gegnerId) ?? null,
    };
  }

  if (eigeneZeile.resolutionSource === "mini_dm_pod" && istMotorPodQuelleClient(eigeneZeile.miniDmPod?.quelle)) {
    const pod = eigeneZeile.miniDmPod;
    const podTeamIds = pod?.teamIds ? [...pod.teamIds] : null;
    // WECHSEL D1 -> D2 (18.11., Chris: „obwohl ich N-N steuere, geht er auf ein anderes Spiel"): der Gegner
    // aus dem Fixture (D1-Duell) sitzt in einer Vierergruppe NICHT zwingend mit dem eigenen Team -- Pods
    // sind eine eigene, zur Fixture-Paarung parallele Gruppierung. Frueher stand er trotzdem als „Gast"
    // im Kopf des Spiels und der Vorstellung. Jetzt ist der Gast immer ein Mitglied der gebuchten Gruppe.
    const fixtureGegner = fixture ? (fixture.homeTeamId === ownTeamId ? fixture.awayTeamId : fixture.homeTeamId) : null;
    const zweites =
      fixtureGegner && (!podTeamIds || podTeamIds.includes(fixtureGegner))
        ? fixtureGegner
        : (podTeamIds?.find((teamId) => teamId !== ownTeamId) ?? null);
    if (!zweites) return null;
    // Das eigene Team gehoert in die gezeigte Gruppe -- sonst ist es ein fremdes Spiel.
    if (podTeamIds && !podTeamIds.includes(ownTeamId)) return null;
    return {
      art: "pod",
      disciplineId,
      heimTeamId: ownTeamId,
      gastTeamId: zweites,
      podTeamId: ownTeamId,
      podTeamIds,
      eigeneZeile,
      gegnerZeile: null,
    };
  }

  return null;
}

/**
 * Die eigene Wertungszeile (und die des Duellgegners) fuer EINE Disziplin, unabhaengig davon, ob
 * sie aus dem Motor kommt. Fuer die Battle-Mode-Arena, wenn KEIN Motor-Spiel gebucht ist
 * (PPS-Duell-Bruecke, PPS-Pod): dann zeigt sie statt der alten Buehne nur, was gebucht wird.
 */
export function findeEigeneWertungsZeilen(input: {
  preview: LegacyMatchdayResolvePreview | null | undefined;
  disciplineId: string | null | undefined;
  ownTeamId: string | null | undefined;
}): Pick<ArenaSpieltagEntscheidung, "art" | "eigeneZeile" | "gegnerZeile"> | null {
  const { preview, disciplineId, ownTeamId } = input;
  if (!preview || !disciplineId || !ownTeamId) return null;
  const disziplin = preview.disciplinePreviews.find((eintrag) => eintrag.disciplineId === disciplineId);
  const eigeneZeile = disziplin?.teamResults.find((zeile) => zeile.teamId === ownTeamId);
  if (!disziplin || !eigeneZeile) return null;
  if (eigeneZeile.miniDmPod) return { art: "pod", eigeneZeile, gegnerZeile: null };
  const gegnerId = eigeneZeile.opponentTeamId ?? null;
  return {
    art: "duell",
    eigeneZeile,
    gegnerZeile: gegnerId ? disziplin.teamResults.find((zeile) => zeile.teamId === gegnerId) ?? null : null,
  };
}

/**
 * Warum fuer diese Disziplin KEIN Motor-Spiel gezeigt wird -- in Worten, fuer die Battle-Mode-Arena.
 * `"vorlauf"`: der Hintergrund-Vorlauf rechnet noch; `"bruecke"`: die Disziplin ist in Battle Mode
 * (noch) nicht arena-gewertet (PPS-Duell-Bruecke bzw. PPS-Pod); `"offen"`: noch keine Wertung da.
 */
export function grundOhneMotorSpiel(input: {
  zeilen: Pick<ArenaSpieltagEntscheidung, "eigeneZeile"> | null;
  vorlaufLaeuft: boolean;
}): "vorlauf" | "bruecke" | "offen" {
  if (input.vorlaufLaeuft) return "vorlauf";
  if (!input.zeilen) return "offen";
  return "bruecke";
}

export type GebuchtesArenaErgebnis = {
  /** Aus Sicht des eigenen Teams; `null` beim Pod (dort zaehlt der Platz). */
  ausgang: "sieg" | "remis" | "niederlage" | null;
  text: string;
};

function fmt(wert: number): string {
  return Number.isInteger(wert) ? String(wert) : wert.toFixed(1).replace(".", ",");
}

/** Was fuer das eigene Team gebucht ist — in Worten, fuer die Zeile unter der Arena. */
export function beschreibeGebuchtesArenaErgebnis(
  entscheidung: Pick<ArenaSpieltagEntscheidung, "art" | "eigeneZeile" | "gegnerZeile">,
  teamName: (teamId: string) => string,
): GebuchtesArenaErgebnis {
  const eigen = entscheidung.eigeneZeile;
  const punkte = typeof eigen.teamPoints === "number" ? eigen.teamPoints : null;
  const punkteText = punkte != null ? ` · ${fmt(punkte)} Pkt.` : "";
  if (entscheidung.art === "pod") {
    const platz = eigen.miniDmPod?.platz ?? null;
    // ERGEBNISSKALA (18.11.): der gebuchte 0-10-Wert des Teams in seiner Vierergruppe.
    const wert = eigen.ergebnisSkala === "e1" && typeof eigen.miniDmPod?.wert === "number" ? ` → ${eigen.miniDmPod.wert}` : "";
    return { ausgang: null, text: `${teamName(eigen.teamId)}: Platz ${platz ?? "?"} von 4${wert}${punkteText}` };
  }
  const gegner = entscheidung.gegnerZeile;
  const seiten = Array.isArray(eigen.duellSeiten) ? eigen.duellSeiten : null;
  // Ausgang ueber die gebuchten Team-Punkte beider Seiten (deckt den kg-Tiebreak im Gewichtheben ab,
  // wo der Seitenstand gleich, das Duell aber entschieden ist); ohne Gegnerzeile ueber den Seitenstand.
  const gegnerPunkte = typeof gegner?.teamPoints === "number" ? gegner.teamPoints : null;
  let ausgang: GebuchtesArenaErgebnis["ausgang"] = null;
  if (punkte != null && gegnerPunkte != null) {
    ausgang = punkte > gegnerPunkte ? "sieg" : punkte < gegnerPunkte ? "niederlage" : "remis";
  } else if (seiten) {
    ausgang = seiten[0] > seiten[1] ? "sieg" : seiten[0] < seiten[1] ? "niederlage" : "remis";
  }
  const wort = ausgang === "sieg" ? "Sieg" : ausgang === "niederlage" ? "Niederlage" : ausgang === "remis" ? "Remis" : "Ergebnis";
  const gegnerName = eigen.opponentTeamId ? teamName(eigen.opponentTeamId) : "Gegner";
  // ERGEBNISSKALA (18.11., lib/resolve/ergebnis-skala.ts): native Zahl der Arena UND gebuchte Skala,
  // "87 : 79 → 7 : 4" -- beides aus derselben gebuchten Zeile.
  // Nur bei einer E1-Zeile: eine Zeile der laufenden (alten) Saison zeigt exakt wie vor E1 nur die native Zahl.
  const skala = eigen.ergebnisSkala === "e1" && Array.isArray(eigen.ergebnisNormiert) ? eigen.ergebnisNormiert : null;
  // ANZEIGE (21.11.): Zeitfahren/Staffel zeigen die Zeiten, Breaking die besiegten Gegner statt des Siegmarkers "1 : 0".
  const anzeige = duellErgebnisAnzeige({ disciplineId: eigen.disciplineId, seiten, anzeige: eigen.ergebnisAnzeige ?? null, skala, wertungsModus: eigen.wertungsModus ?? null, gewichthebenFormat: eigen.gewichthebenFormat ?? null });
  const text0 = duellErgebnisText(anzeige);
  const stand = text0 ? ` ${text0}` : "";
  return { ausgang, text: `${wort} gegen ${gegnerName}${stand}${punkteText}` };
}

/**
 * Passt der Sieger, den der Motor am Ende gezeigt hat (0 = Heim, 1 = Gast, null = kein Sieger),
 * zum gebuchten Ausgang? `null`, wenn sich das nicht pruefen laesst (Pod, kein Ausgang).
 *
 * WARUM DIESE PRUEFUNG UEBERHAUPT: die zuschaubare Wiedergabe tickt mit (1/60)/ZEIT_DEHNUNG, der
 * zaehlende Lauf mit 1/60. Fuer die Buehnen-Disziplinen ist das gleichgueltig (gemessen bitgleich),
 * auf der Bahn (Spurt, Climbing, Takeshi) weicht der Endstand in Einzelfaellen ab — gemessen 1 von
 * 12 Saaten mit anderem Sieger bei Climbing. Die Wertung bleibt die gebuchte; die Arena sagt es dann.
 */
export function zeigtArenaDenGebuchtenSieger(
  entscheidung: ArenaSpieltagEntscheidung,
  gebucht: GebuchtesArenaErgebnis,
  gezeigterSieger: 0 | 1 | null,
): boolean | null {
  if (entscheidung.art !== "duell" || gebucht.ausgang == null) return null;
  const eigenIstHeim = entscheidung.eigeneZeile.teamId === entscheidung.heimTeamId;
  const gezeigt: GebuchtesArenaErgebnis["ausgang"] =
    gezeigterSieger == null ? "remis" : (gezeigterSieger === 0) === eigenIstHeim ? "sieg" : "niederlage";
  return gezeigt === gebucht.ausgang;
}
