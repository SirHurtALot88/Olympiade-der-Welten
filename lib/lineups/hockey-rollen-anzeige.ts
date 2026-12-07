/**
 * HOCKEY-ROLLEN „bringt / kostet“ IN DER EINSATZLISTE (06.12., ueberarbeitet 07.12.; Konzept
 * docs/design/rollen-wirkung-hockey-28-11.md Abschnitt 3.2, Bau docs/design/hockey-rollen-06-12.md).
 *
 * Chris am 07.12.: „kannst du die information so anpassen dass dort dinge stehen die wirklich einen unterschied machen? nichts
 * schreiben wenn es nicht gilt, ansonsten nur zeigen bei der speziellen variante“.
 *
 * Reine ANZEIGE, beruehrt die Wertung nicht. Was der Motor (`arena-engine/31-07-hockey-rollen.js`) je Rolle anders rechnet:
 *   - Scorer und Playmaker: nur ein kleiner Schub an der Schuss-Schwelle (`sSchwelle`) bzw. der Pass-Neigung (`pPass`) und der
 *     Platz in der Angriffsformation. Gemessen (hockey-rollen-bau-28-11.md Abschnitt 3, derselbe Star in jeder Rolle) liegen
 *     beide im Wert, in Toren und Schuessen wenige Prozent auseinander, und ihr Primaer-/Nebenweg ist nur Beschriftung (der
 *     Motor liest ihn nicht). Kein Block: es gibt keinen Unterschied, den man im Ergebnis spuert.
 *   - Torwart: Regel des Torwarts (31-06), gilt unter "neu" genauso; nichts, was nur die Rollen-Regel aendert. Kein Block.
 *   - Spielwertung: fuer alle Rollen dieselbe Formel (`hkWertTeile`), Abwehr und Vorlagen zaehlen fuer jeden gleich. Keine
 *     Zeile, die eine rollenabhaengige Wertung behauptet.
 *   - DEFENSIVE: als einzige Rolle wirklich anders. Abwehrstaerke bei Block, Schusslinie und Check halb ABWEHR, halb KOERPER
 *     (Health/Power/Torment, `koerper`, `koerperMix`, `hkAbwehrWert`); torseitig am Mann in der Schusslinie (`hkDZiel`); im
 *     Angriff je Feldgroesse: mit vier oder fuenf Feldspielern hinten und nur frei schiessend (`dSchwelle`/`dPass` > 0), mit
 *     zwei oder drei Feldspielern aufgerueckt und mitschiessend (`dJe`), im 2 gegen 2 ohne Torwart zweiter Angreifer
 *     (`dSchwelle2`/`dPass2`) und letzter Mann mit `xgvLeer`-fachen verhinderten Toren. Gemessen: derselbe Star holt als
 *     Defensive ein Drittel der Tore und zwei Drittel der Schuesse, dafuer den doppelten xGV.
 *
 * GEZEIGT = GEBUCHT: `HOCKEY_ROLLEN_TAFEL` spiegelt `FELDSPIEL_ROLLEN.hockey`, `HOCKEY_DEFENSIVE_MOTOR` die Werte der
 * Defensiven aus `HK_ROLLEN_KONSTANTE`; `tests/hockey-rollen-anzeige.test.ts` liest beide aus dem Node-Motor und vergleicht
 * Eintrag fuer Eintrag. Der Block erscheint nur, wenn `hockeyFormatFuer(gameState, matchdayId) === "rollen"` (dieselbe
 * Funktion, die den Kader-Umschlag fuellt); unter "neu"/"alt" rechnet der Motor keine Rollen, dann kommt `null`.
 */
import { hockeyFormatFuer } from "@/lib/resolve/hockey-rollen";
import { resolveSlotRoleShortId } from "@/lib/lineups/matchday-slot-roles";

export type HockeyRollenFokus = "abschluss" | "aufbau" | "abwehr" | "tor";

export type HockeyRollenEintrag = {
  fokus: HockeyRollenFokus;
  /** Zeichen an der Figur und im Boxscore: O Scorer, P Playmaker, D Defensive, T Torwart. */
  marke: "O" | "P" | "D" | "T";
  /** Teilwerte, die die Motor-Tabelle als Primaer-/Nebenweg nennt (Namen wie dort). */
  primaer: string;
  neben: string;
};

/** Spiegel von `FELDSPIEL_ROLLEN.hockey` (arena-engine/31-05-basketball-puste-defense.js). Der Test haelt beide gleich. */
export const HOCKEY_ROLLEN_TAFEL: Readonly<Record<string, HockeyRollenEintrag>> = {
  slotfinisher: { fokus: "abschluss", marke: "O", primaer: "ABSCHLUSS+SCHUSS_NAH", neben: "SCHUSS_FERN" },
  powerforward: { fokus: "abschluss", marke: "O", primaer: "SCHUSS_NAH+ZWEITCHANCE", neben: "ABSCHLUSS" },
  playmaker: { fokus: "aufbau", marke: "P", primaer: "AUFBAU", neben: "TECHNIK" },
  transition: { fokus: "aufbau", marke: "P", primaer: "LAUFTEMPO+AUFBAU", neben: "AUSDAUER" },
  defensivewall: { fokus: "abwehr", marke: "D", primaer: "KOERPER", neben: "ABWEHR" },
  goaltender: { fokus: "tor", marke: "T", primaer: "PARADE", neben: "EIGNUNG" },
};

type DefensiveVerhalten = { dSchwelle?: number; dPass?: number };

/**
 * Spiegel der Werte der Defensiven aus `HK_ROLLEN_KONSTANTE` (arena-engine/31-07-hockey-rollen.js). Der Test vergleicht sie mit
 * `hockeyRollenKonstante()` des Node-Motors. `dJe` nur mit den Feldern, die die Anzeige liest (Schwelle und Pass je Zahl der
 * Feldspieler neben dem Torwart); fehlt ein Eintrag, gilt der allgemeine Wert.
 */
export const HOCKEY_DEFENSIVE_MOTOR = {
  /** KOERPER: zweites Rezept auf denselben Attributen (Gewichte). */
  koerper: { health: 50, power: 35, torment: 15 } as Readonly<Record<string, number>>,
  /** Anteil KOERPER an der Abwehrstaerke der Defensiven (Rest: Teilwert ABWEHR). */
  koerperMix: 0.5,
  /** Ohne Torwart (2 gegen 2) zaehlen verhinderte erwartete Tore so vielfach. */
  xgvLeer: 2.5,
  /** Mit Torwart, gedeckt: Aufschlag auf die Schuss-Schwelle und die Pass-Neigung (beide > 0 = schiesst nur frei). */
  dSchwelle: 0.12,
  dPass: 0.25,
  /** Ohne Torwart (2 gegen 2): Schwelle und Pass. */
  dSchwelle2: -0.08,
  dPass2: 0,
  dJe: { 2: { dSchwelle: -0.05, dPass: 0 }, 3: { dSchwelle: -0.05, dPass: 0 } } as Readonly<Record<number, DefensiveVerhalten>>,
} as const;

export type HockeyRollenZeile = { art: "bringt" | "kostet"; text: string };

export type HockeyRollenAnzeige = {
  slotId: string;
  fokus: "abwehr";
  marke: "D";
  name: string;
  /** Anteil KOERPER bzw. ABWEHR an der Abwehrstaerke in Prozent. */
  koerperPct: number;
  abwehrPct: number;
  /** Die Attribute des KOERPER-Rezepts mit Gewicht in Prozent, schwerstes zuerst. */
  koerper: Array<{ attribut: string; gewichtPct: number }>;
  /** Nur die Zeilen, die in dieser Feldgroesse gelten. */
  zeilen: HockeyRollenZeile[];
};

/** Schwelle und Pass der Defensiven, wie der Motor sie bei `spielerJeSeite` Spielern auf ihrer Seite liest (34-01). */
export function hockeyDefensiveVerhalten(spielerJeSeite: number): { mitTorwart: boolean; schwelle: number; pass: number } {
  const M = HOCKEY_DEFENSIVE_MOTOR;
  // Torwart ab drei Spielern je Seite (bestimmeTorwaerter); ohne Torwart greifen dSchwelle2/dPass2 (hkZweier).
  if (spielerJeSeite < 3) return { mitTorwart: false, schwelle: M.dSchwelle2, pass: M.dPass2 };
  // dJe ist nach der Zahl der Feldspieler ohne Torwart geschluesselt (hkDJeWert).
  const je = M.dJe[spielerJeSeite - 1];
  return { mitTorwart: true, schwelle: je?.dSchwelle ?? M.dSchwelle, pass: je?.dPass ?? M.dPass };
}

const ZAHL = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 });

/**
 * Der Block fuer einen Slot, oder `null`: wenn der Motor an diesem Spieltag keine Hockey-Rollen rechnet, und auf jedem Platz,
 * dessen Rolle im Ergebnis keinen spuerbaren Unterschied macht (alles ausser der Defensiven).
 */
export function hockeyRollenAnzeigeFuer(
  gameState: Parameters<typeof hockeyFormatFuer>[0],
  matchdayId: string | null | undefined,
  slotIndex: number,
  slotCount: number,
): HockeyRollenAnzeige | null {
  if (hockeyFormatFuer(gameState, matchdayId) !== "rollen") return null;
  const slotId = resolveSlotRoleShortId("hockey", null, slotIndex, slotCount);
  const eintrag = slotId ? HOCKEY_ROLLEN_TAFEL[slotId] : null;
  if (!slotId || !eintrag || eintrag.fokus !== "abwehr") return null;

  const M = HOCKEY_DEFENSIVE_MOTOR;
  const verhalten = hockeyDefensiveVerhalten(slotCount);
  const zeilen: HockeyRollenZeile[] = [
    { art: "bringt", text: "Deckt torseitig am Mann und steht in der Schusslinie: blockt öfter und verhindert mehr Tore." },
  ];
  if (!verhalten.mitTorwart) {
    zeilen.push({ art: "bringt", text: `Kein Torwart: letzter Mann auf dem Eis, verhinderte Tore zählen ${ZAHL.format(M.xgvLeer)}-fach.` });
  }
  if (verhalten.schwelle > 0 && verhalten.pass > 0) {
    zeilen.push({ art: "kostet", text: "Bleibt im Angriff hinten und schießt nur frei, sonst spielt er ab: wenige eigene Tore." });
  } else if (verhalten.mitTorwart) {
    zeilen.push({ art: "bringt", text: `Bei ${slotCount} je Seite rückt er im Angriff auf und schießt mit wie ein Stürmer.` });
  } else {
    zeilen.push({ art: "bringt", text: "Folgt dem Angriff hinter der Scheibe und schießt mit wie ein Stürmer." });
  }

  const summe = Object.values(M.koerper).reduce((s, w) => s + w, 0) || 1;
  return {
    slotId,
    fokus: "abwehr",
    marke: "D",
    name: "Defensive",
    koerperPct: Math.round(M.koerperMix * 100),
    abwehrPct: Math.round((1 - M.koerperMix) * 100),
    koerper: Object.entries(M.koerper)
      .map(([attribut, w]) => ({ attribut, gewichtPct: Math.round((w / summe) * 100) }))
      .sort((a, b) => b.gewichtPct - a.gewichtPct),
    zeilen,
  };
}
