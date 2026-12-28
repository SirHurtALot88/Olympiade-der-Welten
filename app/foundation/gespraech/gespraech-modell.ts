/**
 * DAS GESPRAECH, Anzeige (Lebendige Welt Schritt 5b): Texte und Gruende zum Brief S91. Rechnet keine Regel neu: die Gruende kommen aus
 * `spielerUrteil` (Zwei Ja, Modus "bleiben"), die Folgen aus den Antworten des Briefs. Keine Moral- oder Charakterzahlen.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import type { EreignisEintrag, EreignisOption } from "@/lib/ereignisse/typen";
import { charakterVon } from "@/lib/morale/beschwerde-vergleich";
import { spielerUrteil } from "@/lib/wechsel/zwei-ja";
import { spielerFaktenAus } from "@/lib/wechsel/zwei-ja-spielstand";

const c = (x: number) => `${x.toLocaleString("de-DE", { maximumFractionDigits: 2 })} C`;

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
  const anlass: Zug | null = b
    ? { id: "anlass", staerke: b.stark ? 3 : 2, satz: b.grund === "gehalt" ? "Ein Schwächerer verdient mehr." : "Ein Schwächerer spielt öfter." }
    : null;
  const doppelt = new Set(b?.grund === "einsaetze" ? ["rang", "einsaetze"] : ["rang"]);
  return {
    haelt: sortiert.filter((g) => g.balken > 0 && !(b?.grund === "einsaetze" && g.id === "einsaetze")).slice(0, 3).map(zug),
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
export function folgeVorab(player: Player, eintrag: EreignisEintrag, option: EreignisOption): Folge {
  const ch = charakterVon(player);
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
