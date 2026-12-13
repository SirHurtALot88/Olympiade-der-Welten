"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { GefragtBlock } from "@/lib/reorder/gefragtLoad";
import type { NamenErgebnis, NamenZeile, Seltenheit, GefragtZeile } from "@/lib/reorder/gefragt";
import { useSortierung, type Col } from "./sortierung";
import "./einkauf.css";

const eur = (n: number) => `${n.toFixed(2).replace(".", ",")} €`;
const zahl = (n: number) => n.toLocaleString("de-DE");
const stand = (iso: string | null) => (iso ? new Date(iso).toLocaleString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "medium", timeStyle: "short" }) : "noch nie");

function Chips({ s }: { s: Seltenheit[] }) {
  if (s.length === 0) return <span className="eik-hint">kein Druck zwischen 1 und 10 €</span>;
  return (
    <span className="eik-chips">
      {s.map((x) => (
        <span key={x.rarity} className="eik-pill mute" title={`günstigster Druck: ${x.setCode}`}>
          {x.rarity}: {eur(x.trend)} <small>{x.setCode}</small>
          {x.steigtProzent !== null && (
            <span className="eik-steigt" title="7-Tage-Schnitt liegt über dem 30-Tage-Schnitt">
              ▲ steigt +{x.steigtProzent} %
            </span>
          )}
        </span>
      ))}
    </span>
  );
}

function Kaufen({ url }: { url: string | null }) {
  return url ? (
    <a className="eik-btn cm" href={url} target="_blank" rel="noopener noreferrer">
      Kaufen ↗
    </a>
  ) : null;
}

const minSel = (s: Seltenheit[]) => (s.length ? Math.min(...s.map((x) => x.trend)) : Infinity);

const inDecks = (decks: number, gesamt: number) => `in ${zahl(decks)} von ${zahl(gesamt)} Decks`;

/** Eigene Seite „Gefragt und fehlt“: Top 50 nach Vorkommen in Turnierdecks und die zweite Quelle (eingefügte Namensliste). */
export function GefragtPage({ block, regel }: { block: GefragtBlock; regel: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const [erg, setErg] = useState<NamenErgebnis | null>(null);
  const [rechnet, setRechnet] = useState(false);

  async function aktualisieren() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/gefragt", { method: "POST" });
      const j = (await r.json()) as { started?: boolean; grund?: string | null };
      if (!r.ok) setMsg("Das hat nicht geklappt. Bitte noch einmal versuchen.");
      else if (j.started) setMsg("Aktualisierung läuft im Hintergrund (etwa eine Minute). Danach die Seite neu laden.");
      else setMsg(j.grund === "laeuft" ? "Die Aktualisierung läuft schon." : "Der Stand ist jünger als eine Stunde; YGOPRODeck wird nicht öfter abgefragt.");
      router.refresh();
    } catch {
      setMsg("Das hat nicht geklappt. Bitte noch einmal versuchen.");
    } finally {
      setBusy(false);
    }
  }

  async function auswerten() {
    setRechnet(true);
    setMsg(null);
    try {
      const r = await fetch("/api/gefragt/namen", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) });
      if (!r.ok) setMsg("Die Liste konnte nicht ausgewertet werden.");
      else setErg((await r.json()) as NamenErgebnis);
    } catch {
      setMsg("Die Liste konnte nicht ausgewertet werden.");
    } finally {
      setRechnet(false);
    }
  }

  const colsTop: Col<GefragtZeile>[] = [
    { key: "rang", label: "#", value: (r) => block.zeilen.indexOf(r), first: "asc" },
    { key: "name", label: "Karte", value: (r) => r.name.toLowerCase() },
    { key: "decks", label: "in Decks", num: true, value: (r) => r.decks },
    { key: "sel", label: "Seltenheit: Trend", value: (r) => minSel(r.seltenheiten), first: "asc" },
    { key: "aktion", label: "" },
  ];
  const top = useSortierung(block.zeilen, colsTop, "rang", "asc");

  const zeilenNamen = erg?.zeilen ?? [];
  const colsNamen: Col<NamenZeile>[] = [
    { key: "rang", label: "#", value: (r) => zeilenNamen.indexOf(r), first: "asc" },
    { key: "name", label: "Karte", value: (r) => r.name.toLowerCase() },
    { key: "vorrat", label: "Bestand", value: (r) => r.status },
    { key: "sel", label: "Seltenheit: Trend", value: (r) => minSel(r.seltenheiten), first: "asc" },
    { key: "aktion", label: "" },
  ];
  const namen = useSortierung(zeilenNamen, colsNamen, "rang", "asc");

  return (
    <div className="eik eik-gf">
      {msg && (
        <div className="eik-msg" role="alert">
          {msg}
        </div>
      )}
      <section className="eik-card">
        <h2>
          Gefragt und fehlt (Trend 1–10 €) <span className="eik-count">{block.zeilen.length}</span>
        </h2>
        <p className="eik-hint">{regel}</p>
        <p className="eik-hint">
          Stand: {stand(block.stand)} · nachts automatisch aktualisiert ·{" "}
          <button type="button" className="eik-btn" disabled={busy} onClick={aktualisieren}>
            Jetzt aktualisieren
          </button>{" "}
          · Quelle: <a href="https://ygoprodeck.com" target="_blank" rel="noopener noreferrer">YGOPRODeck</a>
          {block.decksGesamt > 0 && <> · ausgewertet: {zahl(block.decksGesamt)} Turnierdecks der letzten 4 Wochen</>}
        </p>
        {block.fehler && <p className="eik-hint">Letzter Abruf fehlgeschlagen: {block.fehler}</p>}
        {block.stand === null ? (
          <p className="eik-leer">Noch keine Daten. „Jetzt aktualisieren“ lädt sie einmal; danach hält LEC sie nachts aktuell.</p>
        ) : block.zeilen.length === 0 ? (
          <p className="eik-leer">Keine beliebte Karte im Preisbereich fehlt.</p>
        ) : (
          <div className="eik-tw">
            <table>
              <thead>
                <tr>{colsTop.map(top.kopf)}</tr>
              </thead>
              <tbody>
                {top.sorted.map((z) => (
                  <tr key={z.ygoId}>
                    <td className="eik-rang">{block.zeilen.indexOf(z) + 1}</td>
                    <td className="eik-name">
                      <b>{z.name}</b>
                      {z.name !== z.nameEn && <small>{z.nameEn}</small>}
                      {z.status === "unsicher" && <span className="eik-alt">Unsicher: ein Artikel mit ähnlichem Namen ist vorrätig; bitte prüfen.</span>}
                    </td>
                    <td className="n eik-decks">{inDecks(z.decks, block.decksGesamt)}</td>
                    <td className="eik-sel">
                      <Chips s={z.seltenheiten} />
                    </td>
                    <td className="eik-akt">
                      <div className="eik-btns">
                        <Kaufen url={z.kaufUrl} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="eik-card">
        <h2>Kartennamen einfügen</h2>
        <p className="eik-hint">Eine Karte je Zeile, deutsch oder englisch (zum Beispiel aus der Cardmarket-Bestsellerliste). Gleiche Auswertung, in deiner Reihenfolge und ohne Beliebtheitsfilter.</p>
        <textarea className="eik-eingabe" rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Aschenblüte & Freudiger Frühling\nInfinite Impermanence"} />
        <div className="eik-btns" style={{ justifyContent: "flex-start", marginTop: 8 }}>
          <button type="button" className="eik-btn ok" disabled={rechnet || !text.trim() || block.stand === null} onClick={auswerten}>
            Auswerten
          </button>
        </div>
        {erg && (
          <>
            {erg.zeilen.length > 0 && (
              <div className="eik-tw">
                <table>
                  <thead>
                    <tr>{colsNamen.map(namen.kopf)}</tr>
                  </thead>
                  <tbody>
                    {namen.sorted.map((z) => (
                      <tr key={z.ygoId}>
                        <td className="eik-rang">{zeilenNamen.indexOf(z) + 1}</td>
                        <td className="eik-name">
                          <b>{z.name}</b>
                          {z.name !== z.nameEn && <small>{z.nameEn}</small>}
                        </td>
                        <td className="eik-decks">
                          <span className={`eik-pill ${z.status === "da" ? "good" : z.status === "fehlt" ? "crit" : "warn"}`}>{z.status === "da" ? "vorrätig" : z.status === "fehlt" ? "fehlt" : "unsicher"}</span>
                        </td>
                        <td className="eik-sel">
                          <Chips s={z.seltenheiten} />
                        </td>
                        <td className="eik-akt">
                          <div className="eik-btns">
                            <Kaufen url={z.kaufUrl} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {erg.nichtGefunden.length > 0 && (
              <div>
                <h3 className="eik-hint">Nicht gefunden ({erg.nichtGefunden.length})</h3>
                <ul className="eik-rule">
                  {erg.nichtGefunden.map((n, i) => (
                    <li key={i}>
                      <b>{n.eingabe}</b>
                      {n.vorschlag ? ` – meintest du „${n.vorschlag}“?` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
