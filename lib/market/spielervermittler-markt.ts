/**
 * SPIELERVERMITTLER IM FENSTER (Chris 19.12.: kein garantierter Verkauf, keine Geister-Transfers).
 *
 * Sobald ein Verkaufsfenster offen ist, sucht der Vermittler fuer jeden Auftrag (`seasonState.verkaufVormerkungen[].vermittler`) ein ECHTES
 * KI-Team (`vermittlerKaeufer`: Bedarf und Geld). Der Wechsel besteht aus zwei echten Buchungen: Verkauf des Spielers zum Preis P (Erloes
 * abzueglich Vertragsrest wie jeder Verkauf) und Kauf durch das Team zum selben Preis P (Kasse, Vorstand, Kaderplatz, Gehalt wie jeder Kauf).
 * Geht der Kauf nicht durch, wird der Verkauf zurueckgenommen (Stand von vorher) und das naechste Team versucht; findet sich keins, bleibt der
 * Spieler beim Verkaeufer, der Auftrag faellt weg und eine Zeile im Verlauf sagt es. Kein Pool, kein Systemkaeufer, nie ein Menschen-Team als Kaeufer.
 * Preis P = so hoch wie der Kaeufer zahlen will, hoechstens das obere Ende der Spanne, mindestens das untere (Spanne auf dem Marktwert DIESES Zeitpunkts).
 * AUSLAND (Chris 22.12.): bei Auftraegen von Menschen fragt der Vermittler auch die Auslandsklubs (`sucheAuslandsKaeufer`, dieselbe Suche wie
 * fuer die Transferliste); bei gleichem Preis gewinnt das Team aus unseren Ligen. KI-Auftraege bleiben in unseren Ligen.
 */
import { gesammeltSpeichern } from "@/lib/persistence/gesammelt-speichern";
import { kiNotAusland } from "@/lib/contracts/kader-ersatz";
import { istInSchuldenNot, schuldenLage } from "@/lib/ai/schulden-lage";
import { hatZugesagtenWechsel } from "@/lib/market/angebot-lesen";
import { kiKaufDeckel, kiMindestPreis } from "@/lib/market/ki-kaufpreis";
import { ZWEI_JA_KLUB_NEIN, ZWEI_JA_SPIELER_NEIN } from "@/lib/wechsel/zwei-ja-spielstand";
import { mindestGehaltImWechsel, mitWechselGehalt } from "@/lib/market/wechsel-gehalt";
import type { GameLogEntry, GameState } from "@/lib/data/olyDataTypes";
import { vermittlerKaeufer, type VermittlerUmfrage } from "@/lib/ai/kaeufer-gebot";
import { klubPlanVon } from "@/lib/ai/klub-plan-lesen";
import { hoechstensKaufpreis, vertragslosGrenze } from "@/lib/market/schnaeppchen-weiterverkauf";
import { legeVermittlerAngebote, verfalleUnhaltbareVermittlerAngebote, verkauftNurNachZusage, vermittlerKaeuferGrund } from "@/lib/market/vermittler-angebot";
import { isTransferSellPhaseOpen } from "@/lib/market/transfer-window-policy";
import { executeLocalTransfermarktBuy, executeLocalTransfermarktSell } from "@/lib/market/transfermarkt-local-service";
import { vermittlerAngebotFuer, vermittlerVerkaufswert } from "@/lib/market/spielervermittler";
import { AUSLAND_ANTEIL_MAX, AUSLAND_ANTEIL_MIN, AUSLAND_DA, AUSLAND_JE_FENSTER, AUSLAND_MAX_BIETER, bieterAuktion, UMFRAGE_BODEN, vermittlerVersuche, vorsichtFaktor } from "@/lib/market/vermittler-bieter";
import { kaderVollFuerKauf } from "@/lib/foundation/entwicklungsplaetze-kader";
import { getTeamPlayerMax } from "@/lib/foundation/roster-limits";
import { kaderMitZusagen } from "@/lib/market/kauf-zusage";
import { istVerletzt } from "@/lib/marketing/marketing-kontext";
import { abschnittVonSpieltag, verkaufsAbschnitt, verkaufsWurf, vermittlerFindet, vermittlerGebuehrAuf } from "@/lib/market/verkaufs-chance";
import { verkaufsWegeAktivFuer } from "@/lib/resolve/verkaufs-wege";
import { sucheAuslandsKaeufer, verkaufeUeberVermittlerInsAusland, verkaufsChancen } from "@/lib/schatten/auslands-angebote";
import type { VerkaufVormerkung } from "@/lib/market/verkauf-vormerkung";
import type { PersistenceService } from "@/lib/persistence/types";

/** VERKAUFSWEGE: Los eines Klubs unserer Ligen wird damit verkleinert (er ist dann oefter vorn). */
const LIGA_VORZUG = 0.3;

/** So viele Kaeufer versucht der Vermittler je Auftrag, bevor er aufgibt. */
export const VERMITTLER_MAX_KAEUFER_VERSUCHE = 4;

export type VermittlerAuftragErgebnis = {
  teamId: string;
  activePlayerId: string;
  ergebnis: "verkauft" | "kein_kaeufer" | "entfallen";
  kaeuferTeamId?: string;
  preis?: number;
  erloes?: number;
};

/** Ein Kaeufer des Vermittlers: ein Team aus unseren Ligen oder (mit `ausland`) ein Klub im Ausland, mit dem Preis in der Spanne. */
type VermittlerBieter = { teamId: string; preis: number; zb?: number; ausland?: string };

type AuftragMitAngebot = { v: VerkaufVormerkung; angebot: NonNullable<ReturnType<typeof vermittlerAngebotFuer>> };

const mitMindestPreis = (a: AuftragMitAngebot) => a.v.vermittler?.mindestPreis != null && a.v.vermittler.mindestPreis > 0;

/**
 * VERMITTLER_BIETER (27.12.): kein Wurf. Alle Klubs mit Bedarf und Geld (Ausland nur fuer Menschen) nennen ihre Grenze, `bieterAuktion`
 * bestimmt Preis und Sieger. Die Umfrage zaehlt, wer gar nicht will, wem das Geld fehlt und wer den Mindestpreis nicht zahlt.
 */
function bieterMitGrenzen(gameState: GameState, auftraege: readonly AuftragMitAngebot[], saveId: string | null, umfrage?: Map<string, VermittlerUmfrage>): Map<string, VermittlerBieter[]> {
  // KI_KAUFPREIS: bei KI-Auftraegen nie ueber dem Marktwert (der Deckel der Kaeufer liegt mindestens dort).
  const mindestVon = (a: AuftragMitAngebot) => (a.v.vermittler!.quelle === "mensch" ? a.v.vermittler!.mindestPreis! : kiMindestPreis(gameState, { teamId: a.v.teamId, playerId: a.v.playerId, mindestPreis: a.v.vermittler!.mindestPreis! }, a.angebot.mwFix));
  const boden = (a: AuftragMitAngebot) => Math.min(mindestVon(a), Math.round(vermittlerVerkaufswert(a.angebot) * UMFRAGE_BODEN * 100) / 100);
  // Wer auf der Seite „will ihn“ steht und aus der Kasse zahlen kann, wird auch angerufen: bis zu seinem Hoechstpreis, hoechstens seine Kasse.
  const wunschGrenze = (teamId: string, playerId: string) => {
    const wunsch = klubPlanVon(gameState, teamId)?.wuensche.find((w) => w.playerId === playerId);
    const team = gameState.teams.find((t) => t.teamId === teamId);
    return wunsch?.weg === "kasse" && team ? Math.min(wunsch.hoechstpreis, team.cash) : null;
  };
  const beiUns = vermittlerKaeufer(gameState, auftraege.map((a) => ({ playerId: a.v.playerId, preisMin: boden(a) })), saveId, umfrage, null, wunschGrenze);
  const versucheVon = (a: AuftragMitAngebot) => vermittlerVersuche(gameState, a.v.playerId);
  // Was ein einzelner Klub zahlt: 89 bis 99 % des Verkaufswerts, je Spieler fest.
  const sollVon = (a: AuftragMitAngebot) => (a.angebot.preisMin + (a.angebot.preisMax - a.angebot.preisMin) * verkaufsWurf(gameState, a.v.playerId, "preis")) * vorsichtFaktor(versucheVon(a));
  // Wer keinen Platz hat, koennte nach der Zusage nicht kaufen: er bietet nicht.
  const hatPlatz = (teamId: string, playerId: string) => {
    const team = gameState.teams.find((t) => t.teamId === teamId);
    if (!team) return false;
    const kader = gameState.rosters.filter((r) => r.teamId === teamId).length;
    // Beide Zaehlweisen des Kaufwegs (fuer das Fenster und sofort): sonst bietet ein Klub, dessen Kauf dann abgelehnt wird.
    const groesse = Math.max(kaderMitZusagen(gameState, teamId, kader, playerId, true), kaderMitZusagen(gameState, teamId, kader, playerId, false));
    return !kaderVollFuerKauf(gameState, teamId, playerId, groesse, getTeamPlayerMax(team, gameState.teamIdentities?.find((i) => i.teamId === teamId)));
  };
  const liga = new Map(
    auftraege.map((a) => {
      const faktor = vorsichtFaktor(versucheVon(a));
      const willig = beiUns.get(a.v.playerId) ?? [];
      // ZU_HABEN: auch die gezeigte Grenze kennt den Deckel fürs frische Schnäppchen (gebucht wird er ohnehin); frisch Vertragslose bringen höchstens den Marktwert.
      const hoechstens = vertragslosGrenze(gameState, { teamId: a.v.teamId, playerId: a.v.playerId }) ?? Infinity;
      // KI_KAUFPREIS: gibt ein KI-Klub ab, zahlt der Kaeufer hoechstens ein Vielfaches des Marktwerts; Auftraege von Menschen bleiben wie bisher.
      const deckel = (teamId: string) => (a.v.vermittler!.quelle === "mensch" ? Infinity : kiKaufDeckel(gameState, teamId, a.v.playerId, a.angebot.mwFix));
      const mitPlatz = willig.filter((k) => hatPlatz(k.teamId, a.v.playerId)).map((k) => ({ teamId: k.teamId, grenze: Math.min(hoechstens, deckel(k.teamId), hoechstensKaufpreis(gameState, a.v.teamId, a.v.playerId, k.zb * faktor)) }));
      return [a.v.playerId, { willig: willig.length, mitPlatz }] as const;
    }),
  );
  // Verschuldete KI (`kiNotAusland`): das Ausland ist die Reserve HINTER unseren Ligen, auch wenn dort jemand bietet (der Kauf kann noch scheitern).
  const kiNot = new Set(auftraege.filter(({ v }) => v.vermittler!.quelle !== "mensch" && kiNotAusland(gameState, v.teamId, v.playerId)).map(({ v }) => v.playerId));
  // NOTAUSGANG AUSLAND: fuer Menschen nur ohne zahlenden Klub unserer Ligen, nicht in jedem Fenster, hoechstens zwei je Verein und Fenster.
  const imAusland = new Map<string, number>();
  const zielAusland: Array<{ playerId: string; preisMin: number; preisMax: number; bieter: number }> = [];
  for (const a of auftraege) {
    const { v } = a;
    const mindest = mindestVon(a);
    if (!kiNot.has(v.playerId) && (v.vermittler!.quelle !== "mensch" || liga.get(v.playerId)!.mitPlatz.some((k) => k.grenze >= mindest))) continue;
    const schonDort = imAusland.get(v.teamId) ?? auslandVerkaeufeImFenster(gameState, v.teamId, auftraege.map((x) => x.v.playerId));
    imAusland.set(v.teamId, schonDort);
    if (schonDort >= AUSLAND_JE_FENSTER || verkaufsWurf(gameState, v.playerId, "ausland") >= AUSLAND_DA / Math.max(1, versucheVon(a))) continue;
    const anteil = AUSLAND_ANTEIL_MIN + (AUSLAND_ANTEIL_MAX - AUSLAND_ANTEIL_MIN) * verkaufsWurf(gameState, v.playerId, "ausland-preis");
    const hoechstens = Math.floor(vermittlerVerkaufswert(a.angebot) * anteil * vorsichtFaktor(versucheVon(a)) * 10) / 10;
    if (hoechstens < mindest) continue;
    imAusland.set(v.teamId, schonDort + 1);
    zielAusland.push({ playerId: v.playerId, preisMin: mindest, preisMax: hoechstens, bieter: verkaufsWurf(gameState, v.playerId, "ausland-zahl") < 0.5 ? 1 : AUSLAND_MAX_BIETER });
  }
  const ausland = sucheAuslandsKaeufer(gameState, zielAusland);
  return new Map(
    auftraege.map((a) => {
      const { v } = a;
      const mindest = mindestVon(a);
      const { willig, mitPlatz } = liga.get(v.playerId)!;
      const bieter = zielAusland.find((z) => z.playerId === v.playerId)?.bieter ?? 0;
      const dort: Array<{ teamId: string; grenze: number; ausland?: string }> = (ausland.get(v.playerId) ?? []).slice(0, bieter).map((k) => ({ teamId: k.klubId, grenze: k.preis, ausland: k.name }));
      const hier: typeof dort = mitPlatz;
      // NUR WER WIRKLICH KAUFEN KANN (30.12.): beim Menschen mit Zusage entscheidet das Probe-Anlegen zum Auktionspreis; wer scheitert, fällt raus
      // und die Auktion rechnet ohne ihn neu (der nächste rückt nach). Der Grund landet in der Umfrage.
      const pruefen = v.vermittler!.quelle === "mensch" && verkauftNurNachZusage(gameState);
      const raus = new Map<string, string>();
      let auktion: ReturnType<typeof bieterAuktion<(typeof dort)[number]>>;
      for (;;) {
        const h = hier.filter((k) => !raus.has(k.teamId));
        auktion = kiNot.has(v.playerId)
          ? [...bieterAuktion(h, mindest, sollVon(a)), ...bieterAuktion(dort, mindest, sollVon(a))]
          : bieterAuktion([...h, ...dort], mindest, sollVon(a));
        if (!pruefen) break;
        let neuRaus = false;
        for (const b of auktion) {
          if (b.ausland) continue;
          const grund = vermittlerKaeuferGrund(gameState, v.teamId, b.teamId, v.playerId, b.preis, b.grenze);
          if (grund) {
            raus.set(b.teamId, grund);
            neuRaus = true;
          }
        }
        if (!neuRaus) break;
      }
      const u = umfrage?.get(v.playerId);
      if (u) {
        u.zuTeuer = mitPlatz.filter((k) => k.grenze < mindest).length;
        const gruende = [...raus.values()];
        const zaehle = (...g: string[]) => gruende.filter((x) => g.includes(x)).length;
        u.kaderVoll = willig - mitPlatz.length + zaehle("kaeufer_kein_platz", "kader_voll");
        u.klubNein = zaehle(ZWEI_JA_KLUB_NEIN);
        u.spielerNein = zaehle(ZWEI_JA_SPIELER_NEIN);
        u.keinGeldFrei = zaehle("kaeufer_kein_geld", "budget_reicht_nicht", "vorstand_budget");
        u.sonstNein = gruende.length - zaehle("kaeufer_kein_platz", "kader_voll", ZWEI_JA_KLUB_NEIN, ZWEI_JA_SPIELER_NEIN, "kaeufer_kein_geld", "budget_reicht_nicht", "vorstand_budget");
      }
      return [v.playerId, auktion.map(({ teamId, preis, grenze, ausland: name }) => ({ teamId, preis, zb: Math.round(grenze * 100) / 100, ...(name ? { ausland: name } : {}) }))] as const;
    }),
  );
}

/** Spieler eines Vereins, die in diesem Fenster schon mit dem Vermittler ins Ausland gehen (Angebot offen, zugesagt oder vollzogen). */
function auslandVerkaeufeImFenster(gameState: GameState, teamId: string, ohne: readonly string[]): number {
  const fenster = verkaufsAbschnitt(gameState).nummer;
  const spieler = (gameState.seasonState.auslandsAngebotListe ?? [])
    .filter((a) => a.verkaufsweg?.art === "vermittler" && a.teamId === teamId && a.seasonId === gameState.season.id && !ohne.includes(a.playerId))
    .filter((a) => ["offen", "angenommen", "vollzogen"].includes(a.status) && abschnittVonSpieltag(gameState, a.erstelltSpieltag) === fenster)
    .map((a) => a.playerId);
  return new Set(spieler).size;
}

/** Alle Kaeufer je Spieler, teuerste zuerst; bei gleichem Preis unsere Teams vor dem Ausland. */
export function vermittlerBieter(
  gameState: GameState,
  auftraege: ReadonlyArray<{ v: VerkaufVormerkung; angebot: NonNullable<ReturnType<typeof vermittlerAngebotFuer>> }>,
  saveId: string | null,
  umfrage?: Map<string, VermittlerUmfrage>,
  /** VERKAUFSWEGE (sonst `null`): nur wessen Wurf unter der gezeigten Chance liegt, bekommt Angebote; Reihenfolge und Betrag streuen um die Schaetzung. */
  chancen: ReturnType<typeof verkaufsChancen> | null = null,
): Map<string, VermittlerBieter[]> {
  const mit = auftraege.filter(mitMindestPreis);
  if (mit.length > 0) {
    const ohne = auftraege.filter((a) => !mitMindestPreis(a));
    return new Map([...(ohne.length ? vermittlerBieter(gameState, ohne, saveId, umfrage, chancen) : []), ...bieterMitGrenzen(gameState, mit, saveId, umfrage)]);
  }
  const wege = chancen != null;
  const beiUns = vermittlerKaeufer(gameState, auftraege.map(({ v, angebot }) => ({ playerId: v.playerId, preisMin: angebot.preisMin })), saveId, umfrage);
  const ausland = sucheAuslandsKaeufer(
    gameState,
    auftraege.filter(({ v }) => v.vermittler?.quelle === "mensch").map(({ v, angebot }) => ({ playerId: v.playerId, preisMin: angebot.preisMin, preisMax: angebot.preisMax })),
  );
  return new Map(
    auftraege.map(({ v, angebot }) => {
      const liste: VermittlerBieter[] = [
        ...(beiUns.get(v.playerId) ?? []).filter((k) => !(istInSchuldenNot(gameState, k.teamId) && schuldenLage(gameState, k.teamId).zuHoch)).map((k) => ({ teamId: k.teamId, preis: Math.round(Math.min(angebot.preisMax, Math.max(angebot.preisMin, k.zb)) * 100) / 100, ...(wege ? { zb: Math.round(k.zb * 100) / 100 } : {}) })),
        ...(ausland.get(v.playerId) ?? []).map((k) => ({ teamId: k.klubId, preis: k.preis, ausland: k.name })),
      ];
      if (!chancen) return [v.playerId, liste.sort((a, b) => b.preis - a.preis)] as const;
      const chance = chancen.get(v.playerId);
      if (!chance || !vermittlerFindet(gameState, v.playerId, chance)) return [v.playerId, [] as VermittlerBieter[]] as const;
      const gestreut = liste.map((b) => {
        const faktor = angebot.faktorMin + (angebot.faktorMax - angebot.faktorMin) * verkaufsWurf(gameState, v.playerId, `preis:${b.teamId}`);
        const soll = Math.min(angebot.preisMax, Math.max(angebot.preisMin, (angebot.preisMax / angebot.faktorMax) * faktor));
        // Klubs unserer Ligen kommen oefter zuerst dran (mit ihnen laesst sich nachverhandeln).
        const los = verkaufsWurf(gameState, v.playerId, `reihe:${b.teamId}`) * ("ausland" in b ? 1 : LIGA_VORZUG);
        return { bieter: { ...b, preis: Math.round(Math.min(soll, Math.max(angebot.preisMin, b.zb ?? b.preis)) * 100) / 100 }, los };
      });
      return [v.playerId, gestreut.sort((a, b) => a.los - b.los).map((e) => e.bieter)] as const;
    }),
  );
}

export function fuehreVermittlerAuftraegeAus(input: {
  saveId: string;
  persistence: PersistenceService;
  /** Nur diese Kaderplaetze (Auftrag im offenen Fenster): fremde Auftraege bleiben bis zum Spieltagsabschluss liegen. */
  nur?: readonly string[];
}): VermittlerAuftragErgebnis[] {
  // Jeder Verkauf und Kauf schreibt sonst den ganzen Spielstand (bei 39 Auftraegen rund 2 Minuten); gesammelt wird einmal geschrieben.
  // Bricht die Runde ab, bleibt der Stand von vorher (kein Verkauf ohne Kaeufer); die Auftraege liegen noch und laufen beim naechsten Mal.
  return gesammeltSpeichern(input.saveId, () => vermittlerAuftraegeImStand(input), { beiAbbruch: "verwerfen" });
}

function vermittlerAuftraegeImStand(input: Parameters<typeof fuehreVermittlerAuftraegeAus>[0]): VermittlerAuftragErgebnis[] {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return [];
  // Wer schon zugesagt ist (angenommenes Angebot), wird nicht vermittelt; der Auftrag bleibt liegen, bis der Wechsel gebucht ist.
  let auftraege = (save.gameState.seasonState.verkaufVormerkungen ?? []).filter(
    (v) => v.vermittler && (!input.nur || input.nur.includes(v.activePlayerId)) && !hatZugesagtenWechsel(save.gameState, v.teamId, v.playerId),
  );
  // VERMITTLER_ANGEBOT (22.12.): wo der Mensch gefragt wird, verkauft das Fenster nichts von selbst; nur weggefallene Auftraege fallen weg.
  const gefragt = verkauftNurNachZusage(save.gameState);
  if (gefragt) {
    auftraege = auftraege.filter(
      (v) => v.vermittler?.quelle !== "mensch" || !save.gameState.rosters.some((r) => r.id === v.activePlayerId && r.teamId === v.teamId),
    );
  }
  if (auftraege.length === 0 || !isTransferSellPhaseOpen(save.gameState)) return [];

  // Wer ist noch im Kader, gesund und hat einen Marktwert? Der Rest faellt weg.
  const gueltig = auftraege
    .map((v) => ({ v, angebot: vermittlerAngebotFuer(save.gameState, v.activePlayerId) }))
    .filter(({ v, angebot }) => {
      const platz = save.gameState.rosters.find((r) => r.id === v.activePlayerId && r.teamId === v.teamId);
      return Boolean(platz && angebot && !istVerletzt(save.gameState, v.playerId, v.teamId));
    });
  const chancen = verkaufsWegeAktivFuer(save.gameState) ? verkaufsChancen(save.gameState, gueltig.map(({ v }) => v.playerId)) : null;
  const kaeufer = vermittlerBieter(save.gameState, gueltig.map(({ v, angebot }) => ({ v, angebot: angebot! })), input.saveId, undefined, chancen);

  const ergebnisse: VermittlerAuftragErgebnis[] = [];
  const logs: GameLogEntry[] = [];
  const namen = (stand: NonNullable<ReturnType<PersistenceService["getSaveById"]>>["gameState"], playerId: string, teamId: string) => ({
    spieler: stand.players.find((p) => p.id === playerId)?.name ?? "Spieler",
    team: stand.teams.find((t) => t.teamId === teamId)?.name ?? teamId,
  });
  const logZeile = (id: string, message: string): GameLogEntry => ({ id: `vermittler-log-${id}-${Date.now()}-${logs.length}`, type: "transfer" as const, message, createdAt: new Date().toISOString() });

  for (const v of auftraege) {
    const eintrag = gueltig.find((g) => g.v === v);
    const frisch = input.persistence.getSaveById(input.saveId);
    if (!frisch) break;
    const n = namen(frisch.gameState, v.playerId, v.teamId);
    if (!eintrag) {
      ergebnisse.push({ teamId: v.teamId, activePlayerId: v.activePlayerId, ergebnis: "entfallen" });
      logs.push(logZeile(v.id, `Vermittler: ${n.spieler} ist nicht mehr zu vermitteln (nicht mehr im Kader oder verletzt). Der Auftrag entfällt.`));
      continue;
    }
    const angebot = eintrag.angebot!;
    const alle = kaeufer.get(v.playerId) ?? [];
    const liste = alle.slice(0, VERMITTLER_MAX_KAEUFER_VERSUCHE);
    // Ein KI-Auftrag behaelt seine Auslands-Reserve auch hinter vielen Klubs unserer Ligen.
    const reserve = v.vermittler!.quelle === "ki" ? alle.find((b) => b.ausland && !liste.includes(b)) : undefined;
    if (reserve) liste.push(reserve);
    let erledigt: VermittlerAuftragErgebnis | null = null;
    for (const bieter of liste) {
      const vorher = input.persistence.getSaveById(input.saveId);
      if (!vorher) break;
      const snapshot = vorher.gameState;
      const preis = bieter.preis;
      if (bieter.ausland) {
        const dort = verkaufeUeberVermittlerInsAusland({ saveId: input.saveId, persistence: input.persistence, teamId: v.teamId, activePlayerId: v.activePlayerId, klubId: bieter.teamId, preis });
        if (!dort) continue;
        erledigt = { teamId: v.teamId, activePlayerId: v.activePlayerId, ergebnis: "verkauft", kaeuferTeamId: bieter.teamId, preis, erloes: dort.erloes };
        break;
      }
      const schluessel = `vermittler:${v.id}:${snapshot.season.id}:${snapshot.season.currentMatchday}:${bieter.teamId}`;
      const verkauf = executeLocalTransfermarktSell({
        saveId: input.saveId,
        seasonId: snapshot.season.id,
        teamId: v.teamId,
        activePlayerId: v.activePlayerId,
        transferSource: "verkauf_vormerkung",
        vermittlerPreis: preis,
        ...(verkaufsWegeAktivFuer(snapshot) ? { vermittlerGebuehr: vermittlerGebuehrAuf(preis) } : {}),
        idempotencyKey: `${schluessel}:verkauf`,
      });
      if (!verkauf.activePlayerRemoved) continue; // nichts geaendert, naechster Kaeufer (gleicher Verkauf scheitert aber meist wieder)
      const kauf = executeLocalTransfermarktBuy(mitWechselGehalt({
        saveId: input.saveId,
        seasonId: snapshot.season.id,
        teamId: bieter.teamId,
        playerId: v.playerId,
        transferSource: "spielervermittler",
        purchasePriceOverride: preis,
        purchasePriceOverrideReason: "spielervermittler",
        klubAbloese: true,
        bypassSoldThisSeasonCooldown: true,
        idempotencyKey: `${schluessel}:kauf`,
      }, mindestGehaltImWechsel(snapshot, snapshot.rosters.find((r) => r.id === v.activePlayerId))));
      if (!kauf.activePlayerCreated) {
        // Der Kaeufer kann doch nicht (Kasse, Vorstand, Kaderplatz): der Verkauf wird zurueckgenommen, kein Geisterwechsel.
        // `restoresPreviousState`: absichtlich aelterer Stand; ohne die Flagge weist ihn der Koop-Schreibschutz ab und nur der Verkauf bliebe.
        input.persistence.saveSingleplayerState(input.saveId, snapshot, { status: vorher.status, restoresPreviousState: true });
        continue;
      }
      erledigt = { teamId: v.teamId, activePlayerId: v.activePlayerId, ergebnis: "verkauft", kaeuferTeamId: bieter.teamId, preis, erloes: verkauf.netProceeds ?? undefined };
      break;
    }
    const nach = input.persistence.getSaveById(input.saveId);
    if (erledigt && nach) {
      ergebnisse.push(erledigt);
      const kn = namen(nach.gameState, v.playerId, erledigt.kaeuferTeamId!);
      const ziel = liste.find((b) => b.teamId === erledigt!.kaeuferTeamId)?.ausland ?? kn.team;
      logs.push(logZeile(v.id, `Vermittler: ${n.spieler} wechselt von ${n.team} zu ${ziel} für ${erledigt.preis!.toFixed(1)} C${erledigt.erloes != null ? ` (Erlös ${erledigt.erloes.toFixed(1)} C)` : ""}.`));
    } else {
      ergebnisse.push({ teamId: v.teamId, activePlayerId: v.activePlayerId, ergebnis: "kein_kaeufer" });
      const zu = v.vermittler?.mindestPreis ? `für mindestens ${v.vermittler.mindestPreis.toFixed(1)} C` : `zu ${angebot.preisMin.toFixed(1)} bis ${angebot.preisMax.toFixed(1)} C`;
      logs.push(logZeile(v.id, `Vermittler: Kein Team nimmt ${n.spieler} ${zu} (Bedarf und Geld fehlen). Er bleibt bei ${n.team}.`));
    }
  }

  // Alle bearbeiteten Auftraege raus, je Ergebnis eine Zeile im Verlauf.
  const stand = input.persistence.getSaveById(input.saveId);
  if (!stand) return ergebnisse;
  const weg = new Set(auftraege.map((v) => v.id));
  input.persistence.saveSingleplayerState(
    input.saveId,
    {
      ...stand.gameState,
      logs: [...stand.gameState.logs, ...logs],
      seasonState: {
        ...stand.gameState.seasonState,
        verkaufVormerkungen: (stand.gameState.seasonState.verkaufVormerkungen ?? []).filter((v) => !weg.has(v.id)),
      },
    },
    { status: stand.status },
  );
  return ergebnisse;
}

/** So viele Angebote zeigt der Vermittler je Auftrag (die besten). */
export const VERMITTLER_MAX_ANGEBOTE = 3;

/**
 * ANGEBOTE HOLEN, WANN IMMER (Chris 19.12. 23:17): wer den Vermittler beauftragt, bekommt die Angebote nicht erst im Fenster, sondern innerhalb eines
 * Spieltags: direkt beim Beauftragen (Route) und danach bei jedem Spieltagsabschluss neu. Rein (schreibt nichts). Jeder Auftrag bekommt
 * `angebote` (echte KI-Teams mit Bedarf und Geld, beste zuerst, Preis in der Spanne von heute) und `geprueftAm`. Ausgefuehrt wird weiter erst im
 * Fenster (kein Sofortverkauf, Regel 18.12.); dort wird mit dem dann besten Kaeufer neu geprueft. Ohne Auftrag dieselbe Referenz.
 */
export function sucheVermittlerAngebote(gameState: GameState, saveId: string | null = null): GameState {
  const liste = gameState.seasonState.verkaufVormerkungen ?? [];
  if (!liste.some((v) => v.vermittler)) return gameState;
  const gueltig = liste
    .filter((v) => v.vermittler)
    .map((v) => ({ v, angebot: vermittlerAngebotFuer(gameState, v.activePlayerId) }))
    .filter(({ v, angebot }) => Boolean(angebot) && !istVerletzt(gameState, v.playerId, v.teamId));
  const umfrage = new Map<string, VermittlerUmfrage>();
  const chancen = verkaufsWegeAktivFuer(gameState) ? verkaufsChancen(gameState, gueltig.map(({ v }) => v.playerId)) : null;
  const kaeufer = vermittlerBieter(gameState, gueltig.map(({ v, angebot }) => ({ v, angebot: angebot! })), saveId, umfrage, chancen);
  const stand = gameState.matchdayState.matchdayId ?? null;
  const neu = liste.map((v) => {
    const treffer = gueltig.find((g) => g.v === v);
    if (!v.vermittler || !treffer) return v;
    const angebote = (kaeufer.get(v.playerId) ?? []).slice(0, VERMITTLER_MAX_ANGEBOTE);
    return { ...v, vermittler: { ...v.vermittler, mwFix: treffer.angebot!.mwFix, preisMin: treffer.angebot!.preisMin, preisMax: treffer.angebot!.preisMax, angebote, geprueftAm: stand, umfrage: umfrage.get(v.playerId) ?? null, chance: chancen?.get(v.playerId)?.vermittler ?? null } };
  });
  return { ...gameState, seasonState: { ...gameState.seasonState, verkaufVormerkungen: neu } };
}

/** Ein Angebot ist unhaltbar geworden: es verfällt und der Vermittler sucht sofort den nächsten Käufer. Ohne Fall dieselbe Referenz (rein). */
export function erneuereVermittlerAngebote(gameState: GameState, saveId: string | null = null): GameState {
  const ohne = verfalleUnhaltbareVermittlerAngebote(gameState);
  return ohne === gameState ? gameState : legeVermittlerAngebote(sucheVermittlerAngebote(ohne, saveId));
}

/** Spieltagsabschluss-Hook: Angebote aller Auftraege auffrischen und speichern. Ohne Auftrag ein No-Op ohne Schreiben. */
export function fuehreVermittlerSucheAus(input: { saveId: string; persistence: PersistenceService }): boolean {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return false;
  const nachher = legeVermittlerAngebote(sucheVermittlerAngebote(verfalleUnhaltbareVermittlerAngebote(save.gameState), input.saveId));
  if (nachher === save.gameState) return false;
  input.persistence.saveSingleplayerState(input.saveId, nachher, { status: save.status });
  return true;
}
