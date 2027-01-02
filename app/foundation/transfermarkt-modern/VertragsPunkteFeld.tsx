"use client";

/**
 * ROLLE & KLAUSELN (Doku `docs/regeln/vertrags-punkte.md`): die Zusagen neben Gehalt und Laufzeit. Eine Komponente für jeden Tisch;
 * zugeklappt steht die aktuelle Zusage in einer Zeile, „Forderung annehmen“ bleibt so ein Klick. Alle Zahlen kommen aus der Vorschau
 * (`VertragsPunkteAnsicht`), hier wird nichts nachgerechnet.
 */
import { useState } from "react";

import { betragC } from "@/app/foundation/transfermarkt-modern/tm-format";
import type { VertragsPunkteAnsicht, VertragsPunkteWahl } from "@/lib/contracts/vertrags-punkte";
import { ausstiegBetragAus } from "@/lib/market/klauseln";
import { ErfolgsFeld } from "@/app/foundation/transfermarkt-modern/ErfolgsFeld";
import { gesamtPunkteFaktor } from "@/lib/contracts/vertrags-punkte";
import { PraemienWahlFeld } from "@/app/foundation/praemie/PraemienWahlFeld";

import "./vertrags-punkte-feld.css";

/** „Gehalt −3 %“ / „+4 %“ / „gleich“. */
function wirkung(prozent: number): string {
  if (Math.abs(prozent) < 0.05) return "±0 %";
  const zahl = Math.abs(prozent).toLocaleString("de-DE", { maximumFractionDigits: 1 });
  return `${prozent > 0 ? "+" : "−"}${zahl} %`;
}

const ton = (prozent: number) => (prozent > 0.05 ? "teurer" : prozent < -0.05 ? "billiger" : "");

const vielfachesText = (v: number) => `${v.toLocaleString("de-DE", { maximumFractionDigits: 1 })}×`;

/** Was die Prämie spart (Gehalt je Saison) und was sie höchstens kostet. */
function praemieBilanz(p: NonNullable<VertragsPunkteAnsicht["praemie"]>): string {
  if (p.gehalt == null || p.jeEinsatz == null) return "";
  const spart = p.gehalt * ((100 + p.prozentOhne) / (100 + p.prozentMit) - 1);
  const kostet = p.einsaetze * p.jeEinsatz;
  return `Spart etwa ${betragC(spart, 2)} Gehalt je Saison, kostet höchstens ${betragC(kostet, 2)}${p.neu ? " je Saison" : ""}.`;
}

export function VertragsPunkteFeld({
  ansicht,
  eigeneWahl = null,
  gesperrt = false,
  schwebend = false,
  onWahl,
}: {
  ansicht: VertragsPunkteAnsicht;
  /** Die eigene, vielleicht noch nicht gerechnete Wahl: sonst überschreibt ein schneller zweiter Klick den ersten. */
  eigeneWahl?: VertragsPunkteWahl | null;
  gesperrt?: boolean;
  /** Am Tisch klappt der Inhalt über das Folgende, statt Laufzeit und Chancen aus dem Fenster zu schieben. */
  schwebend?: boolean;
  onWahl: (wahl: VertragsPunkteWahl) => void;
}) {
  const [offen, setOffen] = useState(false);
  const { rolle, ausstieg, praemie } = ansicht;
  const wahl = eigeneWahl ?? ansicht.wahl;
  const aendere = (teil: Partial<VertragsPunkteWahl>) => onWahl({ ...wahl, ...teil });
  const rollenName = rolle?.optionen.find((o) => o.key === wahl.rolle)?.name;
  const rollenOption = rolle?.optionen.find((o) => o.key === wahl.rolle);
  const gesamt = (gesamtPunkteFaktor(ansicht) - 1) * 100;
  // 01.01.: die Zahl am Kopf wurde als Laufzeit-Aufschlag gelesen, darum steht davor, wofür sie gilt.
  const nurRolle = rolle != null && !(ausstieg && wahl.ausstiegVielfaches != null) && !(praemie && wahl.einsatzPraemie) && !wahl.erfolg?.length;
  const kurz = [
    rollenName ?? (rolle ? "keine Rollenzusage" : null),
    ausstieg ? (wahl.ausstiegVielfaches != null ? `Klausel ${betragC(ausstiegBetragAus(ausstieg.basis, wahl.ausstiegVielfaches))}` : "keine Klausel") : null,
    praemie ? (wahl.einsatzPraemie ? "Einsatzprämie" : "keine Prämie") : null,
    wahl.erfolg?.length ? `${wahl.erfolg.length}× Boni` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const verlangt = [ausstieg?.gefordert ? "eine Ausstiegsklausel" : null, praemie?.gefordert ? "eine Einsatzprämie" : null].filter(Boolean).join(" und ");
  const versprochen = rolle
    ? [
        rolle.versprochen.star ? `${rolle.versprochen.star}× Star` : null,
        rolle.versprochen.schluessel ? `${rolle.versprochen.schluessel}× Schlüssel` : null,
        rolle.versprochen.stamm ? `${rolle.versprochen.stamm}× Stamm` : null,
      ]
        .filter(Boolean)
        .join(", ")
    : "";

  return (
    <div className={`vpf${offen ? " offen" : ""}${schwebend ? " schwebend" : ""}`} data-testid="vertrags-punkte">
      <button type="button" className="vpf-kopf" aria-expanded={offen} onClick={() => setOffen((v) => !v)} data-testid="vertrags-punkte-auf">
        <span className="vpf-titel">Rolle, Klauseln &amp; Boni</span>
        <span className="vpf-kurz" data-testid="vertrags-punkte-kurz">{kurz}</span>
        <b className={`t ${ton(gesamt)}`} title="Wirkung auf seine Gehaltsforderung"><small>{nurRolle ? "Rolle " : "dafür "}</small>{wirkung(gesamt)}</b>
        <i aria-hidden>{offen ? "▴" : "▾"}</i>
      </button>
      {verlangt ? <p className="vpf-verlangt" data-testid="vertrags-punkte-verlangt">Verlangt {verlangt}.</p> : null}
      {offen ? (
        <div className="vpf-inhalt">
          {ansicht.erfolg ? <ErfolgsFeld erfolg={ansicht.erfolg} boni={wahl.erfolg ?? []} gesperrt={gesperrt} onBoni={(erfolg) => aendere({ erfolg })} /> : null}
          {rolle ? (
            <>
              <div className="vpf-rollen" role="group" aria-label="Versprochene Rolle">
                {rolle.offen ? (
                  <button type="button" className={wahl.rolle == null ? "an" : ""} aria-pressed={wahl.rolle == null} disabled={gesperrt} title="Ohne Zusage" onClick={() => aendere({ rolle: null })} data-testid="vertrags-rolle-keine">
                    <b>Keine</b>
                    <small className="t">±0 %</small>
                  </button>
                ) : null}
                {rolle.optionen.map((o) => (
                  <button
                    key={o.key}
                    type="button"
                    className={`${wahl.rolle === o.key ? "an" : ""}${rolle.erwartet === o.key ? " wunsch" : ""}`}
                    aria-pressed={wahl.rolle === o.key}
                    disabled={gesperrt}
                    title={`${o.satz} (${o.einsaetze} Einsätze)${rolle.erwartet === o.key ? " — Wunschrolle" : ""}`}
                    onClick={() => aendere({ rolle: o.key })}
                    data-testid={`vertrags-rolle-${o.key}`}
                  >
                    <b>{o.name}</b>
                    <small className={`t ${ton(o.prozent)}`}>{rolle.erwartet === o.key ? "Wunsch" : wirkung(o.prozent)}</small>
                    <small className="t vpf-eins">{o.einsaetze} Einsätze</small>
                  </button>
                ))}
              </div>
              <p className="vpf-hin">
                {rollenOption ? `${rollenOption.satz.replace(/\.$/, "")}: mindestens ${rollenOption.einsaetze} Einsätze. ` : ""}
                <span data-testid="vertrags-versprochen">{versprochen ? `Schon versprochen: ${versprochen}.` : "Noch keine Stammrolle versprochen."}</span>
              </p>
            </>
          ) : null}
          {ausstieg ? (
            <div className="vpf-zeile">
              <button
                type="button"
                className={`vpf-schalter${wahl.ausstiegVielfaches != null ? " an" : ""}`}
                role="switch"
                aria-checked={wahl.ausstiegVielfaches != null}
                disabled={gesperrt}
                onClick={() => aendere({ ausstiegVielfaches: wahl.ausstiegVielfaches != null ? null : ausstieg.wunsch })}
                data-testid="vertrags-ausstieg"
              >
                <i aria-hidden />
                Ausstiegsklausel
              </button>
              {wahl.ausstiegVielfaches != null ? (
                <span className="vpf-hoehe" title="Zu diesem Preis darf ihn ein anderer Klub holen">
                  <button type="button" aria-label="Klausel niedriger" disabled={gesperrt || wahl.ausstiegVielfaches <= ausstieg.min + 0.001} onClick={() => aendere({ ausstiegVielfaches: wahl.ausstiegVielfaches! - ausstieg.schritt })}>−</button>
                  <b className="t" data-testid="vertrags-ausstieg-betrag">{betragC(ausstiegBetragAus(ausstieg.basis, wahl.ausstiegVielfaches))}</b>
                  <small>{vielfachesText(wahl.ausstiegVielfaches)}</small>
                  <button type="button" aria-label="Klausel höher" disabled={gesperrt || wahl.ausstiegVielfaches >= ausstieg.max - 0.001} onClick={() => aendere({ ausstiegVielfaches: wahl.ausstiegVielfaches! + ausstieg.schritt })}>+</button>
                </span>
              ) : (
                <span className="vpf-leer">ohne</span>
              )}
              <b className={`t ${ton(wahl.ausstiegVielfaches != null ? ausstieg.prozentMit : ausstieg.prozentOhne)}`}>{wirkung(wahl.ausstiegVielfaches != null ? ausstieg.prozentMit : ausstieg.prozentOhne)}</b>
            </div>
          ) : null}
          {praemie?.neu ? (
            <div className="vpf-praemie">
              <span>Einsatzprämie <small>({praemie.einsaetze} Einsätze je Saison sicher)</small></span>
              <PraemienWahlFeld praemie={praemie} wahl={wahl} laufzeit={praemie.laufzeit ?? 1} gesperrt={gesperrt} onAendern={aendere} />
            </div>
          ) : praemie ? (
            <div className="vpf-zeile">
              <button
                type="button"
                className={`vpf-schalter${wahl.einsatzPraemie ? " an" : ""}`}
                role="switch"
                aria-checked={wahl.einsatzPraemie}
                disabled={gesperrt}
                onClick={() => aendere({ einsatzPraemie: !wahl.einsatzPraemie })}
                data-testid="vertrags-praemie"
              >
                <i aria-hidden />
                Einsatzprämie
              </button>
              <span className="vpf-leer" data-testid="vertrags-praemie-rechnung">
                {wahl.einsatzPraemie ? `${praemie.einsaetze} Einsätze × ${betragC(praemie.jeEinsatz ?? null, 2)} = ${betragC(praemie.jeEinsatz != null ? praemie.einsaetze * praemie.jeEinsatz : null, 2)}${praemie.neu ? " je Saison" : ""}` : "ohne"}
              </span>
              <b
                className={`t ${ton(wahl.einsatzPraemie ? praemie.prozentMit : praemie.prozentOhne)}`}
                title={wahl.einsatzPraemie ? praemieBilanz(praemie) : undefined}
              >
                {wirkung(wahl.einsatzPraemie ? praemie.prozentMit : praemie.prozentOhne)}
              </b>
            </div>
          ) : null}
          {praemie && !praemie.neu && wahl.einsatzPraemie && praemieBilanz(praemie) ? <p className="vpf-hin" data-testid="vertrags-praemie-bilanz">{praemieBilanz(praemie)}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
