"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type { StandInfo } from "@/lib/dashboard/stand";
import { UpdateButton } from "./UpdateButton";
import { BEREICHE, EINSTELLUNGEN, bereichFuerPfad, unterTabFuerPfad } from "@/lib/navigation";

/** Die Leiste zeigt nur die sechs Bereiche aus `@/lib/navigation`; Unter-Tabs stehen oben auf der Seite (`BereichTabs`). */
function agoShort(iso: string | null): string {
  if (!iso) return "nie";
  const min = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (min < 60) return `${Math.max(min, 1)} Min`;
  const h = Math.floor(min / 60);
  return h < 48 ? `${h} Std` : `${Math.floor(h / 24)} Tg`;
}

/** Stand-Zeile: wie frisch sind Billbee, eBay und Cardmarket, und wie viele Artikel haben einen Marktwert. */
function StandZeile() {
  const [stand, setStand] = useState<StandInfo | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/stand")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => alive && d && setStand(d))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  if (!stand) return null;
  return (
    <div className="stand" aria-label="Datenstand">
      {stand.items.map((i) => (
        <span key={i.key} className={`stand-i stand-${i.level}`} title={i.at ? `${i.label}: ${new Date(i.at).toLocaleString("de-DE")}` : `${i.label}: noch nie abgerufen`}>
          <i />
          {i.label} {agoShort(i.at)}
        </span>
      ))}
      {stand.version && (
        <span
          className="stand-i stand-version"
          title={`Laufende Version: ${stand.version.commit ?? "unbekannt (älterer Build)"}${stand.version.builtAt ? `\nGebaut: ${new Date(stand.version.builtAt).toLocaleString("de-DE")}` : ""}\nServer gestartet: ${new Date(stand.version.startedAt).toLocaleString("de-DE")}`}
        >
          Version {stand.version.commit ?? "?"} · seit{" "}
          {new Date(stand.version.builtAt ?? stand.version.startedAt).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
        </span>
      )}
      {stand.marktAbdeckung != null && (
        <span className="stand-i" title={`${stand.withMarkt} von ${stand.withStock} Artikeln mit Bestand haben einen Cardmarket-Marktwert`}>
          Marktwert {Math.round(stand.marktAbdeckung * 100)} %
        </span>
      )}
    </div>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const active = bereichFuerPfad(pathname ?? "/").key;

  return (
    <aside className="sidebar">
      <div className="brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="crest" src="/icons/lec-192.png" alt="" width={52} height={52} />
        <div>
          <b>Lord Enterich</b>
          <span>Cards · Cockpit</span>
        </div>
      </div>
      <nav className="nav">
        {BEREICHE.map((item) => (
          <a key={item.key} className={item.key === active ? "active" : undefined} href={item.href} aria-current={item.key === active ? "page" : undefined}>
            {item.label}
          </a>
        ))}
      </nav>
      <div className="sidefoot">
        <StandZeile />
        <UpdateButton />
        <div className="sidefoot-links">
          <a href={EINSTELLUNGEN.href} className={active === "einstellungen" ? "active" : undefined}>
            Einstellungen &amp; Datenstand
          </a>
          {/* Game Ranking (Chris 05.12.2026) hat eine eigene Adresse und gehört nicht zu LEC; nur ein kleiner Link. */}
          <a href="/game-ranking">Game Ranking ↗</a>
        </div>
      </div>
    </aside>
  );
}

/** Schmale Leisten scrollen waagerecht: den aktiven Eintrag in die Mitte holen (nur die Leiste, nie die Seite). */
function useAktivSichtbar<T extends HTMLElement>(schluessel: string) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const leiste = ref.current;
    const eintrag = leiste?.querySelector<HTMLElement>("a.active");
    if (!leiste || !eintrag || leiste.scrollWidth <= leiste.clientWidth) return;
    const l = leiste.getBoundingClientRect();
    const e = eintrag.getBoundingClientRect();
    leiste.scrollTo({ left: leiste.scrollLeft + (e.left - l.left) - (l.width - e.width) / 2 });
  }, [schluessel]);
  return ref;
}

/** Untere Navigationsleiste für schmale Bildschirme (die Seitenleiste ist unter 920 px ausgeblendet): sechs Bereiche plus Einstellungen. */
export function BottomNav() {
  const pathname = usePathname();
  const active = bereichFuerPfad(pathname ?? "/").key;
  const items = [...BEREICHE, { ...EINSTELLUNGEN, label: "⚙" }];
  const ref = useAktivSichtbar<HTMLElement>(active);
  return (
    <nav ref={ref} className="bottomnav" aria-label="Hauptnavigation">
      {items.map((item) => (
        <a key={item.key} href={item.href} className={item.key === active ? "active" : undefined} aria-current={item.key === active ? "page" : undefined} aria-label={item.key === "einstellungen" ? "Einstellungen" : undefined}>
          {item.label}
        </a>
      ))}
    </nav>
  );
}

/** Unter-Tabs des aktuellen Bereichs (z. B. Finanzen: Übersicht / Forecast / Steuer); ohne Unter-Tabs nichts. */
export function BereichTabs() {
  const pathname = usePathname() ?? "/";
  const bereich = bereichFuerPfad(pathname);
  const aktiv = unterTabFuerPfad(pathname);
  const ref = useAktivSichtbar<HTMLElement>(pathname);
  if (!bereich.tabs || bereich.tabs.length < 2) return null;
  return (
    <nav ref={ref} className="subtabs" aria-label={`${bereich.label}: Unterseiten`}>
      {bereich.tabs.map((t, i) => (
        <span key={t.href} className="subtab-eintrag">
          {t.gruppe && t.gruppe !== bereich.tabs?.[i - 1]?.gruppe && <span className="subtab-gruppe">{t.gruppe}</span>}
          <a href={t.href} className={t === aktiv ? "active" : undefined} aria-current={t === aktiv ? "page" : undefined}>
            {t.label}
          </a>
        </span>
      ))}
    </nav>
  );
}
