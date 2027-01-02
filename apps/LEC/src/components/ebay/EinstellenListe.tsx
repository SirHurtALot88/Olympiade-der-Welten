"use client";

import { useEffect, useRef, useState } from "react";
import { rarityFromTitle } from "@/lib/market/rarity";
import { selbeKarte } from "@/lib/einstellen/verknuepfen";

export interface EntwurfAnsicht {
  id: string;
  updatedAt?: string | Date;
  status: "entwurf" | "geprueft" | "sendet" | "gesendet" | "fehler" | "verworfen";
  code: string;
  name: string;
  seltenheit: string | null;
  auflage: string;
  zustand: string;
  beschreibung?: string | null;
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
  nameGesperrt?: boolean;
  schonDa: { id: string; titel: string; bestand: number; aktiv: boolean; ebayAktiv?: boolean; grund?: string; vk?: number | null }[];
  pruefung: { at: string; gebuehren: { posten: { name: string; betrag: number }[]; summe: number }; warnungen: string[]; shopKategorie: string | null; merkmale: { name: string; wert: string | string[] }[]; merkmaleOhneWert: string[] } | null;
  fehler: string | null;
  ebayItemId: string | null;
  merkmale: {
    steuer?: { topf: string };
    preis?: { einstieg?: number; marge?: number; marktwert?: number; gewinn?: number; cm?: { trend: number | null; avg1: number | null; avg7: number | null; avg30: number | null; ab: number | null }; spanne?: { min: number; opt: number } };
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

const packVonTitel = (t: string) => Number(t.match(/^\s*(\d+)\s*x\s+/i)?.[1] ?? 1);
const zahl2 = (v: number | null | undefined) => (v == null ? "–" : v.toFixed(2).replace(".", ","));

const eur = (v: number) => `${v.toFixed(2).replace(".", ",")} €`;
const STATUS: Record<string, string> = { entwurf: "Entwurf", geprueft: "Geprüft, bereit zur Freigabe", sendet: "Wird gesendet …", gesendet: "Eingestellt", fehler: "Fehler", verworfen: "Verworfen" };
const SELTENHEITEN = ["Common", "Rare", "Super Rare", "Ultra Rare", "Ultimate Rare", "Secret Rare", "Platinum Secret Rare", "Quarter Century Secret Rare", "Collectors Rare", "Prismatic Collectors Rare", "Prismatic Secret Rare", "Starlight Rare", "Gold Rare", "Premium Gold Rare", "Ghost Rare", "Starfoil Rare", "Mosaic Rare", "Shatterfoil Rare", "Duel Terminal Rare"];
/** Welche eBay-Stufe aus dem Zustand wird (gleich wie EBAY_KARTENZUSTAND in lib/einstellen/artikelmerkmale.ts). */
const EBAY_STUFE: Record<string, string> = { NM: "Near Mint", EX: "Excellent", GD: "Very Good", LP: "Excellent", PL: "Poor", PO: "Poor" };
const FELDNAMEN: Record<string, string> = { code: "Set-Code", seltenheit: "Seltenheit", name: "Name", auflage: "Auflage", zustand: "Zustand", menge: "Menge", pack: "Packgröße" };

async function api(id: string, aktion: string, extra: object = {}) {
  // Nie endlos warten: nach 110 s Abbruch mit Fehlermeldung (Chris 29.12.: „Bitte warten …“ hing).
  const abbruch = new AbortController();
  const timer = setTimeout(() => abbruch.abort(), 110_000);
  try {
    const res = await fetch(`/api/einstellen/entwuerfe/${id}/aktion`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ aktion, ...extra }), signal: abbruch.signal });
    return (await res.json().catch(() => ({ ok: false, meldung: `Server antwortete mit Status ${res.status}.` }))) as { ok?: boolean; meldung?: string; itemId?: string };
  } catch (err) {
    return { ok: false, meldung: err instanceof DOMException && err.name === "AbortError" ? "Keine Antwort vom Server (Zeitüberschreitung). Bitte neu laden und nochmal versuchen." : `Verbindungsfehler: ${err instanceof Error ? err.message : String(err)}` };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Kompakte Darstellung der Hinweise (Chris 28.12., 02.01.2027): nur bei eBay AKTIVE Angebote, je Angebot genau eine Zeile (Seltenheit, eBay-Nummer, Bestand).
 * Dieselbe Karte kommt aus mehreren Quellen (eBay-Liste mit Nummer, LEC-Artikel mit Bestand, Namenshinweis): sie werden über den bereinigten Titel zusammengeführt.
 * Inaktive LEC-Artikel erscheinen nie; ein wirklich laufendes eBay-Angebot bleibt sichtbar, auch wenn sein LEC-Artikel inaktiv ist.
 */
export function kompakteHinweise(hinweise: string[], schonDa: EntwurfAnsicht["schonDa"]): { aktiv: string[]; sonst: string[] } {
  const bereinige = (t: string) => t.replace(/Yu-Gi-Oh!\s*/g, "").replace(/^\d+x\s+/i, "").replace(/\s*\((?:als [^)]*|aktiv[^)]*|bei eBay[^)]*|ausverkauft[^)]*)\)\s*$/, "").replace(/[„“"]/g, "").trim();
  const schluessel = (t: string) => bereinige(t).toLowerCase().replace(/\s+/g, " ");
  const zeilen = new Map<string, { titel: string; itemId?: string; bestand?: number }>();
  const merke = (titel: string, extra: { itemId?: string; bestand?: number }) => {
    const k = schluessel(titel);
    const alt = zeilen.get(k);
    zeilen.set(k, { titel: alt?.titel ?? bereinige(titel), itemId: extra.itemId ?? alt?.itemId, bestand: extra.bestand ?? alt?.bestand });
  };
  for (const a of schonDa) if (a.ebayAktiv === true) merke(a.titel, { bestand: a.bestand });
  const sonst: string[] = [];
  for (const h of hinweise) {
    if (/^(Gibt es schon|Früher eingestellt|War schon einmal eingestellt|Seltenheit nicht sicher|EK fehlt)/.test(h)) continue;
    const kopf = h.match(/^(?:Den Namen „[^“]*“ gibt es in LEC schon als anderen Druck oder andere Seltenheit|Bei eBay aktiv in anderer (?:Packgröße|Seltenheit) \([^)]*\)): (.*)$/);
    if (kopf) {
      for (const t of kopf[1].replace(/\s*Prüfen, dass es nicht dieselbe Karte ist\.?$/, "").replace(/\.$/, "").split("; ")) {
        if (/nicht aktiv/.test(t)) continue;
        const mitNummer = t.match(/^(\d{9,14})\s+(.*)$/);
        const bestand = t.match(/Bestand (\d+)/);
        merke(mitNummer ? mitNummer[2] : t, { itemId: mitNummer?.[1], bestand: bestand ? Number(bestand[1]) : undefined });
      }
      continue;
    }
    sonst.push(h);
  }
  const aktiv = [...zeilen.values()].map((z) => `${z.titel}${z.itemId ? ` · eBay ${z.itemId}` : ""}${z.bestand != null ? ` · Bestand ${z.bestand}` : ""}`);
  return { aktiv, sonst };
}

function Karte({ e, gewaehlt, wahl, neuLaden, ausblenden, registriere }: { e: EntwurfAnsicht; gewaehlt: boolean; wahl: (v: boolean) => void; neuLaden: () => void; ausblenden: () => void; registriere: (id: string, f: (() => Promise<boolean>) | null) => void }) {
  const [titel, setTitel] = useState(e.titel);
  const [preis, setPreis] = useState(String(e.preis.toFixed(2)).replace(".", ","));
  const [menge, setMenge] = useState(String(e.menge));
  const [zustand, setZustand] = useState(e.zustand);
  const [seltenheit, setSeltenheit] = useState(e.seltenheit ?? "");
  const [steuersatz, setSteuersatz] = useState(e.steuersatz);
  const [ek, setEk] = useState(e.ek != null ? String(e.ek).replace(".", ",") : "");
  const [nameEin, setNameEin] = useState(e.name);
  const [trotzdem, setTrotzdem] = useState(false);
  // Nur bei eBay aktive Artikel sind Verknüpfungsziel (Chris 28.12.); ein älterer Entwurf mit inaktivem Ziel zeigt „neuer Artikel“.
  const verknuepfStart = e.verknuepfArtikelId && e.schonDa.some((a) => a.id === e.verknuepfArtikelId && a.ebayAktiv === true && packVonTitel(a.titel) === Math.max(1, e.pack)) ? e.verknuepfArtikelId : "";
  const [verknuepf, setVerknuepf] = useState<string>(verknuepfStart);
  const [bestaetigen, setBestaetigen] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(e.fehler);
  const [busy, setBusy] = useState(false);
  const preisGeaendert = Number(preis.replace(",", ".")) !== e.preis || Number(menge) !== e.menge || (ek.trim() === "" ? null : Number(ek.replace(",", "."))) !== e.ek;
  // Nur Preis/EK geändert: die eBay-Prüfung bleibt gültig, nur speichern, dann freigeben.
  const geaendert = nameEin !== e.name || titel !== e.titel || zustand !== e.zustand || seltenheit !== (e.seltenheit ?? "") || verknuepf !== verknuepfStart || steuersatz !== e.steuersatz;
  const aktivDa = e.schonDa.filter((a) => a.ebayAktiv === true && packVonTitel(a.titel) === Math.max(1, e.pack) && selbeKarte(a.titel, { code: e.code, seltenheit })); // nur derselbe Code und dieselbe Seltenheit sperren
  const markiert = (f: string) => e.unsicher.includes(f);
  const unsichere = e.unsicher.filter((f) => f !== "seltenheit" && f !== "ek" && f !== "steuersatz").map((f) => FELDNAMEN[f] ?? f);

  async function speichern(): Promise<boolean> {
    const body: Record<string, unknown> = { titel, preis: Number(preis.replace(",", ".")), menge: Number(menge), zustand, steuersatz, seltenheit: seltenheit || null, verknuepfArtikelId: verknuepf || null, ek: ek.trim() === "" ? null : Number(ek.replace(",", ".")) };
    if (zustand !== e.zustand || seltenheit !== (e.seltenheit ?? "")) delete body.titel;
    if (nameEin !== e.name) {
      body.name = nameEin.trim();
      delete body.titel;
    } else if (titel !== e.titel) body.titel = titel;
    const res = await fetch(`/api/einstellen/entwuerfe/${e.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMeldung(j.message ?? "Nicht gespeichert.");
      return false;
    }
    return true;
  }
  // Sammelaktionen („ausgewählte prüfen/einstellen“) müssen auch noch nicht gespeicherte Eingaben dieser Karte übernehmen.
  const speichereOffen = async () => (geaendert || preisGeaendert ? speichern() : true);
  const speichereRef = useRef(speichereOffen);
  speichereRef.current = speichereOffen;
  useEffect(() => {
    registriere(e.id, () => speichereRef.current());
    return () => registriere(e.id, null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e.id]);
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
      if (preisGeaendert && !(await speichern())) {
        setBestaetigen(false);
        return;
      }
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
    if (!neu || neu === alt) return;
    // Automatisch: speichern, Version/Marktwert/Preisvorschlag nachziehen, bei eBay prüfen. Eigener Preis bleibt.
    void los(async () => {
      if (geaendert && !(await speichern())) return;
      const vorschlag = e.merkmale?.preis?.einstieg;
      const eigener = Number(preis.replace(",", "."));
      const behalten = Number.isFinite(eigener) && eigener > 0 && (vorschlag == null || Math.abs(eigener - vorschlag) > 0.001);
      const r = await api(e.id, "seltenheit", { seltenheit: neu, ...(behalten ? { preisBehalten: eigener } : {}) });
      if (!r.ok) setMeldung(r.meldung ?? "Seltenheit nicht übernommen.");
      neuLaden();
    });
  };

  /** Preis in Euro-Schritten, immer auf ,99 (Chris 28.12.). */
  const stufePreis = (d: number) => {
    const jetzt = Number(preis.replace(",", "."));
    const basis = Number.isFinite(jetzt) && jetzt > 0 ? Math.floor(jetzt) + 0.99 : e.preis;
    const neu = Math.max(1.99, Math.round((basis + d) * 100) / 100);
    setPreis(neu.toFixed(2).replace(".", ","));
  };

  const p = e.pruefung;
  const kh = kompakteHinweise(e.hinweise, e.schonDa);
  if (e.status === "gesendet" || e.status === "verworfen") {
    return (
      <section className="bst-card" style={{ marginBottom: 12, display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between", opacity: 0.8 }}>
        <span>
          {e.status === "gesendet" ? "Eingestellt" : "Verworfen"}: {e.titel}
          {e.status === "gesendet" && e.ebayItemId ? (
            <>
              {" · "}
              <a href={`https://www.ebay.de/itm/${e.ebayItemId}`} target="_blank" rel="noreferrer">
                {e.ebayItemId}
              </a>
            </>
          ) : null}
        </span>
        <button type="button" className="bst-btn" onClick={ausblenden}>
          Ausblenden
        </button>
      </section>
    );
  }
  // Die normale Einstellgebühr wird nicht gezeigt (Chris 28.12.: mit dem Shop-Abo kostet Einstellen nichts; der Prüfaufruf kennt das Freikontingent nicht). Zusatzoptionen mit Gebühr fallen weiter auf.
  const zusatz = (p?.gebuehren.posten ?? []).filter((x) => x.name !== "InsertionFee" && x.name !== "ListingFee");
  const bereit = e.status === "geprueft" && !geaendert;
  return (
    <section className="bst-card einst-karte">
      <div>
        <input type="checkbox" checked={gewaehlt} disabled={e.status === "sendet"} onChange={(ev) => wahl(ev.target.checked)} aria-label="Auswählen" />
        {e.hatFoto ? (
          <a href={`/api/einstellen/entwuerfe/${e.id}/foto`} target="_blank" rel="noreferrer" title="Foto in voller Größe öffnen">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/einstellen/entwuerfe/${e.id}/foto?w=480&v=${e.updatedAt ? new Date(e.updatedAt).getTime() : 0}`} alt={e.titel} loading="lazy" decoding="async" style={{ width: "100%", borderRadius: 8, marginTop: 6, cursor: "zoom-in" }} />
          </a>
        ) : (
          <p className="bst-sub">kein Foto</p>
        )}
      </div>
      <div style={{ minWidth: 0 }}>
        <p className="bst-sub" style={{ margin: 0 }}>
          {e.status === "sendet" ? <b>Wird jetzt bei eBay eingestellt … (läuft im Hintergrund, du kannst weiterarbeiten)</b> : STATUS[e.status]} · {e.code} · {e.merkmale?.steuer?.topf ?? ""}
        </p>
        {e.code.startsWith("FREI-") && (
          <details open style={{ marginTop: 6 }}>
            <summary>Artikeltext und Merkmale (freies Angebot)</summary>
            {e.beschreibung && <div className="bst-sub" dangerouslySetInnerHTML={{ __html: e.beschreibung }} />}
            <p className="bst-sub">
              Preisvorschlag: {(e.merkmale as { frei?: { preisvorschlag?: boolean; merkmale?: Record<string, string> } } | null)?.frei?.preisvorschlag ? "erlaubt" : "aus"} · Merkmale:{" "}
              {Object.entries((e.merkmale as { frei?: { merkmale?: Record<string, string> } } | null)?.frei?.merkmale ?? {}).map(([k, v]) => `${k}: ${v}`).join(" · ")}
            </p>
          </details>
        )}
        <label style={{ display: "block", marginTop: 6 }}>
          Titel ({titel.length}/80){" "}
          <input value={titel} maxLength={80} onChange={(ev) => setTitel(ev.target.value)} style={{ width: "100%" }} />
        </label>
        <div className="einst-felder" style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 8 }}>
          <label style={markiert("preis") ? { outline: "2px solid #d29922" } : undefined}>
            Preis (,99){" "}
            <button type="button" className="bst-btn" aria-label="1 € weniger" disabled={busy || e.status === "sendet"} onClick={() => stufePreis(-1)}>
              −
            </button>{" "}
            <input
              value={preis}
              onChange={(ev) => setPreis(ev.target.value)}
              onKeyDown={(ev) => {
                // Enter im Preisfeld: gleich zur Freigabe-Rückfrage (spart den Mausweg), nur wenn die Prüfung gilt.
                if (ev.key === "Enter" && bereit && !busy && !(aktivDa.length > 0 && !trotzdem)) setBestaetigen(true);
              }}
              size={7}
            />{" "}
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
                <option key={z} value={z}>
                  {z} (eBay: {EBAY_STUFE[z]})
                </option>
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
        <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap", minHeight: 36 }}>
          <button type="button" className="bst-btn" disabled={busy || e.status === "sendet"} onClick={pruefen}>
            {busy ? "Bitte warten …" : "Bei eBay prüfen"}
          </button>
          <button type="button" className="bst-btn pri" disabled={busy || !bereit || bestaetigen || (aktivDa.length > 0 && !trotzdem)} onClick={() => setBestaetigen(true)}>
            Freigeben und einstellen …
          </button>
          <button type="button" className="bst-btn" disabled={busy || e.status === "sendet"} onClick={verwerfen}>
            Verwerfen
          </button>
        </div>
        {bestaetigen && (
          <div className="bst-note">
            <b>
              „{titel}“ jetzt für {eur(Number(preis.replace(",", ".")))} (Menge {menge}) bei eBay einstellen? Das Angebot ist dann sofort online.
            </b>{" "}
            <button type="button" className="bst-btn pri" disabled={busy} onClick={senden}>
              Ja, einstellen
            </button>{" "}
            <button type="button" className="bst-btn" onClick={() => setBestaetigen(false)}>
              Abbrechen
            </button>
          </div>
        )}
        {meldung && <div className="bst-note">{meldung}</div>}
        <p className="bst-sub" style={{ margin: "6px 0 0" }}>
          {e.name} · {e.auflage === "1st" ? "1. Auflage" : e.auflage} · Pack {e.pack}
          {e.merkmale?.preis?.marktwert ? ` · Marktwert ${eur(e.merkmale.preis.marktwert)}` : ""}
        </p>
        {e.unsicher.includes("name") && (
          <div className="bst-note" style={e.nameGesperrt ? { outline: "2px solid #d1242f" } : undefined}>
            {e.nameGesperrt ? (
              <b>Kein eigener deutscher Name (nur der englische Katalogname).</b>
            ) : (
              <b>Name vom Foto, bitte kurz prüfen (Einstellen ist nicht gesperrt).</b>
            )}{" "}
            Name ändern und speichern, oder bestätigen, wenn er stimmt:{" "}
            <input value={nameEin} onChange={(ev) => setNameEin(ev.target.value)} className="einst-name" />{" "}
            <button
              type="button"
              className="bst-btn"
              disabled={busy || nameEin.trim() !== e.name}
              onClick={async () => {
                const res = await fetch(`/api/einstellen/entwuerfe/${e.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nameBestaetigt: true }) });
                const j = await res.json().catch(() => ({}));
                setMeldung(res.ok ? "Name bestätigt." : j.message ?? "Nicht gespeichert.");
                if (res.ok) neuLaden();
              }}
            >
              Name stimmt so
            </button>
          </div>
        )}
        {unsichere.length > 0 && <div className="bst-note">Unsicher erkannt, bitte prüfen: {unsichere.join(", ")}</div>}
        {kh.aktiv.length > 0 && (
          <div className="bst-note">
            <b>Bei eBay schon aktiv:</b>
            <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
              {kh.aktiv.map((a) => {
                // Seltenheit und aktueller Preis hervorheben (Chris 29.12.); Preis aus dem LEC-Artikel mit demselben Titel.
                const treffer = e.schonDa.find((x) => a.startsWith(x.titel.replace(/^Yu-Gi-Oh!\s*/, "").slice(0, 30)) && x.ebayAktiv === true);
                const rar = rarityFromTitle(a);
                return (
                  <li key={a}>
                    {rar && <b style={{ color: "#ffd479", background: "rgba(255,212,121,.15)", padding: "0 5px", borderRadius: 4, marginRight: 6 }}>{rar}</b>}
                    {a}
                    {treffer?.vk != null && <b style={{ color: "#7ee787", marginLeft: 8 }}>{eur(treffer.vk)}</b>}
                  </li>
                );
              })}
            </ul>
            {aktivDa.length > 0 && (
              <label style={{ display: "block", marginTop: 4 }}>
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
          <details open={e.unsicher.includes("seltenheit")}>
            <summary>Andere Versionen dieser Karte bei Cardmarket ({e.merkmale!.alternativen!.length})</summary>
            <div style={{ display: "grid", gap: 4, marginTop: 6, fontSize: 13 }}>
              {e.merkmale!.alternativen!.map((a) => (
                <div key={a.idProduct} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", fontWeight: a.gewaehlt ? 700 : undefined }}>
                  <span style={{ flex: "1 1 220px", minWidth: 0 }}>
                    {a.version ? `V.${a.version} · ` : ""}
                    {a.seltenheit ?? "unbekannt"}
                  </span>
                  <span style={{ fontVariantNumeric: "tabular-nums" }}>Trend {zahl2(a.trend)} · Ø 30 T {zahl2(a.avg30)}</span>
                  <a href={a.link} target="_blank" rel="noreferrer">
                    {a.direkt ? "Produkt" : "Suche"}
                  </a>
                  {a.gewaehlt ? (
                    <span>gewählt</span>
                  ) : (
                    <button type="button" className="bst-btn" disabled={busy || e.status === "sendet"} onClick={() => version(a)}>
                      Nehmen
                    </button>
                  )}
                </div>
              ))}
            </div>
          </details>
        )}
        {kh.sonst.length > 0 && (
          <ul className="bst-sub" style={{ margin: "4px 0 0", paddingLeft: 18, overflowWrap: "anywhere" }}>
            {kh.sonst.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        )}
        {geaendert && e.status !== "entwurf" ? <p className="bst-sub">Geändert: vor der Freigabe neu prüfen.</p> : null}
        {p && e.status === "geprueft" && (
          <div className="bst-note" style={{ background: "var(--panel2)", color: "var(--ink)" }}>
            <b>eBay-Prüfung ok.</b> {zusatz.length > 0 ? `Achtung, kostenpflichtige Zusatzgebühr: ${zusatz.map((x) => `${x.name} ${eur(x.betrag)}`).join(", ")} · ` : ""}Shop-Kategorie: {p.shopKategorie ?? "keine"}
            {p.warnungen.length > 0 && <div>Warnungen von eBay: {p.warnungen.join(" | ")}</div>}
            <details>
              <summary>
                Merkmale ({p.merkmale.length}){p.merkmaleOhneWert.length ? `, ohne Wert: ${p.merkmaleOhneWert.join(", ")}` : ""}
              </summary>
              <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                {p.merkmale.map((m) => (
                  <li key={m.name}>
                    {m.name}: {Array.isArray(m.wert) ? m.wert.join(" / ") : m.wert}
                  </li>
                ))}
              </ul>
            </details>
          </div>
        )}
      </div>
    </section>
  );
}

export function EinstellenListe({ offen: offenStart, gesendet, vorlage }: { offen: EntwurfAnsicht[]; gesendet: EntwurfAnsicht[]; vorlage: string | null }) {
  const [auswahl, setAuswahl] = useState<Set<string>>(new Set());
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Die Liste bleibt beim Ansehen ruhig (Chris 28.12.): kein Neuladen, keine neue Reihenfolge. Nur die bearbeitete Karte wird an ihrer Stelle ersetzt; Eingestelltes und Verworfenes bleibt als schmale Zeile stehen, bis es ausgeblendet wird.
  const [offen, setOffen] = useState<EntwurfAnsicht[]>(offenStart);
  const [weg, setWeg] = useState<Set<string>>(new Set());
  const speicherFns = useRef<Map<string, () => Promise<boolean>>>(new Map());
  const registriere = (id: string, f: (() => Promise<boolean>) | null) => {
    if (f) speicherFns.current.set(id, f);
    else speicherFns.current.delete(id);
  };
  const [filter, setFilter] = useState<"alle" | "geprueft" | "zupruefen" | "fehler">("alle");
  const neuLadenEin = async (id: string) => {
    const res = await fetch(`/api/einstellen/entwuerfe/${id}`, { cache: "no-store" }).catch(() => null);
    const j = res && res.ok ? await res.json().catch(() => null) : null;
    if (j?.entwurf) setOffen((l) => l.map((x) => (x.id === id ? (j.entwurf as EntwurfAnsicht) : x)));
  };
  const [korrBusy, setKorrBusy] = useState<string | null>(null);
  const [korrInfo, setKorrInfo] = useState<Record<string, string>>({});
  const korrigiere = async (id: string) => {
    setKorrBusy(id);
    const r = await api(id, "korrigieren");
    setKorrInfo((k) => ({ ...k, [id]: r.meldung ?? (r.ok ? "Korrigiert." : "Nicht korrigiert.") }));
    setKorrBusy(null);
  };
  // Eingestellt wird im Hintergrund: Karten mit Status „sendet“ werden alle 3 Sekunden einzeln nachgeladen (auch nach Seitenwechsel, weil der Status am Server steht).
  const sendend = offen.filter((x) => x.status === "sendet").map((x) => x.id).join(",");
  useEffect(() => {
    if (!sendend) return;
    const t = setInterval(() => sendend.split(",").forEach((id) => void neuLadenEin(id)), 3000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sendend]);
  // Nach „Einstellen“ ist die Karte erledigt und verschwindet aus der Liste; sie kommt nur wieder, wenn etwas scheitert oder hängt (Status „fehler“).
  const imGang = offen.filter((e) => e.status === "sendet" || e.status === "gesendet");
  const alleOffen = offen.filter((e) => !weg.has(e.id) && e.status !== "sendet" && e.status !== "gesendet");
  const zaehl = { alle: alleOffen.length, geprueft: alleOffen.filter((e) => e.status === "geprueft").length, zupruefen: alleOffen.filter((e) => e.status === "entwurf").length, fehler: alleOffen.filter((e) => e.status === "fehler").length };
  const sichtbar = alleOffen.filter((e) => filter === "alle" || (filter === "geprueft" && e.status === "geprueft") || (filter === "zupruefen" && e.status === "entwurf") || (filter === "fehler" && e.status === "fehler"));
  const gewaehlt = sichtbar.filter((e) => auswahl.has(e.id));

  async function stapel(aktion: "pruefen" | "senden") {
    setBusy(true);
    const erg: string[] = [];
    for (const e of gewaehlt) {
      const gespeichert = await (speicherFns.current.get(e.id)?.() ?? true);
      if (!gespeichert) {
        erg.push(`${e.code}: nicht gespeichert, übersprungen`);
        continue;
      }
      if (aktion === "senden" && (e.status !== "geprueft" || e.schonDa.some((a) => a.ebayAktiv === true && packVonTitel(a.titel) === Math.max(1, e.pack)))) {
        erg.push(`${e.code}: übersprungen (nicht geprüft oder schon vorhanden)`);
        continue;
      }
      const r = await api(e.id, aktion);
      erg.push(`${e.code}: ${r.ok ? "ok" : r.meldung}`);
      await neuLadenEin(e.id);
    }
    setInfo(erg.join(" · "));
    setBusy(false);
  }

  return (
    <>
      <section className="bst-card" style={{ marginBottom: 12 }}>
        <h3>So läuft es</h3>
        <p className="bst-sub">
          Claude liest die Karten von deinen Fotos ab und legt hier Entwürfe an. Du änderst, was nicht passt, lässt bei eBay prüfen (legt nichts an) und gibst frei. Erst „Ja, einstellen“ schickt das Angebot zu eBay.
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
      {imGang.length > 0 && (
        <section className="bst-card" style={{ marginBottom: 12 }}>
          <b>{imGang.filter((e) => e.status === "sendet").length > 0 ? `${imGang.filter((e) => e.status === "sendet").length} werden gerade bei eBay eingestellt …` : "Eingestellt"}</b>
          <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
            {imGang.map((e) => (
              <li key={e.id}>
                {e.status === "gesendet" ? "✓ " : "… "}
                {e.titel}
                {e.status === "gesendet" && e.ebayItemId ? (
                  <>
                    {" · "}
                    <a href={`https://www.ebay.de/itm/${e.ebayItemId}`} target="_blank" rel="noreferrer">
                      {e.ebayItemId}
                    </a>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      )}
      {zaehl.alle > 1 && (
        <section className="bst-card" style={{ marginBottom: 12, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", position: "sticky", top: 0, zIndex: 5 }}>
          <b>{zaehl.alle} offen</b>
          {([["alle", `Alle ${zaehl.alle}`], ["geprueft", `Geprüft ${zaehl.geprueft}`], ["zupruefen", `Noch nicht geprüft ${zaehl.zupruefen}`], ["fehler", `Fehler ${zaehl.fehler}`]] as const).map(([k, t]) => (
            <button key={k} type="button" className={filter === k ? "bst-btn pri" : "bst-btn"} onClick={() => setFilter(k)}>
              {t}
            </button>
          ))}
          <button type="button" className="bst-btn" onClick={() => setAuswahl(new Set(sichtbar.map((x) => x.id)))}>
            Alle sichtbaren auswählen
          </button>
          {auswahl.size > 0 && (
            <button type="button" className="bst-btn" onClick={() => setAuswahl(new Set())}>
              Auswahl aufheben
            </button>
          )}
        </section>
      )}
      {sichtbar.length === 0 && imGang.length === 0 && <p className="bst-sub">Keine offenen Entwürfe. Fotos in den Dropbox-Ordner legen und Claude bitten, sie abzulesen.</p>}
      {sichtbar.map((e) => (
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
          neuLaden={() => neuLadenEin(e.id)}
          registriere={registriere}
          ausblenden={() => setWeg((w) => new Set(w).add(e.id))}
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
                </a>{" "}
                <button type="button" className="bst-btn" disabled={korrBusy === e.id} onClick={() => korrigiere(e.id)}>
                  {korrBusy === e.id ? "Bitte warten …" : "Foto/Titel bei eBay korrigieren"}
                </button>
                {korrInfo[e.id] ? <div className="bst-note">{korrInfo[e.id]}</div> : null}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
