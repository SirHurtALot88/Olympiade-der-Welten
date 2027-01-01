/**
 * KI ALS KAEUFER, ANLEGEN (S6, 21.12., Stempel `kiKaeufer`, Doku `docs/regeln/ki-kaeufer.md`). Die Entscheidungen stehen in `ki-kaeufer.ts`, das Antworten auf Gegenforderungen im Vorgang
 * (`kiKaeuferAntwortet`, `verwalteAngebote`); hier entstehen die ANGEBOTE selbst, aus den Geboten der KI-Teams (`seasonState.kiGebote`, KB1a).
 *
 * Im Spieltagsabschluss, bevor der Vorgang die Antworten verteilt: jeder KI-Klub legt hoechstens EIN neues Angebot je Abschluss an (die Gebote kommen zu den Fenstern; so verteilen sich seine Angebote
 * ueber die Abschluesse und ballen sich nie), ein menschlicher Verkaeufer bekommt hoechstens zwei neue je Abschluss (Postfach nicht fluten). Eroeffnung unter dem Richtpreis, Zahlweise nach der Vorliebe des
 * Verkaeufers; hat der Spieler eine gueltige Ausstiegsklausel (S8), die in die Zahlungsbereitschaft des Klubs passt, holt er ihn zur Klausel (sofort angenommen). Nie zweimal derselbe Klub fuer
 * denselben Spieler in einer Saison (ein gescheiterter Versuch bleibt gescheitert).
 */
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import { rosterMaxFuer } from "@/lib/ai/organic-squad/types";
import type { GameState } from "@/lib/data/olyDataTypes";
import { angeboteDerSaison } from "@/lib/market/angebot-lesen";
import { kaderAmWechselAktiv } from "@/lib/market/erwarteter-kader";
import { platzFuerNeuesGebot } from "@/lib/market/kauf-zusage";
import { angebotVorgangAktiv, kiAntwortetFuer, kiKaeuferAktiv, kiKaeuferBudget, legeAngebotAn, verhandlungKlauselnAktiv, verhandlungsWunschFuer } from "@/lib/market/angebot-vorgang";
import { verkaeuferWichtigkeitAktivFuer } from "@/lib/resolve/verkaeufer-wichtigkeit";
import { kiKlubWissenAktivFuer } from "@/lib/resolve/ki-klub-wissen";
import { sichtFuerVerein } from "@/lib/market/ausland-direktkauf";
import { KI_KAEUFER, abRaster, kiEroeffnung, kiZahlweise, verkaeuferSicht } from "@/lib/market/ki-kaeufer";
import { TISCH } from "@/lib/market/angebots-tisch";
import { klauselRueckkaufAktivFuer } from "@/lib/resolve/klausel-rueckkauf";
import { mitTauschAbgang } from "@/lib/ai/ki-tausch";
import { MW_PARAMETER } from "@/lib/ai/mehr-wechsel-parameter";
import { mehrWechselAktivFuer } from "@/lib/resolve/mehr-wechsel";
import { ausstiegGilt } from "@/lib/market/spieler-klauseln";
import { ausstiegWirktOhneKlauselStempel } from "@/lib/resolve/vertrags-punkte";
import type { PersistenceService } from "@/lib/persistence/types";
import { kaderPlusFuer } from "@/lib/resolve/kader-regel";

/** So viel von seinem Gebot verspricht ein knapper KI-Käufer erst nach Einsätzen (Startwert, ungemessen). */
const KNAPP_BONUS_ANTEIL = 0.1;
const r2 = (wert: number) => Math.round(wert * 100) / 100;

/**
 * Legt die neuen Angebote der KI-Klubs an. Rein; ohne Regel oder ohne Gebote dieselbe Referenz.
 * `eroeffnungNaeher` (Marktrunden, Deadline Day): so weit von der üblichen Eröffnung Richtung Zahlungsbereitschaft (0 bis 1).
 */
export function legeKiAngebote(gameState: GameState, opt: { eroeffnungNaeher?: number } = {}): GameState {
  if (!kiKaeuferAktiv(gameState)) return gameState;
  const gebote = gameState.seasonState.kiGebote;
  if (!gebote || gebote.seasonId !== gameState.season.id || gebote.gebote.length === 0) return gameState;
  let stand = gameState;
  const neuJeTeam = new Map<string, number>();
  const anMensch = new Map<string, number>();
  const grenze = rosterMaxFuer(kaderPlusFuer(gameState));
  // MEHR_WECHSEL: alle Gebote eines Klubs gehen im selben Abschluss raus, damit sie noch in dieses Fenster fallen.
  const mehr = mehrWechselAktivFuer(gameState);
  const jeTeam = mehr ? MW_PARAMETER.maxGebote : KI_KAEUFER.maxNeueJeTeam;
  for (const gebot of gebote.gebote) {
    if (!istKiTeam(stand, gebot.teamId) || !kiAntwortetFuer(stand, gebot.teamId)) continue;
    // Wie V3 (`ki-angebote.ts`): nicht zu haben oder Kader schon voll heisst kein Angebot.
    if (gebot.verfuegbarkeit === "nicht-zu-haben") continue;
    // KI-TAUSCH (lib/ai/ki-tausch.ts): mit gekoppeltem Abgang bleibt der Kader gleich gross, ein volles Team darf bieten.
    // KADER_AM_WECHSEL (22.12.): Platz gerechnet auf den Kader am Wechseltag (mit den Entwicklungsplaetzen).
    const voll = kaderAmWechselAktiv(stand) ? !platzFuerNeuesGebot(stand, gebot.teamId, gebot.playerId) : stand.rosters.filter((eintrag) => eintrag.teamId === gebot.teamId).length >= grenze;
    if (voll && !gebot.tauschAbgangPlayerId) continue;
    if ((neuJeTeam.get(gebot.teamId) ?? 0) >= jeTeam) continue;
    const roster = sichtFuerVerein(stand, gebot.besitzerTeamId).rosters.find((eintrag) => eintrag.teamId === gebot.besitzerTeamId && eintrag.playerId === gebot.playerId);
    if (!roster) continue;
    if (angeboteDerSaison(stand).some((eintrag) => eintrag.kaeuferTeamId === gebot.teamId && eintrag.playerId === gebot.playerId)) continue;
    const mensch = !kiAntwortetFuer(stand, gebot.besitzerTeamId);
    if (mensch && (anMensch.get(gebot.besitzerTeamId) ?? 0) >= KI_KAEUFER.maxAnMenschJeAbschluss) continue;
    const zb = gebot.zahlungsbereitschaft;
    const budget = kiKaeuferBudget(stand, gebot.teamId);
    const klausel = roster.ausstiegsKlausel;
    let zahlweise: { betrag: number; sofort: number; raten: number } | null;
    if ((verhandlungKlauselnAktiv(stand) || ausstiegWirktOhneKlauselStempel(stand)) && klausel && ausstiegGilt(stand, roster) && klausel.betrag <= zb + KI_KAEUFER.eps && klausel.betrag <= budget.kasseFrei + KI_KAEUFER.eps) {
      // Die Ausstiegsklausel zieht er sofort und ohne Raten (so ist sie gemeint); der Vorgang nimmt das Angebot gleich an.
      zahlweise = { betrag: klausel.betrag, sofort: klausel.betrag, raten: 0 };
    } else {
      // VERKAEUFER_WICHTIGKEIT: der KI-Kaeufer hoert wie ein Mensch den Preiswunsch und eroeffnet daran (hoechstens mit seiner Zahlungsbereitschaft), statt an seiner eigenen Schaetzung.
      // Mit KI_KLUB_WISSEN bleibt er bei seiner Schaetzung; die Forderung hoert er dann erst in der Verhandlung.
      const wunsch = verkaeuferWichtigkeitAktivFuer(stand) && !kiKlubWissenAktivFuer(stand) ? verhandlungsWunschFuer(stand, gebot.teamId, gebot.playerId) : null;
      const eroeffnung = wunsch?.ok ? kiEroeffnung({ ...gebot, richtpreis: wunsch.richtpreis }) : kiEroeffnung(gebot);
      const wert = gebot.ueberWert ? gebot.betrag * (gebot.eroeffnungFaktor ?? 1) : eroeffnung;
      const naeher = opt.eroeffnungNaeher ? wert + Math.max(0, zb - wert) * opt.eroeffnungNaeher : wert;
      zahlweise = kiZahlweise(stand, { wert: naeher, zb, ...budget, sicht: verkaeuferSicht(stand, gebot.besitzerTeamId) });
    }
    if (!zahlweise) continue;
    // RUECKKAUF/KM7: ein knapper KI-Käufer legt statt eines Teils vom Bargeld einen Einsatz-Bonus hin (er kostet erst, wenn der Spieler wirklich spielt).
    const knapp = klauselRueckkaufAktivFuer(stand) && budget.kasseFrei < zahlweise.betrag * KI_KAEUFER.ratenWennKasseUnter && !(klausel && zahlweise.betrag === klausel.betrag);
    const bonusTeil = knapp ? abRaster(zahlweise.betrag * KNAPP_BONUS_ANTEIL) : 0;
    const bar = r2(zahlweise.betrag - bonusTeil);
    const ergebnis = legeAngebotAn(stand, {
      kaeuferTeamId: gebot.teamId,
      playerId: gebot.playerId,
      betrag: bar,
      sofort: zahlweise.raten > 0 ? Math.min(zahlweise.sofort, bar) : null,
      ...(bonusTeil > 0 ? { klauseln: { einsatzBonus: { einsaetze: TISCH.bonusEinsaetze, betrag: bonusTeil } } } : {}),
      raten: zahlweise.raten > 0 ? zahlweise.raten : null,
      anbieterart: "ki",
      kiZahlung: zb,
      kiLernGrenze: gebot.lernGrenze ?? null,
      gehaltFaktor: gebot.gehaltFaktor ?? null,
    });
    if (!ergebnis.ok) continue;
    stand = mitTauschAbgang(ergebnis.gameState, ergebnis.angebot.id, gebot.tauschAbgangPlayerId);
    neuJeTeam.set(gebot.teamId, (neuJeTeam.get(gebot.teamId) ?? 0) + 1);
    if (mensch) anMensch.set(gebot.besitzerTeamId, (anMensch.get(gebot.besitzerTeamId) ?? 0) + 1);
  }
  return stand;
}

/** Hook des Spieltagsabschlusses (vor `fuehreAngeboteAus`): legt die Angebote an und speichert. Gibt die Zahl neuer Angebote zurueck; ein Fehler kippt den Spieltag nie (der Aufrufer faengt ihn). */
export function legeKiAngeboteImAbschluss(input: { saveId: string; persistence: PersistenceService }): number {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return 0;
  const gs = save.gameState;
  if (!angebotVorgangAktiv(gs, gs.matchdayState?.matchdayId ?? null) || !kiKaeuferAktiv(gs)) return 0;
  const neu = legeKiAngebote(gs);
  if (neu === gs) return 0;
  input.persistence.saveSingleplayerState(input.saveId, neu, { status: save.status });
  return (neu.seasonState.angebote?.length ?? 0) - (gs.seasonState.angebote?.length ?? 0);
}
