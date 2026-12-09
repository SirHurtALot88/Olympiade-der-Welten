"use client";

import { createContext, useCallback, useContext, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { ArtikelDetail } from "@/components/sortiment/ArtikelDetail";
import type { SortimentRow } from "@/lib/dashboard/viewModel";

/**
 * Artikel-Drawer auf „Heute“ (Chris 09.12.2026: „damit nicht immer die Seite gewechselt werden muss, wenn man auf einen Artikel klickt“):
 * derselbe Drawer wie im Sortiment, die Zeile kommt aus `/api/sortiment-row/<id>`. Strg/Cmd-Klick öffnet weiter das Sortiment.
 */
const Oeffnen = createContext<((id: string) => void) | null>(null);

interface Daten {
  row: SortimentRow;
  imageSrc: string | null;
}

export function HeuteArtikelDrawer({ children }: { children: ReactNode }) {
  const [id, setId] = useState<string | null>(null);
  const [daten, setDaten] = useState<Daten | null>(null);
  const aktuell = useRef<string | null>(null);

  const oeffnen = useCallback((neu: string) => {
    aktuell.current = neu;
    setId(neu);
    fetch(`/api/sortiment-row/${encodeURIComponent(neu)}`)
      .then((r) => (r.ok ? (r.json() as Promise<Daten>) : Promise.reject(new Error(String(r.status)))))
      .then((d) => {
        if (aktuell.current === neu) setDaten(d);
      })
      .catch(() => {
        // Ohne Zeile (z. B. nicht im Sortiment): wie bisher ins Sortiment.
        if (aktuell.current === neu) window.location.href = `/sortiment?artikel=${encodeURIComponent(neu)}`;
      });
  }, []);

  const schliessen = useCallback(() => {
    aktuell.current = null;
    setId(null);
    setDaten(null);
  }, []);
  const laedt = id !== null && daten?.row.articleId !== id;

  return (
    <Oeffnen.Provider value={oeffnen}>
      {children}
      {laedt && <div className="hx-dt-laedt" role="status">Artikel wird geladen …</div>}
      {daten && daten.row.articleId === id && <ArtikelDetail row={daten.row} imageSrc={daten.imageSrc} onClose={schliessen} onRefresh={() => oeffnen(daten.row.articleId)} />}
    </Oeffnen.Provider>
  );
}

/** Link auf einen Artikel: ein normaler Klick öffnet den Drawer auf der Seite, Strg/Cmd/Mittelklick das Sortiment in neuem Tab. */
export function ArtikelLink({ id, className, title, children }: { id: string; className?: string; title?: string; children: ReactNode }) {
  const oeffnen = useContext(Oeffnen);
  const href = `/sortiment?artikel=${encodeURIComponent(id)}`;
  const klick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!oeffnen || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    oeffnen(id);
  };
  return (
    <a className={className} href={href} title={title ?? "öffnet den Artikel"} onClick={klick}>
      {children}
    </a>
  );
}
