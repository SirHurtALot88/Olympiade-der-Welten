"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { WunschGehalt } from "@/lib/market/transfermarkt-local-service";
import type { TransfermarktFreeAgentItem } from "@/lib/market/transfermarkt-read-service";

/** Spieler je Aufruf: klein genug, dass die sichtbaren Zeilen sofort da sind und der Server zwischendurch antwortet. */
const PORTION = 150;
const LEER: ReadonlyMap<string, WunschGehalt | null> = new Map();

/** Eine Feed-Zeile, deren Gehalt das gebuchte ist: `wunsch` gesetzt, oder noch unterwegs (`gehaltOffen`, dann `salary: null`). */
export type MarktZeileMitWunsch = TransfermarktFreeAgentItem & { wunsch?: WunschGehalt | null; gehaltOffen?: boolean };

/**
 * GEZEIGT = GEBUCHT (22.12.): der Feed traegt nur das Grundgehalt. Liste, Kasten, Vergleich, „bezahlbar“ und die Freigabe-Pruefung lesen
 * `salary`, darum wird es hier durch den Betrag ersetzt, den sein Wunschvertrag im ersten Jahr bucht. Alles, was der Server nicht
 * rechnen kann, behaelt den Feed-Wert. Die vordringlichen Spieler (sichtbar, gewaehlt) kommen zuerst.
 */
export function mitWunschGehalt(items: TransfermarktFreeAgentItem[], gehaelter: ReadonlyMap<string, WunschGehalt | null>): MarktZeileMitWunsch[] {
  return items.map((item) => {
    // Startdraft mit Gehaltsspanne: die Spanne bleibt stehen, es gibt keinen Wunschvertrag dazu.
    if (item.gehaltSpanne) return item;
    if (!gehaelter.has(item.playerId)) return { ...item, salary: null, forderungMarkt: null, handgeldRichtwert: undefined, gehaltOffen: true };
    const wunsch = gehaelter.get(item.playerId);
    if (!wunsch) return item;
    // `forderungMarkt` faellt weg: diese Senkung wirkt nur auf KI-Kaeufe, ein Mensch bekommt sie am Tisch nicht.
    // „Wert/Gehalt“ zieht mit (dieselbe Verhaeltniszahl, nur gegen das gebuchte Gehalt).
    const verhaeltnis =
      item.marketValueSalaryRatio != null && item.salary != null && item.salary > 0 && wunsch.erstesJahr > 0
        ? (item.marketValueSalaryRatio * item.salary) / wunsch.erstesJahr
        : item.marketValueSalaryRatio;
    return { ...item, salary: wunsch.erstesJahr, marketValueSalaryRatio: verhaeltnis, forderungMarkt: null, handgeldRichtwert: wunsch.handgeld ?? undefined, wunsch };
  });
}

export function useWunschGehaelter(input: {
  items: TransfermarktFreeAgentItem[];
  saveId: string;
  teamId: string;
  /** Aendert sich nach Kauf oder Verkauf: alles neu rechnen. */
  stand: number;
  aktiv: boolean;
  /** Sortiert oder filtert die Liste nach Gehalt, braucht sie jeden Betrag; sonst nur die der gezeigten und gemerkten Spieler. */
  alle: boolean;
}) {
  const { items, saveId, teamId, stand, aktiv, alle } = input;
  const schluessel = `${saveId}:${teamId}:${stand}`;
  // Der Zwischenspeicher ueberlebt das Nachladen des Feeds (erste Seite, dann ganzer Pool) und gilt nur fuer diesen Schluessel.
  const [speicher, setSpeicher] = useState(() => ({ schluessel, gehaelter: LEER }));
  const gehaelter = speicher.schluessel === schluessel ? speicher.gehaelter : LEER;
  const vorrang = useRef<string[]>([]);
  const [anstoss, setAnstoss] = useState(0);
  const setzeVorrang = useCallback((ids: string[]) => {
    const neu = ids.join(",") !== vorrang.current.join(",");
    vorrang.current = ids;
    if (neu) setAnstoss((n) => n + 1);
  }, []);
  // Im Lauf ueber alle startet ein neuer Vorrang keinen Abruf von vorn.
  const vorrangStand = alle ? 0 : anstoss;
  /** Nach einer Verhandlung: die Forderung dieses Spielers kann sich geaendert haben. */
  const vergiss = useCallback((playerId: string) => {
    setSpeicher((alt) => ({ ...alt, gehaelter: new Map([...alt.gehaelter].filter(([id]) => id !== playerId)) }));
  }, []);

  // Eine Portion je Lauf: ihr Ergebnis aendert `gehaelter`, das holt die naechste.
  useEffect(() => {
    if (!aktiv || !teamId || !saveId || !items.length) return;
    const abbruch = new AbortController();
    void (async () => {
      await Promise.resolve(); // erst danach hat die Seite den Vorrang gesetzt (ihr Effekt laeuft nach diesem)
      const inDerListe = new Set(items.map((item) => item.playerId));
      const gefragt = vorrang.current.filter((id) => inDerListe.has(id));
      const offen = [...new Set(alle ? [...gefragt, ...inDerListe] : gefragt)].filter((id) => !gehaelter.has(id)).slice(0, PORTION);
      if (!offen.length || abbruch.signal.aborted) return;
      let antwort: Record<string, WunschGehalt> = {};
      try {
        const parameter = new URLSearchParams({ saveId, teamId, ids: offen.join(",") });
        const r = await fetch(`/api/transfermarkt/wunsch-gehalt?${parameter.toString()}`, { cache: "no-store", signal: abbruch.signal });
        antwort = ((await r.json()) as { gehaelter?: Record<string, WunschGehalt> }).gehaelter ?? {};
      } catch {
        // Ohne Antwort bleibt der Feed-Wert stehen.
      }
      if (abbruch.signal.aborted) return;
      setSpeicher((alt) => {
        const weiter = new Map(alt.schluessel === schluessel ? alt.gehaelter : []);
        for (const id of offen) weiter.set(id, antwort[id] ?? null);
        return { schluessel, gehaelter: weiter };
      });
    })();
    return () => abbruch.abort();
  }, [items, saveId, teamId, schluessel, aktiv, gehaelter, alle, vorrangStand]);

  const zeilen = useMemo<MarktZeileMitWunsch[]>(() => (aktiv ? mitWunschGehalt(items, gehaelter) : items), [items, aktiv, gehaelter]);
  return { items: zeilen, setzeVorrang, vergiss };
}
