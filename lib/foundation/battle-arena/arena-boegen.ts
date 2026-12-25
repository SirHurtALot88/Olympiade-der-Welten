import type { Player } from "@/lib/data/olyDataTypes";

/**
 * ATTRIBUT-BÖGEN EINES KADERS FÜR DIE ARENA. Die kompakte Nutzlast lässt die Bögen fremder Teams weg, Vorraum und Arena holen sie per
 * Bulk-Route. Das zuletzt Geholte bleibt je Team und Spieltag liegen, damit der Vorraum beim Wechsel zur Arena ohne Lücke stehen bleibt.
 * Für das Spiel selbst holt der Host immer frisch: gezeigt = gebucht.
 */
export type TeamBogen = { playerId: string; attributeSheetStats: Player["attributeSheetStats"] };
type Anfrage = { saveId: string; matchdayId: string | null | undefined; teamId: string; requestingTeamId?: string | null };

const zuletzt = new Map<string, TeamBogen[]>();
const unterwegs = new Map<string, Promise<TeamBogen[]>>();
const schluesselVon = (a: Anfrage) => [a.saveId, a.matchdayId ?? "", a.teamId, a.requestingTeamId ?? ""].join("|");

/** Pausen vor dem zweiten und dritten Versuch; danach gilt der Abruf als gescheitert. */
const PAUSEN_MS = [1_000, 2_500];

async function hole(a: Anfrage): Promise<TeamBogen[]> {
  const params = new URLSearchParams({ saveId: a.saveId, teamId: a.teamId });
  if (a.requestingTeamId) params.set("requestingTeamId", a.requestingTeamId);
  for (let versuch = 0; ; versuch += 1) {
    try {
      const antwort = await fetch(`/api/singleplayer-state/team-roster-sheets?${params.toString()}`, { cache: "no-store" });
      if (!antwort.ok) throw new Error(`team-roster-sheets ${antwort.status}`);
      return ((await antwort.json()) as { sheets?: TeamBogen[] }).sheets ?? [];
    } catch (fehler) {
      const pause = PAUSEN_MS[versuch];
      if (pause == null) throw fehler;
      await new Promise((weiter) => setTimeout(weiter, pause));
    }
  }
}

/** Holt die Bögen eines Teams; gleichzeitige Anfragen teilen sich einen Abruf. Wirft erst nach drei Versuchen. */
export function holeTeamBogen(anfrage: Anfrage): Promise<TeamBogen[]> {
  const schluessel = schluesselVon(anfrage);
  const laufend = unterwegs.get(schluessel);
  if (laufend) return laufend;
  const lauf = hole(anfrage)
    .then((bogen) => {
      if (zuletzt.size > 40) zuletzt.clear();
      zuletzt.set(schluessel, bogen);
      return bogen;
    })
    .finally(() => unterwegs.delete(schluessel));
  unterwegs.set(schluessel, lauf);
  return lauf;
}

export function bogenKarte(teams: readonly (readonly TeamBogen[])[]): Map<string, Player["attributeSheetStats"]> {
  const karte = new Map<string, Player["attributeSheetStats"]>();
  for (const sheets of teams) for (const sheet of sheets) if (sheet.attributeSheetStats) karte.set(sheet.playerId, sheet.attributeSheetStats);
  return karte;
}

/** Schon einmal geholte Bögen aller gefragten Teams, sonst `null`. */
export function gemerkteBoegen(anfragen: readonly Anfrage[]): Map<string, Player["attributeSheetStats"]> | null {
  const teams = anfragen.map((a) => zuletzt.get(schluesselVon(a)));
  return teams.every((t): t is TeamBogen[] => t != null) ? bogenKarte(teams) : null;
}
