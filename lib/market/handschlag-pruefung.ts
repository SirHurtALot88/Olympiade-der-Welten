/**
 * EIN HANDSCHLAG GILT (27.12., Stempel `vermittlerBieter`, Doku `docs/regeln/vermittler-bieter.md`): eine Einigung kommt nur zustande, wenn der
 * Käufer sie neben allem, was er schon zugesagt hat, halten kann (Kaderplatz, Ablöse, Gehalt). Danach bindet sie ihn, spätere Geschäfte rechnen
 * damit (`handschlagGebunden`, `kaderMitZusagen`). Ein einzelnes Geschäft ohne andere Zusagen wird nicht strenger geprüft als bisher; nur beim
 * Kaderplatz eines KI-Klubs zählt auch, was inzwischen schon bei ihm angekommen ist.
 */
import type { AngebotVorgangRecord, GameLogEntry, GameState } from "@/lib/data/olyDataTypes";
import { vereinsName } from "@/lib/market/ausland-direktkauf";
import { erwarteteKaderIds, kaderBewegungenFuer, kiEntscheidetAbgabe, passtInKader } from "@/lib/market/erwarteter-kader";
import { handschlagGebunden, handschlagKaeufe, ZUSAGE_GEPLATZT_KENNUNG, zusagenReserviert } from "@/lib/market/kauf-zusage";
import { pruefeKaufMitKreditSperre } from "@/lib/market/transfermarkt-local-service";
import { vermittlerBieterAktivFuer } from "@/lib/resolve/vermittler-bieter";

export type ZusageHindernis = "kader_voll" | "budget_reicht_nicht" | "vorstand_gehalt";

/** Was den Käufer hindert, dieses Angebot verbindlich zu halten (`null`: nichts). Rein. */
export function zusageHindernis(gameState: GameState, angebot: AngebotVorgangRecord): ZusageHindernis | null {
  if (!vermittlerBieterAktivFuer(gameState)) return null;
  const teamId = angebot.kaeuferTeamId;
  const team = gameState.teams.find((t) => t.teamId === teamId);
  if (!team) return null;
  const ki = kiEntscheidetAbgabe(gameState, teamId);
  // Kommt ein Mensch ins Spiel, zählen nur echte Zusagen; zwischen KI-Klubs hält der Käufer auch seine offenen Gebote an Menschen frei.
  const mitMensch = !ki || !kiEntscheidetAbgabe(gameState, angebot.verkaeuferTeamId);
  const liste = (gameState.seasonState.angebote ?? []).filter(
    (a) => a.id !== angebot.id && !(mitMensch && a.kaeuferTeamId === teamId && a.status !== "angenommen" && a.seasonId === gameState.season.id && a.playerId !== angebot.playerId && (a.status === "offen" || a.status === "gegenforderung")),
  );
  const ohne: GameState = { ...gameState, seasonState: { ...gameState.seasonState, angebote: liste } };
  const andere = handschlagKaeufe(ohne, teamId, { ohnePlayerId: angebot.playerId, mitAngebotenAnMenschen: true });
  const zusagen = zusagenReserviert(ohne, teamId, angebot.playerId);

  if (!angebot.tauschAbgangPlayerId) {
    const ids = erwarteteKaderIds(ohne, teamId);
    for (const a of andere) if (!a.tauschAbgangPlayerId) ids.add(a.playerId);
    ids.delete(angebot.playerId);
    // Ein Mensch darf an einem vollen Kader verhandeln, solange er selbst noch verkaufen kann; vergeben darf er seinen Platz nur einmal.
    if (!passtInKader(ohne, teamId, angebot.playerId, [...ids]) && (ki || andere.length + zusagen.kader > 0)) return "kader_voll";
  }
  // Geld und Gehalt: nur echte Zusagen zählen (ein offenes Gebot hält nur den Platz), und nur, wenn der Käufer nicht selbst gerade verkauft:
  // dann werden die Verkäufe zuerst gebucht und bringen Kasse, Gehalt und Platz mit.
  const fest: GameState = { ...ohne, seasonState: { ...ohne.seasonState, angebote: liste.filter((x) => x.kaeuferTeamId !== teamId || x.status === "angenommen" || x.seasonId !== ohne.season.id) } };
  if (handschlagKaeufe(fest, teamId, { ohnePlayerId: angebot.playerId }).length + zusagen.kader === 0) return null;
  if (kaderBewegungenFuer(fest, teamId).abgaenge.length > 0) return null;
  const fee = angebot.reserviert ?? 0;
  if (fee > team.cash - zusagen.kasse - handschlagGebunden(fest, teamId, angebot.playerId).kasse + 1e-9) return "budget_reicht_nicht";
  const gehalt = gameState.rosters.find((r) => r.playerId === angebot.playerId)?.salary ?? 0;
  const pruefe = (stand: GameState) =>
    pruefeKaufMitKreditSperre(
      stand,
      teamId,
      { fee, salary: gehalt, rosterBefore: stand.rosters.filter((r) => r.teamId === teamId).length, playerMin: stand.teamIdentities?.find((i) => i.teamId === teamId)?.playerMin ?? null, laufzeit: 2 },
      angebot.playerId,
    ).ok;
  // Nur ablehnen, wenn es an den anderen Zusagen liegt: allein ginge es, zusammen nicht.
  const allein: GameState = { ...fest, seasonState: { ...fest.seasonState, angebote: liste.filter((x) => x.kaeuferTeamId !== teamId), kaufVormerkungen: [] } };
  if (!pruefe(fest) && pruefe(allein)) return "vorstand_gehalt";
  return null;
}

function ablehnungsSatz(grund: ZusageHindernis): string {
  return grund === "kader_voll" ? "kein Kaderplatz mehr frei" : grund === "budget_reicht_nicht" ? "das Geld ist schon anderweitig zugesagt" : "das Gehaltsbudget ist schon anderweitig zugesagt";
}

/**
 * Jede Einigung, die zwischen `vorher` und `nachher` NEU entstanden ist, der Reihe nach (mit Menschen zuerst): kann der Käufer sie nicht mehr
 * halten, kommt sie nicht zustande (`gescheitert` mit Grund). Betrifft es einen Menschen, steht es im Postfach. Ohne Fall dieselbe Referenz.
 */
export function sichereHandschlaege(vorher: GameState, nachher: GameState, jetzt: string = new Date().toISOString()): GameState {
  if (!vermittlerBieterAktivFuer(nachher)) return nachher;
  const war = new Set((vorher.seasonState.angebote ?? []).filter((a) => a.status === "angenommen").map((a) => a.id));
  const neu = (nachher.seasonState.angebote ?? []).filter((a) => a.seasonId === nachher.season.id && a.status === "angenommen" && !war.has(a.id));
  if (neu.length === 0) return nachher;
  const istMensch = (teamId: string) => nachher.teams.some((t) => t.teamId === teamId) && !kiEntscheidetAbgabe(nachher, teamId);
  const mitMensch = (a: AngebotVorgangRecord) => istMensch(a.kaeuferTeamId) || istMensch(a.verkaeuferTeamId);
  const neueIds = new Set(neu.map((a) => a.id));
  let liste = (nachher.seasonState.angebote ?? []).filter((a) => !neueIds.has(a.id));
  const ergebnis = new Map<string, AngebotVorgangRecord>();
  const zeilen: GameLogEntry[] = [];
  for (const angebot of [...neu].sort((a, b) => Number(mitMensch(b)) - Number(mitMensch(a)))) {
    const stand = { ...nachher, seasonState: { ...nachher.seasonState, angebote: [...liste, angebot] } };
    const grund = zusageHindernis(stand, angebot);
    const fertig: AngebotVorgangRecord = grund ? { ...angebot, status: "gescheitert", grund, reserviert: 0 } : angebot;
    liste = [...liste, fertig];
    if (!grund) continue;
    ergebnis.set(angebot.id, fertig);
    const spieler = nachher.players.find((p) => p.id === angebot.playerId)?.name ?? "Spieler";
    for (const teamId of [angebot.kaeuferTeamId, angebot.verkaeuferTeamId]) {
      if (!istMensch(teamId)) continue;
      zeilen.push({
        id: `${ZUSAGE_GEPLATZT_KENNUNG}${nachher.season.id}--${teamId}--${angebot.id}`,
        type: "transfer",
        message: `Wechsel kommt nicht zustande: ${spieler} (${vereinsName(nachher, angebot.verkaeuferTeamId)} an ${vereinsName(nachher, angebot.kaeuferTeamId)}). Beim Käufer ist ${ablehnungsSatz(grund)}.`,
        createdAt: jetzt,
      });
    }
  }
  if (ergebnis.size === 0) return nachher;
  const bekannt = new Set((nachher.logs ?? []).map((log) => log.id));
  return {
    ...nachher,
    seasonState: { ...nachher.seasonState, angebote: (nachher.seasonState.angebote ?? []).map((a) => ergebnis.get(a.id) ?? a) },
    logs: [...(nachher.logs ?? []), ...zeilen.filter((z) => !bekannt.has(z.id))],
  };
}
