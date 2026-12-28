"use client";

import { useState } from "react";

export interface EntwurfAnsicht {
  id: string;
  updatedAt?: string | Date;
  status: "entwurf" | "geprueft" | "sendet" | "gesendet" | "fehler" | "verworfen";
  code: string;
  name: string;
  seltenheit: string | null;
  auflage: string;
  zustand: string;
  pack: number;
  titel: string;
  preis: number;
  menge: number;
  steuersatz: string;
  ek: number | null;
  hatFoto: boolean;
  verknuepfArtikelId: string | null;
  hinweise: string[];
  unsicher: string[];
  schonDa: { id: string; titel: string; bestand: number; aktiv: boolean; ebayAktiv?: boolean; grund?: string }[];
  pruefung: { at: string; gebuehren: { posten: { name: string; betrag: number }[]; summe: number }; warnungen: string[]; shopKategorie: string | null; merkmale: { name: string; wert: string | string[] }[]; merkmaleOhneWert: string[] } | null;
  fehler: string | null;
  ebayItemId: string | null;
  merkmale: {
    steuer?: { topf: string };
    preis?: { marge?: number; marktwert?: number; gewinn?: number; cm?: { trend: number | null; avg1: number | null; avg7: number | null; avg30: number | null; ab: number | null }; spanne?: { min: number; opt: number } };
    cardmarket?: { qualitaet: string; link: string; direktlink: boolean };
    alternativen?: Alternative[];
  } | null;
}

interface Alternative {
  idProduct: number;
  version: number | null;
  seltenheit: string | null;
  trend: number | null;
  avg1: number | null;
  avg7: number | null;
  avg30: number | null;
  link: string;
  direkt: boolean;
  gewaehlt: boolean;
}

const zahl2 = (v: number | null | undefined) => (v == null ? "–" : v.toFixed(2).replace(".", ","));

const eur = (v: number) => `${v.toFixed(2).replace(".", ",")} €`;
const STATUS: Record<string, string> = { entwurf: "Entwurf", geprueft: "Geprüft, bereit zur Freigabe", sendet: "Wird gesendet …", gesendet: "Eingestellt", fehler: "Fehler", verworfen: "Verworfen" };
const SELTENHEITEN = ["Common", "Rare", "Super Rare", "Ultra Rare", "Ultimate Rare", "Secret Rare", "Platinum Secret Rare", "Quarter Century Secret Rare", "Collectors Rare", "Prismatic Collectors Rare", "Prismatic Secret Rare", "Starlight Rare", "Gold Rare", "Premium Gold Rare", "Ghost Rare", "Starfoil Rare", "Mosaic Rare", "Shatterfoil Rare", "Duel Terminal Rare"];
const FELDNAMEN: Record<string, string> = { code: "Set-Code", seltenheit: "Seltenheit", name: "Name", auflage: "Auflage", zustand: "Zustand", menge: "Menge", pack: "Packgröße" };

async function api(id: string, aktion: string, extra: object = {}) {
  const res = await fetch(`/api/einstellen/entwuerfe/${id}/aktion`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ aktion, ...extra }) });
  return (await res.json().catch(() => ({}))) as { ok?: boolean; meldung?: string; itemId?: string };
}

function Karte({ e, gewaehlt, wahl, neuLaden }: { e: EntwurfAnsicht; gewaehlt: boolean; wahl: (v: boolean) => void; neuLaden: () => void }) {
  const [titel, setTitel] = useState(e.titel);
  const [preis, setPreis] = useState(String(e.preis.toFixed(2)).replace(".", ","));
  const [menge, setMenge] = useState(String(e.menge));
  const [zustand, setZustand] = useState(e.zustand);
  const [seltenheit, setSeltenheit] = useState(e.seltenheit ?? "");
  const [steuersatz, setSteuersatz] = useState(e.steuersatz);
  const [ek, setEk] = useState(e.ek != null ? String(e.ek).replace(".", ",") : "");
  const [trotzdem, setTrotzdem] = useState(false);
  // Nur bei eBay aktive Artikel sind Verknüpfungsziel (Chris 28.12.); ein älterer Entwurf mit inaktivem Ziel zeigt „neuer Artikel“.
  const verknuepfStart = e.verknuepfArtikelId && e.schonDa.some((a) => a.id === e.verknuepfArtikelId && a.ebayAktiv === true) ? e.verknuepfArtikelId : "";
  const [verknuepf, setVerknuepf] = useState<string>(verknuepfStart);
  const [bestaetigen, setBestaetigen] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(e.fehler);
  const [busy, setBusy] = useState(false);
  const geaendert = titel !== e.titel || Number(preis.replace(",", ".")) !== e.preis || Number(menge) !== e.menge || zustand !== e.zustand || seltenheit !== (e.seltenheit ?? "") || verknuepf !== verknuepfStart || steuersatz !== e.steuersatz || (ek.trim() === "" ? null : Number(ek.replace(",", "."))) !== e.ek;
  const aktivDa = e.schonDa.filter((a) => a.ebayAktiv === true);
  const markiert = (f: string) => e.unsicher.includes(f);
  const unsichere = e.unsicher.map((f) => FELDNAMEN[f] ?? f);

  async function speichern(): Promise<boolean> {
    const body: Record<string, unknown> = { titel, preis: Number(preis.replace(",", ".")), menge: Number(menge), zustand, steuersatz, seltenheit: seltenheit || null, verknuepfArtikelId: verknuepf || null, ek: ek.trim() === "" ? null : Number(ek.replace(",", ".")) };
    if (zustand !== e.zustand || seltenheit !== (e.seltenheit ?? "")) delete body.titel;
    if (titel !== e.titel) body.titel = titel;
    const res = await fetch(`/api/einstellen/entwuerfe/${e.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMeldung(j.message ?? "Nicht gespeichert.");
      return false;
    }
    return true;
  }
  async function los(f: () => Promise<void>) {
    setBusy(true);
    setMeldung(null);
    try {
      await f();
    } catch (err) {
      setMeldung(err instanceof Error ? err.message : String(err));
    }
    setBusy(false);
  }
  const pruefen = () =>
    los(async () => {
      if (geaendert && !(await speichern())) return;
      const r = await api(e.id, "pruefen");
      if (!r.ok) setMeldung(r.meldung ?? "Prüfung fehlgeschlagen.");
      neuLaden();
    });
  const senden = () =>
    los(async () => {
      const r = await api(e.id, "senden", { trotzdemNeu: trotzdem });
      if (!r.ok) setMeldung(r.meldung ?? "Nicht eingestellt.");
      setBestaetigen(false);
      neuLaden();
    });
  const version = (a: Alternative) =>
    los(async () => {
      const r = await api(e.id, "version", { idProduct: a.idProduct, seltenheit: a.seltenheit });
      if (!r.ok) setMeldung(r.meldung ?? "Version nicht übernommen.");
      else neuLaden();
    });
  const verwerfen = () =>
    los(async () => {
      await api(e.id, "verwerfen");
      neuLaden();
    });

  /** Seltenheit wählen: Feld und Titel ändern sich zusammen (Chris 28.12.), Titel und Seltenheit dürfen nie auseinanderlaufen. */
  const seltenheitsListe = [...new Set(["", ...(e.merkmale?.alternativen ?? []).map((a) => a.seltenheit ?? "").filter(Boolean), ...SELTENHEITEN, seltenheit])];
  const waehleSeltenheit = (neu: string) => {
    const alt = seltenheit;
    setSeltenheit(neu);
    if (alt && neu && titel.includes(alt)) setTitel(titel.replace(alt, neu));
  };

  /** Preis in Euro-Schritten, immer auf ,99 (Chris 28.12.). */
  const stufePreis = (d: number) => {
    const jetzt = Number(preis.replace(",", "."));
    const basis = Number.isFinite(jetzt) && jetzt > 0 ? Math.floor(jetzt) + 0.99 : e.preis;
    const neu = Math.max(1.99, Math.round((basis + d) * 100) / 100);
    setPreis(neu.toFixed(2).replace(".", ","));
  };

  const p = e.pruefung;
  const bereit = e.status === "geprueft" && !geaendert;
  return (
    <section className="bst-card" style={{ display: "grid", gridTemplateColumns: "300px 1fr", gap: 14, marginBottom: 12 }}>
      <div>
        <input type="checkbox" checked={gewaehlt} disabled={e.status === "sendet"} onChange={(ev) => wahl(ev.target.checked)} aria-label="Auswählen" />
        {e.hatFoto ? (
          <a href={`/api/einstellen/entwuerfe/${e.id}/foto`} target="_blank" rel="noreferrer" title="Foto in voller Größe öffnen">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/einstellen/entwuerfe/${e.id}/foto`} alt={e.titel} style={{ width: "100%", borderRadius: 8, marginTop: 6, cursor: "zoom-in" }} />
          </a>
        ) : (
          <p className="bst-sub">kein Foto</p>
        )}
      </div>
      <div style={{ minWidth: 0 }}>
        <p className="bst-sub" style={{ margin: 0 }}>
          {STATUS[e.status]} · {e.code} · {e.merkmale?.steuer?.topf ?? ""}
        </p>
        <label style={{ display: "block", marginTop: 6 }}>
          Titel ({titel.length}/80){" "}
          <input value={titel} maxLength={80} onChange={(ev) => setTitel(ev.target.value)} style={{ width: "100%" }} />
        </label>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 8 }}>
          <label style={markiert("preis") ? { outline: "2px solid #d29922" } : undefined}>
            Preis (,99){" "}
            <button type="button" className="bst-btn" aria-label="1 € weniger" disabled={busy || e.status === "sendet"} onClick={() => stufePreis(-1)}>
              −
            </button>{" "}
            <input value={preis} onChange={(ev) => setPreis(ev.target.value)} size={7} />{" "}
            <button type="button" className="bst-btn" aria-label="1 € mehr" disabled={busy || e.status === "sendet"} onClick={() => stufePreis(1)}>
              +
            </button>
          </label>
          <label style={markiert("menge") ? { outline: "2px solid #d29922" } : undefined}>
            Menge <input value={menge} onChange={(ev) => setMenge(ev.target.value)} size={3} />
          </label>
          <label style={markiert("zustand") ? { outline: "2px solid #d29922" } : undefined}>
            Zustand{" "}
            <select value={zustand} onChange={(ev) => setZustand(ev.target.value)}>
              {["NM", "EX", "GD", "LP", "PL", "PO"].map((z) => (
                <option key={z}>{z}</option>
              ))}
            </select>
          </label>
          <label style={markiert("seltenheit") ? { outline: "2px solid #d29922" } : undefined}>
            Seltenheit{" "}
            <select value={seltenheit} onChange={(ev) => waehleSeltenheit(ev.target.value)}>
              {seltenheitsListe.map((x) => (
                <option key={x} value={x}>
                  {x || "– wählen –"}
                </option>
              ))}
            </select>
          </label>
          <label>
            EK € (nie geschätzt) <input value={ek} onChange={(ev) => setEk(ev.target.value)} size={6} placeholder="leer" />
          </label>
          <label style={markiert("steuersatz") ? { outline: "2px solid #d29922" } : undefined}>
            Steuer{" "}
            <select value={steuersatz} onChange={(ev) => setSteuersatz(ev.target.value)}>
              <option value="19">19 % ab 1.1.2027 (Display-Ware)</option>
              <option value="keine">keine (§ 25a, privat gekauft)</option>
            </select>
          </label>
        </div>
        {steuersatz === "19" && (
          <p className="bst-sub" style={{ margin: "6px 0 0" }}>
            19 % ab 1.1.2027, bis dahin ohne USt: bei eBay geht vor dem Jahreswechsel keine Steuerangabe mit, der Topf bleibt hier vorgemerkt.
          </p>
        )}
        <p className="bst-sub" style={{ margin: "6px 0 0" }}>
          {e.name} · {e.auflage === "1st" ? "1. Auflage" : e.auflage} · Pack {e.pack}
          {e.merkmale?.preis?.marktwert ? ` · Marktwert ${eur(e.merkmale.preis.marktwert)}` : ""}
        </p>
        {unsichere.length > 0 && <div className="bst-note">Unsicher erkannt, bitte prüfen: {unsichere.join(", ")}</div>}
        {e.schonDa.length > 0 && (
          <div className="bst-note">
            {aktivDa.length > 0
              ? `Gibt es schon, bei eBay aktiv: ${aktivDa.map((a) => `${a.titel} (Bestand ${a.bestand})`).join("; ")}. Besser die Menge am bestehenden Artikel erhöhen.`
              : `Früher eingestellt, bei eBay aktuell nicht aktiv: ${e.schonDa.map((a) => `${a.titel} (${a.grund ?? "nicht aktiv"}, Bestand ${a.bestand})`).join("; ")}. Neu einstellen ist richtig, als neuer, eigener Artikel.`}
            {aktivDa.length > 0 && (
            <div>
              Verkäufe weiterführen am bestehenden Artikel (gleiche SKU, neue eBay-Nummer wird dort hinterlegt):
              {aktivDa.map((a) => (
                <label key={a.id} style={{ display: "block" }}>
                  <input type="radio" name={`v-${e.id}`} checked={verknuepf === a.id} onChange={() => setVerknuepf(a.id)} /> {a.titel} ({a.grund ?? "vorhanden"}, Bestand {a.bestand})
                </label>
              ))}
              <label style={{ display: "block" }}>
                <input type="radio" name={`v-${e.id}`} checked={verknuepf === ""} onChange={() => setVerknuepf("")} /> Neuer, eigener Artikel (keine Verknüpfung)
              </label>
            </div>
            )}
            {aktivDa.length > 0 && (
            <label style={{ display: "block" }}>
              <input type="checkbox" checked={trotzdem} onChange={(ev) => setTrotzdem(ev.target.checked)} /> Trotzdem neues Angebot einstellen
            </label>
            )}
          </div>
        )}
        {e.merkmale?.preis?.cm && (
          <div className="bst-note" style={{ background: "var(--panel2)", color: "var(--ink)" }}>
            <b>Cardmarket:</b> Trend {zahl2(e.merkmale.preis.cm.trend)} · Ø 1 T {zahl2(e.merkmale.preis.cm.avg1)} · Ø 7 T {zahl2(e.merkmale.preis.cm.avg7)} · Ø 30 T {zahl2(e.merkmale.preis.cm.avg30)} · ab {zahl2(e.merkmale.preis.cm.ab)}
            {e.merkmale.preis.marktwert ? ` · Marktwert ${eur(e.merkmale.preis.marktwert)}` : ""}
            {e.merkmale.preis.marge != null ? ` · Marge ${Math.round(e.merkmale.preis.marge * 100)} %` : ""}
            {e.merkmale.cardmarket?.link && (
              <>
                {" · "}
                <a href={e.merkmale.cardmarket.link} target="_blank" rel="noreferrer">
                  Auf Cardmarket ansehen{e.merkmale.cardmarket.direktlink ? "" : " (Suche, Version prüfen)"}
                </a>
              </>
            )}
          </div>
        )}
        {e.merkmale?.cardmarket && !e.merkmale.preis?.cm && e.merkmale.cardmarket.link && (
          <div className="bst-note">
            Kein Cardmarket-Wert gefunden.{" "}
            <a href={e.merkmale.cardmarket.link} target="_blank" rel="noreferrer">
              Auf Cardmarket suchen
            </a>
          </div>
        )}
        {(e.merkmale?.alternativen?.length ?? 0) > 1 && (
          <details open>
            <summary>Andere Versionen dieser Karte bei Cardmarket ({e.merkmale!.alternativen!.length})</summary>
            <table className="tax-table">
              <thead>
                <tr>
                  <th>Version</th>
                  <th>Seltenheit</th>
                  <th className="num">Trend</th>
                  <th className="num">Ø 7 T</th>
                  <th className="num">Ø 30 T</th>
                  <th>Link</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {e.merkmale!.alternativen!.map((a) => (
                  <tr key={a.idProduct} style={a.gewaehlt ? { fontWeight: 700 } : undefined}>
                    <td>{a.version ? `V.${a.version}` : "–"}</td>
                    <td>{a.seltenheit ?? "unbekannt"}</td>
                    <td className="num">{zahl2(a.trend)}</td>
                    <td className="num">{zahl2(a.avg7)}</td>
                    <td className="num">{zahl2(a.avg30)}</td>
                    <td>
                      <a href={a.link} target="_blank" rel="noreferrer">
                        {a.direkt ? "Produkt" : "Suche"}
                      </a>
                    </td>
                    <td>
                      {a.gewaehlt ? (
                        "gewählt"
                      ) : (
                        <button type="button" className="bst-btn" disabled={busy || e.status === "sendet"} onClick={() => version(a)}>
                          Diese nehmen
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        )}
        {e.hinweise.map((h) => (
          <p key={h} className="bst-sub" style={{ margin: "4px 0 0", overflowWrap: "anywhere", whiteSpace: "normal" }}>
            {h}
          </p>
        ))}
        {geaendert && e.status !== "entwurf" ? <p className="bst-sub">Geändert: vor der Freigabe neu prüfen.</p> : null}
        {p && e.status === "geprueft" && (
          <div className="bst-note" style={{ background: "var(--panel2)", color: "var(--ink)" }}>
            <b>eBay-Prüfung ok.</b> Gebühren beim Einstellen: {p.gebuehren.posten.length ? `${eur(p.gebuehren.summe)} (${p.gebuehren.posten.map((x) => `${x.name} ${eur(x.betrag)}`).join(", ")})` : "keine"} · Shop-Kategorie: {p.shopKategorie ?? "keine"}
            {p.warnungen.length > 0 && <div>Warnungen von eBay: {p.warnungen.join(" | ")}</div>}
            <div>
              Merkmale: {p.merkmale.map((m) => `${m.name}: ${Array.isArray(m.wert) ? m.wert.join(" / ") : m.wert}`).join(" · ")}
              {p.merkmaleOhneWert.length ? ` · ohne Wert: ${p.merkmaleOhneWert.join(", ")}` : ""}
            </div>
          </div>
        )}
        {e.status === "gesendet" && e.ebayItemId && (
          <p>
            <a href={`https://www.ebay.de/itm/${e.ebayItemId}`} target="_blank" rel="noreferrer">
              Zum Angebot bei eBay ({e.ebayItemId})
            </a>
          </p>
        )}
        {meldung && <div className="bst-note">{meldung}</div>}
        {e.status !== "gesendet" && e.status !== "sendet" && (
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            <button type="button" className="bst-btn" disabled={busy} onClick={pruefen}>
              {busy ? "Bitte warten …" : "Bei eBay prüfen (Gebühren)"}
            </button>
            {bereit && !bestaetigen && (
              <button type="button" className="bst-btn pri" disabled={busy || (aktivDa.length > 0 && !trotzdem)} onClick={() => setBestaetigen(true)}>
                Freigeben und einstellen …
              </button>
            )}
            <button type="button" className="bst-btn" disabled={busy} onClick={verwerfen}>
              Verwerfen
            </button>
          </div>
        )}
        {bestaetigen && (
          <div className="bst-note">
            <b>
              „{e.titel}“ jetzt für {eur(e.preis)} (Menge {e.menge}) bei eBay einstellen? Das Angebot ist dann sofort online.
            </b>{" "}
            <button type="button" className="bst-btn pri" disabled={busy} onClick={senden}>
              Ja, einstellen
            </button>{" "}
            <button type="button" className="bst-btn" onClick={() => setBestaetigen(false)}>
              Abbrechen
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

export function EinstellenListe({ offen, gesendet, vorlage }: { offen: EntwurfAnsicht[]; gesendet: EntwurfAnsicht[]; vorlage: string | null }) {
  const [auswahl, setAuswahl] = useState<Set<string>>(new Set());
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const neuLaden = () => window.location.reload();
  const gewaehlt = offen.filter((e) => auswahl.has(e.id));
  const ohneEk = offen.filter((e) => e.ek == null && !/^(MAMS|MAMO)-/i.test(e.code)).length;

  async function stapel(aktion: "pruefen" | "senden") {
    setBusy(true);
    const erg: string[] = [];
    for (const e of gewaehlt) {
      if (aktion === "senden" && (e.status !== "geprueft" || e.schonDa.some((a) => a.ebayAktiv === true))) {
        erg.push(`${e.code}: übersprungen (nicht geprüft oder schon vorhanden)`);
        continue;
      }
      const r = await api(e.id, aktion);
      erg.push(`${e.code}: ${r.ok ? "ok" : r.meldung}`);
    }
    setInfo(erg.join(" · "));
    setBusy(false);
    setTimeout(neuLaden, 1500);
  }

  return (
    <>
      <section className="bst-card" style={{ marginBottom: 12 }}>
        <h3>So läuft es</h3>
        <p className="bst-sub">
          Claude liest die Karten von deinen Fotos ab und legt hier Entwürfe an. Du änderst, was nicht passt, lässt bei eBay prüfen (zeigt die Gebühren, legt nichts an) und gibst frei. Erst „Ja, einstellen“ schickt das Angebot zu eBay.
          Kategorie, Versand, Rückgabe, Zahlung und Beschreibung kommen aus dem Vorlage-Angebot{" "}
          {vorlage ? (
            <a href={`https://www.ebay.de/itm/${vorlage}`} target="_blank" rel="noreferrer">
              {vorlage}
            </a>
          ) : (
            "(keins gefunden)"
          )}
          .
        </p>
        {ohneEk > 0 && (
          <div className="bst-note">
            {ohneEk} von {offen.length} Entwürfen sind Karten aus der privaten Sammlung ohne EK. Das ist in Ordnung: sie laufen vorerst mit 19 %, später lassen sie sich evtl. gesammelt auf § 25a umstellen. Wo du einen EK kennst, trag ihn ein (dann § 25a), LEC schätzt keinen.
          </div>
        )}
        {gewaehlt.length > 0 && (
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="bst-btn" disabled={busy} onClick={() => stapel("pruefen")}>
              {gewaehlt.length} ausgewählte prüfen
            </button>
            <button type="button" className="bst-btn pri" disabled={busy} onClick={() => stapel("senden")}>
              {gewaehlt.length} ausgewählte einstellen (nur geprüfte)
            </button>
          </div>
        )}
        {info && <div className="bst-note">{info}</div>}
      </section>
      {offen.length === 0 && <p className="bst-sub">Keine offenen Entwürfe. Fotos in den Dropbox-Ordner legen und Claude bitten, sie abzulesen.</p>}
      {offen.map((e) => (
        <Karte
          key={`${e.id}-${e.updatedAt ? new Date(e.updatedAt).getTime() : 0}`}
          e={e}
          gewaehlt={auswahl.has(e.id)}
          wahl={(v) => setAuswahl((s) => {
            const n = new Set(s);
            if (v) n.add(e.id);
            else n.delete(e.id);
            return n;
          })}
          neuLaden={neuLaden}
        />
      ))}
      {gesendet.length > 0 && (
        <section className="bst-card">
          <h3>Zuletzt eingestellt</h3>
          <ul>
            {gesendet.map((e) => (
              <li key={e.id}>
                {e.titel} · {eur(e.preis)} ·{" "}
                <a href={`https://www.ebay.de/itm/${e.ebayItemId}`} target="_blank" rel="noreferrer">
                  {e.ebayItemId}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
