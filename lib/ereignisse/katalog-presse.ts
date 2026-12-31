/**
 * „ER WAR BEIM ARENABOTEN“ (28.12., Presse Schritt 1, Teil "presse"): der Brief S92 mit den vier Antworten, eine Frist von einem
 * Spieltag, Standard ist Schweigen. Zustand und Zahlen: `lib/morale/presse-kern.ts`. Was eine Antwort bewirkt, steht erst nach der Wahl.
 */
import type { GameState, Team } from "@/lib/data/olyDataTypes";
import { aktuelleSaisonId } from "@/lib/ereignisse/buch";
import type { EreignisKontext, EreignisVorlage } from "@/lib/ereignisse/katalog";
import type { EreignisEintrag, EreignisFolge, EreignisOption, VersprechenArt } from "@/lib/ereignisse/typen";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { duellAusgang, laufende, presseAktiv, type PresseFakt } from "@/lib/morale/presse-kern";
import { pruefeZusageAngebot, versprechenAngebotText } from "@/lib/morale/versprechen";
import { kiHaeltWort } from "@/lib/morale/versprechen-kern";
import { presseSaetze } from "@/lib/zeitung/presse-saetze";

export const PRESSE_NR = "S92";

/** Moral der Antworten (0..100), Vorschläge und ungemessen. */
export const PRESSE_MORAL = { klaeren: 4, reden: 2, ruecken: 4, dagegen: -3 } as const;

/** Die Zusage muss zum Vorwurf passen; reicht die Saison nicht mehr, bleibt das Gespräch ohne Zusage. */
const ARTEN: Record<PresseFakt["k"], VersprechenArt[]> = {
  einsaetze: ["einsaetze", "rolle"],
  "wort-einsaetze": ["einsaetze", "rolle"],
  gehalt: ["vertrag"],
  "wort-vertrag": ["vertrag"],
  "wort-bau": ["gebaeude"],
  liste: ["einsaetze", "rolle"],
};

function baue(ctx: EreignisKontext): ReturnType<EreignisVorlage["baue"]> {
  const { gameState, teamId, spieltag } = ctx;
  if (!presseAktiv(gameState)) return null;
  const s = laufende(gameState, teamId);
  const blatt = s?.blatt.findLast((b) => b.t === spieltag - 1 && (b.art === "neu" || b.art === "mehr"));
  const player = blatt ? gameState.players.find((p) => p.id === blatt.p) : null;
  if (!s || !blatt?.f || !player || !gameState.rosters.some((r) => r.teamId === teamId && r.playerId === player.id)) return null;
  const moral = (punkte: number): EreignisFolge => ({ art: "moral", spielerIds: [player.id], punkte, wer: player.name });
  const team = gameState.teams.find((t) => t.teamId === teamId);
  const modus = gameState.seasonState.teamControlSettings?.[teamId]?.controlMode ?? (team?.humanControlled ? "manual" : "ai");

  let versprechen: EreignisFolge | null = null;
  if (modus === "manual" || kiHaeltWort(gameState, teamId, player.id)) {
    for (const art of ARTEN[blatt.f.k]) {
      const pruefung = pruefeZusageAngebot(gameState, { teamId, playerId: player.id, art, spieltag, ausBeschwerde: true });
      if (!pruefung.ok) continue;
      const text = versprechenAngebotText(pruefung.plan);
      versprechen = { art: "versprechen", spielerId: player.id, wer: player.name, versprechen: art, satz: `Dein Wort: ${text.kurz}` };
      break;
    }
  }

  // Dagegenhalten trägt nur, wenn ihr gerade gewonnen habt, er kein Publikumsliebling ist und nichts gebrochen wurde.
  const matchdayId = gameState.season.matchdayIds?.[spieltag - 2] ?? "";
  const liebling = [...(player.traitsPositive ?? [])].some((t) => /fan ?favo/i.test(String(t)));
  const traegt = blatt.g !== "wort" && !liebling && duellAusgang(gameState, teamId, matchdayId) === "sieg";

  const optionen: EreignisOption[] = [
    {
      id: "klaeren",
      label: "Unter vier Augen klären",
      detail: versprechen ? "Ihr redet, und du gibst dein Wort." : "Ihr redet, ohne dass du etwas versprichst.",
      folgen: versprechen
        ? [versprechen, moral(PRESSE_MORAL.klaeren), { art: "presse", wirkung: "geklaert", satz: "Die Sache ist geklärt, die Zeitung lässt davon ab." }]
        : [moral(PRESSE_MORAL.reden), { art: "presse", wirkung: "ruhiger", satz: "Es wird etwas ruhiger." }],
    },
    {
      id: "ruecken",
      label: "Öffentlich den Rücken stärken",
      detail: `Du sagst öffentlich, dass ${player.name} recht hat, sich zu melden.`,
      folgen: [moral(PRESSE_MORAL.ruecken), { art: "presse", wirkung: "rueckhalt", satz: "Die Fans mögen das. Die Kabine merkt sich, wer laut wird." }],
    },
    {
      id: "dagegen",
      label: "Öffentlich dagegenhalten",
      detail: "Du sagst öffentlich, dass du das anders siehst.",
      folgen: [
        moral(PRESSE_MORAL.dagegen),
        traegt
          ? { art: "presse", wirkung: "ruhe", satz: "Die Kabine sieht, wer das Sagen hat. Damit ist die Sache erledigt." }
          : { art: "presse", wirkung: "heisser", satz: "Die Fans stehen auf seiner Seite, es kocht hoch." },
      ],
    },
    { id: "schweigen", label: "Schweigen", detail: "Du äußerst dich nicht.", folgen: [{ art: "presse", wirkung: "schweigen", satz: "Du sagst nichts dazu." }] },
  ];

  const f = blatt.f;
  const vergleich = "v" in f ? (gameState.players.find((p) => p.id === f.v)?.name ?? null) : null;
  const worte = presseSaetze(f, { name: player.name, gender: player.gender, vergleich, klub: { id: teamId, name: team?.name ?? teamId } });
  return {
    spielerId: player.id,
    titel: `${player.name} war beim Arenaboten`,
    text: [`${player.name} sagt dort: „${worte.zitat}“`, worte.kern, "Vor dem nächsten Spieltag kannst du antworten."],
    kacheln: [{ label: "Hitze", wert: `${s.hitze} von 3` }],
    optionen,
    standardOptionId: "schweigen",
    fristSpieltage: 1,
  };
}

export const S92: EreignisVorlage = { nr: PRESSE_NR, ebene: "spieler", absender: "liga_zeitung", art: "brief", charakter: [], baue };

/** KI antwortet nach dem Charakter ihres Managers; delegierte Menschen schweigen. */
export function presseKiOption(gameState: GameState, eintrag: EreignisEintrag, team: Team, delegierterMensch: boolean): string | null {
  if (eintrag.katalogNr !== PRESSE_NR) return null;
  if (delegierterMensch) return "schweigen";
  const profil = getTeamGeneralManager(gameState, team.teamId)?.profile;
  const harmonie = profil?.harmony ?? 5;
  const gibt = eintrag.optionen ?? [];
  const klaeren = gibt.find((o) => o.id === "klaeren");
  const mitWort = klaeren?.folgen.some((f) => f.art === "versprechen") ?? false;
  if (harmonie >= 6) return mitWort ? "klaeren" : "ruecken";
  if (harmonie >= 4) return (profil?.manners ?? 5) >= 5 ? (mitWort ? "klaeren" : "ruecken") : "schweigen";
  return gibt.find((o) => o.id === "dagegen")?.folgen.some((f) => f.art === "presse" && f.wirkung === "ruhe") ? "dagegen" : "schweigen";
}
