/**
 * WOHIN UND WANN EIN SPIELER GEWECHSELT IST, an EINER Stelle (Chris 26.12.). Reine Anzeige, die Historie bleibt wie gebucht.
 *
 * WOHIN: Ein Wechsel zwischen zwei Klubs steht in der Historie oft als zwei Haelften (Verkauf an „niemanden“, Kauf von „niemandem“), und
 * ein Verkauf ins Ausland nennt den Kaeufer gar nicht. Beides las die Anzeige als „freier Markt“.
 * WANN: Wechsel aus der Pause zur Saisonmitte tragen den Spieltag danach; sie heissen „Saisonmitte“, nicht „ST 11“.
 */
import { spieltagNummer } from "@/lib/season/spieltag-kennung";
import type { GameState, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { auslandKlubName } from "@/lib/market/ausland-direktkauf";

type Eintrag = TransferHistoryEntry;

const cache = new WeakMap<readonly Eintrag[], Map<string, Eintrag[]>>();

// Ohne Quelle im Schlüssel: Verkauf (z. B. Vormerkung) und Kauf (z. B. Vermittler) desselben Wechsels tragen verschiedene Quellen.
const paarSchluessel = (e: Eintrag) => `${e.playerId}|${e.seasonId}|${e.matchdayId ?? ""}`;

function paare(historie: readonly Eintrag[]): Map<string, Eintrag[]> {
  const hit = cache.get(historie);
  if (hit) return hit;
  const out = new Map<string, Eintrag[]>();
  for (const e of historie) {
    const offen = (e.transferType === "sell" && !e.toTeamId) || (e.transferType === "buy" && !e.fromTeamId);
    if (!offen) continue;
    const k = paarSchluessel(e);
    (out.get(k) ?? out.set(k, []).get(k)!).push(e);
  }
  cache.set(historie, out);
  return out;
}

/** Die andere Haelfte desselben Wechsels (gleicher Spieltag, gleiche Abloese), falls es eine gibt. */
export function gegenHaelfte(gameState: GameState, eintrag: Eintrag): Eintrag | null {
  if (eintrag.transferType === "contract_exit") return null;
  const gesucht = eintrag.transferType === "sell" ? "buy" : "sell";
  return (
    paare(gameState.transferHistory ?? [])
      .get(paarSchluessel(eintrag))
      ?.find((e) => e.transferType === gesucht && Math.abs(e.fee - eintrag.fee) < 0.005) ?? null
  );
}

/** Von welchem und zu welchem Klub (unsere Liga oder Ausland); `null` = wirklich ohne Verein. */
export function wechselKlubs(gameState: GameState, eintrag: Eintrag): { vonId: string | null; anId: string | null } {
  let vonId = eintrag.fromTeamId ?? null;
  let anId = eintrag.toTeamId ?? null;
  if (eintrag.transferType === "sell" && !anId) {
    anId =
      eintrag.zielKlubId ??
      (eintrag.source === "auslandsangebot"
        ? ((gameState.seasonState?.auslandsAngebotListe ?? []).find(
            (a) => a.status === "vollzogen" && a.seasonId === eintrag.seasonId && a.playerId === eintrag.playerId && a.teamId === vonId,
          )?.kaeuferId ?? null)
        : (gegenHaelfte(gameState, eintrag)?.toTeamId ?? null));
  }
  if (eintrag.transferType === "buy" && !vonId) vonId = gegenHaelfte(gameState, eintrag)?.fromTeamId ?? null;
  return { vonId, anId };
}

export function klubName(gameState: Pick<GameState, "teams">, id: string | null | undefined): string | null {
  return id ? (gameState.teams.find((t) => t.teamId === id)?.name ?? auslandKlubName(id) ?? id) : null;
}

/** Wann gebucht, aus Spieltag und Phase: „Vor Saison“, „Saisonmitte“, „Nach Saison“, sonst der Spieltag. */
export function fensterWort(
  input: { spieltag: number | null; phase: string | null | undefined; draft?: boolean; vertragsende?: boolean },
  mitteSpieltag: number | null,
): string {
  const p = (input.phase ?? "").toLowerCase();
  if (input.draft || p.includes("draft")) return "Vor Saison";
  if (input.vertragsende || p.includes("season_end") || p.includes("sell_phase")) return "Nach Saison";
  if (input.spieltag == null || input.spieltag <= 1) return "Vor Saison";
  if (mitteSpieltag != null && (input.spieltag === mitteSpieltag || input.spieltag === mitteSpieltag + 1)) return "Saisonmitte";
  return `ST ${input.spieltag}`;
}

const spieltagAus = spieltagNummer;

/** `fensterWort` fuer einen Historien-Eintrag. */
export function wechselZeit(gameState: GameState, eintrag: Pick<Eintrag, "matchdayId" | "phase" | "transferType">): string {
  return fensterWort({ spieltag: spieltagAus(eintrag.matchdayId), phase: eintrag.phase, vertragsende: eintrag.transferType === "contract_exit" }, mittelSpieltagNummer(gameState));
}

export type SaisonStation = {
  /** `null` = ohne Verein. */
  klubId: string | null;
  /** „ab Saisonmitte“ / „bis Saisonmitte“; `null`, wenn er da schon bzw. noch ist. */
  ab: string | null;
  bis: string | null;
};

/**
 * Die Klubs eines Spielers in einer Saison in ihrer Reihenfolge. `mitEinsatz` sind die Klubs, fuer die er gespielt hat (nichts davon
 * darf fehlen), `aktuell` sein heutiger Klub (nur fuer die laufende Saison, sonst `undefined`).
 */
export function saisonStationen(gameState: GameState, playerId: string, seasonId: string, mitEinsatz: readonly string[] = [], aktuell?: string | null): SaisonStation[] {
  const transfers = (gameState.transferHistory ?? [])
    .filter((e) => e.playerId === playerId && e.seasonId === seasonId)
    // Gleicher Spieltag: erst der Abgang, dann die Ankunft (die Haelften eines Wechsels tragen fast dieselbe Zeit).
    .sort((a, b) => (spieltagAus(a.matchdayId) ?? 0) - (spieltagAus(b.matchdayId) ?? 0) || (a.happenedAt ?? "").localeCompare(b.happenedAt ?? ""));
  const stationen: SaisonStation[] = [];
  const zu = (klubId: string | null, wann: string | null) => {
    const letzte = stationen[stationen.length - 1];
    if (letzte && letzte.klubId === klubId) return;
    if (letzte) letzte.bis = wann ? `bis ${wann}` : null;
    stationen.push({ klubId, ab: letzte && wann ? `ab ${wann}` : null, bis: null });
  };
  for (const e of transfers) {
    const { vonId, anId } = wechselKlubs(gameState, e);
    const wort = wechselZeit(gameState, e);
    const wann = wort === "Vor Saison" ? null : wort === "Nach Saison" ? "Saisonende" : wort;
    // Vor der Saison abgegeben: beim alten Klub war er in dieser Saison nie.
    if (stationen.length === 0 && vonId && wann) zu(vonId, null);
    zu(e.transferType === "buy" ? e.toTeamId : anId, wann);
  }
  if (stationen.length === 0 && mitEinsatz[0]) zu(mitEinsatz[0], null);
  // Heute woanders als die Historie sagt (im Ausland abgegeben, ohne Buchung).
  if (aktuell !== undefined && stationen.length > 0) zu(aktuell, null);
  // „Ohne Verein“ nur als Endstand, nicht als Zwischenschritt.
  const echte = stationen.filter((s, i) => s.klubId != null || i === stationen.length - 1);
  for (const klubId of mitEinsatz) if (!echte.some((s) => s.klubId === klubId)) echte.unshift({ klubId, ab: null, bis: null });
  return echte;
}
