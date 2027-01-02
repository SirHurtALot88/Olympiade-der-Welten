"use client";

import { useEffect, useMemo, useState } from "react";
import { rechne, type VerkaufTabelle } from "@/lib/verkaeufe/tabelle";
import { monatName } from "./MonatBlick";

type Feld = "b" | "c" | "q" | "r";
const FELDER: { feld: Feld; label: string; hilfe: string }[] = [
  { feld: "b", label: "Umsatz eBay", hilfe: "wie bei eBay „Prüfen Sie Ihren Umsatz“ (brutto)" },
  { feld: "c", label: "Verkaufskosten", hilfe: "inkl. Versand und Anzeigen, wie eBay sie zeigt" },
  { feld: "q", label: "Einkauf Cardmarket", hilfe: "im Monat der Bezahlung" },
  { feld: "r", label: "Briefmarken, Büro", hilfe: "optional" },
];
const f2 = (n: number | null) => (n === null ? "leer" : n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

/** Schnellformular: ein Monat, vier Werte, zeigt vorher die Änderung alt → neu und speichert nur, was sich geändert hat. */
export function SchnellEintrag({ t, monat, setze }: { t: VerkaufTabelle; monat: string; setze: (monat: string, feld: string, wert: string) => Promise<string | null> }) {
  const zeile = t.zeilen.find((z) => z.monat === monat);
  const [werte, setWerte] = useState<Record<Feld, string>>({ b: "", c: "", q: "", r: "" });
  const [meldung, setMeldung] = useState<{ text: string; fehler: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setWerte({ b: (zeile?.b ?? "").replace(/\./g, ","), c: (zeile?.c ?? "").replace(/\./g, ","), q: (zeile?.q ?? "").replace(/\./g, ","), r: (zeile?.r ?? "").replace(/\./g, ",") });
    setMeldung(null);
  }, [monat, zeile?.b, zeile?.c, zeile?.q, zeile?.r]);

  const aenderungen = useMemo(
    () => FELDER.flatMap((f) => {
      const neu = werte[f.feld].trim();
      const alt = (zeile?.[f.feld] ?? "").replace(/\./g, ",").trim();
      if (neu === alt) return [];
      const n = neu === "" ? null : rechne(neu);
      return [{ ...f, alt: rechne(zeile?.[f.feld] ?? null), neu: n, roh: neu, ungueltig: neu !== "" && n === null }];
    }),
    [werte, zeile],
  );

  async function speichern() {
    setBusy(true);
    setMeldung(null);
    for (const a of aenderungen) {
      const fehler = await setze(monat, a.feld, a.roh);
      if (fehler) {
        setMeldung({ text: `${a.label}: ${fehler}`, fehler: true });
        setBusy(false);
        return;
      }
    }
    setMeldung({ text: `${monatName(monat)} gespeichert.`, fehler: false });
    setBusy(false);
  }

  return (
    <section className="vk-eintrag" aria-label="Schnell eintragen">
      <h3 className="vk-h3">Eintragen für {monatName(monat)}</h3>
      <div className="vk-felder">
        {FELDER.map((f) => (
          <label key={f.feld}>
            <span>{f.label}</span>
            <input inputMode="decimal" value={werte[f.feld]} placeholder="0,00" onChange={(e) => setWerte({ ...werte, [f.feld]: e.target.value })} aria-invalid={aenderungen.some((a) => a.feld === f.feld && a.ungueltig) || undefined} />
            <small>{f.hilfe}</small>
          </label>
        ))}
      </div>
      {aenderungen.length > 0 && (
        <ul className="vk-aenderung">
          {aenderungen.map((a) => <li key={a.feld} className={a.ungueltig ? "neg" : undefined}>{a.label}: {f2(a.alt)} → {a.ungueltig ? "keine gültige Zahl" : f2(a.neu)}</li>)}
        </ul>
      )}
      <div className="vk-tools">
        <button type="button" className="vk-btn primaer" disabled={busy || aenderungen.length === 0 || aenderungen.some((a) => a.ungueltig)} onClick={() => void speichern()}>{busy ? "Speichert …" : "Speichern"}</button>
        {meldung && <span role="status" className={meldung.fehler ? "vk-err" : "vk-ok"}>{meldung.text}</span>}
        <span>Zahl oder Rechnung wie =10+20. Jede Änderung bleibt im Protokoll; Tagesstand: der Umsatz gilt bis heute, solange der Monat läuft.</span>
      </div>
    </section>
  );
}
