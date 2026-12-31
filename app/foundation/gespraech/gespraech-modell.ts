/**
 * DAS GESPRAECH, Anzeige (Lebendige Welt Schritt 5b): Texte und Gruende zum Brief S91. Rechnet keine Regel neu: die Gruende kommen aus
 * `spielerUrteil` (Zwei Ja, Modus "bleiben"), die Folgen aus den Antworten des Briefs. Keine Moral- oder Charakterzahlen.
 */
import { spielerTischAktiv } from "@/lib/contracts/spieler-tisch-stand";
import { erwarteteRolleImTeam } from "@/lib/contracts/tisch-vertragspunkte";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import type { EreignisEintrag, EreignisOption } from "@/lib/ereignisse/typen";
import { hatEgoAnspruch, rolleMitEgo, rolleNachRang, rollenInfo, rollenNameFuer } from "@/lib/market/kaderrolle";
import { charakterVon } from "@/lib/morale/beschwerde-vergleich";
import { spielerUrteil } from "@/lib/wechsel/zwei-ja";
import { spielerFaktenAus } from "@/lib/wechsel/zwei-ja-spielstand";

const c = (x: number) => `${x.toLocaleString("de-DE", { maximumFractionDigits: 2 })} C`;

/**
 * EINE STELLE: `false` zeigt im Gespraech keine Folgen vor der Wahl (dann wie jeder Brief nach Chris 23.12.). Chris hat noch nicht
 * entschieden.
 */
export const FOLGEN_VORAB_ZEIGEN: boolean = true;

/** „Rogue, 25 Jahre, Stammspieler“: die versprochene Rolle, sonst die nach seinem Platz im Kader. */
export function steckbrief(gameState: GameState, eintrag: EreignisEintrag, player: Player): string {
  const kader = gameState.rosters.filter((r) => r.teamId === eintrag.teamId);
  const ich = kader.find((r) => r.playerId === player.id);
  const platz = Number(eintrag.kacheln?.find((k) => k.label === "Platz im Kader")?.wert.split(" und ")[0]);
  const nachPlatz = platz > 0 ? rolleMitEgo(rolleNachRang(platz, kader.length), hatEgoAnspruch(player)) : null;
  const rolle = ich?.rollenVersprechen?.rolle ?? (spielerTischAktiv(gameState) ? erwarteteRolleImTeam(gameState, eintrag.teamId, player) : nachPlatz);
  const alter = alterVonSpieler(gameState, player.id);
  return [player.className, alter != null ? `${alter} Jahre` : null, rolle ? rollenNameFuer(rollenInfo(rolle).name, player) : null].filter(Boolean).join(", ");
}

export type Zug = { id: string; satz: string; staerke: 1 | 2 | 3 };

const stufe = (x: number) => Math.max(1, Math.min(3, Math.round(Math.abs(x)))) as 1 | 2 | 3;

/** Was ihn haelt und was ihn wegzieht, je hoechstens drei. Der Anlass des Gespraechs steht immer oben bei „wegzieht“. */
export function haeltUndZieht(gameState: GameState, eintrag: EreignisEintrag): { haelt: Zug[]; zieht: Zug[] } {
  const b = eintrag.beschwerde;
  const playerId = eintrag.spielerId ?? "";
  const gehalt = gameState.rosters.find((r) => r.teamId === eintrag.teamId && r.playerId === playerId)?.salary ?? null;
  const fakten = spielerFaktenAus(gameState, { playerId, teamId: eintrag.teamId, gehaltNeu: gehalt, gehaltMarkt: null, verlaengerung: true });
  const gruende = fakten ? spielerUrteil(fakten).gruende : [];
  const sortiert = [...gruende].sort((x, y) => Math.abs(y.balken * y.gewicht) - Math.abs(x.balken * x.gewicht));
  const zug = (g: (typeof gruende)[number]): Zug => ({
    id: g.id,
    staerke: stufe(g.balken),
    satz: g.id === "wort" ? (g.balken > 0 ? "Du hältst Wort." : "Du hast ein Versprechen gebrochen.") : g.satz,
  });
  // Ist das Gehalt geklaert, zieht ihn der Anlass nicht mehr weg.
  const geklaert = b?.grund === "gehalt" && eintrag.antwort?.optionId === "gehalt";
  const anlass: Zug | null = b && !geklaert
    ? { id: "anlass", staerke: b.stark ? 3 : 2, satz: b.grund === "gehalt" ? "Ein Schwächerer verdient mehr." : "Ein Schwächerer spielt öfter." }
    : null;
  const doppelt = new Set(b?.grund === "einsaetze" ? ["rang", "einsaetze"] : ["rang"]);
  return {
    haelt: [...(geklaert ? [{ id: "geklaert", satz: "Sein Gehalt ist geklärt.", staerke: 2 as const }] : []), ...sortiert.filter((g) => g.balken > 0 && !(b?.grund === "einsaetze" && g.id === "einsaetze")).map(zug)].slice(0, 3),
    zieht: [...(anlass ? [anlass] : []), ...sortiert.filter((g) => g.balken < 0 && !doppelt.has(g.id)).map(zug)].slice(0, 3),
  };
}

/** „So tickt er“: aus seinen Wesenszuegen, ohne Zahlen. */
export function soTicktEr(player: Player): { kopf: string | null; motto: string | null; saetze: string[] } {
  const ch = charakterVon(player);
  const saetze: string[] = [];
  if (ch.laut) saetze.push("Er sagt offen und laut, was ihn stört.");
  else if (ch.ruhig) saetze.push("Er ist eher ruhig. Wenn er fragt, ist es ihm ernst.");
  else saetze.push("Er sagt offen, was ihn stört.");
  if (ch.soeldner) saetze.push("Gibt es dafür kein Geld, sucht er es woanders.");
  else saetze.push("Ein gehaltenes Wort zählt bei ihm, ein gebrochenes noch mehr.");
  return ch.soeldner ? { kopf: "Söldner", motto: "Wer mehr zahlt, hat recht.", saetze } : { kopf: null, motto: null, saetze };
}

export type Folge = { ton: "gut" | "warte" | "schlecht"; kopf: string; satz: string };

/** Was eine Antwort nach sich zieht, VOR der Wahl und in Worten. */
export function folgeVorab(player: Player, eintrag: EreignisEintrag, option: EreignisOption, amTisch = false): Folge {
  const ch = charakterVon(player);
  if (option.id === "gehalt" && amTisch) {
    return { ton: "warte", kopf: "Ihr verhandelt.", satz: "Du bietest, er antwortet." };
  }
  if (option.id === "gehalt") {
    const g = option.folgen.find((f) => f.art === "gehalt");
    return { ton: "gut", kopf: "Er ist zufrieden.", satz: g?.art === "gehalt" ? `Kostet ${c(g.neu - g.alt)} mehr je Saison, ab sofort für die ganze Saison.` : "Kostet Geld." };
  }
  if (option.id === "gebaeude" && ch.soeldner) return { ton: "warte", kopf: "Er nickt nur höflich.", satz: "Einem Söldner ist das wenig wert. Brichst du das Wort, will er weg." };
  if (option.folgen.some((f) => f.art === "versprechen")) return { ton: "warte", kopf: "Er wartet.", satz: "Brichst du das Wort, will er weg." };
  if (option.id === "nein") {
    return eintrag.beschwerde?.stark && ch.werte.LOY < 50
      ? { ton: "schlecht", kopf: "Er ist sauer.", satz: "Danach will er sehr wahrscheinlich weg." }
      : { ton: "schlecht", kopf: "Er spielt weiter, aber sauer.", satz: "Das drückt seine Stimmung deutlich." };
  }
  return { ton: "schlecht", kopf: "Er ist etwas enttäuscht.", satz: "Das Thema kann wiederkommen." };
}
