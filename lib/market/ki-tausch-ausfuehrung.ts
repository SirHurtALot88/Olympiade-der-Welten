/**
 * KI-TAUSCH, Ausfuehrung (Stempel `kiAngebote`, Teil von `lib/ai/ki-tausch.ts`): im Wechsel, NACH dem Verkauf des Ziels und VOR dem Kauf, geht der gekoppelte Abgang
 * des Kaeufers (1) als echter Tausch an den Verkaeufer (Preis = sein Marktwert, beide Buchungen wie ein normaler Wechsel) oder, wenn der Verkaeufer ihn nicht nehmen kann,
 * (2) an den freien Markt, aber nur wenn die Abfindung (seit `abgabeAufloesung` verdient dort niemand etwas) noch in den Spielraum der KI passt (Zahlungsbereitschaft minus Gebot).
 * MEHR_WECHSEL (22.12.): zwischen Tausch und freiem Markt steht ein DRITTER KI-Klub, der den Abgang direkt kauft; gegen Abfindung geht er nur, wenn der Kaeufer danach Abloese und Ruecklage noch traegt
 * (reicher Klub loest einen schwachen Spieler aus dem Vertrag). Entlassen wird nie umsonst: das laeuft im Wechsel selbst, scheitert der Kauf, ist alles zurueck.
 * OHNE TAUSCH (Chris 22.12., Stempel `kiOhneTausch`): Spieler gegen Spieler gibt es nicht und kein Spieler mit Vertrag wird an den freien Markt geschoben. Der Abgang wird NORMAL an einen
 * dritten Klub verkauft (mit Abloese); will ihn keiner, sind die naechsten eigenen Ergaenzungsspieler dran, die mindestens so viel Gehalt freimachen. Findet sich kein Abnehmer, faellt
 * der ganze Kauf weg. Ein Verkaeufer faellt dadurch nie unter 12 Spieler.
 * Wirft, wenn nichts geht oder der Verkaeufer unter den Mindestkader fiele; der Aufrufer (`fuehreEinsAus`) nimmt dann alles auf den Stand davor zurueck.
 */
import { handschlagFuer } from "@/lib/market/handschlag";
import { ersatzAuchInsAusland } from "@/lib/market/ueberschuss-kauf";
import { verkaufeUeberVermittlerInsAusland } from "@/lib/schatten/auslands-angebote";
import { abnehmerInteresse, abnehmerKandidat, auslandsAbnehmer, mitFreiemPlatz } from "@/lib/ai/ki-tausch-abnehmer";
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import { tauschKandidaten } from "@/lib/ai/ki-tausch";
import { MW_PARAMETER } from "@/lib/ai/mehr-wechsel-parameter";
import { rosterMaxFuer, rosterMinFuer } from "@/lib/ai/organic-squad/types";
import type { AngebotVorgangRecord, GameState } from "@/lib/data/olyDataTypes";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { executeLocalTransfermarktBuy, executeLocalTransfermarktSell, resolveTransferBuyAffordabilityCash } from "@/lib/market/transfermarkt-local-service";
import type { PersistenceService } from "@/lib/persistence/types";
import { gehaltPufferAktivFuer } from "@/lib/resolve/gehalt-puffer";
import { kaderMinPlusFuer, kaderPlusFuer } from "@/lib/resolve/kader-regel";
import { vermittlerBieterAktivFuer } from "@/lib/resolve/vermittler-bieter";
import { mindestGehaltImWechsel, mitWechselGehalt } from "@/lib/market/wechsel-gehalt";
import { OHNE_TAUSCH_MINDESTKADER, kiOhneTauschAktivFuer } from "@/lib/resolve/ki-ohne-tausch";
import { mehrWechselAktivFuer } from "@/lib/resolve/mehr-wechsel";

const TAUSCH_QUELLE = "angebot_vorgang";

/** OHNE TAUSCH: so viele eigene Spieler bietet der Kaeufer hoechstens an, bis einer einen Abnehmer findet. */
const OHNE_TAUSCH_MAX_ANGEBOTEN = 5;

export type TauschWeg = { weg: "tausch" | "dritter" | "markt" | null; /** Gehalt des abgegebenen Spielers: der Kauf des Ziels rechnet es netto (`tauschGehalt`). */ gehaltAbgang: number };

export function fuehreTauschAbgangAus(
  input: { saveId: string; persistence: PersistenceService },
  angebot: Pick<AngebotVorgangRecord, "id" | "kaeuferTeamId" | "verkaeuferTeamId" | "playerId" | "tauschAbgangPlayerId" | "betrag" | "kiGrenze" | "kiZahlung" | "tisch">,
  schluessel: string,
  /** Gehalt des Ziels beim Verkaeufer (der Verkauf ist schon gebucht, der Eintrag nicht mehr da). */
  gehaltZiel: number,
  /** KI_DIREKT_AUSLAND: das Ziel kommt von einem Auslandsklub. Er nimmt keinen Tauschspieler, und sein Kader steht nicht in `rosters`. */
  vomAusland = false,
): TauschWeg {
  const abgang = angebot.tauschAbgangPlayerId;
  if (!abgang) return { weg: null, gehaltAbgang: 0 };
  const vorher = input.persistence.getSaveById(input.saveId);
  if (!vorher) throw new Error("tausch_kein_spielstand");
  const g: GameState = vorher.gameState;
  let roster = g.rosters.find((eintrag) => eintrag.teamId === angebot.kaeuferTeamId && eintrag.playerId === abgang);
  if (!roster) throw new Error("tausch_abgang_nicht_mehr_im_kader");
  // HANDSCHLAG: wer schon zugesagt ist, geht nicht nebenbei als Tauschspieler weg.
  if (handschlagFuer(g, abgang)) throw new Error("tausch_abgang_nicht_verkaeuflich");
  const spieler = g.players.find((eintrag) => eintrag.id === abgang);
  // VERHANDLUNGSTISCH: beide haben sich auf diesen Spieler zu diesem Wert geeinigt: nur das Direktgeschaeft, keine Ausweichwege, Scheitern kippt den ganzen Wechsel.
  if (angebot.tisch && angebot.tisch.tauschWert != null) {
    const wert = angebot.tisch.tauschWert;
    const verkauf = executeLocalTransfermarktSell({ saveId: input.saveId, seasonId: g.season.id, teamId: angebot.kaeuferTeamId, activePlayerId: roster.id, transferSource: TAUSCH_QUELLE, vermittlerPreis: wert, schonVereinbart: true, idempotencyKey: `${schluessel}:tausch-verkauf` });
    if (!verkauf.activePlayerRemoved) throw new Error("tausch_abgang_nicht_verkaeuflich");
    const kauf = executeLocalTransfermarktBuy(mitWechselGehalt({
      saveId: input.saveId,
      seasonId: g.season.id,
      teamId: angebot.verkaeuferTeamId,
      playerId: abgang,
      transferSource: TAUSCH_QUELLE,
      purchasePriceOverride: wert,
      purchasePriceOverrideReason: TAUSCH_QUELLE,
      klubAbloese: true,
      bypassSoldThisSeasonCooldown: true,
      ...(gehaltZiel > 0 ? { tauschGehalt: gehaltZiel } : {}),
      idempotencyKey: `${schluessel}:tausch-kauf`,
    }, mindestGehaltImWechsel(g, roster)));
    if (!kauf.activePlayerCreated) throw new Error("tausch_kauf_nicht_moeglich");
    return { weg: "tausch", gehaltAbgang: roster.salary ?? 0 };
  }
  let gehaltAbgang = roster.salary ?? 0;
  let preis = Math.round(marktwertFuer(g, spieler) * 100) / 100;
  const verkaeuferKader = g.rosters.filter((eintrag) => eintrag.teamId === angebot.verkaeuferTeamId).length;

  const mehr = mehrWechselAktivFuer(g);
  const ohneTausch = kiOhneTauschAktivFuer(g);
  // ERSTE WAHL: echter Tausch mit dem Verkaeufer. MEHR_WECHSEL: nie mit einem Menschen (kein ungefragter Tauschspieler).
  if (!ohneTausch && !vomAusland && preis > 0 && (!mehr || istKiTeam(g, angebot.verkaeuferTeamId))) {
    try {
      const verkauf = executeLocalTransfermarktSell({
        saveId: input.saveId,
        seasonId: g.season.id,
        teamId: angebot.kaeuferTeamId,
        activePlayerId: roster.id,
        transferSource: TAUSCH_QUELLE,
        vermittlerPreis: preis,
        idempotencyKey: `${schluessel}:tausch-verkauf`,
      });
      if (verkauf.activePlayerRemoved) {
        const kauf = executeLocalTransfermarktBuy({
          saveId: input.saveId,
          seasonId: g.season.id,
          teamId: angebot.verkaeuferTeamId,
          playerId: abgang,
          transferSource: TAUSCH_QUELLE,
          purchasePriceOverride: preis,
          purchasePriceOverrideReason: TAUSCH_QUELLE,
          klubAbloese: true,
          bypassSoldThisSeasonCooldown: true,
          // Der Verkaeufer hat das Ziel schon abgegeben: sein Gehalt zaehlt netto gegen das, was er zuruecknimmt.
          ...(gehaltZiel > 0 ? { tauschGehalt: gehaltZiel } : {}),
          idempotencyKey: `${schluessel}:tausch-kauf`,
        });
        if (kauf.activePlayerCreated) return { weg: "tausch", gehaltAbgang };
      }
    } catch {
      // weiter zur zweiten Wahl, nach Rueckkehr zum Stand davor
    }
    input.persistence.saveSingleplayerState(input.saveId, g, { status: vorher.status, restoresPreviousState: true });
  }

  // MEHR_WECHSEL: der Verkaeufer bekommt nichts zurueck; dann darf er nicht unter den Mindestkader fallen.
  const mindest = ohneTausch
    ? Math.max(OHNE_TAUSCH_MINDESTKADER, rosterMinFuer(kaderMinPlusFuer(g)))
    : mehr ? Math.max(MW_PARAMETER.mindestKader, rosterMinFuer(kaderMinPlusFuer(g))) : rosterMinFuer(kaderMinPlusFuer(g));
  // HANDSCHLAG (Stempel `vermittlerBieter`): ein MENSCH darf immer verkaufen, sein Mindestkader bringt eine Zusage nicht zum Platzen.
  const verkaeuferGeschuetzt = !vomAusland && (!vermittlerBieterAktivFuer(g) || istKiTeam(g, angebot.verkaeuferTeamId));
  if (verkaeuferGeschuetzt && (mehr || ohneTausch) && verkaeuferKader < mindest) throw new Error("tausch_verkaeufer_unter_mindestkader");

  // ZWEITE WAHL (MEHR_WECHSEL; OHNE TAUSCH die einzige): ein dritter KI-Klub kauft den Abgang direkt.
  if ((mehr || ohneTausch) && preis > 0) {
    // OHNE TAUSCH: will keiner den gewaehlten Spieler, sind weitere Ergaenzungsspieler dran, die mindestens so viel Gehalt freimachen.
    const weitere = ohneTausch
      ? tauschKandidaten(g, angebot.kaeuferTeamId)
          .map((zeile) => zeile.eintrag)
          .filter((eintrag) => eintrag.playerId !== abgang && eintrag.playerId !== angebot.playerId && (eintrag.salary ?? 0) >= (roster!.salary ?? 0) - 1e-9)
      : [];
    const angeboten = [roster, ...weitere].slice(0, OHNE_TAUSCH_MAX_ANGEBOTEN).map((eintrag) => abnehmerKandidat(g, eintrag));
    const interesse = abnehmerInteresse(g, angeboten, input.saveId);
    for (const kandidat of angeboten) {
      roster = kandidat.eintrag;
      preis = kandidat.wert;
      gehaltAbgang = roster.salary ?? 0;
      const preisMin = kandidat.preisMin;
      const interessenten = mitFreiemPlatz(g, interesse.get(roster.playerId) ?? [], [angebot.kaeuferTeamId, angebot.verkaeuferTeamId]).slice(0, 4);
      for (const interessent of interessenten) {
        const drittPreis = Math.round(Math.min(preis, Math.max(preisMin, interessent.zb)) * 100) / 100;
        try {
          const verkauf = executeLocalTransfermarktSell({
            saveId: input.saveId,
            seasonId: g.season.id,
            teamId: angebot.kaeuferTeamId,
            activePlayerId: roster.id,
            transferSource: TAUSCH_QUELLE,
            vermittlerPreis: drittPreis,
            idempotencyKey: `${schluessel}:dritt-verkauf:${roster.playerId}:${interessent.teamId}`,
          });
          if (verkauf.activePlayerRemoved) {
            const kauf = executeLocalTransfermarktBuy(mitWechselGehalt({
              saveId: input.saveId,
              seasonId: g.season.id,
              teamId: interessent.teamId,
              playerId: roster.playerId,
              transferSource: TAUSCH_QUELLE,
              purchasePriceOverride: drittPreis,
              purchasePriceOverrideReason: TAUSCH_QUELLE,
              klubAbloese: true,
              bypassSoldThisSeasonCooldown: true,
              idempotencyKey: `${schluessel}:dritt-kauf:${roster.playerId}:${interessent.teamId}`,
            }, mindestGehaltImWechsel(g, roster)));
            if (kauf.activePlayerCreated) return { weg: "dritter", gehaltAbgang };
          }
        } catch {
          // naechster Interessent, nach Rueckkehr zum Stand davor
        }
        input.persistence.saveSingleplayerState(input.saveId, g, { status: vorher.status, restoresPreviousState: true });
      }
    }
  }
  // UEBERSCHUSS_KAUF: bei uns nimmt ihn keiner, dann ein Auslandsklub.
  if (ohneTausch && ersatzAuchInsAusland(g, angebot.kaeuferTeamId)) {
    const eigen = g.rosters.find((eintrag) => eintrag.teamId === angebot.kaeuferTeamId && eintrag.playerId === abgang)!;
    for (const klub of auslandsAbnehmer(g, abnehmerKandidat(g, eigen))) {
      try {
        if (verkaufeUeberVermittlerInsAusland({ saveId: input.saveId, persistence: input.persistence, teamId: angebot.kaeuferTeamId, activePlayerId: eigen.id, klubId: klub.klubId, preis: klub.preis })) {
          return { weg: "dritter", gehaltAbgang: eigen.salary ?? 0 };
        }
      } catch {
        // naechster Klub, nach Rueckkehr zum Stand davor
      }
      input.persistence.saveSingleplayerState(input.saveId, g, { status: vorher.status, restoresPreviousState: true });
    }
  }
  if (ohneTausch) throw new Error("tausch_kein_abnehmer");

  // VOLLTAUSCH (Stempel `gehaltPuffer`): bei vollem Kader ist der Tausch ein Direktgeschaeft zwischen den Klubs, nie ueber den freien Markt.
  if (!mehr && gehaltPufferAktivFuer(g) && g.rosters.filter((eintrag) => eintrag.teamId === angebot.kaeuferTeamId).length >= rosterMaxFuer(kaderPlusFuer(g))) {
    throw new Error("tausch_nur_direkt");
  }

  // ZWEITE WAHL: freier Markt, nur wenn der Verkaeufer dadurch nicht unter den Mindestkader faellt und die Abfindung in den Spielraum passt.
  if (verkaeuferGeschuetzt && verkaeuferKader < rosterMinFuer(kaderMinPlusFuer(g))) throw new Error("tausch_verkaeufer_unter_mindestkader");
  const verkauf = executeLocalTransfermarktSell({
    saveId: input.saveId,
    seasonId: g.season.id,
    teamId: angebot.kaeuferTeamId,
    activePlayerId: roster.id,
    transferSource: TAUSCH_QUELLE,
    idempotencyKey: `${schluessel}:tausch-markt`,
  });
  if (!verkauf.activePlayerRemoved) throw new Error("tausch_abgang_nicht_verkaeuflich");
  const abfindung = Math.max(0, -(verkauf.netProceeds ?? 0));
  if (mehr) {
    // Der Stand hat die Abfindung schon abgezogen: traegt die Kasse ueber der Ruecklage jetzt noch die Abloese, darf er sich den Abgang leisten.
    const nach = input.persistence.getSaveById(input.saveId)?.gameState;
    const kaeufer = nach?.teams.find((team) => team.teamId === angebot.kaeuferTeamId);
    if (nach && kaeufer) {
      const ausgebbar = resolveTransferBuyAffordabilityCash({ gameState: nach, teamId: angebot.kaeuferTeamId, teamCash: kaeufer.cash, rosterBefore: nach.rosters.filter((e) => e.teamId === angebot.kaeuferTeamId).length, playerMin: null, seasonId: nach.season.id, transferSource: TAUSCH_QUELLE });
      if (ausgebbar + 1e-9 >= angebot.betrag) return { weg: "markt", gehaltAbgang };
    }
  }
  const spielraum = Math.max(0, (angebot.kiGrenze ?? angebot.kiZahlung ?? angebot.betrag) - angebot.betrag);
  if (abfindung > spielraum + 1e-9) throw new Error("tausch_abfindung_zu_teuer");
  return { weg: "markt", gehaltAbgang };
}
