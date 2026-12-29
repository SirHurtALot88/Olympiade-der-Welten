/**
 * KI-KLUBS LASSEN NICHT LOCKER (27.12., Paket K3 bzw. M14, Stempel `kiBeobachter`, Doku `docs/regeln/ki-beobachter.md`).
 *
 * Chris, 27.12.: „Pirate Crew legt nach, weil ich Along abgelehnt habe. Das ist zum Beispiel gut, weil das so eine Dynamik zeigt, dass sie ihn wirklich
 * haben wollen, selbst wenn ich das erste Angebot ablehne und nicht [...] dann kommt nie wieder was.“
 *
 * Nach einer Absage entscheidet der Klub EINMAL, beim nächsten Schritt (Spieltagsabschluss oder Kalenderwoche):
 *   mehr_geld   neues, höheres Angebot
 *   tausch      Geld plus ein eigener Spieler (nur an Menschen; KI-Klubs tauschen untereinander nicht)
 *   spaeter     er kommt im nächsten Abschnitt der Saison wieder
 *   aufgegeben  er sagt ab, wünscht sich den Spieler nicht mehr und bietet für den nächsten
 * Wie hartnäckig er ist, hängt an Bedarf (Klub-Plan), Geld und Manager. Gewürfelt wird fest je Spielstand, Klub, Spieler und Versuch.
 *
 * KEINE GELDSCHLEIFE: seine Obergrenze steht mit der ersten Absage fest; wiederholtes Ablehnen schraubt sie nicht hoch. Alle Zahlen sind ungemessene Startwerte.
 */
import { ausstiegGilt } from "@/lib/market/spieler-klauseln";
import { hoechstensKaufpreis } from "@/lib/market/schnaeppchen-weiterverkauf";
import { bucheMoral } from "@/lib/ereignisse/anwenden";
import { umworbenReaktion } from "@/lib/market/umworben-reaktion";
import { aktualisiereKaeuferGebote, kaeuferGebotAktiv } from "@/lib/ai/kaeufer-gebot";
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import { klubPlanVon } from "@/lib/ai/klub-plan-lesen";
import { aktualisiereKlubPlaene } from "@/lib/ai/klub-plan";
import { managerCharakterFuer, type ManagerCharakter } from "@/lib/ai/manager-charakter";
import type { AngebotVorgangRecord, GameState, KiNachfass } from "@/lib/data/olyDataTypes";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { klubWert } from "@/lib/klub/klub-beziehung";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { angebotVorgangAktiv, fuehreAngeboteAus, kiAntwortetFuer, kiKaeuferAktiv, kiKaeuferBudget, legeAngebotAn, type AngebotAnlegenGrund } from "@/lib/market/angebot-vorgang";
import { kaderAmWechselAktiv } from "@/lib/market/erwarteter-kader";
import { platzFuerNeuesGebot } from "@/lib/market/kauf-zusage";
import { tauschKandidatenFuer, tauschWertFuer, wechselWilleFuer, type Lage, type WechselWille } from "@/lib/market/angebots-tisch-zug";
import { TISCH } from "@/lib/market/angebots-tisch";
import { abRaster, kiZahlweise, verkaeuferSicht } from "@/lib/market/ki-kaeufer";
import { legeKiAngebote } from "@/lib/market/ki-kaeufer-ablauf";
import { ABSAGE_EIGENER_AUSSTIEG, ABSAGE_NICHT_ZU_HABEN, merkeAbsagen, saisonAbschnitt } from "@/lib/market/ki-nachfassen-merken";
import { sichtFuerSpieler } from "@/lib/market/ausland-direktkauf";
import { verhandlungsStandFuer } from "@/lib/market/angebot-verhandlung";
import type { PersistenceService } from "@/lib/persistence/types";
import { seededFormJitter } from "@/lib/lineups/legacy-lineup-modifiers";
import { kiBeobachterAktivFuer } from "@/lib/resolve/ki-beobachter";

export const NACHFASSEN = {
  /** Wie sehr er ihn will (0 bis 1): Grundwert plus Gründe. */
  grund: 0.3,
  wunsch: 0.2,
  /** Ganz oben auf der Liste (erste zwei Plätze). */
  wunschOben: 0.15,
  stern: 0.15,
  schwaeche: 0.1,
  charakter: { draufgaenger: 0.2, hitzkopf: 0.15, taktiker: 0.05, ruhig: -0.1 } satisfies Record<ManagerCharakter, number>,
  /** Ein Hitzkopf, der den Verkäufer nicht leiden kann, will es erst recht wissen. */
  hitzkopfGegenRivalen: 0.15,
  sparer: -0.2,
  /** Jeder frühere Versuch dämpft (weiche Bremse, kein Deckel). */
  jeVersuch: 0.2,
  /** Aufschlag auf das letzte Gebot, gestreut, damit niemand die nächste Zahl vorhersagen kann. */
  schritt: { draufgaenger: 0.15, hitzkopf: 0.14, taktiker: 0.08, ruhig: 0.1 } satisfies Record<ManagerCharakter, number>,
  schrittStreuung: 0.04,
  mindestSchritt: 0.04,
  /** So weit über seine bisherige Zahlungsbereitschaft geht er, wenn er ihn unbedingt will (mal Wille). */
  luft: { draufgaenger: 0.25, hitzkopf: 0.2, taktiker: 0.1, ruhig: 0.08 } satisfies Record<ManagerCharakter, number>,
  maxVielfachesMw: 2.2,
  /** Neigung, lieber einen eigenen Spieler mitzugeben. */
  tausch: { draufgaenger: 0.2, hitzkopf: 0.2, taktiker: 0.45, ruhig: 0.25 } satisfies Record<ManagerCharakter, number>,
  /** Tauschspieler nur, wenn der Klub ihn halbwegs gern hergibt. */
  tauschChanceMin: 50,
  /** Höchstens so viele neue Angebote je menschlichem Verkäufer und Schritt. */
  maxAnMensch: 2,
} as const;

const r2 = (wert: number) => Math.round(wert * 100) / 100;

function wurf(schluessel: string): number {
  return (seededFormJitter(`ki-nachfassen|${schluessel}`, 1) + 1) / 2;
}

export type NachfassWille = { wille: number; charakter: ManagerCharakter; hoechstpreisPlan: number };

/** Wie sehr will dieser Klub den Spieler? Bedarf aus seinem Plan, sein Manager, und wie oft er es schon versucht hat. */
export function nachfassWille(gameState: GameState, eintrag: Pick<KiNachfass, "kaeuferTeamId" | "verkaeuferTeamId" | "playerId">, versuche: number): NachfassWille {
  const charakter = managerCharakterFuer(gameState, eintrag.kaeuferTeamId);
  const plan = klubPlanVon(gameState, eintrag.kaeuferTeamId);
  const platz = plan?.wuensche.findIndex((w) => w.playerId === eintrag.playerId) ?? -1;
  const wunsch = platz >= 0 ? plan!.wuensche[platz]! : null;
  let wille = NACHFASSEN.grund + NACHFASSEN.charakter[charakter] - versuche * NACHFASSEN.jeVersuch;
  if (wunsch) {
    wille += NACHFASSEN.wunsch;
    if (platz < 2) wille += NACHFASSEN.wunschOben;
    if (wunsch.star) wille += NACHFASSEN.stern;
    if (wunsch.disciplineId && plan!.schwaechen.some((s) => s.disciplineId === wunsch.disciplineId)) wille += NACHFASSEN.schwaeche;
  }
  if (charakter === "hitzkopf" && klubWert(gameState, eintrag.kaeuferTeamId, eintrag.verkaeuferTeamId) <= -2) wille += NACHFASSEN.hitzkopfGegenRivalen;
  if (getTeamGeneralManager(gameState, eintrag.kaeuferTeamId)?.profile?.archetype === "bargain_hunter") wille += NACHFASSEN.sparer;
  return { wille: Math.max(0.05, Math.min(0.95, wille)), charakter, hoechstpreisPlan: wunsch?.hoechstpreis ?? 0 };
}

/** Seine Obergrenze für diesen Spieler; steht mit der ersten Absage fest. */
export function nachfassGrenze(eingabe: { zahlung: number; hoechstpreisPlan: number; wille: number; charakter: ManagerCharakter; marktwert: number; gebot: number }): number {
  const basis = Math.max(eingabe.zahlung, eingabe.hoechstpreisPlan);
  const roh = basis * (1 + NACHFASSEN.luft[eingabe.charakter] * eingabe.wille);
  const gedeckt = eingabe.marktwert > 0 ? Math.min(roh, NACHFASSEN.maxVielfachesMw * eingabe.marktwert) : roh;
  return r2(Math.max(gedeckt, eingabe.gebot));
}

export type NachfassTausch = { playerId: string; wert: number };

export type NachfassPlan =
  | { art: "mehr_geld"; betrag: number }
  | { art: "tausch"; betrag: number; tausch: NachfassTausch }
  | { art: "spaeter" }
  | { art: "aufgegeben" };

/** Die Entscheidung, rein (Würfe kommen von außen). `kasseFrei` = was er heute bar ausgeben darf, `tausch` = der Spieler, den er mitgeben könnte. */
export function nachfassPlan(eingabe: {
  wille: number;
  charakter: ManagerCharakter;
  gebot: number;
  grenze: number;
  /** Nur „später oder gar nicht“: er ist selbst ausgestiegen oder gesperrt. */
  nurSpaeter: boolean;
  /** Schon einmal vertagt: jetzt oder nie. */
  schonVertagt: boolean;
  kasseFrei: number;
  tausch: NachfassTausch | null;
  wuerfe: { will: number; warten: number; schritt: number; tausch: number };
}): NachfassPlan {
  const geduldig = eingabe.charakter === "taktiker" || eingabe.charakter === "ruhig";
  const vertagen = (): NachfassPlan => (eingabe.schonVertagt ? { art: "aufgegeben" } : { art: "spaeter" });
  if (eingabe.wuerfe.will >= eingabe.wille) return geduldig && eingabe.wuerfe.warten < eingabe.wille ? vertagen() : { art: "aufgegeben" };
  if (eingabe.nurSpaeter) return vertagen();
  const schritt = NACHFASSEN.schritt[eingabe.charakter] + (eingabe.wuerfe.schritt - 0.5) * 2 * NACHFASSEN.schrittStreuung;
  const betrag = abRaster(Math.min(eingabe.grenze, Math.max(eingabe.gebot * (1 + schritt), eingabe.gebot + 0.5)));
  // Ist er an seiner Grenze, ist mehr Geld keine Antwort mehr.
  if (betrag < eingabe.gebot * (1 + NACHFASSEN.mindestSchritt) - 1e-9) return { art: "aufgegeben" };
  const t = eingabe.tausch;
  if (t) {
    const bar = betrag - t.wert;
    if (bar >= 0.5 && bar <= eingabe.kasseFrei + 1e-9 && (betrag > eingabe.kasseFrei || eingabe.wuerfe.tausch < NACHFASSEN.tausch[eingabe.charakter])) {
      return { art: "tausch", betrag, tausch: t };
    }
  }
  return { art: "mehr_geld", betrag };
}

/** Ein eigener Spieler, den der Klub dem Menschen mitgeben würde: er gibt ihn halbwegs gern her, der Spieler will dorthin, und er ist billiger als das Angebot. */
function tauschSpielerFuer(gameState: GameState, eintrag: KiNachfass, betrag: number, will: WechselWille, schluessel: string): NachfassTausch | null {
  const lage: Lage = {
    richtung: "verkauf",
    playerId: eintrag.playerId,
    meinTeamId: eintrag.verkaeuferTeamId,
    gegenueberTeamId: eintrag.kaeuferTeamId,
    kaeuferTeamId: eintrag.kaeuferTeamId,
    verkaeuferTeamId: eintrag.verkaeuferTeamId,
    angebot: null,
  };
  const kandidaten = tauschKandidatenFuer(gameState, lage)
    .filter((k) => !k.gesperrt && k.chance >= NACHFASSEN.tauschChanceMin)
    .map((k) => ({ playerId: k.playerId, wert: tauschWertFuer(gameState, lage, k.playerId) }))
    .filter((k) => k.wert <= betrag - 0.5)
    .sort((a, b) => b.wert - a.wert);
  // Nicht immer derselbe: ab einer gewürfelten Stelle unter den drei wertvollsten den ersten nehmen, der will.
  const start = Math.floor(wurf(`${schluessel}|wen`) * Math.min(3, kandidaten.length));
  return kandidaten.slice(start, start + 3).find((k) => !will(eintrag.verkaeuferTeamId, k.playerId, k.wert)) ?? null;
}

/** Gründe von `legeAngebotAn`, bei denen ein späterer Versuch noch Sinn hat. */
const SPAETER_GRUENDE: ReadonlySet<AngebotAnlegenGrund> = new Set<AngebotAnlegenGrund>(["budget_reicht_nicht", "vorstand_budget", "verhandlung_gesperrt", "zu_viele_offene", "kein_fenster"]);

function ersetzeEintrag(gameState: GameState, neu: KiNachfass): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, kiNachfassen: (gameState.seasonState.kiNachfassen ?? []).map((e) => (e.id === neu.id ? neu : e)) } };
}

/** Legt das neue Angebot an; beim Tausch steht der Spieler mit seinem Wert im Vorgang (derselbe Weg wie am Verhandlungstisch). */
function legeNachfassAn(
  gameState: GameState,
  eintrag: KiNachfass,
  plan: Extract<NachfassPlan, { betrag: number }>,
  grenze: number,
  kasseFrei: number,
  jahresRahmen: number,
): { ok: true; gameState: GameState; angebotId: string } | { ok: false; grund: AngebotAnlegenGrund | "keine_kasse" } {
  // Der GANZE Preis (bar plus Spieler) bleibt unter dem Kaufpreis eines frischen Schnäppchens und unter einer gültigen Ausstiegsklausel;
  // sonst wäre der Tauschspieler eine Geldmaschine bzw. der Klub zahlte mehr, als die Klausel verlangt.
  const roster = sichtFuerSpieler(gameState, eintrag.playerId).rosters.find((r) => r.playerId === eintrag.playerId);
  const klausel = roster?.ausstiegsKlausel && ausstiegGilt(gameState, roster) ? roster.ausstiegsKlausel.betrag : Number.POSITIVE_INFINITY;
  const deckel = Math.min(klausel, hoechstensKaufpreis(gameState, eintrag.verkaeuferTeamId, eintrag.playerId, plan.betrag));
  const paket: typeof plan = deckel < plan.betrag - 1e-9 ? { art: "mehr_geld", betrag: deckel } : plan;
  // Ein „Nachlegen“ mit nicht mehr als beim letzten Mal ist keines.
  if (paket.betrag <= eintrag.gebot + 1e-9) return { ok: false, grund: "betrag_ungueltig" };
  const tauschWert = paket.art === "tausch" ? paket.tausch.wert : 0;
  const zahlweise = kiZahlweise(gameState, {
    wert: r2(paket.betrag - tauschWert),
    zb: r2(paket.betrag - tauschWert),
    kasseFrei,
    jahresRahmen,
    sicht: verkaeuferSicht(gameState, eintrag.verkaeuferTeamId),
  });
  if (!zahlweise) return { ok: false, grund: "keine_kasse" };
  // HANDSCHLAG: nachgelegt wird nur, wenn neben dem schon Zugesagten noch Platz ist (beim Tausch bleibt der Kader gleich groß).
  if (paket.art !== "tausch" && kaderAmWechselAktiv(gameState) && !platzFuerNeuesGebot(gameState, eintrag.kaeuferTeamId, eintrag.playerId)) return { ok: false, grund: "zu_viele_offene" };
  const angelegt = legeAngebotAn(gameState, {
    kaeuferTeamId: eintrag.kaeuferTeamId,
    playerId: eintrag.playerId,
    betrag: zahlweise.betrag,
    sofort: zahlweise.raten > 0 ? zahlweise.sofort : null,
    raten: zahlweise.raten > 0 ? zahlweise.raten : null,
    anbieterart: "ki",
    kiZahlung: grenze,
  });
  if (!angelegt.ok) return { ok: false, grund: angelegt.grund };
  let angebot: AngebotVorgangRecord = { ...angelegt.angebot, nachfass: { vorher: eintrag.gebot } };
  if (paket.art === "tausch") {
    const betrag = r2(angebot.betrag + tauschWert);
    angebot = {
      ...angebot,
      betrag,
      ...(angebot.sofort != null ? { sofort: r2(angebot.sofort + tauschWert) } : {}),
      tauschAbgangPlayerId: paket.tausch.playerId,
      // Der Tisch beginnt mit diesem Paket; der Wert des Spielers ist der gebuchte.
      tisch: {
        richtung: "verkauf",
        punkte: TISCH.punkte,
        runde: 1,
        ihr: betrag,
        start: betrag,
        letzterWert: null,
        letztes: false,
        fragen: 0,
        gefragtRunde: 0,
        weiss: [],
        druck: false,
        druckPlus: 0,
        nein: [],
        ja: [paket.tausch.playerId],
        zuschussAnteil: 0,
        tauschWert,
        log: [{ runde: 0, mein: null, ihr: betrag }],
        spruch: "Wir legen nach, und einen Spieler obendrauf. Was sagt ihr?",
        ausgang: null,
      },
    };
  }
  const liste = (angelegt.gameState.seasonState.angebote ?? []).map((e) => (e.id === angebot.id ? angebot : e));
  return { ok: true, gameState: { ...angelegt.gameState, seasonState: { ...angelegt.gameState.seasonState, angebote: liste } }, angebotId: angebot.id };
}

export type NachfassErgebnis = { gameState: GameState; neueAngebote: number; aufgegeben: string[]; anMensch: ReadonlyMap<string, number> };

/**
 * Ein Schritt: alle offenen Absagen entscheiden und fällige „später“ einlösen. Rein bis auf `will` (Wechselwille des Tauschspielers).
 * `aufgegeben` = Klubs, die sich jetzt anderswo umsehen.
 */
export function kiNachfassRunde(gameState: GameState, opt: { saveId: string; will?: WechselWille }): NachfassErgebnis {
  const leer = { gameState, neueAngebote: 0, aufgegeben: [] as string[], anMensch: new Map<string, number>() };
  if (!kiBeobachterAktivFuer(gameState) || !angebotVorgangAktiv(gameState) || !kiKaeuferAktiv(gameState)) return leer;
  let stand = merkeAbsagen(gameState);
  const abschnitt = saisonAbschnitt(stand);
  const faellig = (stand.seasonState.kiNachfassen ?? []).filter((e) => e.art === "offen" || (e.art === "spaeter" && !e.erledigt && e.abschnitt !== abschnitt));
  if (faellig.length === 0) return { ...leer, gameState: stand };
  const will = opt.will ?? wechselWilleFuer(stand, opt.saveId);
  const anMensch = new Map<string, number>();
  const aufgegeben = new Set<string>();
  let neueAngebote = 0;

  for (const eintrag of faellig) {
    const vertagt = eintrag.art === "spaeter";
    const setze = (aenderung: Partial<KiNachfass>) => {
      stand = ersetzeEintrag(stand, { ...eintrag, ...aenderung });
    };
    const gibAuf = (aenderung: Partial<KiNachfass> = {}) => {
      setze({ ...aenderung, art: "aufgegeben", seasonId: stand.season.id, historie: (stand.transferHistory ?? []).length });
      aufgegeben.add(eintrag.kaeuferTeamId);
    };
    if (!istKiTeam(stand, eintrag.kaeuferTeamId)) continue;
    const roster = sichtFuerSpieler(stand, eintrag.playerId).rosters.find((r) => r.playerId === eintrag.playerId);
    const spieler = stand.players.find((p) => p.id === eintrag.playerId);
    // Er ist weg (anderswo gewechselt, ablösefrei): dann ist die Sache erledigt, ohne Meldung.
    if (!spieler || !roster || roster.teamId !== eintrag.verkaeuferTeamId) {
      setze({ art: "erledigt", erledigt: true });
      continue;
    }
    const mensch = !kiAntwortetFuer(stand, eintrag.verkaeuferTeamId);
    if (mensch && (anMensch.get(eintrag.verkaeuferTeamId) ?? 0) >= NACHFASSEN.maxAnMensch) continue;
    const versuche = (stand.seasonState.kiNachfassen ?? []).filter(
      (e) => e.id !== eintrag.id && e.seasonId === stand.season.id && e.kaeuferTeamId === eintrag.kaeuferTeamId && e.playerId === eintrag.playerId,
    );
    const { wille, charakter, hoechstpreisPlan } = nachfassWille(stand, eintrag, versuche.length + (vertagt ? 1 : 0));
    // Die Obergrenze der ersten Absage gilt die ganze Saison; erst eine neue Saison (neues Geld, neuer Plan) rechnet sie neu.
    const fest = eintrag.seasonId === stand.season.id ? (versuche.find((e) => e.grenze != null)?.grenze ?? eintrag.grenze ?? null) : null;
    const grenze = fest ?? nachfassGrenze({ zahlung: eintrag.zahlung, hoechstpreisPlan, wille, charakter, marktwert: marktwertFuer(stand, spieler), gebot: eintrag.gebot });
    const schluessel = `${opt.saveId}|${stand.season.id}|${eintrag.kaeuferTeamId}|${eintrag.playerId}|${versuche.length}|${vertagt ? abschnitt : ""}`;
    if (ABSAGE_NICHT_ZU_HABEN.has(eintrag.grund) && mensch === false && !vertagt) {
      gibAuf({ grenze });
      continue;
    }
    const gesperrt = verhandlungsStandFuer(stand, eintrag.kaeuferTeamId, eintrag.verkaeuferTeamId).sperreRest > 0;
    const budget = kiKaeuferBudget(stand, eintrag.kaeuferTeamId);
    const eingabe = {
      wille,
      charakter,
      gebot: eintrag.gebot,
      grenze,
      nurSpaeter: gesperrt || (!vertagt && ABSAGE_EIGENER_AUSSTIEG.has(eintrag.grund)),
      schonVertagt: vertagt,
      kasseFrei: budget.kasseFrei,
      wuerfe: { will: wurf(`${schluessel}|will`), warten: wurf(`${schluessel}|warten`), schritt: wurf(`${schluessel}|schritt`), tausch: wurf(`${schluessel}|tausch`) },
    };
    let plan = nachfassPlan({ ...eingabe, tausch: null });
    if (mensch && plan.art === "mehr_geld") {
      const tausch = tauschSpielerFuer(stand, eintrag, plan.betrag, will, schluessel);
      if (tausch) plan = nachfassPlan({ ...eingabe, tausch });
    }
    if (plan.art === "spaeter") {
      setze({ art: "spaeter", abschnitt, grenze });
      continue;
    }
    if (plan.art === "aufgegeben") {
      gibAuf({ grenze });
      continue;
    }
    const angelegt = legeNachfassAn(stand, eintrag, plan, grenze, budget.kasseFrei, budget.jahresRahmen);
    if (!angelegt.ok) {
      // Schon wieder im Gespräch: nichts zu tun. Geld oder Fenster fehlen: später. Sonst geht es nicht.
      if (angelegt.grund === "schon_offen_fuer_spieler") setze({ art: "erledigt", erledigt: true });
      else if (!vertagt && (angelegt.grund === "keine_kasse" || SPAETER_GRUENDE.has(angelegt.grund as AngebotAnlegenGrund))) setze({ art: "spaeter", abschnitt, grenze });
      else gibAuf({ grenze });
      continue;
    }
    stand = angelegt.gameState;
    // Sein Spieler wird umworben: er zeigt, wie er das sieht (einmal je Spieler und Saison).
    const schonReagiert = (stand.seasonState.kiNachfassen ?? []).some((e) => e.seasonId === stand.season.id && e.playerId === eintrag.playerId && e.reaktion);
    const reaktion =
      mensch && !schonReagiert
        ? umworbenReaktion({ spieler, klub: stand.teams.find((t) => t.teamId === eintrag.kaeuferTeamId)?.name ?? "dem Klub", willGehen: will(eintrag.kaeuferTeamId, eintrag.playerId, plan.betrag) === null })
        : null;
    if (reaktion) stand = bucheMoral(stand, [eintrag.playerId], reaktion.punkte);
    // Ein eingelöstes „später“ bleibt als eigener Versuch stehen.
    stand = ersetzeEintrag(stand, { ...eintrag, art: plan.art, grenze, erledigt: true, seasonId: stand.season.id, neuesAngebotId: angelegt.angebotId, ...(reaktion ? { reaktion } : {}) });
    neueAngebote += 1;
    if (mensch) anMensch.set(eintrag.verkaeuferTeamId, (anMensch.get(eintrag.verkaeuferTeamId) ?? 0) + 1);
  }
  return { gameState: stand, neueAngebote, aufgegeben: [...aufgegeben].sort(), anMensch };
}

/**
 * Wer abgesagt hat, sieht sich anderswo um: je Klub das dringendste Gebot, aus dem wirklich ein Angebot wird (nicht zu haben, zu teuer: das nächste).
 * Die Gebote des Fensters (`kiGebote`) bleiben stehen.
 */
function holeAnderen(gameState: GameState, teamIds: readonly string[], saveId: string, schonAnMensch: ReadonlyMap<string, number>): GameState {
  const frei = teamIds.filter((id) => !(gameState.seasonState.angebote ?? []).some((a) => a.seasonId === gameState.season.id && a.kaeuferTeamId === id && (a.status === "offen" || a.status === "gegenforderung")));
  if (frei.length === 0 || !kaeuferGebotAktiv(gameState)) return gameState;
  const gerechnet = aktualisiereKaeuferGebote(gameState, saveId, false, frei);
  if (gerechnet === gameState) return gameState;
  const fertig = new Set<string>();
  let stand = gerechnet;
  // Die Grenze „je Mensch“ gilt für den ganzen Schritt, Nachlegen und Ersatz-Gebote zusammen.
  const anMensch = new Map(schonAnMensch);
  for (const gebot of gerechnet.seasonState.kiGebote?.gebote ?? []) {
    if (fertig.has(gebot.teamId) || gebot.verfuegbarkeit === "nicht-zu-haben") continue;
    const mensch = !kiAntwortetFuer(stand, gebot.besitzerTeamId);
    if (mensch && (anMensch.get(gebot.besitzerTeamId) ?? 0) >= NACHFASSEN.maxAnMensch) continue;
    const versuch = legeKiAngebote({ ...stand, seasonState: { ...stand.seasonState, kiGebote: { ...gerechnet.seasonState.kiGebote!, gebote: [gebot] } } });
    if ((versuch.seasonState.angebote?.length ?? 0) <= (stand.seasonState.angebote?.length ?? 0)) continue;
    stand = versuch;
    fertig.add(gebot.teamId);
    if (mensch) anMensch.set(gebot.besitzerTeamId, (anMensch.get(gebot.besitzerTeamId) ?? 0) + 1);
  }
  if (fertig.size === 0) return gameState;
  return { ...stand, seasonState: { ...stand.seasonState, kiGebote: gameState.seasonState.kiGebote } };
}

/** Der Schritt am Spielstand: entscheiden, speichern, KI-Verkäufer gleich antworten lassen. Ohne Regel ein No-Op. */
export function fuehreKiNachfassenAus(input: { saveId: string; persistence: PersistenceService; kiAntworten?: boolean }): { neueAngebote: number; aufgegeben: number } {
  const nichts = { neueAngebote: 0, aufgegeben: 0 };
  const save = input.persistence.getSaveById(input.saveId);
  if (!save || !kiBeobachterAktivFuer(save.gameState)) return nichts;
  const ergebnis = kiNachfassRunde(save.gameState, { saveId: input.saveId });
  let neu = ergebnis.gameState;
  if (ergebnis.aufgegeben.length > 0) {
    // Erst der Plan (der Abgeschriebene fällt von der Wunschliste), dann das Angebot für den nächsten.
    neu = holeAnderen(aktualisiereKlubPlaene(neu), ergebnis.aufgegeben, input.saveId, ergebnis.anMensch);
  }
  if (neu === save.gameState) return nichts;
  input.persistence.saveSingleplayerState(input.saveId, neu, { status: save.status });
  if ((neu.seasonState.angebote?.length ?? 0) > (save.gameState.seasonState.angebote?.length ?? 0)) {
    fuehreAngeboteAus({ saveId: input.saveId, persistence: input.persistence, abschluss: false, ...(input.kiAntworten ? { kiAntworten: true } : {}) });
  }
  return { neueAngebote: ergebnis.neueAngebote, aufgegeben: ergebnis.aufgegeben.length };
}
