"use client";

/**
 * VERTRAGSLÄNGE AM PICK (Stempel `draftLaufzeit`, Doku `docs/regeln/draft-laufzeit.md`, Mockup `abnahme/draft-vertrag-23-12`).
 * Fünf Chips 1 bis 5 Saisons, die Wunschlänge ist vorgewählt. Die Prozente sind Gehalt gegenüber dem Listenpreis im Brett; gebucht wird mit
 * derselben Rechnung (`lib/draft/draft-laufzeit.ts`), die Seite rechnet keine Preise selbst.
 */
import { useEffect, useState } from "react";

import { saisonsText, bisEinschlText } from "@/lib/contracts/vertragsende";
import type { DraftLaufzeitAngebot } from "@/lib/draft/draft-laufzeit";

export type DraftLaufzeitSicht = {
  angebot: DraftLaufzeitAngebot | null;
  /** Gewählte Länge, `null` solange kein Angebot da ist (dann pickt der Server mit der Wunschlänge). */
  laufzeit: number | null;
  /** Gehaltsfaktor der gewählten Länge (1 ohne Angebot). */
  faktor: number;
  waehle: (laufzeit: number) => void;
};

/**
 * Holt das Angebot für den ausgewählten Spieler und merkt die Wahl je Spieler. `schluessel` sagt, wann neu gefragt wird; `laden` liest nur.
 */
export function useDraftLaufzeit(input: {
  aktiv: boolean;
  playerId: string | null;
  schluessel: string;
  laden: (playerId: string) => Promise<DraftLaufzeitAngebot | null>;
}): DraftLaufzeitSicht {
  const { aktiv, playerId, schluessel, laden } = input;
  const [stand, setStand] = useState<{ playerId: string; angebot: DraftLaufzeitAngebot | null } | null>(null);
  const [wahl, setWahl] = useState<{ playerId: string; laufzeit: number } | null>(null);

  useEffect(() => {
    if (!aktiv || !playerId) return undefined;
    let abgebrochen = false;
    void laden(playerId).then((angebot) => {
      if (!abgebrochen) setStand({ playerId, angebot });
    });
    return () => {
      abgebrochen = true;
    };
  }, [aktiv, playerId, schluessel, laden]);

  const angebot = aktiv && stand && stand.playerId === playerId ? stand.angebot : null;
  const laufzeit = angebot ? (wahl && wahl.playerId === playerId ? wahl.laufzeit : angebot.wunsch) : null;
  const faktor = angebot?.zeilen.find((z) => z.laufzeit === laufzeit)?.faktor ?? 1;
  return { angebot, laufzeit, faktor, waehle: (l) => playerId && setWahl({ playerId, laufzeit: l }) };
}

/** „+21 %“, „−3,5 %“, „±0 %“. */
function prozentText(faktor: number): string {
  const wert = Math.round((faktor - 1) * 1000) / 10;
  if (wert === 0) return "±0 %";
  return `${wert > 0 ? "+" : "−"}${String(Math.abs(wert)).replace(".", ",")} %`;
}

export function VertragWahl({ sicht, name, listenpreis }: { sicht: DraftLaufzeitSicht; name: string; listenpreis: string }) {
  const { angebot, laufzeit, waehle } = sicht;
  if (!angebot || laufzeit == null) return null;
  const zeile = angebot.zeilen.find((z) => z.laufzeit === laufzeit)!;
  const ende = zeile.endeSaison;
  const zuKurz = laufzeit < angebot.mindest;
  const zuLang = laufzeit > angebot.hoechst;
  const wunschSatz =
    angebot.mindest === angebot.hoechst
      ? `${name} will ${saisonsText(angebot.wunsch)}.`
      : `${name} will ${angebot.mindest} bis ${angebot.hoechst} Saisons, am liebsten ${angebot.wunsch}.`;
  return (
    <div className="vtr" data-testid="draft-vertrag">
      <h4>Vertrag <span>{saisonsText(laufzeit)} · {bisEinschlText(ende)}</span></h4>
      <div className="chips" role="group" aria-label="Vertragslänge">
        {angebot.zeilen.map((z) => {
          const imFenster = z.laufzeit >= angebot.mindest && z.laufzeit <= angebot.hoechst;
          const teurer = z.faktor > 1.0001;
          const billiger = z.faktor < 0.9999;
          return (
            <button
              key={z.laufzeit}
              type="button"
              className={`${z.laufzeit === laufzeit ? "an" : ""}${imFenster ? " fen" : ""}`}
              aria-pressed={z.laufzeit === laufzeit}
              title={`${saisonsText(z.laufzeit)}, ${bisEinschlText(z.endeSaison)}: Gehalt ${prozentText(z.faktor)} zum Listenpreis`}
              onClick={() => waehle(z.laufzeit)}
              data-testid={`draft-laufzeit-chip-${z.laufzeit}`}
            >
              {z.laufzeit === angebot.wunsch ? <em>Wunsch</em> : null}
              <b>{z.laufzeit} S.</b>
              <small className={teurer ? "teurer" : billiger ? "billiger" : ""}>{prozentText(z.faktor)}</small>
            </button>
          );
        })}
      </div>
      <p data-testid="draft-vertrag-satz">
        {zuKurz ? (
          <><b className="warn">{name} will mindestens {saisonsText(angebot.mindest)}.</b> {saisonsText(laufzeit)} geht, kostet aber {prozentText(zeile.faktor).replace("+", "")} mehr Gehalt. {ende == null ? "" : `Der Vertrag endet schon nach Saison ${ende}.`}</>
        ) : zuLang ? (
          <><b className="warn">{name} will höchstens {saisonsText(angebot.hoechst)}.</b> {saisonsText(laufzeit)} {zeile.faktor > 1.0001 ? `kosten ${prozentText(zeile.faktor).replace("+", "")} mehr Gehalt` : "gehen, ohne Nachlass"}.</>
        ) : (
          <><b>{wunschSatz}</b> Die Prozente zeigen das Gehalt gegenüber dem Listenpreis im Brett ({listenpreis}).</>
        )}
      </p>
    </div>
  );
}

/** „Verträge enden nach S1 bis S5“: die eigenen Verträge je Endsaison, der ausgewählte Spieler zählt mit seiner gewählten Länge dazu. */
export function VertragsEnden({ enden, neu, ersteSaison }: { enden: readonly number[]; neu: number | null; ersteSaison: number }) {
  return (
    <div className="vte" data-testid="draft-vertrags-enden">
      <span>Verträge enden nach</span>
      {enden.map((anzahl, i) => {
        const dazu = neu === i + 1;
        return (
          <div key={i} className={dazu ? "an" : ""} title={`${anzahl} ${anzahl === 1 ? "Vertrag endet" : "Verträge enden"} nach Saison ${ersteSaison + i}`}>
            <small>S{ersteSaison + i}</small>
            <b className="t">{anzahl}{dazu ? ` → ${anzahl + 1}` : ""}</b>
          </div>
        );
      })}
    </div>
  );
}
