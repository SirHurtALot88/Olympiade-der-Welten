"use client";

import { AbschlussKarteLaden } from "@/app/foundation/abschluss/AbschlussKarte";
import { istFreigegeben } from "@/lib/contracts/vertrag-freigeben";
import { useEffect, useState } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { vorvertraegeDerSaison, vorvertragAbSpieltag, vorvertragBestes, vorvertragEntscheidetNach, vorvertragFensterOffen, vorvertragZugesagt } from "@/lib/market/vorvertrag-lesen";
import type { VorvertragAnsicht } from "@/lib/market/vorvertrag-ansicht";
import { vorvertragAktivFuer } from "@/lib/resolve/vorvertrag";
import { geld } from "./bausteine";
import type { AngebotWeg } from "./TabVertrag";
import { KonkurrenzKasten } from "@/app/foundation/shared/KonkurrenzKasten";
import { HandgeldExtra } from "@/app/foundation/transfermarkt-modern/HandgeldExtra";
import { handgeldBonusFuer } from "@/lib/market/handgeld-aufschlag";
import { konkurrenzVorvertrag } from "@/lib/market/konkurrenz";
import { pronomen } from "@/lib/text/pronomen";
import { laufzeitAuswahlText, naechsteSaisonNummer } from "@/lib/contracts/vertragsende";

const GRUND: Record<string, string> = {
  kein_fenster: "Gerade kann niemand angesprochen werden.",
  nicht_ansprechbar: "Er kann nicht mehr angesprochen werden.",
  eigenes_team: "Das ist dein eigener Spieler.",
  schon_angeboten: "Du hast ihm schon ein Angebot gemacht.",
  zu_viele_offene: "Höchstens drei offene Angebote.",
  eingabe_ungueltig: "Gib ein Gehalt über 0 und 1 bis 5 Saisons ein.",
  kader_voll: "Dein Kader für die nächste Saison ist voll.",
  vorstand_gehalt: "Der Vorstand gibt so viel Gehalt nicht frei.",
  budget_reicht_nicht: "Das Geld reicht nicht für das Handgeld.",
  gehalt_zu_niedrig: "Dafür kommt er nicht.",
  laufzeit_passt_nicht: "Die Laufzeit passt ihm nicht.",
  lehnt_ab: "Er will nicht zu euch, auch nicht für mehr Geld.",
};

const zahlText = (wert: number) => geld(wert, 1);
/** Vorbelegung des Feldes: deutsche Schreibweise, eine Nachkommastelle, AUFgerundet (nie unter seiner Forderung). */
const gehaltFeld = (wert: number) => (Math.ceil(wert * 10 - 1e-6) / 10).toFixed(1).replace(".", ",");

/**
 * VORVERTRAG (22.12., Stempel `vorvertrag`): im Vertrag-Tab eines fremden Spielers mit auslaufendem Vertrag. Direktes Gespraech mit dem Spieler, keine Abloese,
 * der alte Klub wird nicht gefragt. Er wechselt zum Saisonende.
 */
export function VorvertragKasten({ data, gameState, weg }: { data: PlayerDetailDrawerData; gameState: GameState; weg: AngebotWeg }) {
  const eintrag = gameState.rosters.find((r) => r.playerId === data.playerId) ?? null;
  const zeigen = vorvertragAktivFuer(gameState) && eintrag != null && eintrag.contractLength === 1 && Boolean(weg.vorvertrag) && Boolean(weg.meinTeamId) && eintrag.teamId !== weg.meinTeamId;
  const offen = zeigen && vorvertragFensterOffen(gameState);
  const zugesagt = zeigen ? vorvertragZugesagt(gameState, data.playerId) : null;
  const marke = `${data.playerId}:${gameState.season.currentMatchday}:${vorvertraegeDerSaison(gameState).map((v) => `${v.id}${v.status}`).join("")}`;
  const [ansicht, setAnsicht] = useState<VorvertragAnsicht | null>(null);
  const [gehalt, setGehalt] = useState("");
  const [laufzeit, setLaufzeit] = useState(2);
  const [extra, setExtra] = useState(0);
  const [nachbessern, setNachbessern] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!offen || !weg.vorvertrag) return;
    let weiter = true;
    void weg.vorvertrag(data.playerId, "vorvertrag_lesen").then((antwort) => {
      if (!weiter || !antwort.ansicht) return;
      setAnsicht(antwort.ansicht);
      const wunsch = antwort.ansicht.wunsch;
      if (wunsch?.gehalt != null) setGehalt(gehaltFeld(wunsch.gehalt));
      if (wunsch) setLaufzeit(wunsch.laufzeit);
    });
    return () => {
      weiter = false;
    };
  }, [offen, marke]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!zeigen || !eintrag) return null;
  const meins = vorvertraegeDerSaison(gameState).find((v) => v.playerId === data.playerId && v.zielTeamId === weg.meinTeamId && (v.status === "offen" || v.status === "zugesagt" || v.status === "abgelehnt")) ?? null;
  const ab = vorvertragAbSpieltag(gameState);
  const gehaltZahl = Number(gehalt.replace(",", ".")) || 0;
  const wunsch = ansicht?.wunsch ?? null;
  const mitExtra = wunsch?.aufschlagMoeglich ?? false;
  const handgeldSumme = wunsch ? Math.round((gehaltZahl * wunsch.handgeldAnteil + (mitExtra ? extra : 0)) * 100) / 100 : 0;
  const laeuft = meins?.status === "offen" ? meins : null;
  const formular = !laeuft || (mitExtra && nachbessern);

  const bieten = async () => {
    if (!weg.vorvertrag) return;
    setBusy(true);
    const antwort = await weg.vorvertrag(data.playerId, "vorvertrag_bieten", { gehalt: gehaltZahl, laufzeit, ...(mitExtra && extra > 0 ? { handgeldAufschlag: extra } : {}) });
    setBusy(false);
    const erwartet = antwort.erwartet != null ? ` Er erwartet etwa ${zahlText(antwort.erwartet)} je Saison.` : "";
    if (antwort.ok) setNachbessern(false);
    setMeldung(antwort.ok ? "Angebot liegt bei ihm." : `${GRUND[antwort.reason ?? ""] ?? "Angebot nicht möglich."}${erwartet}${laeuft ? " Dein bisheriges Angebot bleibt liegen." : ""}`);
  };

  return (
    <div className="spr-vor" data-testid="spielerprofil-vorvertrag">
      <h4>Vorvertrag: Wechsel zum Saisonende</h4>
      {istFreigegeben(gameState, eintrag) ? <span data-testid="vorvertrag-freigegeben">Wird nicht verlängert.</span> : null}
      {zugesagt && zugesagt.bestaetigungOffen && zugesagt.zielTeamId === weg.meinTeamId && weg.abschluss ? (
        <AbschlussKarteLaden kontext={weg.abschluss.kontext} art="vorvertrag" id={zugesagt.id} onFertig={() => weg.abschluss?.onFertig()} />
      ) : zugesagt ? (
        <span data-testid="vorvertrag-zugesagt">
          Er hat bei <b>{zugesagt.ausland?.name ?? gameState.teams.find((t) => t.teamId === zugesagt.zielTeamId)?.name ?? zugesagt.zielTeamId}</b> unterschrieben und wechselt zum Saisonende.
        </span>
      ) : !offen ? (
        <span>{ab != null && gameState.season.currentMatchday <= ab ? `Ab Spieltag ${ab} kannst du ihn direkt ansprechen, ohne Ablöse.` : "Gerade kann er nicht angesprochen werden."}</span>
      ) : (
        <>
          <KonkurrenzKasten konkurrenz={konkurrenzVorvertrag(gameState, weg.meinTeamId!, data.playerId)} pr={pronomen(data.gender)} testid="konkurrenz-vorvertrag" />
          {laeuft ? (
            <>
              <span data-testid="vorvertrag-laeuft">
                Dein Angebot: <b>{zahlText(laeuft.gehalt)}</b> je Saison, {laufzeitAuswahlText(gameState, laeuft.laufzeit, naechsteSaisonNummer(gameState))}
                {laeuft.handgeld && laeuft.handgeld.betrag > 0 ? <>, Handgeld <b>{zahlText(laeuft.handgeld.betrag)}</b></> : null}. Er entscheidet nach Spieltag {vorvertragEntscheidetNach(gameState, data.playerId)}.
              </span>
              <div className="spr-knreihe">
                {mitExtra && !nachbessern ? (
                  <button
                    type="button"
                    className="spr-kn is-gold"
                    disabled={busy}
                    onClick={() => {
                      setGehalt(gehaltFeld(laeuft.gehalt));
                      setLaufzeit(laeuft.laufzeit);
                      setExtra(laeuft.handgeldAufschlag ?? 0);
                      setNachbessern(true);
                      setMeldung(null);
                    }}
                    data-testid="vorvertrag-nachbessern"
                  >
                    Nachbessern
                  </button>
                ) : null}
                <button type="button" className="spr-kn" disabled={busy} onClick={() => void weg.vorvertrag?.(data.playerId, "vorvertrag_zurueck", { angebotId: laeuft.id })}>
                  Zurückziehen
                </button>
              </div>
            </>
          ) : (
            <span>Du sprichst direkt mit ihm, ohne Ablöse und ohne seinen Klub. Er wechselt zum Saisonende.{meins?.status === "abgelehnt" ? " Dein letztes Angebot hat er abgelehnt." : ""}</span>
          )}
          {formular ? (
            <>
              <div className="spr-zeile">
                <span>Gehalt je Saison</span>
                <input className="spr-kn" inputMode="decimal" style={{ width: "7em", background: "var(--bc-flaeche-3)", justifyContent: "flex-end", textAlign: "right" }} value={gehalt} onChange={(e) => setGehalt(e.target.value)} data-testid="vorvertrag-gehalt" />
              </div>
              <div className="spr-zeile">
                <span>Laufzeit</span>
                <select className="spr-kn" style={{ width: "12em" }} value={laufzeit} onChange={(e) => setLaufzeit(Number(e.target.value))} data-testid="vorvertrag-laufzeit">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {laufzeitAuswahlText(gameState, n, naechsteSaisonNummer(gameState))}
                    </option>
                  ))}
                </select>
              </div>
              {wunsch ? (
                <div className="spr-zeile">
                  <span>Handgeld (beim Wechsel)</span>
                  <strong data-testid="vorvertrag-handgeld">{zahlText(handgeldSumme)}</strong>
                </div>
              ) : null}
              {mitExtra ? <HandgeldExtra wert={extra} max={gehaltZahl || wunsch?.gehalt || 1} bonus={handgeldBonusFuer(extra, gehaltZahl, wunsch?.handgeldWert ? { laufzeit, vorneSchwer: wunsch.handgeldWert.vorneSchwer } : null)} gesperrt={busy} onAendern={setExtra} faellig="Bis zum Wechsel zurückgelegt, dann bezahlt." /> : null}
              <div className="spr-knreihe">
                <button type="button" className="spr-kn is-gold" disabled={busy || !(gehaltZahl > 0)} onClick={() => void bieten()} data-testid="vorvertrag-anbieten">
                  {laeuft ? "Neues Angebot abgeben" : "Vorvertrag anbieten"}
                </button>
              </div>
            </>
          ) : null}
        </>
      )}
      {meldung ? <span data-testid="vorvertrag-meldung">{meldung}</span> : null}
    </div>
  );
}

/** Beim eigenen Spieler: wer wirbt um ihn, was bietet er, wann entscheidet er sich. */
export function VorvertragEigen({ data, gameState }: { data: PlayerDetailDrawerData; gameState: GameState }) {
  if (!vorvertragAktivFuer(gameState)) return null;
  const alle = vorvertraegeDerSaison(gameState).filter((v) => v.playerId === data.playerId && (v.status === "offen" || v.status === "zugesagt"));
  if (alle.length === 0) return null;
  const klub = (v: (typeof alle)[number]) => v.ausland?.name ?? gameState.teams.find((t) => t.teamId === v.zielTeamId)?.name ?? v.zielTeamId;
  const beste = vorvertragBestes(gameState, data.playerId);
  return (
    <div className="spr-vor" data-testid="spielerprofil-vorvertrag-eigen">
      <h4>Andere Klubs werben um ihn</h4>
      {alle.map((v) => (
        <div className="spr-zeile" key={v.id}>
          <span>
            {klub(v)}
            <small>{v.status === "zugesagt" ? (v.bestaetigungOffen ? "noch nicht fest" : "unterschrieben") : v === beste ? "vorn" : ""}</small>
          </span>
          <strong>{zahlText(v.gehalt)}</strong>
        </div>
      ))}
      <span>
        {alle.some((v) => v.status === "zugesagt")
          ? "Er geht zum Saisonende ablösefrei."
          : `Er entscheidet nach Spieltag ${vorvertragEntscheidetNach(gameState, data.playerId)}. Verlängere vorher mit genug Gehalt, sonst geht er zum Saisonende ablösefrei.`}
      </span>
    </div>
  );
}
