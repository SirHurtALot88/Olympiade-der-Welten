"use client";

import { useMemo, useState } from "react";

import { BcMoralGesicht } from "@/components/foundation/broadcast/BcMoralGesicht";
import type { VerhandlungsInfo } from "@/lib/contracts/verhandlungs-info";

import { de } from "./tm-format";

type LeistungsSort = "saison" | "pp" | "einsaetze" | "schnitt" | "liga" | "kader";
const LEISTUNG_SPALTEN: Array<{ id: LeistungsSort; text: string; titel: string }> = [
  { id: "saison", text: "Saison", titel: "Saison (aktuelle zuerst)" },
  { id: "pp", text: "PP", titel: "Player Points gesamt (gebucht)" },
  { id: "einsaetze", text: "Eins.", titel: "Spieltage mit Einsatz" },
  { id: "schnitt", text: "Ø", titel: "PP je Einsatz" },
  { id: "liga", text: "Liga", titel: "Rang nach PP in der Liga" },
  { id: "kader", text: "Kader", titel: "Rang nach PP im Kader des Teams" },
];

/**
 * LEISTUNGS-SPALTE des Verhandlungstischs (Chris 28.11.: „bei verlängerungen muss klar werden, wie die performance der spieler in der
 * season bzw vergangenen seasons war … ABSOLUT keine informationen“). Alle Zahlen kommen vom Server (`baueVerhandlungsInfo`), fremde
 * Spieler im Nebel schon dort vergroebert; hier wird nur angeordnet. Die Saisontabelle ist sortierbar (Designregel 21.11.).
 */
export default function LeistungsSpalte({ info, modus, laedt }: { info: VerhandlungsInfo | null; modus: "kauf" | "verl"; laedt: boolean }) {
  const [sort, setSort] = useState<{ nach: LeistungsSort; ab: boolean }>({ nach: "saison", ab: true });
  const zeilen = useMemo(() => {
    const liste = [...(info?.saisons ?? [])];
    const wert = (z: (typeof liste)[number]): number => {
      switch (sort.nach) {
        case "saison":
          return Number(/(\d+)\s*$/.exec(z.seasonId)?.[1] ?? 0);
        case "pp":
          return z.ppGesamt ?? -1;
        case "einsaetze":
          return z.einsaetze;
        case "schnitt":
          return z.ppSchnitt ?? -1;
        // Rang 1 ist der beste (Rangregel 21.11.): „absteigend“ heisst bei Raengen bester zuerst.
        case "liga":
          return -(z.ligaRang ?? 9999);
        case "kader":
          return -(z.kaderRang ?? 9999);
      }
    };
    return liste.sort((a, b) => (sort.ab ? wert(b) - wert(a) : wert(a) - wert(b)));
  }, [info, sort]);
  const beste = (info?.saisons ?? []).find((z) => z.besteDisziplinen.length > 0) ?? null;
  const verletzung = info?.verletzung ?? null;
  const trendSeit = info ? [...info.saisons].reverse().find((z) => !z.aktuell && z.ovr != null)?.label ?? "Vorsaison" : null;
  return (
    <div className="tisch-leistung" data-testid="tisch-leistung">
      <div className="dsp">
        <h4>Leistung je Saison</h4>
        {laedt && !info ? <div className="hin">Lädt …</div> : null}
        {info ? (
          <table className="lt" data-testid="tisch-leistung-tabelle">
            <thead>
              <tr>
                {LEISTUNG_SPALTEN.map((sp) => (
                  <th key={sp.id} title={sp.titel} aria-sort={sort.nach === sp.id ? (sort.ab ? "descending" : "ascending") : "none"}>
                    <button type="button" onClick={() => setSort((alt) => ({ nach: sp.id, ab: alt.nach === sp.id ? !alt.ab : true }))}>
                      {sp.text}
                      {sort.nach === sp.id ? <i>{sort.ab ? "▾" : "▴"}</i> : null}
                    </button>
                  </th>
                ))}
                <th title={info.nebelStufe >= 2 ? "Gesamtwert am Saisonende (aktuelle Saison: heute)" : "Gesamtwert als Stufe (nicht voll gescoutet)"}>OVR</th>
              </tr>
            </thead>
            <tbody>
              {zeilen.map((z) => (
                <tr key={z.seasonId} className={z.aktuell ? "jetzt" : ""}>
                  <td>
                    {z.label.replace("Saison ", "S")}
                    {z.team ? <small>{z.team}</small> : null}
                  </td>
                  <td className="t">{z.ppGesamt != null ? de(z.ppGesamt, 1) : "—"}</td>
                  <td className="t">{z.einsaetze}</td>
                  <td className="t">{z.ppSchnitt != null ? de(z.ppSchnitt, 2) : "—"}</td>
                  <td className="t">
                    {z.ligaRang != null ? `${z.ligaRang}.` : "—"}
                    <small>/{z.ligaVon}</small>
                  </td>
                  <td className="t">
                    {z.kaderRang != null ? `${z.kaderRang}.` : "—"}
                    <small>/{z.kaderVon}</small>
                  </td>
                  <td className="t">{z.ovr ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        {beste ? (
          <>
            <h4>Beste Disziplinen · {beste.label}</h4>
            <div className="lt-chips" data-testid="tisch-beste-disziplinen">
              {beste.besteDisziplinen.map((d) => (
                <span key={d.disziplinId}>
                  {d.name}
                  <b className="t">{de(d.pp, 1)}</b>
                </span>
              ))}
            </div>
          </>
        ) : null}
        {info ? (
          <>
            <h4>Zustand</h4>
            <div className="gz" data-testid="tisch-form">
              <span>Form</span>
              <b className="t">
                {info.form ? info.form.wort : info.nebelStufe >= 2 ? "—" : "?"}
                {info.nebelStufe < 2 ? <small>nicht gescoutet</small> : null}
              </b>
            </div>
            <div className="gz" data-testid="tisch-moral">
              <span>Moral</span>
              <b className="t">
                {info.moral ? (
                  <>
                    <BcMoralGesicht wert={info.moral.wert} groesse={16} />
                    <small>{info.moral.wort}</small>
                  </>
                ) : (
                  "?"
                )}
              </b>
            </div>
            <div className="gz gz-um" data-testid="tisch-verletzung">
              <span>Verletzungen</span>
              <b className="t" style={verletzung?.verletzt ? { color: "var(--warn)" } : undefined}>
                {verletzung?.text ?? "fit"}
                <small>
                  {verletzung?.dieseSaison ?? 0} diese Saison · {verletzung?.gesamt ?? 0} gesamt
                </small>
              </b>
            </div>
            <h4>{info.kader?.hypothetisch ? "In deinem Kader" : "Im Kader"}</h4>
            {info.kader ? (
              <>
                <div className="gz" data-testid="tisch-beste6" title="Die Kaderstärke rechnet je Disziplin über die besten 6 (Chris 18.11.).">
                  <span>Unter den besten 6</span>
                  <b className="t">
                    {info.kader.besten6In}
                    <small>von {info.kader.disziplinen} Disziplinen</small>
                  </b>
                </div>
                {info.kader.ovrRang != null ? (
                  <div className="gz">
                    <span>OVR-Rang im Kader</span>
                    <b className="t">
                      {info.kader.ovrRang}.<small>von {info.kader.kaderGroesse}</small>
                    </b>
                  </div>
                ) : null}
                {info.kader.ligaOvrRang != null ? (
                  <div className="gz" data-testid="tisch-liga-ovr-rang">
                    <span>Liga-Rang OVR</span>
                    <b className="t">
                      {info.kader.ligaOvrRang}.<small>von {info.kader.ligaOvrVon}</small>
                    </b>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="hin">{modus === "kauf" ? "Ohne Scouting kein Vergleich mit deinem Kader." : "—"}</div>
            )}
            {info.ovrTrend != null ? (
              <div className="gz" data-testid="tisch-entwicklung">
                <span>Entwicklung OVR</span>
                <b className="t" style={{ color: info.ovrTrend > 0.5 ? "var(--gut)" : info.ovrTrend < -0.5 ? "var(--warn)" : undefined }}>
                  {info.ovrTrend > 0 ? "+" : ""}
                  {de(info.ovrTrend, 1)}
                  <small>seit {trendSeit}</small>
                </b>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
