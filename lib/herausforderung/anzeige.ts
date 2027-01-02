/** Was der Kasten auf der Startseite zeigt. Rein; gezeigt = gebucht (dieselbe Folgen-Tabelle wie die Buchung). */
import type { GameState, HerausforderungEintrag } from "@/lib/data/olyDataTypes";
import {
  herausforderungAktiv,
  herausforderungBesteht,
  herausforderungFolge,
  herausforderungOffen,
  herausforderungVon,
  HERAUSFORDERUNG,
  saat,
  wagemut,
  type HerausforderungFolge,
} from "@/lib/herausforderung/herausforderung";
import { ANLASS_ERKLAERUNG, ANLASS_WORT, herausforderungSpruch } from "@/lib/herausforderung/sprueche";

export type HerausforderungKasten = {
  ton: "gut" | "mittel" | "schlecht" | "ohne";
  titel: string;
  folge: HerausforderungFolge;
};

export type HerausforderungKarte = {
  disciplineId: string;
  disziplin: string;
  david: boolean;
  schild: string;
  erklaerung: string;
  spruch: string;
  /** Links der Forderer, rechts der Geforderte. */
  forderer: { playerId: string; name: string; eigen: boolean };
  gefordert: { playerId: string; name: string; eigen: boolean };
  gegnerName: string;
  antwort: "staerken" | "bremsen" | null;
  /** Der andere Klub hat gebremst: es findet nicht statt. */
  abgewinkt: boolean;
  offen: boolean;
  kaesten: HerausforderungKasten[];
  bremsenMoral: number;
};

const vorname = (name: string) => (name.length > 14 ? (name.split(" ")[0] ?? name) : name);

export function herausforderungKarte(gameState: GameState, teamId: string, matchdayId = gameState.matchdayState?.matchdayId): HerausforderungKarte | null {
  if (!matchdayId || !herausforderungAktiv(gameState, matchdayId)) return null;
  const e: HerausforderungEintrag | null = herausforderungVon(gameState, teamId, matchdayId);
  if (!e || e.ergebnis || !herausforderungBesteht(gameState, e)) return null;
  const spieler = (id: string) => gameState.players.find((p) => p.id === id);
  const a = spieler(e.forderer.playerId);
  const b = spieler(e.gefordert.playerId);
  if (!a || !b) return null;
  const rolle = e.forderer.teamId === teamId ? "forderer" : "gefordert";
  const ich = rolle === "forderer" ? e.forderer : e.gefordert;
  const er = rolle === "forderer" ? e.gefordert : e.forderer;
  const david = e.art === "david";
  const eigenName = vorname(rolle === "forderer" ? a.name : b.name);
  const fremdName = vorname(rolle === "forderer" ? b.name : a.name);
  const gestaerkt = ich.antwort === "staerken";
  const folge = (ausgang: Parameters<typeof herausforderungFolge>[2]) => herausforderungFolge(e, rolle, ausgang, gestaerkt);
  const kaesten: HerausforderungKasten[] = !david
    ? [
        { ton: "gut", titel: `${eigenName} vorn`, folge: folge(rolle) },
        { ton: "schlecht", titel: `${fremdName} vorn`, folge: folge(rolle === "forderer" ? "gefordert" : "forderer") },
      ]
    : rolle === "forderer"
      ? [
          { ton: "gut", titel: "Sensation", folge: folge("forderer") },
          { ton: "mittel", titel: "gut dagegengehalten", folge: folge("dagegen") },
          { ton: "schlecht", titel: "untergegangen", folge: folge("gefordert") },
        ]
      : [
          { ton: "ohne", titel: `${eigenName} vorn`, folge: folge("gefordert") },
          { ton: "schlecht", titel: `${fremdName} vorn`, folge: folge("forderer") },
        ];
  const disziplin = gameState.disciplines.find((d) => d.id === e.disciplineId)?.name ?? e.disciplineId;
  return {
    disciplineId: e.disciplineId,
    disziplin,
    david,
    schild: david ? "David gegen Goliath" : ANLASS_WORT[e.anlass],
    erklaerung: david
      ? `${ANLASS_ERKLAERUNG[e.anlass]} „Gut dagegengehalten“ heißt: mindestens ${Math.round(HERAUSFORDERUNG.dagegenAnteil * 100)} % der PP des Großen.`
      : `${ANLASS_ERKLAERUNG[e.anlass]} Wer in ${disziplin} mehr PP holt, liegt vorn.`,
    spruch: herausforderungSpruch({ anlass: e.anlass, david, wild: wagemut(a) === "wild", name: b.name, wurf: saat(`${e.seasonId}|${e.matchdayId}|${a.id}|${b.id}`) }),
    forderer: { playerId: a.id, name: a.name, eigen: rolle === "forderer" },
    gefordert: { playerId: b.id, name: b.name, eigen: rolle === "gefordert" },
    gegnerName: gameState.teams.find((t) => t.teamId === er.teamId)?.name ?? "",
    antwort: ich.antwort ?? null,
    abgewinkt: er.antwort === "bremsen",
    offen: herausforderungOffen(gameState, teamId, matchdayId),
    kaesten,
    bremsenMoral: HERAUSFORDERUNG.bremsenMoral,
  };
}
