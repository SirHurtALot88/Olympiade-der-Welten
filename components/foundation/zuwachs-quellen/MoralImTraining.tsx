"use client";

import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import type { GameState } from "@/lib/data/olyDataTypes";
import { MORAL_VERHALTEN_ZAHLEN, moralTrainingsErklaerung, type MoralTrainingErklaerung } from "@/lib/morale/moral-verhalten";

/** Prozent aus einem Faktor, eine Nachkommastelle, mit Vorzeichen. */
function prozent(faktor: number): { text: string; ton: string } {
  const wert = Math.round((faktor - 1) * 1000) / 10;
  const betrag = Math.abs(wert).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return wert > 0 ? { text: `+${betrag} %`, ton: "is-plus" } : wert < 0 ? { text: `−${betrag} %`, ton: "is-minus" } : { text: `${betrag} %`, ton: "" };
}

function aufzaehlung(namen: string[]): string {
  if (namen.length > 3) return `${namen.slice(0, 2).join(", ")} und ${namen.length - 2} weitere`;
  return namen.length > 1 ? `${namen.slice(0, -1).join(", ")} und ${namen[namen.length - 1]}` : (namen[0] ?? "");
}

/** Überschrift und Satz zu den Erfahrenen. Der Wert zählt gegen den Schnitt der Liga, darum die Fälle „weniger als anderswo“. */
function erfahreneText(e: MoralTrainingErklaerung, namen: string[]): { titel: string; satz: string } {
  const wer = aufzaehlung(namen);
  const mehr = namen.length > 1;
  if (e.erfahrenenSumme > 0 && e.hilfe >= 1) return { titel: "Zufriedene Erfahrene im Kader", satz: `${wer} ${mehr ? "helfen" : "hilft"} den Jungen` };
  if (e.erfahrenenSumme < 0 && e.hilfe <= 1) return { titel: "Unzufriedene Erfahrene im Kader", satz: `${wer} ${mehr ? "bremsen" : "bremst"} die Jungen` };
  if (e.erfahrenenSumme > 0) return { titel: "Erfahrene im Kader", satz: `${wer} ${mehr ? "helfen" : "hilft"}, aber weniger als anderswo in der Liga` };
  if (e.erfahrenenSumme < 0) return { titel: "Erfahrene im Kader", satz: `${wer} ${mehr ? "bremsen" : "bremst"}, aber weniger als anderswo in der Liga` };
  return { titel: "Erfahrene im Kader", satz: `Niemand ab ${MORAL_VERHALTEN_ZAHLEN.hilfe.erfahrenAb} Jahren, gerechnet gegen den Schnitt der Liga` };
}

/**
 * „Moral im Training“ im Kasten „Woher der Zuwachs kommt“ (26.12., Skizze `menschen-knoepfe-26-12/3-moral-im-training.png`):
 * eine Zeile, der Rest im Hover. Dieselben Zahlen wie die Buchung (`moralTrainingsFaktor`); ohne Regel oder Moralstand nichts.
 */
export function MoralImTraining({ gameState, playerId, teamId }: { gameState: GameState; playerId: string; teamId: string }) {
  const e = moralTrainingsErklaerung(gameState, playerId, teamId, gameState.matchdayState?.matchdayId);
  if (!e) return null;
  const gesamt = prozent(e.gesamt);
  const eigene = prozent(e.moral);
  const hilfe = prozent(e.hilfe);
  const erfahrene = erfahreneText(e, e.erfahrene.map((id) => gameState.players.find((p) => p.id === id)?.name ?? id));
  return (
    <HoverKarte<HTMLParagraphElement>
      klasse="zq-moral-karte"
      inhalt={
        <>
          <p className="zqm-titel">Moral im Training {gesamt.text}</p>
          <div className="zqm-zeile">
            <b>
              Eigene Moral {Math.round(e.eigeneMoral)} <span className={eigene.ton}>{eigene.text}</span>
            </b>
            <small>verglichen mit Gleichaltrigen in der Liga</small>
          </div>
          {e.jung ? (
            <div className="zqm-zeile">
              <b>
                {erfahrene.titel} <span className={hilfe.ton}>{hilfe.text}</span>
              </b>
              <small>{erfahrene.satz}</small>
            </div>
          ) : null}
          <p className="zqm-fuss">Zählt für Training und Grundentwicklung, nicht für die Leistung im Spiel.</p>
        </>
      }
    >
      {(p) => (
        <p {...p} className="zq-kopf zq-moral" tabIndex={0} data-testid="zuwachs-moral">
          <span>Moral im Training</span> <b className={gesamt.ton}>{gesamt.text}</b>
        </p>
      )}
    </HoverKarte>
  );
}
