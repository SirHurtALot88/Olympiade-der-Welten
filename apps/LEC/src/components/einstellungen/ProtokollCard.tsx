"use client";

import { useMemo, useState } from "react";
import { LAUF_NAMEN } from "@/lib/protokoll/lauf-namen";
import type { LaufJson, LaufUebersicht } from "@/lib/protokoll/lesen";

const zeit = (iso: string) => new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Europe/Berlin" }).format(new Date(iso));
const name = (n: string) => LAUF_NAMEN[n] ?? n;

function dauer(ms: number): string {
  if (ms < 1000) return `${ms} ms`;
  const s = ms / 1000;
  if (s < 60) return `${s.toLocaleString("de-DE", { maximumFractionDigits: 1 })} s`;
  return `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`;
}

/** Protokoll der Hintergrundläufe (Chris 18.12.2026): oben je Lauf der Stand, darunter die einzelnen Läufe mit Filter. */
export function ProtokollCard({ uebersicht, zeilen }: { uebersicht: LaufUebersicht[]; zeilen: LaufJson[] }) {
  const [nurFehler, setNurFehler] = useState(false);
  const [lauf, setLauf] = useState("");
  const sichtbar = useMemo(() => zeilen.filter((z) => (!nurFehler || !z.ok) && (!lauf || z.name === lauf)), [zeilen, nurFehler, lauf]);
  const kaputt = uebersicht.filter((u) => u.fehlerInFolge > 0).length;

  return (
    <>
      <section className="card">
        <h3>
          Stand je Lauf{" "}
          <span className={`r ${kaputt > 0 ? "down" : "up"}`}>{kaputt > 0 ? `${kaputt} mit Fehler im letzten Lauf` : "alle zuletzt in Ordnung"}</span>
        </h3>
        <div className="tablewrap">
          <table className="proto proto-stand">
            <thead>
              <tr>
                <th>Lauf</th>
                <th>Zuletzt</th>
                <th className="proto-gross">Letzter Erfolg</th>
                <th className="r proto-gross">Läufe</th>
                <th className="r proto-gross">Fehler</th>
                <th className="r p-folge">Fehler in Folge</th>
              </tr>
            </thead>
            <tbody>
              {uebersicht.map((u) => (
                <tr key={u.name} onClick={() => setLauf(lauf === u.name ? "" : u.name)} style={{ cursor: "pointer", background: lauf === u.name ? "var(--panel2)" : undefined }}>
                  <td className="p-lauf" style={{ fontWeight: 600 }}>
                    <span className={u.letzterOk ? "up" : "down"} aria-hidden>
                      ●
                    </span>{" "}
                    {name(u.name)}
                  </td>
                  <td className="num p-start">{zeit(u.letzterLauf)}</td>
                  <td className="num proto-gross">{u.letzterErfolg ? zeit(u.letzterErfolg) : "noch nie"}</td>
                  <td className="r num proto-gross">{u.laeufe}</td>
                  <td className={`r num proto-gross ${u.fehler > 0 ? "down" : ""}`}>{u.fehler}</td>
                  <td className={`r num p-folge ${u.fehlerInFolge > 0 ? "down" : ""}`}>{u.fehlerInFolge}</td>
                </tr>
              ))}
              {uebersicht.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ padding: "18px 12px", color: "var(--faint)", textAlign: "center" }}>
                    Noch kein Lauf protokolliert. Die Einträge erscheinen, sobald ein Hintergrundlauf gelaufen ist.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card" style={{ marginTop: 14 }}>
        <h3>
          Einzelne Läufe <span className="r">{sichtbar.length} von {zeilen.length} (30 Tage aufbewahrt)</span>
        </h3>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", padding: "0 0 10px" }}>
          <select value={lauf} onChange={(e) => setLauf(e.target.value)} aria-label="Lauf wählen" className="chip" style={{ padding: "6px 10px" }}>
            <option value="">Alle Läufe</option>
            {uebersicht.map((u) => (
              <option key={u.name} value={u.name}>
                {name(u.name)}
              </option>
            ))}
          </select>
          <button type="button" className="chip" aria-pressed={nurFehler} onClick={() => setNurFehler(!nurFehler)} style={{ padding: "6px 12px", background: nurFehler ? "var(--crit-bg)" : undefined }}>
            Nur Fehler
          </button>
          <span style={{ fontSize: 11.5, color: "var(--muted)" }}>Bei zwei Fehlern in Folge kommt eine Meldung aufs Handy.</span>
        </div>
        <div className="tablewrap">
          <table className="proto proto-laeufe">
            <thead>
              <tr>
                <th>Start</th>
                <th>Lauf</th>
                <th className="r">Dauer</th>
                <th>Ergebnis</th>
              </tr>
            </thead>
            <tbody>
              {sichtbar.map((z) => (
                <tr key={z.id}>
                  <td className="num p-start" style={{ whiteSpace: "nowrap" }}>{zeit(z.startedAt)}</td>
                  <td className="p-lauf">{name(z.name)}</td>
                  <td className="r num p-dauer" style={{ whiteSpace: "nowrap" }}>{dauer(z.dauerMs)}</td>
                  <td style={{ fontSize: 12, wordBreak: "break-word" }} className={`p-erg ${z.ok ? "" : "down"}`}>
                    {z.ok ? z.ergebnis ?? "in Ordnung" : `Fehler: ${z.fehler ?? "unbekannt"}`}
                  </td>
                </tr>
              ))}
              {sichtbar.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ padding: "18px 12px", color: "var(--faint)", textAlign: "center" }}>
                    {nurFehler ? "Keine Fehler im Protokoll." : "Keine Läufe für diese Auswahl."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
