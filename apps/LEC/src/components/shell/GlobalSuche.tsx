"use client";
import "./gsuche.css";

import { useEffect, useMemo, useRef, useState } from "react";
import { seitenSuche } from "@/lib/navigation";
import { ANGEBOT_STATUS_TEXT } from "@/lib/ebay/angebotStatus";

interface ArtikelTreffer {
  id: string;
  name: string;
  setCode: string | null;
  rarity: string | null;
  stock: number;
  aktiv: boolean;
  ebayStatus: "laeuft" | "beendet" | "unbekannt";
  vorgemerkt: boolean;
}
interface BestellTreffer {
  id: string;
  ref: string;
  am: string;
  titel: string;
}
interface Treffer {
  gruppe: "Seiten" | "Artikel" | "Bestellungen";
  href: string;
  titel: string;
  zusatz: string;
}

/** Suche über die ganze App in der Kopfzeile (Review 18.12.2026, Nr. 8): Seiten, Artikel, Bestellungen; „/“ springt ins Feld. */
export function GlobalSuche() {
  const [q, setQ] = useState("");
  const [offen, setOffen] = useState(false);
  const [laedt, setLaedt] = useState(false);
  const [fehler, setFehler] = useState(false);
  const [artikel, setArtikel] = useState<ArtikelTreffer[]>([]);
  const [bestellungen, setBestellungen] = useState<BestellTreffer[]>([]);
  const [aktiv, setAktiv] = useState(0);
  // Am Handy steht nur eine Lupe in der Kopfzeile (die Zeile bleibt so hoch wie vorher); sie klappt das Feld auf.
  const [lupeAuf, setLupeAuf] = useState(false);
  const feld = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);

  const zu = q.trim();
  const lang = zu.length >= 2;

  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const tippt = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
      if (e.key === "/" && !tippt && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setLupeAuf(true);
        feld.current?.focus();
      }
    };
    const klick = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOffen(false);
    };
    window.addEventListener("keydown", taste);
    document.addEventListener("mousedown", klick);
    return () => {
      window.removeEventListener("keydown", taste);
      document.removeEventListener("mousedown", klick);
    };
  }, []);

  useEffect(() => {
    if (!lang) {
      setArtikel([]);
      setBestellungen([]);
      setFehler(false);
      setLaedt(false);
      return;
    }
    const ctrl = new AbortController();
    setLaedt(true);
    const t = setTimeout(() => {
      fetch(`/api/suche?q=${encodeURIComponent(zu)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((d: { artikel: ArtikelTreffer[]; bestellungen: BestellTreffer[] }) => {
          setArtikel(d.artikel);
          setBestellungen(d.bestellungen);
          setFehler(false);
          setLaedt(false);
        })
        .catch((e) => {
          if (e?.name === "AbortError") return;
          setFehler(true);
          setLaedt(false);
        });
    }, 200);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [zu, lang]);

  const liste: Treffer[] = useMemo(() => {
    if (!lang) return [];
    const tag = (iso: string) => new Date(iso).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Berlin" });
    return [
      ...seitenSuche(zu).map((s) => ({ gruppe: "Seiten" as const, href: s.href, titel: s.label, zusatz: s.bereich })),
      ...artikel.map((a) => ({
        gruppe: "Artikel" as const,
        href: `/sortiment?artikel=${encodeURIComponent(a.id)}`,
        titel: a.name,
        zusatz: [a.setCode, a.rarity, `${a.stock} auf Lager`, ANGEBOT_STATUS_TEXT[a.ebayStatus], a.vorgemerkt ? "zum Auslisten vorgemerkt" : null].filter(Boolean).join(" · "),
      })),
      ...bestellungen.map((b) => ({ gruppe: "Bestellungen" as const, href: `/bestellungen/${b.id}`, titel: `${b.ref} · ${tag(b.am)}`, zusatz: b.titel })),
    ];
  }, [lang, zu, artikel, bestellungen]);

  useEffect(() => setAktiv(0), [liste.length, zu]);

  const gehe = (t: Treffer | undefined) => {
    if (!t) return;
    setOffen(false);
    window.location.href = t.href;
  };

  const taste = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      setOffen(false);
      feld.current?.blur();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setOffen(true);
      setAktiv((a) => Math.min(a + 1, Math.max(liste.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setAktiv((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      gehe(liste[aktiv]);
    }
  };

  let vorher = "";
  return (
    <div className={lupeAuf ? "gsuche auf" : "gsuche"} ref={box} role="search">
      <button
        type="button"
        className="gsuche-lupe"
        aria-label="Suche öffnen"
        onClick={() => {
          setLupeAuf(true);
          setOffen(true);
          setTimeout(() => feld.current?.focus(), 0);
        }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="M15.5 15.5 21 21" />
        </svg>
      </button>
      <input
        ref={feld}
        type="search"
        className="gsuche-feld"
        placeholder="Suchen: Seite, Artikel, Bestellung   ( / )"
        aria-label="Suche über die ganze App"
        autoComplete="off"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOffen(true);
        }}
        onFocus={() => setOffen(true)}
        onBlur={() => !q && setTimeout(() => setLupeAuf(false), 150)}
        onKeyDown={taste}
      />
      {offen && zu.length > 0 && (
        <div className="gsuche-liste" role="listbox">
          {!lang && <p className="gsuche-leer">Mindestens zwei Zeichen eingeben.</p>}
          {lang && fehler && <p className="gsuche-leer gsuche-fehler">Die Suche hat nicht geklappt. Bitte noch einmal versuchen.</p>}
          {lang && !fehler && liste.length === 0 && <p className="gsuche-leer">{laedt ? "Suche läuft …" : "Nichts gefunden."}</p>}
          {liste.map((t, i) => {
            const kopf = t.gruppe !== vorher;
            vorher = t.gruppe;
            return (
              <div key={`${t.gruppe}:${t.href}`}>
                {kopf && <div className="gsuche-gruppe">{t.gruppe}</div>}
                <a
                  href={t.href}
                  role="option"
                  aria-selected={i === aktiv}
                  className={i === aktiv ? "gsuche-treffer aktiv" : "gsuche-treffer"}
                  onMouseEnter={() => setAktiv(i)}
                  onClick={() => setOffen(false)}
                >
                  <span className="gsuche-titel">{t.titel}</span>
                  {t.zusatz && <span className="gsuche-zusatz">{t.zusatz}</span>}
                </a>
              </div>
            );
          })}
          {lang && laedt && liste.length > 0 && <p className="gsuche-leer">Suche läuft …</p>}
        </div>
      )}
    </div>
  );
}
