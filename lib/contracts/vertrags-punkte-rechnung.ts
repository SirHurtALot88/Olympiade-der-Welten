/**
 * VERTRAGSPUNKTE RECHNEN UND BUCHEN (Doku `docs/regeln/vertrags-punkte.md`). Keine neuen Zahlen: Rolle aus `kaderrolle.ts`,
 * Ausstiegsklausel und Einsatzpraemie aus `spieler-klauseln.ts`/`klauseln.ts`, wie im Spielergespraech beim Kauf.
 * Fuer jeden Tisch gleich; wer die erwartete Rolle und seine Forderung kennt (Draft, Verlaengerung, ...), ruft diese zwei Funktionen.
 */
import type { GameState, KaderRolle } from "@/lib/data/olyDataTypes";
import { vertragsKennung, type VertragsPunkteAnsicht, type VertragsPunkteWahl } from "@/lib/contracts/vertrags-punkte";
import { KADERROLLEN, altePromisedRole, rollenFaktor, rollenInfo, sollEinsaetze } from "@/lib/market/kaderrolle";
import { AUSSTIEG, ausstiegRabatt, ausstiegVielfachesBegrenzen, ausstiegBetragAus } from "@/lib/market/klauseln";
import { angebotsRegelAktivFuer } from "@/lib/resolve/angebots-regel";
import { abloeseSaisonNr } from "@/lib/finance/abloese-raten";
import { istWechselFensterOffen } from "@/lib/market/transfer-wechsel-fenster";
import { SPIELER_KLAUSELN, praemieJeEinsatz, garantierteEinsaetze, erwarteteRolleNachStaerke, praemieNachlassNeu, type SpielerForderung } from "@/lib/market/spieler-klauseln";
import { registriereEinsatzPraemie } from "@/lib/finance/klauseln-buchung";
import { erfolgsAnsichtFuer, setzeErfolgsBoni } from "@/lib/contracts/erfolgsgehalt-spielstand";
import { resolveSeasonTotalMatchdays } from "@/lib/training/matchday-training-accumulator";
import { freierPraemienFaktor, type PraemienWahl } from "@/lib/contracts/einsatz-praemie";
import { normaleGehaltsForderung } from "@/lib/contracts/normale-forderung";

export type VertragsPunkteEingabe = {
  playerId: string;
  teamId: string;
  /** Rolle, die er sich selbst gibt; `null` = an diesem Tisch gibt es keine Rollenzusage. */
  erwartet: KaderRolle | null;
  bescheiden: boolean;
  /** Er verlangt von sich aus keine Rolle: `null` bleibt „keine Zusage“ statt der erwarteten. */
  rolleOffen?: boolean;
  /** Was er von sich aus verlangt (hoechstens eines), sonst `null`. */
  forderung: SpielerForderung | null;
  /** Ausstiegsklausel und Einsatzpraemie anbietbar? Dann Basis und Wunschhoehe der Klausel. */
  klauseln: { basis: number; wunsch: number } | null;
  /** `null` = keine Angabe: seine Forderung (erwartete Rolle, Gefordertes gewaehrt). */
  wahl: VertragsPunkteWahl | null;
  /** Laufzeit des Angebots in Saisons (für die frei gewählte Prämie). */
  laufzeit?: number | null;
};

const prozent = (faktor: number) => Math.round((faktor - 1) * 1000) / 10;

/** Seine Vorgabe: die Rolle, die er erwartet, und was er verlangt. */
export function vertragsPunkteVorgabe(e: Pick<VertragsPunkteEingabe, "erwartet" | "forderung" | "klauseln">): VertragsPunkteWahl {
  return {
    rolle: e.erwartet,
    ausstiegVielfaches: e.klauseln && e.forderung?.art === "ausstieg" ? e.klauseln.wunsch : null,
    einsatzPraemie: Boolean(e.klauseln && e.forderung?.art === "praemie"),
  };
}

/** Gehaltsfaktor der Ausstiegsklausel: angeboten = Rabatt nach Hoehe; nicht angeboten = Aufschlag nur, wenn er sie verlangt hat. */
function ausstiegFaktor(forderung: SpielerForderung | null, wunsch: number, vielfaches: number | null): number {
  if (vielfaches == null) return forderung?.art === "ausstieg" ? forderung.faktorAbgelehnt : 1;
  return Math.round((1 - ausstiegRabatt(ausstiegVielfachesBegrenzen(vielfaches, wunsch), wunsch)) * 10000) / 10000;
}

/** Gehaltsfaktor der Einsatzpraemie: angeboten = derselbe Rabatt wie gewaehrt beim Kauf (`einsaetze` nur mit Stempel `angebotsRegel`). */
function praemieFaktor(forderung: SpielerForderung | null, angeboten: boolean, einsaetze: number | null, frei?: { wahl: PraemienWahl; laufzeit: number; bezug: number } | null): number {
  if (angeboten && frei && einsaetze != null) {
    return freierPraemienFaktor(frei.wahl, { einsaetze, laufzeit: frei.laufzeit, bezug: frei.bezug }, forderung?.art === "praemie" ? forderung.faktorAbgelehnt : null);
  }
  if (angeboten) return einsaetze != null ? 1 - praemieNachlassNeu(einsaetze) : 1 - SPIELER_KLAUSELN.rabatt;
  return forderung?.art === "praemie" ? forderung.faktorAbgelehnt : 1;
}

/** Schon versprochene Stammrollen im Kader (ohne diesen Spieler), damit man nicht jedem eine verspricht. */
export function versprocheneRollen(gameState: GameState, teamId: string, ohnePlayerId: string): { star: number; schluessel: number; stamm: number } {
  const zahl = { star: 0, schluessel: 0, stamm: 0 };
  for (const eintrag of gameState.rosters) {
    if (eintrag.teamId !== teamId || eintrag.playerId === ohnePlayerId) continue;
    const rolle = eintrag.rollenVersprechen?.rolle;
    if (rolle === "star" || rolle === "schluessel" || rolle === "stamm") zahl[rolle] += 1;
  }
  return zahl;
}

/** Laeuft zwischen diesem Klub und dem Spieler noch eine Einsatzpraemie? */
export function istOffenePraemie(
  vertrag: { art: string; playerId: string; zahlerTeamId: string; erledigt?: boolean },
  playerId: string,
  teamId: string,
): boolean {
  return vertrag.art === "einsatz_praemie" && vertrag.playerId === playerId && vertrag.zahlerTeamId === teamId && !vertrag.erledigt;
}

export function rechneVertragsPunkte(gameState: GameState, e: VertragsPunkteEingabe): VertragsPunkteAnsicht {
  const vorgabe = vertragsPunkteVorgabe(e);
  const roh = e.wahl ?? vorgabe;
  const wahl: VertragsPunkteWahl = {
    rolle: e.erwartet ? (e.rolleOffen ? roh.rolle : (roh.rolle ?? e.erwartet)) : null,
    ausstiegVielfaches: e.klauseln && roh.ausstiegVielfaches != null ? ausstiegVielfachesBegrenzen(roh.ausstiegVielfaches, e.klauseln.wunsch) : null,
    einsatzPraemie: e.klauseln ? roh.einsatzPraemie : false,
    ...(roh.erfolg?.length ? { erfolg: roh.erfolg } : {}),
  };
  const spieltage = resolveSeasonTotalMatchdays(gameState);
  const rolleF = e.erwartet && wahl.rolle ? rollenFaktor(e.erwartet, wahl.rolle, e.bescheiden) : 1;
  const ausstiegF = e.klauseln ? ausstiegFaktor(e.forderung, e.klauseln.wunsch, wahl.ausstiegVielfaches) : 1;
  // Stempel `angebotsRegel`: die garantierten Einsätze hängen an der gewählten Rolle.
  const neu = angebotsRegelAktivFuer(gameState);
  const player = neu ? gameState.players.find((p) => p.id === e.playerId) : null;
  const laufzeit = Math.max(1, Math.min(5, Math.round(e.laufzeit ?? 1) || 1));
  const bezug = neu ? normaleGehaltsForderung(gameState, player) : 0;
  if (neu && e.klauseln && wahl.einsatzPraemie && roh.praemie) {
    // Eine Schwelle jenseits der Spieltage des Vertrags kann er nie erreichen.
    wahl.praemie = roh.praemie.art === "summe" ? { ...roh.praemie, schwelle: Math.min(roh.praemie.schwelle, spieltage * laufzeit) } : roh.praemie;
  }
  const frei = wahl.praemie && bezug > 0 ? { wahl: wahl.praemie, laufzeit, bezug } : null;
  const praemieRolle = wahl.rolle ?? e.erwartet ?? (player ? erwarteteRolleNachStaerke(gameState, player, e.teamId) : "stamm");
  const einsaetze = neu ? garantierteEinsaetze(gameState, praemieRolle) : null;
  const praemieF = e.klauseln ? praemieFaktor(e.forderung, wahl.einsatzPraemie, einsaetze, frei) : 1;
  const erfolg = erfolgsAnsichtFuer(gameState, e.teamId, e.playerId, wahl.erfolg ?? []);
  if (erfolg && wahl.erfolg) wahl.erfolg = wahl.erfolg.filter((b) => erfolg.ziele.some((z) => z.ziel === b.ziel));
  if (!erfolg) delete wahl.erfolg;
  return {
    erfolg,
    kennung: vertragsKennung(wahl),
    wahl,
    rolle: e.erwartet
      ? {
          erwartet: e.erwartet,
          ...(e.rolleOffen ? { offen: true } : {}),
          optionen: KADERROLLEN.map((info) => ({
            key: info.key,
            name: info.name,
            satz: info.satz,
            einsaetze: sollEinsaetze(info.quote, spieltage),
            prozent: prozent(rollenFaktor(e.erwartet!, info.key, e.bescheiden)),
          })),
          versprochen: versprocheneRollen(gameState, e.teamId, e.playerId),
        }
      : null,
    ausstieg: e.klauseln
      ? {
          gefordert: e.forderung?.art === "ausstieg",
          basis: e.klauseln.basis,
          wunsch: e.klauseln.wunsch,
          min: AUSSTIEG.vielfachesMin,
          max: AUSSTIEG.vielfachesMax,
          schritt: AUSSTIEG.schritt,
          prozentMit: prozent(ausstiegFaktor(e.forderung, e.klauseln.wunsch, wahl.ausstiegVielfaches ?? e.klauseln.wunsch)),
          prozentOhne: prozent(ausstiegFaktor(e.forderung, e.klauseln.wunsch, null)),
        }
      : null,
    praemie: e.klauseln
      ? {
          gefordert: e.forderung?.art === "praemie",
          einsaetze: einsaetze ?? SPIELER_KLAUSELN.praemieEinsaetze,
          ...(neu ? { neu: true, bezug, spieltage, laufzeit } : {}),
          prozentMit: prozent(praemieFaktor(e.forderung, true, einsaetze, frei)),
          prozentOhne: prozent(praemieFaktor(e.forderung, false, einsaetze)),
        }
      : null,
    faktor: Math.round(rolleF * ausstiegF * praemieF * 10000) / 10000,
    ...(neu ? { faktorMin: 0.7 } : {}),
  };
}

/**
 * Nach der Unterschrift: Rollenversprechen und Ausstiegsklausel an den Kadereintrag (eine neue Vereinbarung ersetzt die alte),
 * Einsatzpraemie als Klausel-Vertrag. Rein.
 */
export function wendeVertragsPunkteAn(
  gameState: GameState,
  eingabe: {
    playerId: string;
    teamId: string;
    ansicht: VertragsPunkteAnsicht;
    /** Unterschriebenes Gehalt je Saison (Grundlage der Praemie). */
    gehalt: number;
    /** Letzte Saison (Laufnummer), bis zu der die Klausel gilt. */
    bisSaisonNr: number;
    praemieId: string;
    /** Neuer Vertrag mit demselben Spieler: was nicht mehr vereinbart ist, faellt weg (nie zwei nebeneinander). */
    ersetzen?: boolean;
  },
): GameState {
  const { wahl, ausstieg, rolle, praemie } = eingabe.ansicht;
  const ersetzen = eingabe.ersetzen === true;
  let gesetzt = false;
  const rosters = gameState.rosters.map((eintrag) => {
    if (eintrag.teamId !== eingabe.teamId || eintrag.playerId !== eingabe.playerId) return eintrag;
    gesetzt = true;
    return {
      ...eintrag,
      ...(wahl.rolle
        ? {
            promisedRole: altePromisedRole(wahl.rolle),
            rollenVersprechen: { rolle: wahl.rolle, quote: rollenInfo(wahl.rolle).quote, seasonId: gameState.season.id, gegebenAm: gameState.matchdayState?.matchdayId ?? null },
          }
        : ersetzen && rolle
          ? { promisedRole: null, rollenVersprechen: null }
          : {}),
      ...(wahl.ausstiegVielfaches != null && ausstieg
        ? { ausstiegsKlausel: { betrag: ausstiegBetragAus(ausstieg.basis, wahl.ausstiegVielfaches), bisSaisonNr: eingabe.bisSaisonNr, seasonId: gameState.season.id } }
        : ersetzen && ausstieg
          ? { ausstiegsKlausel: null }
          : {}),
    };
  });
  if (!gesetzt) return gameState;
  let mitKader: GameState = { ...gameState, rosters };
  if (eingabe.ansicht.erfolg) {
    mitKader = setzeErfolgsBoni(mitKader, { id: eingabe.praemieId, playerId: eingabe.playerId, teamId: eingabe.teamId, boni: wahl.erfolg ?? [], bisSaisonNr: eingabe.bisSaisonNr });
  }
  if (ersetzen && praemie && mitKader.seasonState.klauselVertraege?.some((v) => istOffenePraemie(v, eingabe.playerId, eingabe.teamId))) {
    mitKader = {
      ...mitKader,
      seasonState: {
        ...mitKader.seasonState,
        klauselVertraege: mitKader.seasonState.klauselVertraege.map((v) => (istOffenePraemie(v, eingabe.playerId, eingabe.teamId) ? { ...v, erledigt: true } : v)),
      },
    };
  }
  if (!wahl.einsatzPraemie) return mitKader;
  const neu = praemie?.neu === true;
  const ersteSaison = abloeseSaisonNr(gameState.season.id) + (istWechselFensterOffen(gameState) ? 1 : 0);
  const jahre = neu ? Math.max(1, Math.min(5, eingabe.bisSaisonNr - ersteSaison + 1)) : 1;
  const frei = neu ? wahl.praemie : undefined;
  return registriereEinsatzPraemie(mitKader, {
    id: eingabe.praemieId,
    playerId: eingabe.playerId,
    zahlerTeamId: eingabe.teamId,
    betrag: frei?.betrag ?? praemieJeEinsatz(eingabe.gehalt, neu),
    einsaetze: frei?.art === "summe" ? frei.schwelle : neu ? praemie!.einsaetze * jahre : SPIELER_KLAUSELN.praemieEinsaetze,
    ...(neu ? { bisSaisonNr: eingabe.bisSaisonNr } : {}),
    ...(frei ? { frei: true, ...(frei.art === "summe" ? { einmalig: true } : {}) } : {}),
  });
}
