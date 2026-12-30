/**
 * NACHLAUF AM DRAFT-ENDE (Stempel `draftLaufzeit`): KI und Auto-Pick picken mit 1 Saison; hier bekommt jeder dieser Verträge seine Länge nach dem
 * fertigen Kader (`DRAFT_LAUFZEIT_PLAN`). Vom Menschen selbst gewählte Längen bleiben und zählen nur beim Staffeln mit.
 *
 * Gehalt je Länge: höchstens der Preis, mit dem die KI beim Pick gerechnet hat. Ein Gehalt wird dabei nur kleiner (Nachlass, Alter), nie größer:
 * so bleibt jedes Team im Budget, auch wenn ein junger Spieler für lange Sicht mehr wert wäre. Warum erst am Ende: die KI pickt nicht nach Marktwert, der Rang stimmt erst beim fertigen Kader.
 */
import { gehaltAusJahresplan } from "@/lib/foundation/player-economy-contract";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { hatKlaresPotenzial } from "@/lib/contracts/laufzeit-plan-spielstand";
import { waehleStaffelLaufzeit } from "@/lib/contracts/laufzeit-plan";
import { endSaisonNummer, planBeschriftungsBasis } from "@/lib/contracts/vertragslaufzeit";
import { draftHoechstensJeJahr, draftLaufzeitBand, draftLaufzeitFaktor, draftLaufzeitFenster, DRAFT_LAUFZEITEN } from "@/lib/draft/draft-laufzeit";
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { preisWertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { buildFastLocalYearlySalarySchedule } from "@/lib/market/transfermarkt-local-service";
import { draftLaufzeitAktivFuer } from "@/lib/resolve/draft-laufzeit";
import { kaderErsatzAktivFuer } from "@/lib/resolve/kader-ersatz";

/** Picks eines Menschen: seine Länge hat er selbst gewählt. */
const VOM_MENSCHEN = new Set(["mensch", "nachzug"]);

export function vergibDraftLaufzeiten(gameState: GameState): GameState {
  const draft = gameState.seasonState?.ligaDraft;
  if (!draft || draft.laufzeitenVergeben || !draftLaufzeitAktivFuer(gameState)) return gameState;

  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const picks = new Map(draft.verlauf.filter((e) => e.art === "pick" && e.playerId).map((e) => [`${e.teamId}:${e.playerId}`, e] as const));
  const wert = (playerId: string) => {
    const p = spieler.get(playerId);
    return p ? preisWertFuer(gameState, p) : 0;
  };
  const saisonLabel = planBeschriftungsBasis(gameState).seasonIdBase;
  const neueEintraege = new Map<string, RosterEntry>();
  const gehaltJeTransfer = new Map<string, { gehalt: number; laufzeit: number }>();
  const gehaltJePick = new Map<string, number>();

  for (const team of gameState.teams) {
    const kader = gameState.rosters
      .filter((r) => r.teamId === team.teamId)
      .sort((a, b) => wert(b.playerId) - wert(a.playerId) || (a.playerId < b.playerId ? -1 : 1));
    if (kader.length === 0) continue;
    const offen = (r: RosterEntry) => {
      const pick = picks.get(`${team.teamId}:${r.playerId}`);
      return pick != null && !VOM_MENSCHEN.has(pick.quelle);
    };
    const enden = new Map<number, number>();
    const jeEnde = new Map<number, number>();
    const gesamtWert = kader.reduce((s, r) => s + wert(r.playerId), 0);
    const merke = (laufzeit: number, playerId?: string) => {
      enden.set(laufzeit, (enden.get(laufzeit) ?? 0) + 1);
      if (playerId) jeEnde.set(laufzeit, (jeEnde.get(laufzeit) ?? 0) + wert(playerId));
    };
    for (const eintrag of kader) if (!offen(eintrag)) merke(Math.max(1, Math.round(eintrag.contractLength ?? 1)), eintrag.playerId);
    const hoechstens = draftHoechstensJeJahr(kader.length);

    // Erst die Verträge mit wenig Spielraum (Alte, Spieler mit engem Fenster), dann die beweglichen: so bleiben die Endjahre gestaffelt.
    const offeneMitSpielraum = kader.flatMap((eintrag, index) => {
      if (!offen(eintrag)) return [];
      const player = spieler.get(eintrag.playerId);
      if (!player) {
        merke(Math.max(1, Math.round(eintrag.contractLength ?? 1)), eintrag.playerId);
        return [];
      }
      const fenster = draftLaufzeitFenster(gameState, team.teamId, player);
      const erlaubt = fenster ? DRAFT_LAUFZEITEN.filter((l) => l >= fenster.mindest && l <= fenster.hoechst) : [...DRAFT_LAUFZEITEN];
      const band = draftLaufzeitBand({
        alter: alterVonSpieler(gameState, player.id),
        rang: index + 1,
        klaresPotenzial: hatKlaresPotenzial(gameState, player),
      });
      const imBand = erlaubt.filter((l) => l >= band.min && l <= band.max).length;
      return [{ eintrag, player, band, erlaubt, imBand, index }];
    });
    offeneMitSpielraum.sort((a, b) => (a.imBand || 1) - (b.imBand || 1) || a.index - b.index);

    for (const { eintrag, player, band, erlaubt } of offeneMitSpielraum) {
      // Volle Endjahre zuerst aussortieren: erst wenn jedes erlaubte Jahr voll ist, darf ein Jahr über die Grenze.
      const moeglich = erlaubt.length > 0 ? erlaubt : [...DRAFT_LAUFZEITEN];
      const frei = moeglich.filter((l) => (enden.get(l) ?? 0) < hoechstens);
      const staffel = kaderErsatzAktivFuer(gameState) ? { jeEnde, spieler: wert(player.id), gesamt: gesamtWert } : null;
      const laufzeit = waehleStaffelLaufzeit({ ...band, wert: staffel }, enden, frei.length > 0 ? frei : moeglich, hoechstens);
      merke(laufzeit, player.id);

      const bisher = eintrag.negotiatedAnnualSalary ?? eintrag.salary;
      const gehalt = Math.round(bisher * Math.min(1, draftLaufzeitFaktor(gameState, team.teamId, player, laufzeit)) * 100) / 100;
      const jahresplan = buildFastLocalYearlySalarySchedule({ salary: gehalt, contractLength: laufzeit, contractShape: "balanced", seasonId: saisonLabel });
      const ohneEnde: RosterEntry = { ...eintrag, contractLength: laufzeit, contractShape: "balanced", yearlySalarySchedule: jahresplan };
      delete ohneEnde.contractEndSeasonNumber;
      const ende = endSaisonNummer(ohneEnde, gameState);
      neueEintraege.set(eintrag.id, {
        ...ohneEnde,
        ...(ende == null ? {} : { contractEndSeasonNumber: ende }),
        salary: gehaltAusJahresplan(jahresplan, gehalt),
        upkeep: gehaltAusJahresplan(jahresplan, gehalt),
        negotiatedAnnualSalary: gehalt,
      });
      const pick = picks.get(`${team.teamId}:${eintrag.playerId}`)!;
      if (pick.transferId) gehaltJeTransfer.set(pick.transferId, { gehalt, laufzeit });
      gehaltJePick.set(`${team.teamId}:${eintrag.playerId}`, gehalt);
    }
  }

  return {
    ...gameState,
    rosters: gameState.rosters.map((r) => neueEintraege.get(r.id) ?? r),
    // „Alle Picks“ und die Transferhistorie zeigen, was gebucht ist.
    transferHistory: (gameState.transferHistory ?? []).map((t) => {
      const neu = gehaltJeTransfer.get(t.id);
      return neu ? { ...t, salary: neu.gehalt, remainingContractLength: neu.laufzeit } : t;
    }),
    seasonState: {
      ...gameState.seasonState,
      ligaDraft: {
        ...draft,
        laufzeitenVergeben: true,
        verlauf: draft.verlauf.map((e) => {
          const gehalt = e.art === "pick" && e.playerId ? gehaltJePick.get(`${e.teamId}:${e.playerId}`) : undefined;
          return gehalt == null ? e : { ...e, gehalt };
        }),
      },
    },
  };
}
