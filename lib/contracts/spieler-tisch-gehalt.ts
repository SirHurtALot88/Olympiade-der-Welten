/**
 * DAS GEHALT AUS DEM GESPRAECH AM TISCH (31.12., docs/regeln/spieler-tisch.md „Gehalt aus dem Gespräch“). Chris: „ich finde man sollte
 * verhandeln und nicht direkt auf das ganze hoch gehen sondern normal in die verhandlungen rein gehen können!“
 *
 * Derselbe Tisch wie beim Verlaengern: Runden, Geduld und genannte Zahlen aus `spieler-tisch-kern.ts`. Seine Forderung ist der Wunsch aus
 * dem Brief (S91). Verhandelt wird nur das Gehalt; der Vertrag laeuft weiter.
 * Zusage bucht die Antwort „gehalt“ mit dem ausgehandelten Betrag, Aufstehen bucht die Antwort „nein“. Zurueck laesst alles offen.
 */
import { previewContractRenewalAction, type ContractActionPreview } from "@/lib/contracts/contract-renewal-service";
import { gespraechImFenster, SPIELER_TISCH, spielerTischRunde, verlangtFuer, type SpielerTischAntwort, type SpielerTischStand, type SpielerTischUrteil } from "@/lib/contracts/spieler-tisch-kern";
import { tischBringt } from "@/lib/contracts/spieler-tisch-bringt";
import { charakterVon, gruendeAus, standMarke, tischAnsicht, type TischAnsichtDaten } from "@/lib/contracts/spieler-tisch-ansicht";
import { aktuellesFenster, spielerTischAktiv, spielerTischSchluessel } from "@/lib/contracts/spieler-tisch-stand";
import { eroeffnungsSatz, inGeschlecht } from "@/lib/contracts/spieler-tisch-texte";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { ereignisEintraege, istOffen } from "@/lib/ereignisse/buch";
import { gehaltsAngebot } from "@/lib/ereignisse/katalog-beschwerde";
import { charakterVon as wesenVon } from "@/lib/morale/beschwerde-vergleich";
import type { PersistedSaveGame } from "@/lib/persistence/types";
import { pronomen } from "@/lib/text/pronomen";

const rund = (x: number) => Math.round(x * 100) / 100;
const PAKET = "gehalt";

export type GehaltsGrund = "regel_aus" | "gespraech_vorbei" | "gehalt_geaendert" | "kein_geld";

type Eingabe = { save: PersistedSaveGame; teamId: string; eintragId: string };

/** Der offene Brief mit seiner Gehaltsforderung. `alt` = heutiges Gehalt, `wunsch` = was er will. */
export function gehaltsGespraechVon(gameState: GameState, teamId: string, eintragId: string) {
  if (!spielerTischAktiv(gameState)) return { ok: false as const, grund: "regel_aus" as const };
  const eintrag = ereignisEintraege(gameState).find((e) => e.id === eintragId && e.teamId === teamId);
  const folge = eintrag?.optionen?.find((o) => o.id === "gehalt")?.folgen.find((f) => f.art === "gehalt");
  if (!eintrag || !istOffen(eintrag) || folge?.art !== "gehalt") return { ok: false as const, grund: "gespraech_vorbei" as const };
  const vertrag = gameState.rosters.find((r) => r.teamId === teamId && r.playerId === folge.spielerId);
  if (!vertrag || vertrag.salary !== folge.alt) return { ok: false as const, grund: "gehalt_geaendert" as const };
  // Zum Verhandeln reicht Geld fuer eine kleine Erhoehung; jedes Gebot wird einzeln geprueft.
  if (gehaltsAngebot(gameState, teamId, folge.alt, rund(Math.min(folge.neu, folge.alt + 0.5))) == null) return { ok: false as const, grund: "kein_geld" as const };
  return { ok: true as const, eintrag, vertrag, playerId: folge.spielerId, alt: folge.alt, wunsch: folge.neu };
}

const schluessel = (teamId: string, eintragId: string) => spielerTischSchluessel(teamId, `gespraech:${eintragId}`);

function standVon(gameState: GameState, teamId: string, eintragId: string): SpielerTischStand {
  // Ein Gespraech, ein Vorrat an Geduld: der Abschnitt ist hier egal, die Frist des Briefs begrenzt.
  return gespraechImFenster(gameState.seasonState.spielerTisch?.[schluessel(teamId, eintragId)], gameState.season.id, "herbst").stand;
}

function mitStand(gameState: GameState, teamId: string, eintragId: string, stand: SpielerTischStand): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, spielerTisch: { ...gameState.seasonState.spielerTisch, [schluessel(teamId, eintragId)]: stand } } };
}

function vorschauFuer(save: PersistedSaveGame, teamId: string, playerId: string, rest: number): ContractActionPreview {
  return previewContractRenewalAction({ ohneRueckschau: true, save, teamId, playerId, action: "renew", contractLength: Math.min(5, Math.max(2, rest + 1)) });
}

/**
 * WIE WEIT ER NACHGIBT. Zwei Grenzen, die tiefere gilt. Vorschlaege, ungemessen.
 * `luecke`: Anteil der Luecke zwischen heute und Wunsch, unter dem er nicht einschlaegt.
 * `normal`: was er bei einer normalen Verlaengerung verlangt, ist der Boden (sonst zahlte man hier mehr als bei einem neuen Vertrag);
 * darueber haelt er je nach Wesen noch diesen Anteil bis zum Wunsch fest. Eine echte Erhoehung (`mindestens` der Luecke) bleibt immer.
 */
export const GEHALTS_NACHGEBEN = {
  luecke: { soeldner: 0.9, normal: 0.75, treu: 0.6 },
  normal: { soeldner: 0.35, normal: 0.15, treu: 0 },
  mindestens: 0.2,
  /** Unter diesem Anteil des Wegs von heute bis zu seiner Schwelle ist ein Gebot frech. */
  frech: 0.5,
} as const;

/** Was er am Tisch bei einer normalen Verlaengerung verlangen wuerde; `null`, wenn dort nichts gerechnet werden kann. */
export function normaleForderungVon(save: PersistedSaveGame, teamId: string, playerId: string, rest: number): number | null {
  const tisch = tischAnsicht({ save, teamId, playerId });
  return (tisch.ok ? tisch.daten.verlangt : null) ?? vorschauFuer(save, teamId, playerId, rest).negotiationPreview?.expectedSalary ?? null;
}

/** Ab diesem Gehalt schlaegt er ein. */
export function gehaltsSchwelleFuer(player: Player, g: { alt: number; wunsch: number }, normal: number | null): number {
  const ch = wesenVon(player);
  const wesen = ch.soeldner ? "soeldner" : ch.ruhig ? "treu" : "normal";
  const luecke = g.wunsch - g.alt;
  const ausLuecke = g.alt + luecke * GEHALTS_NACHGEBEN.luecke[wesen];
  if (normal == null) return rund(ausLuecke);
  const boden = Math.max(normal, g.alt + luecke * GEHALTS_NACHGEBEN.mindestens);
  return rund(Math.min(ausLuecke, boden + Math.max(0, g.wunsch - boden) * GEHALTS_NACHGEBEN.normal[wesen]));
}

/** Sein Urteil ueber `gebot`. Er kommt mit jeder Runde bis zur Mitte entgegen, nie unter seine Schwelle. */
function urteilUeber(schwelle: number, g: { alt: number; wunsch: number }, verlangt: number, gebot: number): SpielerTischUrteil {
  const verdikt = gebot >= schwelle - 0.005 ? "accept" : gebot < g.alt + (schwelle - g.alt) * GEHALTS_NACHGEBEN.frech ? "reject_lowball" : "counter_money";
  return {
    forderung: g.wunsch,
    verdikt,
    gegenGehalt: rund(Math.max(schwelle, (gebot + verlangt) / 2)),
    neinSatz: null,
    zuWenig: false,
    mindestLaufzeit: null,
    // Unter eine echte Erhoehung geht er nicht.
    gehaltsBoden: rund(g.alt + 0.01),
  };
}

/** Der Anlass steht oben, aber nur, wenn die Gruende den Verglichenen nicht schon nennen. */
function mitAnlass(anlass: TischAnsichtDaten["gruende"], gruende: TischAnsichtDaten["gruende"], vergleich: string | undefined) {
  const genannt = vergleich != null && gruende.some((g) => g.satz.includes(vergleich));
  return [...(genannt ? [] : anlass), ...gruende].slice(0, 3);
}

/** Nach der Einigung ist sein Anlass erledigt: die Zeile mit dem Verglichenen weicht „geklaert“ (wie rechts im Gespraech). */
export function nachEinigung(daten: TischAnsichtDaten, gameState: GameState, eintragId: string): TischAnsichtDaten {
  const vergleichId = ereignisEintraege(gameState).find((e) => e.id === eintragId)?.beschwerde?.vergleichId;
  const name = gameState.players.find((p) => p.id === vergleichId)?.name;
  if (!name) return daten;
  const geklaert = { satz: inGeschlecht("Sein Gehalt ist geklärt.", daten.geschlecht), dafuer: true };
  return { ...daten, gruende: [geklaert, ...daten.gruende.filter((g) => !g.satz.includes(name))] };
}

export function gehaltsGespraechAnsicht(e: Eingabe): { ok: true; daten: TischAnsichtDaten } | { ok: false; grund: GehaltsGrund } {
  const g = gehaltsGespraechVon(e.save.gameState, e.teamId, e.eintragId);
  if (!g.ok) return g;
  const gameState = e.save.gameState;
  const stand = standVon(gameState, e.teamId, e.eintragId);
  const verlangt = verlangtFuer(stand, PAKET, g.wunsch, g.alt);
  const rest = g.vertrag.contractLength ?? 1;
  // Nur fuer die Gruende und den Marktwert rechts am Tisch.
  const vorschau = vorschauFuer(e.save, e.teamId, g.playerId, rest);
  const charakter = charakterVon(gameState, g.playerId);
  const geschlecht = pronomen(gameState.players.find((p) => p.id === g.playerId)).key;
  const vergleich = gameState.players.find((p) => p.id === g.eintrag.beschwerde?.vergleichId)?.name;
  const anlass = vergleich ? [{ satz: `${vergleich} ist schwächer und verdient mehr.`, dafuer: false }] : [];
  return {
    ok: true,
    daten: {
      marke: standMarke(stand),
      offen: stand.phase === "offen",
      grundZu: stand.phase === "offen" ? null : stand.phase === "einig" ? "schon_einig" : "gespraech_beendet",
      fenster: `Spieltag ${aktuellesFenster(gameState).spieltag}`,
      geduld: stand.geduld,
      geduldHoechstens: SPIELER_TISCH.geduld,
      schlussSatz: stand.satz ?? null,
      hoechstesGebot: stand.hoechstesGebot,
      verlauf: stand.verlauf.map((r) => ({ fenster: "", spieltag: r.spieltag, gehalt: r.gehalt, laufzeit: r.laufzeit, antwort: r.antwort, verlangt: r.verlangt })),
      ersterWunsch: g.wunsch,
      charakter: charakter.anzeige,
      geschlecht,
      eroeffnung: eroeffnungsSatz(charakter.typ, verlangt, null),
      gruende: mitAnlass(anlass, gruendeAus(vorschau).zeilen.map((z) => ({ ...z, satz: inGeschlecht(z.satz, geschlecht) })), vergleich),
      heute: g.alt,
      restSaisons: rest,
      marktwert: vorschau.abgang?.marktwert ?? null,
      kaderRang: null,
      bringt: tischBringt(gameState, e.teamId, g.playerId),
      paket: { laufzeit: rest, wahl: null, werbeklausel: 0, form: "balanced" },
      verlangt,
      laufzeiten: [],
      alternativen: { rolle: {}, form: {} },
      vertragsPunkte: null,
      wuensche: null,
      werbeklauselWaehlbar: null,
      gehaltFaktor: 1,
      abSpieltag: null,
      klubSperren: [],
      gehenLassen: null,
      poker: null,
    },
  };
}

export type GehaltsErgebnis =
  | { ok: true; antwort: SpielerTischAntwort; verlangt: number; vertrag: { gehalt: number; laufzeit: number } | null; gameState: GameState; gebucht: boolean }
  | { ok: false; grund: GehaltsGrund | "nicht_moeglich"; fehler?: string };

/** EINE RUNDE. Rein bis auf die Vorschau: gibt den neuen Spielstand zurueck, speichern tut der Aufrufer. Ohne Gebot: genau seine Forderung. */
export function gehaltsGespraechBieten(e: Eingabe & { gehalt?: number | null; spieltag?: number }): GehaltsErgebnis {
  const g = gehaltsGespraechVon(e.save.gameState, e.teamId, e.eintragId);
  if (!g.ok) return g;
  const gameState = e.save.gameState;
  const stand = standVon(gameState, e.teamId, e.eintragId);
  if (stand.phase !== "offen") return { ok: false, grund: "gespraech_vorbei" };
  const rest = g.vertrag.contractLength ?? 1;
  const verlangt = verlangtFuer(stand, PAKET, g.wunsch, g.alt);
  // Mehr als seinen Wunsch zahlt niemand: darueber gilt der Wunsch.
  const gehalt = rund(Math.min(g.wunsch, e.gehalt ?? verlangt));
  if (!(gehalt > 0)) return { ok: false, grund: "nicht_moeglich" };
  // Was der Klub nicht zahlen kann, kommt nicht auf den Tisch (kostet keine Geduld).
  if (gehalt > g.alt && gehaltsAngebot(gameState, e.teamId, g.alt, gehalt) == null) return { ok: false, grund: "kein_geld" };
  const runde = spielerTischRunde({
    stand,
    angebot: { gehalt, laufzeit: rest, rolle: null, paket: PAKET },
    urteil: urteilUeber(gehaltsSchwelleFuer(gameState.players.find((p) => p.id === g.playerId)!, g, normaleForderungVon(e.save, e.teamId, g.playerId, rest)), g, verlangt, gehalt),
    interessenten: [],
    spieltag: aktuellesFenster(gameState).spieltag,
  });
  let stehtJetzt = mitStand(gameState, e.teamId, e.eintragId, runde.stand);
  const gebucht = runde.antwort === "zusage" || runde.antwort === "nein";
  if (gebucht) {
    const ergebnis = beantworteEreignis(stehtJetzt, {
      eintragId: e.eintragId,
      optionId: runde.antwort === "zusage" ? "gehalt" : "nein",
      von: "mensch",
      saveId: e.save.saveId,
      ...(runde.antwort === "zusage" ? { verhandelt: gehalt } : { geplatzt: true }),
    });
    if (!ergebnis.ok) return { ok: false, grund: "nicht_moeglich", fehler: ergebnis.fehler };
    stehtJetzt = ergebnis.gameState;
  }
  return {
    ok: true,
    antwort: runde.antwort,
    verlangt: runde.verlangt,
    vertrag: runde.antwort === "zusage" ? { gehalt, laufzeit: rest } : null,
    gameState: stehtJetzt,
    gebucht,
  };
}
