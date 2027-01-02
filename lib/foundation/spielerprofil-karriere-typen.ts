/**
 * KARRIERESEITE (22.12.): die Daten des Reiters „Karriere“ im Spielerprofil. Nur Typen, damit Server (`spielerprofil-karriere-modell.ts`),
 * Route (`app/api/player/karriere`) und Anzeige dieselbe Form lesen. `null` heißt überall „unbekannt“ (Strich), nie 0.
 */
import type { StufenErgebnis } from "@/lib/foundation/stufen-farbe";
import type { AchseId } from "@/lib/foundation/spielerprofil-modell";

/** Eine Disziplin in einer Saison. `tage` listet die bekannten Spieltage mit Platz; vollständig nur bis Platz `tageBis`. */
export type KarriereDisziplin = {
  id: string;
  starts: number | null;
  rangSumme: number | null;
  bestRang: number | null;
  pp: number | null;
  gold: number | null;
  silber: number | null;
  bronze: number | null;
  /** Platz 2 oder 3, wo ältere Saisons beides nicht trennen. */
  podium: number;
  top10: number | null;
  top25: number | null;
  top50: number | null;
  sds: number | null;
  tage: Array<{ spieltag: number; platz: number }>;
  /** Spieltage, an denen er Spieler des Spiels war. */
  sdsTage: number[];
  tageBis: 0 | 3 | 50;
};

export type KarriereAward = { id: string; label: string; stufe: 1 | 2 | 3 | null };
export type KarriereKarten = { gelb: number; zeit: number; rot: number };

/** `liga`: unsere Welt (Olympiade). `ausland`: Auslandsklub. `frei`: ohne Verein. `unbekannt`: Saison ohne gespeicherte Angaben. */
export type KarriereOrt = "liga" | "ausland" | "frei" | "unbekannt";

export type KarriereZeile = {
  key: string;
  saisonNr: number;
  seasonId: string;
  laeuft: boolean;
  ort: KarriereOrt;
  alter: number | null;
  welt: string | null;
  teamId: string | null;
  teamName: string | null;
  logoUrl: string | null;
  /** Mehrere Teams in derselben Saison (Wechsel zur Mitte). */
  teamTeile: Array<{ name: string; einsaetze: number; pp: number }> | null;
  /** Wechsel in der laufenden Saison: „bis Saisonmitte“ bzw. „ab Saisonmitte“; dann steht je Verein eine Zeile. */
  zeitraum?: string | null;
  /** Saisonweite Werte (Marktwert, Gehalt, MVS, Karten) stehen in einer anderen Zeile derselben Saison. */
  teilzeile?: boolean;
  liga: "L1" | "L2" | null;
  platz: number | null;
  einsaetze: number | null;
  pp: number | null;
  ppRang: number | null;
  ppRangVon: number | null;
  mvs: number | null;
  mvsRang: number | null;
  mvsRangVon: number | null;
  gold: number | null;
  silber: number | null;
  bronze: number | null;
  podium: number;
  top10: number | null;
  top25: number | null;
  top50: number | null;
  sds: number | null;
  awards: KarriereAward[] | null;
  pow: number | null;
  spe: number | null;
  men: number | null;
  soc: number | null;
  /** Stärke wie oben im Profil: Mittel der zwölf Attribute, am Anker der Welt gestreckt (100 = echter Schnitt 78). */
  staerke: number | null;
  /** Derselbe Stand als echter Schnitt (steht im Hover). */
  staerkeRoh: number | null;
  staerkeStufe: StufenErgebnis | null;
  marktwert: number | null;
  /** Marktwert-Modell: für diese abgeschlossene Saison wurde noch kein echter Marktwert mitgeschrieben. */
  marktwertFehlt?: boolean;
  gehalt: number | null;
  verletzungen: number | null;
  verpasst: number | null;
  karten: KarriereKarten | null;
  beste: { id: string; label: string } | null;
  disziplinen: KarriereDisziplin[];
};

export type KarriereVerletzung = {
  id: string;
  saisonNr: number;
  spieltag: number | null;
  diagnose: string | null;
  schwere: "leicht" | "mittel" | "schwer" | "sehr_schwer" | null;
  disziplinId: string | null;
  /** Nur bei der laufenden Verletzung: „noch 8 bis 14 Spieltage“ statt der Zahl. */
  dauerText?: string;
  dauer: number;
  ausland: boolean;
  /** Ausdauer- oder Einsatzverletzung; bei alten Einträgen und im Ausland unbekannt. */
  ursache: "ausdauer" | "einsatz" | "training" | null;
  /** Wurde die Leistung am Spieltag der Verletzung halbiert? Im Ausland unbekannt. */
  halbiert: boolean | null;
  /** Erster Spieltag, an dem er wieder antreten kann („ST 9“, „nächste Saison“). */
  rueckkehr: string | null;
  /** Nur bei der LAUFENDEN Verletzung: was sie heute bewirkt. */
  aktuell: { restText: string; trainiertNicht: boolean } | null;
  /**
   * Attributschaden je Wert. Heute rechnet das Spiel keinen (Verletzungsfolgen V4 ist nicht gebaut): immer leer, gezeigt wird
   * „keine bleibenden Schäden“. V4 füllt die Liste in `attributFolgenVon` (Modell); die Hover-Karte zeigt sie dann von selbst.
   */
  attributFolgen: KarriereAttributFolge[];
};

export type KarriereAttributFolge = { attribut: string; vorher: number; jetzt: number; bleibend: number };

/** Ein Wechsel in der Liste „Wechsel“: Saison, Zeitpunkt, von, nach, Ablöse. Fehlt etwas, ist es `null` und wird als „–“ gezeigt. */
export type KarriereWechsel = {
  id: string;
  saisonNr: number;
  /** „Vor Saison“, „Saisonmitte“, „Nach Saison“ oder „ST n“; `null`, wenn kein Eintrag vorliegt. */
  zeit: string | null;
  von: string | null;
  nach: string | null;
  /** 0 = ablösefrei. */
  abloese: number | null;
  art: "draft" | "verpflichtet" | "wechsel" | "vertragsende";
  /** Reihenfolge innerhalb der Saison. */
  sortierung: number;
};

/** Eine Station auf dem Weg im Kopf: ein Verein, von welcher bis zu welcher Saison. */
export type KarriereWegStation = {
  key: string;
  teamId: string | null;
  teamName: string | null;
  logoUrl: string | null;
  ort: KarriereOrt;
  von: number;
  bis: number;
  /** Bis heute. */
  jetzt: boolean;
  wie: "draft" | "verpflichtet" | "wechsel" | null;
  abloese: number | null;
  verlaengertIn: number[];
  /** Letzte Vertragssaison (nur an der heutigen Station). */
  vertragBis: number | null;
};

export type KarriereStationArt = "award" | "titel" | "medaille" | "wechsel" | "verpflichtet" | "verlaengert" | "ende";

export type KarriereStationZeile = {
  id: string;
  art: KarriereStationArt;
  /** Medaille oder Award-Stufe. */
  stufe: 1 | 2 | 3 | null;
  titel: string;
  zusatz: string | null;
  /** Gehalt einer Verlängerung, getrennt, damit die Anzeige es bei Fremden weglassen kann. */
  gehaltText?: string | null;
  saisonNr: number;
  spieltag: number | null;
  /** Nur Wechsel/Verpflichtung: aus dem Draft. */
  draft: boolean;
  /** Reihenfolge innerhalb der Saison (größer = später). */
  sortierung: number;
};

export type KarriereSpieltag = { spieltag: number; disziplinId: string; pp: number; platz: number | null; von: number };

export type KarriereFruehesLeben = { leben: number; saisonNr: number; alterEnde: number; teamName: string | null };

export type KarriereDaten = {
  version: 1;
  playerId: string;
  aktuelleSaisonNr: number;
  /** Spieltage je Saison und der zuletzt gewertete (0 = noch keiner). */
  spieltage: number;
  gewerteterSpieltag: number;
  /** Älteste Saison zuerst. */
  zeilen: KarriereZeile[];
  disziplinen: Record<string, { label: string; achse: AchseId; teilnehmer: number }>;
  verletzungen: KarriereVerletzung[];
  karten: { karriere: KarriereKarten; sperren: number; gelbOffen: number } | null;
  support: { hilfen: number; bekommen: number } | null;
  stationen: KarriereStationZeile[];
  /** Der Weg durch die Vereine, älteste Station zuerst (Kopf der Seite). */
  weg: KarriereWegStation[];
  /** Alle Wechsel, neueste zuerst. */
  wechsel: KarriereWechsel[];
  /** Laufende Saison je Einsatz (für „Spieltag für Spieltag“ in der ersten Saison). */
  tage: KarriereSpieltag[];
  fruehere: KarriereFruehesLeben[];
  /** Ab der zweiten Saison steht die Geschichte im Reiter Charakter statt auf der Karriereseite. */
  ersteSaison: boolean;
  /** Geschichte (`flavorDe`) aus dem vollen Spielstand; im kompakten Browser-Stand ist sie leer. */
  geschichte: string | null;
  /** Gründe der Lore-Beziehungen dieses Spielers, je Gegenüber; leer, wenn der Browser ohne Server rechnet. */
  beziehungsGruende: Record<string, string>;
};
