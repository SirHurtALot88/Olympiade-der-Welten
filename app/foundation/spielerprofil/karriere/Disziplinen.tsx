"use client";

import { useState, type ReactNode } from "react";

import { Tafel } from "@/app/foundation/spielerprofil/bausteine";
import { MedailleZeichen } from "@/app/foundation/spielerprofil/start/Zeichen";
import { PassendText } from "@/components/foundation/PassendText";
import { disziplinSummen, platzStufe, type DisziplinSumme } from "@/lib/foundation/spielerprofil-karriere-anzeige";
import { PLATZ_ERKLAERUNG } from "@/lib/foundation/spielerprofil-leistung-modell";
import { kaestchenKlasse } from "@/lib/foundation/stufen-farbe";
import type { KarriereDaten } from "@/lib/foundation/spielerprofil-karriere-typen";
import type { SichtZeile } from "./sicht";
import { DisziplinenJeSaison } from "./DisziplinenJeSaison";
import { de, DiszZeichen, Liste, Nix, Tipp } from "./teile";

type Zeile = DisziplinSumme & { label: string; teilnehmer: number };
type Spalte = { k: string; kopf: ReactNode; titel: string; erklaerung: string; sort: (d: Zeile) => number | string | null; aufZuerst?: boolean };

const SPALTEN: Spalte[] = [
  { k: "label", kopf: "Disziplin", titel: "Disziplin", erklaerung: "Alle zwanzig Disziplinen; ohne Start stehen sie grau darunter.", sort: (d) => d.label, aufZuerst: true },
  { k: "starts", kopf: "Starts", titel: "Starts", erklaerung: "Einsätze in dieser Disziplin.", sort: (d) => d.starts },
  { k: "gold", kopf: <MedailleZeichen stufe="gold" />, titel: "Gold", erklaerung: "Platz 1 an einem Spieltag.", sort: (d) => d.gold },
  { k: "silber", kopf: <MedailleZeichen stufe="silber" />, titel: "Silber", erklaerung: "Platz 2 an einem Spieltag.", sort: (d) => d.silber },
  { k: "bronze", kopf: <MedailleZeichen stufe="bronze" />, titel: "Bronze", erklaerung: "Platz 3 an einem Spieltag.", sort: (d) => d.bronze },
  { k: "top10", kopf: "Top 10", titel: "Top 10", erklaerung: PLATZ_ERKLAERUNG, sort: (d) => d.top10 },
  { k: "platz", kopf: "Ø Platz", titel: "Ø Platz", erklaerung: "Mittlerer Platz in der Disziplin, über beide Ligen.", sort: (d) => d.schnittPlatz, aufZuerst: true },
  { k: "bester", kopf: "Bester", titel: "Bester Platz", erklaerung: "Der beste Platz, den er je erreicht hat.", sort: (d) => d.bester, aufZuerst: true },
  { k: "pp", kopf: "PP", titel: "Player Points", erklaerung: "Summe der Player Points in dieser Disziplin.", sort: (d) => d.pp },
];

const zaehler = (x: number | null) => (x == null ? <Nix /> : x === 0 ? <span className="kr-nix">0</span> : x);

export function DisziplinenTafel({ daten, zeilen }: { daten: KarriereDaten; zeilen: SichtZeile[] }) {
  const [jeSaisonAnsicht, setJeSaisonAnsicht] = useState(false);
  const [sort, setSort] = useState<{ k: string; auf: boolean }>({ k: "pp", auf: false });
  const liste: Zeile[] = disziplinSummen(zeilen)
    .filter((d) => (d.starts ?? 0) > 0)
    .map((d) => ({ ...d, label: daten.disziplinen[d.id]?.label ?? d.id, teilnehmer: daten.disziplinen[d.id]?.teilnehmer ?? 200 }));
  const bestritten = new Set(liste.map((d) => d.id));
  const nieGestartet = Object.entries(daten.disziplinen)
    .filter(([id]) => !bestritten.has(id))
    .map(([id, d]) => ({ id, label: d.label }))
    .sort((a, b) => a.label.localeCompare(b.label, "de"));
  const spalte = SPALTEN.find((s) => s.k === sort.k) ?? SPALTEN[SPALTEN.length - 1]!;
  liste.sort((a, b) => {
    const x = spalte.sort(a);
    const y = spalte.sort(b);
    if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1;
    const r = typeof x === "string" || typeof y === "string" ? String(x).localeCompare(String(y), "de") : x - y;
    return (sort.auf ? r : -r) || a.label.localeCompare(b.label, "de");
  });

  /** Je Saison eine Zeile im Hover: woraus die Summe besteht. */
  const jeSaison = (id: string, titel: string) => (
    <Liste
      titel={titel}
      eintraege={zeilen.flatMap((z) => {
        const d = z.disziplinen.find((x) => x.id === id);
        if (!d) return [];
        const teile = [`${d.starts ?? "–"} Starts`, d.gold ? `${d.gold} G` : null, d.silber ? `${d.silber} S` : null, d.bronze ? `${d.bronze} B` : null, d.podium ? `${d.podium}× Podium` : null, d.bestRang != null ? `bester ${d.bestRang}.` : null];
        return [{ vor: `S${z.saisonNr}`, text: teile.filter(Boolean).join(" · "), rechts: d.pp == null ? "–" : `${de(d.pp)} PP` }];
      })}
    />
  );

  return (
    <Tafel titel="Disziplinen" klein={liste.length === 0 && zeilen.some((z) => (z.einsaetze ?? 0) > 0) ? undefined : `${liste.length} von ${Object.keys(daten.disziplinen).length} bestritten`} testId="spielerprofil-karriere-disziplinen" className="kr-disz" koerperClass="kr-scroll" rechts={
      <span className="kr-chips" role="group" aria-label="Disziplinen zeigen">
        {([false, true] as const).map((je) => (
          <button key={String(je)} type="button" className={jeSaisonAnsicht === je ? "is-an" : undefined} aria-pressed={jeSaisonAnsicht === je} onClick={() => setJeSaisonAnsicht(je)} data-testid={`karriere-disz-${je ? "saisons" : "gesamt"}`}>
            {je ? "Je Saison" : "Gesamt"}
          </button>
        ))}
      </span>
    }>
      {liste.length === 0 && zeilen.some((z) => (z.einsaetze ?? 0) > 0) ? (
        <div className="kr-leer">Je Disziplin ist dafür nichts gespeichert.</div>
      ) : jeSaisonAnsicht ? (
        <DisziplinenJeSaison daten={daten} zeilen={zeilen} />
      ) : (
        <table className="kr-dt">
          <thead>
            <tr>
              {SPALTEN.map((s) => (
                <th key={s.k} aria-sort={sort.k === s.k ? (sort.auf ? "ascending" : "descending") : undefined}>
                  <Tipp inhalt={<Liste titel={s.titel} hinweis={s.erklaerung} />} klasse="kr-th">
                    <button type="button" onClick={() => setSort((v) => ({ k: s.k, auf: v.k === s.k ? !v.auf : Boolean(s.aufZuerst) }))} data-testid={`karriere-disz-kopf-${s.k}`}>
                      {s.kopf}
                      {sort.k === s.k ? <i>{sort.auf ? "▴" : "▾"}</i> : null}
                    </button>
                  </Tipp>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {liste.map((d) => (
              <tr key={d.id}>
                <td>
                  <Tipp inhalt={jeSaison(d.id, d.label)} klasse="kr-dname" ausrichtung="links">
                    <DiszZeichen id={d.id} label={d.label} />
                    <PassendText as="span" mindest={0.75} className="kr-passt">
                      {d.label}
                    </PassendText>
                  </Tipp>
                </td>
                <td>
                  <Tipp inhalt={jeSaison(d.id, `Starts · ${d.label}`)}>{d.starts ?? <Nix />}</Tipp>
                </td>
                {(["gold", "silber", "bronze", "top10"] as const).map((feld) => (
                  <td key={feld}>
                    <Tipp
                      inhalt={
                        <Liste
                          titel={`${feld === "top10" ? "Top 10" : feld[0]!.toUpperCase() + feld.slice(1)} · ${d.label}`}
                          eintraege={zeilen.flatMap((z) => {
                            const x = z.disziplinen.find((e) => e.id === d.id);
                            const n = x?.[feld];
                            if (!x || !n) return [];
                            const passt = (p: number) => (feld === "gold" ? p === 1 : feld === "silber" ? p === 2 : feld === "bronze" ? p === 3 : p <= 10);
                            const tage = x.tage.filter((t) => passt(t.platz)).map((t) => `ST ${t.spieltag}`);
                            return [{ vor: `S${z.saisonNr}`, text: tage.length === n && tage.length <= 8 ? tage.join(", ") : `${n}×`, rechts: `${n}×` }];
                          })}
                          hinweis={d[feld] == null ? (feld !== "top10" && d.podium > 0 ? `${d.podium}× Platz 2 oder 3, nicht getrennt gespeichert.` : "Nicht gespeichert.") : d[feld] === 0 ? "Keinmal." : d.lueckenhaft ? "Mindestens: nicht jede Saison ist erfasst." : undefined}
                        />
                      }
                    >
                      {zaehler(d[feld])}
                    </Tipp>
                  </td>
                ))}
                <td>
                  <Tipp inhalt={<Liste titel={`Ø Platz · ${d.label}`} hinweis={d.schnittPlatz == null ? "Nicht gespeichert." : `Im Schnitt treten ${d.teilnehmer} Spieler je Spieltag an.`} />}>
                    {d.schnittPlatz == null ? <Nix /> : <span className={`wk ${kaestchenKlasse(platzStufe(d.schnittPlatz, d.teilnehmer))}`}>{de(d.schnittPlatz)}</span>}
                  </Tipp>
                </td>
                <td>
                  <Tipp inhalt={jeSaison(d.id, `Bester Platz · ${d.label}`)}>{d.bester == null ? <Nix /> : `${d.bester}.`}</Tipp>
                </td>
                <td>
                  <Tipp inhalt={jeSaison(d.id, `Player Points · ${d.label}`)} ausrichtung="rechts">
                    <b>{d.pp == null ? <Nix /> : de(d.pp)}</b>
                  </Tipp>
                </td>
              </tr>
            ))}
            {nieGestartet.length > 0 && liste.length > 0 ? (
              <tr className="kr-dt__trenner">
                <td colSpan={SPALTEN.length}>Noch kein Start</td>
              </tr>
            ) : null}
            {nieGestartet.map((d) => (
              <tr key={d.id} className="is-nie">
                <td>
                  <span className="kr-dname">
                    <DiszZeichen id={d.id} label={d.label} />
                    <PassendText as="span" mindest={0.75} className="kr-passt">
                      {d.label}
                    </PassendText>
                  </span>
                </td>
                <td colSpan={SPALTEN.length - 1}>
                  <Nix />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Tafel>
  );
}
