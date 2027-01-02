/**
 * EINGEFRORENE AUSGABEN (23.12., docs/design/arenabote-dynamisch-23-12.md Abschnitt 5) und der Spieltag an Vertrags- und
 * Bau-Ereignissen. Beides laeuft einmal beim Spieltagswechsel (`lib/season/matchday-progress-service.ts`), nur Server, ohne
 * Wirkung auf Wertung, Kasse oder Kader. Ein Fehler hier haelt den Spieltag nie auf.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { gedaechtnisVon, mitGedaechtnis, mitGelesen } from "@/lib/text/textbausteine";
import { baueAusblick, hatAusblick } from "@/lib/zeitung/ausblick";
import { ausgabeArt, baueReihe, draftAusgabeNachholbar, draftMeldungen } from "@/lib/zeitung/ausgabe";
import { fertigeSpieltage } from "@/lib/zeitung/lage";
import type { ZeitungsArchivEintrag, ZeitungsAusblickEintrag } from "@/lib/zeitung/typen";

/**
 * Das Archiv nach diesem Spieltag (nur die laufende Saison): jede fertige Ausgabe, die noch fehlt, wird einmal gebaut und
 * abgelegt. Die Halbzeit-Sonderausgabe erst einen Spieltag spaeter, damit die Wechsel des Fensters zur Saisonmitte noch
 * hineinkommen; die Schlussausgabe nie (Playoffs und Abschiede stehen erst danach fest).
 */
export function friereAusgabenEin(gameState: GameState, saveId: string): ZeitungsArchivEintrag[] {
  const seasonId = gameState.season.id;
  const bisher = (gameState.seasonState.zeitungsArchiv ?? []).filter((e) => e.seasonId === seasonId);
  const fertig = fertigeSpieltage(gameState);
  const juengster = fertig[fertig.length - 1];
  if (juengster == null) return bisher;
  const laenge = gameState.season.matchdayIds.length;
  const saison = { halbzeit: Math.floor(laenge / 2), letzterSpieltag: laenge };
  const offen = fertig.filter((nr) => {
    const art = ausgabeArt(saison, nr);
    return !bisher.some((e) => e.nr === nr) && art !== "saisonende" && (art !== "halbzeit" || nr < juengster);
  });
  if (!offen.length) return bisher;
  const neu = baueReihe(gameState, saveId, offen[offen.length - 1]!)
    .reihe.filter((a) => offen.includes(a.nr))
    .map((a) => ({ seasonId, nr: a.nr, meldungen: a.meldungen }));
  // Die Draft-Ausgabe (0) wird mit dem ersten Spieltag festgehalten (bzw. bis zur Halbzeit nachgeholt).
  if (!bisher.some((e) => e.nr === 0) && draftAusgabeNachholbar(gameState)) {
    const draft = draftMeldungen(gameState, saveId);
    if (draft.length) neu.unshift({ seasonId, nr: 0, meldungen: draft });
  }
  return [...bisher, ...neu].sort((a, b) => a.nr - b.nr);
}

/**
 * Seite 2 des juengsten Spieltags (nur `AUSBLICK_TAGE`) wird sofort festgehalten, auch zur Halbzeit: ein Ausblick laesst sich
 * spaeter nicht mehr nachholen, weil Kader und Reserven dann andere sind.
 */
export function friereAusblickEin(gameState: GameState, saveId: string): ZeitungsAusblickEintrag[] {
  const seasonId = gameState.season.id;
  const bisher = (gameState.seasonState.zeitungsAusblicke ?? []).filter((e) => e.seasonId === seasonId);
  const fertig = fertigeSpieltage(gameState);
  const nr = fertig[fertig.length - 1];
  if (nr == null || !hatAusblick(gameState, nr) || bisher.some((e) => e.ausblick.nr === nr)) return bisher;
  const ausblick = baueAusblick(gameState, saveId, nr);
  return ausblick ? [...bisher, { seasonId, ausblick }] : bisher;
}

/**
 * Vertrags- und Bau-Ereignisse tragen nur eine Uhrzeit. Beim Spieltagswechsel bekommt alles, was seit dem vorigen Wechsel
 * dazukam, den gerade abgeschlossenen Spieltag: die Ausgabe, in die es gehoert.
 */
export function stempleSpieltag(vorher: GameState, nachher: GameState, matchdayId: string): GameState {
  const seasonId = vorher.season.id;
  const wechsel = (vorher.seasonState.matchdayAdvanceLogs ?? []).filter((l) => l.seasonId === seasonId);
  const seit = wechsel[wechsel.length - 1]?.createdAt ?? "";
  // Ohne frueheren Wechsel mitten in der Saison (alter Stand) laesst sich nichts zuordnen.
  if (!seit && vorher.season.matchdayIds.indexOf(matchdayId) > 0) return nachher;
  const stemple = <T extends { seasonId: string; timestamp: string; matchdayId?: string | null }>(liste: T[] | undefined): T[] | undefined => {
    const offen = (e: T) => e.matchdayId == null && e.seasonId === seasonId && e.timestamp > seit;
    return liste?.some(offen) ? liste.map((e) => (offen(e) ? { ...e, matchdayId } : e)) : liste;
  };
  const contractEvents = stemple(nachher.seasonState.contractEvents);
  const facilityEvents = stemple(nachher.seasonState.facilityEvents);
  if (contractEvents === nachher.seasonState.contractEvents && facilityEvents === nachher.seasonState.facilityEvents) return nachher;
  return { ...nachher, seasonState: { ...nachher.seasonState, contractEvents, facilityEvents } };
}

/** Beides zusammen. `vorher` = Stand nach dem gewerteten Spieltag (den die Leser gesehen haben), `nachher` = nach dem Wechsel. */
export function zeitungBeimSpieltagswechsel(vorher: GameState, nachher: GameState, input: { saveId: string; matchdayId: string }): GameState {
  try {
    const gestempelt = stempleSpieltag(vorher, nachher, input.matchdayId);
    // MANAGER-KARUSSELL: eine Entlassung beim Abschluss dieses Spieltags gehört noch in seine Ausgabe.
    const wechsel = nachher.seasonState.managerWechsel;
    const mitWechsel = wechsel ? { ...vorher, seasonState: { ...vorher.seasonState, managerWechsel: wechsel } } : vorher;
    // PRESSE: auch eine Geschichte, die beim Abschluss dieses Spieltags aufkam, steht in seiner Ausgabe.
    const presse = nachher.seasonState.presse;
    const mitPresse = presse ? { ...mitWechsel, seasonState: { ...mitWechsel.seasonState, presse } } : mitWechsel;
    // Karriereenden und Einigungen, die erst beim Abschluss fallen, gehoeren ebenfalls in diese Ausgabe.
    const dazu = {
      karriereBuch: nachher.seasonState.karriereBuch,
      angebote: nachher.seasonState.angebote,
      auslandsAngebotListe: nachher.seasonState.auslandsAngebotListe,
    };
    const stand = {
      ...mitPresse,
      seasonState: {
        ...mitPresse.seasonState,
        ...(Object.fromEntries(Object.entries(dazu).filter(([, v]) => v !== undefined)) as typeof dazu),
      },
    };
    const archiv = friereAusgabenEin(stand, input.saveId);
    // Wiederholschutz: was jetzt neu eingefroren wird, gilt als gelesen.
    const alt = new Set((stand.seasonState.zeitungsArchiv ?? []).filter((e) => e.seasonId === stand.season.id).map((e) => e.nr));
    const gedruckt = archiv.filter((e) => !alt.has(e.nr)).flatMap((e) => e.meldungen.flatMap((m) => m.textIds ?? []));
    const mitTexten = gedruckt.length ? mitGedaechtnis(gestempelt, "zeitung", mitGelesen(gedaechtnisVon(stand, "zeitung"), gedruckt)) : gestempelt;
    return {
      ...mitTexten,
      seasonState: {
        ...mitTexten.seasonState,
        zeitungsArchiv: archiv,
        zeitungsAusblicke: friereAusblickEin(stand, input.saveId),
      },
    };
  } catch (error) {
    console.error("[zeitung] einfrieren", error);
    return nachher;
  }
}
