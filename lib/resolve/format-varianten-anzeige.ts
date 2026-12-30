/**
 * FORMAT-VARIANTEN: DIE ANZEIGE (29.11., docs/design/format-varianten-bau-29-11.md). Eine Marke ueberall -- Spielplan,
 * Einsatzliste, Arena-Kopf und Endstand lesen `formatAnzeigeFuer()`; der Text kommt aus der Registry
 * (`FORMAT_VARIANTEN[d].formate[].name` in lib/resolve/format-varianten.ts), die Marke ist immer „<Disziplin> · <Format>“
 * (`formatMarke`). Waechter-Test: tests/format-varianten-29-11.test.ts.
 *
 * GEZEIGT = GEBUCHT: das Format kommt aus DENSELBEN Abfragen, die den Motor-Umschlag fuellen -- Hockey `hockeyModusFuer`,
 * Breaking `breakingFormatFuer`, Spurt `formatVarianteFuer` (nur in einer Saison mit Ziehung; ohne Ziehung zieht der Motor
 * selbst per Saat, dann zeigt die App kein Format, statt eines zu raten).
 *
 * WANN EINE MARKE STEHT: in einer Saison mit Ziehung fuer jedes Spiel einer freigegebenen Disziplin, auch im Standardformat
 * („Spurt · Hürdenlauf“) -- man sieht, dass gezogen wurde. Ohne Ziehung nur, wenn ein Rueckweg vom Standard abweicht
 * (Hockey-Shootout nach dem alten Saisonplan, Breaking-Gauntlet per Schalter).
 *
 * Eigene Datei, weil sie hockey-modus.ts und breaking-format.ts liest, die ihrerseits format-varianten.ts lesen (kein Zyklus).
 */
import { tauziehenInDerZiehung } from "@/lib/resolve/tauziehen";
import { breakingFormatFuer } from "@/lib/resolve/breaking-format";
import {
  FORMAT_VARIANTEN,
  ziehbareFormate,
  basketballFormatVarianteFuer,
  footballFormatVarianteFuer,
  zeitfahrenTypVarianteFuer,
  gewichthebenFormatVarianteFuer,
  formatEintrag,
  formatVarianteFuer,
  formatVariantenRegieren,
  spurtFormatUmschlag,
} from "@/lib/resolve/format-varianten";
import { hockeyModusFuer } from "@/lib/resolve/hockey-modus";

/** Kurznamen der Disziplinen fuer die Marke, falls der Aufrufer keinen Namen hat. */
export const FORMAT_DISZIPLIN_NAME: Readonly<Record<string, string>> = {
  spurt: "Spurt",
  hockey: "Hockey",
  breaking: "Breaking",
  basketball: "Basketball",
  gewichtheben: "Gewichtheben",
  football: "Football",
  "time-trial": "Zeitfahren",
  tdm: "TDM",
};

/** DIE MARKE: „Hockey · Shootout“. Eine Stelle fuer das Trennzeichen. */
export function formatMarke(disziplinName: string, formatName: string): string {
  return `${disziplinName} · ${formatName}`;
}

export type FormatAnzeige = {
  disziplinId: string;
  formatId: string;
  /** „Shootout“, „Hatz“, „Hürdenlauf“ ... */
  formatName: string;
  /** Kurzform fuer enge Stellen („Dreier“), sonst wie `formatName`. */
  kurzName: string;
  /** „Hockey · Shootout“ */
  marke: string;
  /** Eine Zeile: was in diesem Format passiert. */
  kurz: string;
  /** true, wenn nicht das Standardformat der Disziplin laeuft. */
  variante: boolean;
  /** true, wenn das Format zu Saisonbeginn fuer dieses Spiel gezogen wurde (Stempel `formatVarianten`). */
  gezogen: boolean;
  /** Tooltip: Format, Erklaerung und Herkunft. */
  tipp: string;
};

type Quelle = Parameters<typeof formatVariantenRegieren>[0] & Parameters<typeof hockeyModusFuer>[0] & Parameters<typeof breakingFormatFuer>[0];

/** Das wirksame Format eines Spiels (dieselben Abfragen wie der Umschlag); `null`, wenn die App es nicht kennt. */
function wirksamesFormat(gameState: Quelle, disziplinId: string, matchdayId: string | null | undefined): string | null {
  if (disziplinId === "hockey") return hockeyModusFuer(gameState, matchdayId) === "shootout" ? "shootout" : "feld";
  if (disziplinId === "breaking") return breakingFormatFuer(gameState, matchdayId);
  if (disziplinId === "spurt") return spurtFormatUmschlag(gameState, matchdayId).spurtFormat ?? null;
  if (disziplinId === "basketball") return basketballFormatVarianteFuer(gameState, matchdayId) ?? "spiel";
  if (disziplinId === "football") return footballFormatVarianteFuer(gameState, matchdayId) ?? "spiel";
  if (disziplinId === "gewichtheben") return gewichthebenFormatVarianteFuer(gameState, matchdayId) ?? "hantel";
  if (disziplinId === "time-trial") return zeitfahrenTypVarianteFuer(gameState, matchdayId) ?? "klassisch";
  if (disziplinId === "tdm") return formatVarianteFuer(gameState, "tdm", matchdayId);
  // Noch nicht freigegebene Formate: kein Weg in den Motor, also keine Anzeige.
  return null;
}

/**
 * DIE ANZEIGE EINES SPIELS. `null`, wenn die Disziplin keine Formate kennt oder nichts zu zeigen ist (s. Kopf).
 * `disziplinName` = der Name, den die Seite ohnehin zeigt (sonst der Kurzname aus `FORMAT_DISZIPLIN_NAME`).
 */
export function formatAnzeigeFuer(
  gameState: Quelle | null | undefined,
  disziplinId: string | null | undefined,
  matchdayId: string | null | undefined,
  disziplinName?: string | null,
): FormatAnzeige | null {
  if (!gameState || !disziplinId || !FORMAT_VARIANTEN[disziplinId]) return null;
  if ((gameState as { scenarioMeta?: { gameMode?: string | null } | null }).scenarioMeta?.gameMode !== "battle") return null;
  // TDM wird nicht gezogen: der Regel-Stempel `tdmFormat` regiert, die Marke „TDM · Respawn“ steht in jedem Spiel dieses Formats (und „TDM · Serie“ unter dem Rueckweg).
  const gezogen = disziplinId === "tdm" ? false : formatVariantenRegieren(gameState, disziplinId, matchdayId);
  const id = wirksamesFormat(gameState, disziplinId, matchdayId);
  const f = formatEintrag(disziplinId, id);
  if (!f) return null;
  const variante = f.id !== FORMAT_VARIANTEN[disziplinId]!.standard;
  if (!gezogen && !variante && disziplinId !== "tdm") return null;
  const name = (disziplinName ?? "").trim() || FORMAT_DISZIPLIN_NAME[disziplinId] || disziplinId;
  const herkunft = disziplinId === "tdm"
    ? "Format dieser Saison (Respawn ist das Hauptformat, das Best of 3 der Rückweg)."
    : gezogen
    ? `Format zu Saisonbeginn für dieses Spiel gezogen (${ziehbareFormate(disziplinId).filter((x) => x.id !== "seil" || tauziehenInDerZiehung(gameState as never) || f.id === "seil").map((x) => x.name).join(" / ")}, gleich wahrscheinlich).`
    : "Format dieser Saison.";
  return {
    disziplinId,
    formatId: f.id,
    formatName: f.name,
    kurzName: f.kurzName ?? f.name,
    marke: formatMarke(name, f.name),
    kurz: f.kurz,
    variante,
    gezogen,
    tipp: `${formatMarke(name, f.name)}: ${f.kurz} ${herkunft}`,
  };
}
