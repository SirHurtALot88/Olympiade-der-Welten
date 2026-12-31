/**
 * SPUR MENSCHEN, Schritt „presse“ nach dem Spieltag (28.12., Presse P1, Teil "presse"): laufende Geschichten abkühlen, neue aus
 * geplatzten Gesprächen aufnehmen, selten ein Lob, Kabine bei Hitze 3, Brief an den Klub. Regeln: `lib/morale/presse-kern.ts`.
 */
import "@/lib/morale/beschwerde-gehalt-server";
import type { GameState } from "@/lib/data/olyDataTypes";
import { bucheMoral } from "@/lib/ereignisse/anwenden";
import { aktuelleSaisonId, ereignisEintraege, halbserieVon, mitEreignisBuch } from "@/lib/ereignisse/buch";
import { saat } from "@/lib/ereignisse/helfer";
import { PRESSE_NR } from "@/lib/ereignisse/katalog-presse";
import { stelleBriefZu } from "@/lib/ereignisse/takt";
import type { EreignisEintrag } from "@/lib/ereignisse/typen";
import { presseAnstoesse, type Geplatzt } from "@/lib/morale/beschwerde";
import { charakterVon } from "@/lib/morale/beschwerde-vergleich";
import { presseFakt } from "@/lib/morale/presse-fakt";
import {
  PRESSE,
  bucheFans,
  erhitze,
  kuehleAlle,
  laufende,
  mitGeschichten,
  presseAktiv,
  presseGeschichten,
  type PresseFakt,
  type PresseGeschichte,
  type PresseGrund,
} from "@/lib/morale/presse-kern";
import { AUFSTAND_NR } from "@/lib/morale/liste-aufstand";
import { ereignisseAktivFuer } from "@/lib/resolve/ereignisse";
import type { MenschenKontext, MenschenSchritt } from "@/lib/season/menschen/kontext";

function markiere(gameState: GameState, ids: ReadonlySet<string>): GameState {
  if (!ids.size) return gameState;
  return mitEreignisBuch(gameState, ereignisEintraege(gameState).map((e) => (ids.has(e.id) ? { ...e, presseGelesen: true as const } : e)));
}

/** Gleicher Grund bekommt reihum die nächste Fassung; Brief und Zeitung lesen dieselbe. */
const mitFassung = (gameState: GameState, fakt: PresseFakt): PresseFakt => ({
  ...fakt,
  w: presseGeschichten(gameState).flatMap((s) => s.blatt).filter((b) => b.art !== "lauter" && b.f?.k === fakt.k).length,
});

const grundVon = (e: EreignisEintrag | undefined, g: Geplatzt): PresseGrund => (g.wortbruch ? "wort" : e?.katalogNr === AUFSTAND_NR ? "liste" : (e?.beschwerde?.grund ?? "einsaetze"));

/** Neue und heißer werdende Geschichten dieses Spieltags: die schwersten zuerst, höchstens `jeSpieltag`. Alle Anstöße sind danach gelesen. */
function nimmAuf(gameState: GameState, gewertet: number): { gameState: GameState; frei: number } {
  const eintraege = new Map(ereignisEintraege(gameState).map((e) => [e.id, e]));
  const offen = presseAnstoesse(gameState).filter((g) => !eintraege.get(g.eintragId)?.presseGelesen);
  if (!offen.length) return { gameState, frei: PRESSE.jeSpieltag };
  const saison = aktuelleSaisonId(gameState);
  const folge = [...offen].sort(
    (a, b) => Number(b.wortbruch) - Number(a.wortbruch) || (saat(`${saison}|${gewertet}|${a.teamId}`) % 997) - (saat(`${saison}|${gewertet}|${b.teamId}`) % 997) || a.playerId.localeCompare(b.playerId),
  );
  let stand = gameState;
  let frei: number = PRESSE.jeSpieltag;
  for (const g of folge) {
    if (!frei || !stand.rosters.some((r) => r.teamId === g.teamId && r.playerId === g.playerId)) continue;
    const grund = grundVon(eintraege.get(g.eintragId), g);
    // Ohne belegten Kern lieber keine Geschichte als eine leere.
    const roh = presseFakt(stand, g.eintragId, gewertet);
    if (!roh) continue;
    const fakt = mitFassung(stand, roh);
    const alle = presseGeschichten(stand);
    const laeuft = laufende(stand, g.teamId);
    if (laeuft) {
      // Ein zweiter Anlass hängt sich an und macht sie heißer. Schon auf 3 bleibt sie, wie sie ist.
      if (laeuft.hitze >= 3) continue;
      const h = erhitze(stand, laeuft, laeuft.hitze + 1);
      const neu: PresseGeschichte = { ...h.geschichte, blatt: [...laeuft.blatt, { t: gewertet, art: "mehr", h: h.geschichte.hitze, p: g.playerId, g: grund, f: fakt }] };
      stand = mitGeschichten(h.gameState, presseGeschichten(h.gameState).map((s) => (s === laeuft ? neu : s)));
    } else {
      // Höchstens eine Geschichte je Klub und Halbserie.
      const laenge = stand.season.matchdayIds?.length || 20;
      const halb = halbserieVon(gewertet, laenge);
      if (alle.some((s) => s.teamId === g.teamId && s.blatt.some((b) => b.art === "neu" && halbserieVon(b.t, laenge) === halb))) continue;
      // Wer schon einmal Recht bekam, hört der nächste lauter; ein nach dem Klären gebrochenes Wort kommt größer zurück.
      const schwerer = alle.some((s) => s.teamId === g.teamId && (s.antwort === "ruecken" || (grund === "wort" && s.antwort === "klaeren" && s.playerId === g.playerId)));
      const leer: PresseGeschichte = { teamId: g.teamId, seasonId: saison, playerId: g.playerId, spieltag: gewertet, hitze: 0, max: 0, rest: 0, grund, blatt: [] };
      const h = erhitze(stand, leer, (g.wortbruch ? 2 : 1) + (schwerer ? 1 : 0));
      const neu: PresseGeschichte = { ...h.geschichte, blatt: [{ t: gewertet, art: "neu", h: h.geschichte.hitze, p: g.playerId, g: grund, f: fakt }] };
      stand = mitGeschichten(h.gameState, [...presseGeschichten(h.gameState), neu]);
    }
    frei -= 1;
  }
  return { gameState: markiere(stand, new Set(offen.map((g) => g.eintragId))), frei };
}

/** Seltenes Lob nach gehaltenem schwerem Versprechen eines lauten Spielers. */
function lobe(gameState: GameState, gewertet: number, frei: number): GameState {
  const gehalten = ereignisEintraege(gameState).filter(
    (e) => !e.presseGelesen && e.zusage?.beschwerde && e.zusage.status === "gehalten" && e.zusage.geschlossenSpieltag === gewertet && e.seasonId === aktuelleSaisonId(gameState),
  );
  if (!gehalten.length) return gameState;
  let stand = gameState;
  for (const e of gehalten) {
    const player = stand.players.find((p) => p.id === e.zusage!.spielerId);
    if (frei < 1 || !player || !charakterVon(player).laut || saat(`lob|${e.id}`) % PRESSE.lobJedes !== 0 || laufende(stand, e.teamId)) continue;
    const fakt = presseFakt(stand, e.id, gewertet);
    if (!fakt) continue;
    const geschichte: PresseGeschichte = {
      teamId: e.teamId, seasonId: aktuelleSaisonId(stand), playerId: player.id, spieltag: gewertet, hitze: 0, max: 0, rest: 0, grund: "wort",
      blatt: [{ t: gewertet, art: "lob", h: 0, p: player.id, g: "wort", f: mitFassung(stand, fakt) }],
    };
    stand = bucheFans(mitGeschichten(stand, [...presseGeschichten(stand), geschichte]), e.teamId, PRESSE.lobFans);
    frei -= 1;
  }
  return markiere(stand, new Set(gehalten.map((e) => e.id)));
}

/** Kabine bei Hitze 3, einmal je Geschichte: als Bericht im Ereignisbuch, damit die Moral ihn sieht. */
function bucheKabine(gameState: GameState, gewertet: number): GameState {
  let stand = gameState;
  for (const s of presseGeschichten(gameState)) {
    if (s.max < 3 || s.kabine) continue;
    const ids = stand.rosters.filter((r) => r.teamId === s.teamId).map((r) => r.playerId);
    const spieltag = gewertet + 1;
    const bericht: EreignisEintrag = {
      id: `${s.seasonId}:${gewertet}:${s.teamId}:${PRESSE_NR}:kabine`,
      katalogNr: PRESSE_NR, ebene: "team", absender: "liga_zeitung", art: "bericht", pflicht: false, nachtrag: true, platz: "nachtrag",
      standardOptionId: null, fristSpieltage: null, teamId: s.teamId, seasonId: s.seasonId, spieltag,
      matchdayId: stand.season.matchdayIds?.[spieltag - 1] ?? "",
      titel: "Die Kabine liest mit",
      antwort: { optionId: "presse", von: "ki", spieltag, wirkung: [{ art: "moral", spielerIds: ids, punkte: PRESSE.kabine, wer: "Kader" }] },
    };
    stand = mitEreignisBuch(bucheMoral(stand, ids, PRESSE.kabine), [...ereignisEintraege(stand), bericht]);
    stand = mitGeschichten(stand, presseGeschichten(stand).map((x) => (x.teamId === s.teamId && x.spieltag === s.spieltag && x.playerId === s.playerId ? { ...x, kabine: true as const } : x)));
  }
  return stand;
}

/** Der Brief liegt vor dem nächsten Spieltag im Postfach; KI-Klubs und delegierte Menschen antworten sofort. */
function schreibeBriefe(gameState: GameState, kontext: MenschenKontext): GameState {
  if (kontext.naechster == null || !ereignisseAktivFuer(gameState)) return gameState;
  let stand = gameState;
  const laenge = gameState.season.matchdayIds?.length || 20;
  for (const s of presseGeschichten(gameState)) {
    if (!s.blatt.some((b) => b.t === kontext.gewertet && (b.art === "neu" || b.art === "mehr"))) continue;
    const team = stand.teams.find((t) => t.teamId === s.teamId);
    if (!team) continue;
    stand =
      stelleBriefZu(
        stand,
        { gameState: stand, teamId: team.teamId, saveId: kontext.saveId, seasonId: s.seasonId, spieltag: kontext.naechster, halbserie: halbserieVon(kontext.naechster, laenge) },
        PRESSE_NR,
        "nachtrag",
        team,
      ) ?? stand;
  }
  return stand;
}

export const menschenPresse: MenschenSchritt = (gameState, kontext) => {
  if (!presseAktiv(gameState, kontext.matchdayId)) return gameState;
  const gekuehlt = kuehleAlle(gameState, kontext);
  const aufgenommen = nimmAuf(gekuehlt, kontext.gewertet);
  const gelobt = lobe(aufgenommen.gameState, kontext.gewertet, aufgenommen.frei);
  return bucheKabine(schreibeBriefe(gelobt, kontext), kontext.gewertet);
};
