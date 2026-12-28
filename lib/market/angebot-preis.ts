/**
 * ANGEBOTE: WAS DER VERKAEUFER VERLANGT (20.12., Stempel `angebotVorgang`). Eine Rechenstelle fuer die Antwort der Verkaeufer-KI.
 *
 * Preis = Richtpreis der Abloese (`abloeseFuerMitStufe`, P1b) und, mit KB1b (`kaeuferVerfuegbarkeit`), nach Verfuegbarkeit: gelistet oder
 * Abgabedruck senkt, nicht gelistet hebt ihn. „Nicht zu haben“ gibt es mit KB1b nach `kvSichtFuer`; ohne KB1b und fuer menschliche Teams
 * (die KI antwortet fuer sie nur mit Delegation) greift allein der Mindestkader. Rein (schreibt nichts).
 */
import { begrenzeForderung, forderungsGrenzeAktivFuer } from "@/lib/market/forderungs-obergrenze";
import { frischVerlaengertGrund, type FrischVerlaengertGrund } from "@/lib/market/verlaengert-sperre";
import { istUnverkaeuflich, UNVERKAEUFLICH_GRUND } from "@/lib/market/unverkaeuflich";
import { kvVerfuegbarkeitPreis } from "@/lib/ai/kaeufer-verfuegbarkeit-kern";
import { kvSichtFuer, neuerKvCache, type KvCache, type KvSicht } from "@/lib/ai/kaeufer-verfuegbarkeit";
import { kaeuferVerfuegbarkeitAktiv } from "@/lib/ai/kaeufer-gebot";
import { rosterMinFuer } from "@/lib/ai/organic-squad/types";
import { istFreigegeben } from "@/lib/contracts/vertrag-freigeben";
import type { GameState } from "@/lib/data/olyDataTypes";
import { abloeseFuerMitStufe } from "@/lib/market/abloese-modell";
import { kaderAmWechselAktiv, kiAbgabeErlaubt, kiEntscheidetAbgabe } from "@/lib/market/erwarteter-kader";
import { kaderPlusFuer, kaderMinPlusFuer } from "@/lib/resolve/kader-regel";
import { interessenFuer, type Interessen } from "@/lib/market/angebot-interessen";
import { interessePreisFuer, type InteressePreis } from "@/lib/market/interesse";
import { interesseStufenAktivFuer } from "@/lib/resolve/interesse-stufen";
import { preisMitAufschlagNormal, preisMitWichtigkeit, wichtigkeitFuer, type Wichtigkeit } from "@/lib/market/spieler-wichtigkeit";
import { normalPreisAktivFuer } from "@/lib/resolve/normal-preis";
import { gueltigerWunschpreis, istGelistet, listenEintragFuer } from "@/lib/market/transferliste";
import { freundschaftBremse } from "@/lib/morale/freundschaft-moral";

/** FREUNDE (26.12.): so viel mehr verlangt eine KI hoechstens fast, wenn der Verkauf im Kader weh tut (`freundschaftBremse`). */
const FREUNDSCHAFT_PREIS_AUFSCHLAG = 0.2;

export type VerkaeuferPreis =
  | { ok: true; richtpreis: number; marktwert: number; richtpreisNormal: number; sicht: KvSicht | null; interessen: Interessen | null; wichtigkeit?: Wichtigkeit | null; interesse?: InteressePreis | null }
  | { ok: false; grund: FrischVerlaengertGrund | "unverkaeuflich" | "nicht_zu_haben" | "kader_am_minimum" | "vertrag_endet" | "kein_preis"; detail?: string | null };

export function verkaeuferPreis(
  gameState: GameState,
  besitzerTeamId: string,
  playerId: string,
  saveId: string | null = null,
  cache: KvCache | null = null,
  /** VERHANDLUNG-INTERESSEN: nur gesetzt, wenn der Stempel gilt (der Aufrufer fragt ihn). Dann fliessen Mitbieter, Rivale und Wechselwunsch dieses Kaeufers in den Preis. */
  interessen: { kaeuferTeamId: string } | null = null,
  /** KI-TAUSCH: der Kaeufer schickt einen Spieler zurueck, der Kader des Verkaeufers bleibt gleich gross, der Mindestkader sperrt dann nicht. */
  mitTausch = false,
  /** VERKAEUFER_WICHTIGKEIT: nur gesetzt, wenn der Stempel gilt UND eine KI antwortet (der Aufrufer fragt beides). Dann verlangt der Klub nach der Wichtigkeit des Spielers. */
  mitWichtigkeit = false,
  /** INTERESSE_STUFEN: wer zahlen würde (zählt selbst als ein ernster Klub, ein Menschen-Gebot nur vor einer zahlenden KI). */
  zahlerTeamId: string | null = null,
): VerkaeuferPreis {
  const rosterEntry = gameState.rosters.find((eintrag) => eintrag.teamId === besitzerTeamId && eintrag.playerId === playerId);
  const spieler = gameState.players.find((eintrag) => eintrag.id === playerId);
  if (!rosterEntry || !spieler) return { ok: false, grund: "kein_preis" };
  if (istUnverkaeuflich(gameState, playerId)) return { ok: false, grund: UNVERKAEUFLICH_GRUND };
  const frischVerlaengert = frischVerlaengertGrund(gameState, playerId);
  if (frischVerlaengert) return { ok: false, grund: frischVerlaengert };
  // VERKAEUFER_WICHTIGKEIT: wer auf der Transferliste steht, soll weg; fuer ihn gilt weder der Aufschlag noch die Aufhebung der Sperre.
  const wichtigZaehlt = mitWichtigkeit && !istGelistet(gameState, besitzerTeamId, rosterEntry.id);
  const kader = gameState.rosters.filter((eintrag) => eintrag.teamId === besitzerTeamId).length;
  // KADER_AM_WECHSEL (22.12.): das Minimum gilt fuer den Kader am Wechseltag, und nur eine KI wird gesperrt; wer selbst entscheidet, wird gewarnt.
  if (!mitTausch) {
    const amMinimum = kaderAmWechselAktiv(gameState)
      ? kiEntscheidetAbgabe(gameState, besitzerTeamId) && !kiAbgabeErlaubt(gameState, besitzerTeamId, playerId)
      : kader <= rosterMinFuer(kaderMinPlusFuer(gameState));
    if (amMinimum) return { ok: false, grund: "kader_am_minimum" };
  }
  // INTERESSE_STUFEN (27.12.): die Nachfrage kommt dann aus der einen Interesse-Liste und wirkt ganz unten, nicht zusätzlich über die Mitbieter.
  const zahler = zahlerTeamId ?? interessen?.kaeuferTeamId ?? null;
  const interesse = interesseStufenAktivFuer(gameState) ? interessePreisFuer(gameState, { playerId, besitzerTeamId, zahlerTeamId: zahler }) : null;
  const wirkung = interessen ? interessenFuer(gameState, { kaeuferTeamId: interessen.kaeuferTeamId, verkaeuferTeamId: besitzerTeamId, playerId }, interesse?.zahlen ?? null) : null;
  const faktoren = wirkung ? { nachfrage: wirkung.nachfrage, wechselwunsch: wirkung.wechselwunsch } : {};
  const erg = abloeseFuerMitStufe(gameState, spieler, rosterEntry, { ohneStempel: true, saveId, ...faktoren });
  if (!erg) return { ok: false, grund: "kein_preis" };
  if (erg.ergebnis.abloesefrei) return { ok: false, grund: "vertrag_endet" };
  const normal = erg.ergebnis.richtpreis;
  const neuerNormalpreis = normalPreisAktivFuer(gameState);
  let richtpreis = normal;
  let sicht: KvSicht | null = null;
  if (kaeuferVerfuegbarkeitAktiv(gameState)) {
    sicht = kvSichtFuer(gameState, cache ?? neuerKvCache(gameState), besitzerTeamId, playerId);
    // VERKAEUFER_WICHTIGKEIT: „unverzichtbar“ heisst teuer, nicht unverkaeuflich; nur der Mindestkader (oben bzw. hier) sperrt.
    if (sicht?.status === "nicht-zu-haben" && !(wichtigZaehlt && (mitTausch || sicht.grund !== "Kader am Minimum"))) return { ok: false, grund: "nicht_zu_haben", detail: sicht.grund };
    if (sicht) {
      const ohneDruck =
        !sicht.zuHaben && sicht.abgabedruck > 0
          ? abloeseFuerMitStufe(gameState, spieler, rosterEntry, { ohneStempel: true, saveId, abgabedruck: 0, ...faktoren })?.ergebnis.richtpreis ?? normal
          : normal;
      // NORMALPREIS: der Aufpreis „nicht gelistet“ entfaellt, wo der Aufschlag fuer Wichtigkeit dieselbe Aussage traegt (sonst zaehlte sie doppelt).
      richtpreis =
        neuerNormalpreis && wichtigZaehlt && !sicht.zuHaben ? ohneDruck : kvVerfuegbarkeitPreis({ richtpreis: normal, richtpreisOhneDruck: ohneDruck, zuHaben: sicht.zuHaben, bedeutung: sicht.bedeutung }).preis;
    }
  }
  // WUNSCHPREIS (22.12.): wer einen nennt, verlangt den, nicht den gerechneten Richtpreis (Bedeutung, Interessen und Druck sind darin schon sein Urteil).
  const wunschpreis = gueltigerWunschpreis(listenEintragFuer(gameState, besitzerTeamId, playerId)?.wunschpreis);
  richtpreis = wunschpreis ?? richtpreis;
  if (!(richtpreis > 0)) return { ok: false, grund: "kein_preis" };
  const wichtigkeit = wichtigZaehlt
    ? wichtigkeitFuer(gameState, { verkaeuferTeamId: besitzerTeamId, playerId, wechsel: wirkung?.wechsel ?? null, willAbgeben: sicht?.zuHaben === true || istFreigegeben(gameState, rosterEntry) })
    : null;
  if (wichtigkeit) {
    const f = erg.ergebnis.faktoren;
    richtpreis = neuerNormalpreis
      ? preisMitAufschlagNormal(richtpreis, erg.ergebnis.marktwert * f.wechselwunsch * f.nachfrage, wichtigkeit, erg.ergebnis.marktwert, forderungsGrenzeAktivFuer(gameState) ? f.vertrag : 1)
      : preisMitWichtigkeit(richtpreis, erg.ergebnis.marktwert, wichtigkeit.faktor);
  }
  // FREUNDE: wie im Verkaufsplan rechnet die KI den Moralverlust mit; wer gelistet ist, soll weg. Ohne Regel ist die Bremse 0.
  if (kiEntscheidetAbgabe(gameState, besitzerTeamId) && !istGelistet(gameState, besitzerTeamId, rosterEntry.id)) {
    const bremse = freundschaftBremse(gameState, playerId, besitzerTeamId);
    if (bremse > 0) richtpreis = Math.round(richtpreis * (1 + FREUNDSCHAFT_PREIS_AUFSCHLAG * bremse) * 100) / 100;
  }
  // INTERESSE_STUFEN: wer einen Wunschpreis nennt, hat die Nachfrage darin schon berücksichtigt.
  if (interesse && wunschpreis == null && interesse.aufschlag.gesamt > 0) richtpreis = Math.round(richtpreis * (1 + interesse.aufschlag.gesamt) * 100) / 100;
  // FORDERUNGS_GRENZE (Chris 28.12.): eine KI verlangt mit allen Zuschlaegen nie mehr als die Obergrenze; der genannte Wunschpreis eines Menschen bleibt. KI-Listenpreise sind Wunschpreise und zaehlen mit.
  const wunschVomMenschen = wunschpreis != null && listenEintragFuer(gameState, besitzerTeamId, playerId)?.quelle !== "ki";
  if (!wunschVomMenschen && kiEntscheidetAbgabe(gameState, besitzerTeamId)) richtpreis = begrenzeForderung(gameState, richtpreis, erg.ergebnis.marktwert);
  return { ok: true, richtpreis, marktwert: erg.ergebnis.marktwert, richtpreisNormal: normal, sicht, interessen: wirkung, ...(wichtigkeit ? { wichtigkeit } : {}), ...(interesse ? { interesse } : {}) };
}
