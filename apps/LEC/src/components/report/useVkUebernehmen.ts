"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { MarktZeile } from "@/lib/report/marktZeilen";
import { eur } from "./heuteFormat";
import { setzePreisBeiEbay, starteAuftrag } from "@/components/shell/preisAuftraege";

/** So viele Preise setzt „Alle Vorschläge“ gleichzeitig (eBay verträgt das, jeder Preis braucht drei Abfragen nacheinander). */
export const GLEICHZEITIG = 3;
/** Nach einem einzelnen Preis wartet die Seite so lange, ob noch einer kommt, und lädt dann einmal neu statt nach jedem Klick. */
export const NEU_LADEN_NACH_MS = 2500;

/** Arbeitet `liste` mit höchstens `n` gleichzeitigen Aufgaben ab; Ergebnis in derselben Reihenfolge. */
export async function nebeneinander<T, R>(liste: T[], n: number, arbeit: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(liste.length);
  let i = 0;
  const strang = async () => {
    while (i < liste.length) {
      const k = i++;
      out[k] = await arbeit(liste[k]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, liste.length) }, strang));
  return out;
}

export type VkStatus = { art: "laeuft"; text?: string } | { art: "ok"; text: string } | { art: "fehler"; text: string };

/** Merkt den Abhaken-Zustand „Marktwert bewegt“ (7 Tage Ruhe), best effort. */
export async function setzeErledigt(z: Pick<MarktZeile, "articleId" | "name">, done: boolean): Promise<boolean> {
  try {
    const r = await fetch("/api/heute/erledigt", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: `markt:${z.articleId}`, kind: "markt", title: z.name, done }) });
    return r.ok;
  } catch {
    return false;
  }
}

/**
 * „VK übernehmen“ (Chris, 09.12.2026): ändert den Preis direkt bei eBay über `POST /api/article-price/[id]` (nur der Preis, nie der Bestand).
 * Einzeln ohne Rückfrage mit dem Preis aus der Zeile (Chris 09.12.2026: „mit +/− anpassen und absenden, dann keine extra Frage“),
 * „Alle Vorschläge“ mit einer Sammel-Bestätigung (drei gleichzeitig, seit 29.12.2026) und Ergebnis je Zeile.
 */
export function useVkUebernehmen() {
  const router = useRouter();
  const [status, setStatus] = useState<Record<string, VkStatus>>({});
  const [summe, setSumme] = useState<string | null>(null);
  // Neu laden erst, wenn eine Weile kein Preis mehr gesetzt wurde: jedes Neuladen rechnet das ganze Sortiment neu und bremst den nächsten Klick.
  const neuLaden = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (neuLaden.current) clearTimeout(neuLaden.current);
  }, []);
  function spaeterNeuLaden() {
    if (neuLaden.current) clearTimeout(neuLaden.current);
    neuLaden.current = setTimeout(() => {
      neuLaden.current = null;
      router.refresh();
    }, NEU_LADEN_NACH_MS);
  }

  async function eins(z: MarktZeile, preis: number | null = z.vorschlag): Promise<boolean> {
    if (preis == null) return false;
    setStatus((s) => ({ ...s, [z.articleId]: { art: "laeuft" } }));
    // Über die gemeinsame Preis-Leiste (preisAuftraege.ts): läuft weiter, auch wenn die Zeile verschwindet, Fehler bleiben unten rechts sichtbar.
    const r = await starteAuftrag(z.articleId, z.name, preis, (id, p, zwischen) =>
      setzePreisBeiEbay(id, p, (text) => {
        zwischen?.(text);
        setStatus((s) => ({ ...s, [z.articleId]: { art: "laeuft", text } }));
      }),
    );
    if (!r.ok) {
      setStatus((s) => ({ ...s, [z.articleId]: { art: "fehler", text: r.text } }));
      return false;
    }
    setStatus((s) => ({ ...s, [z.articleId]: { art: "ok", text: r.text } }));
    void setzeErledigt(z, true);
    return true;
  }

  async function setze(z: MarktZeile, preis: number): Promise<void> {
    setSumme(null);
    await eins(z, preis);
    spaeterNeuLaden();
  }

  async function setzeAlle(liste: MarktZeile[]): Promise<void> {
    const offen = liste.filter((z) => z.vorschlag != null && status[z.articleId]?.art !== "ok");
    if (offen.length === 0) return;
    const vorschau = offen.slice(0, 8).map((z) => `${z.name}: ${z.vk != null ? eur(z.vk) : "?"} → ${eur(z.vorschlag!)}`).join("\n");
    if (!window.confirm(`${offen.length} Preise bei eBay setzen?\n\n${vorschau}${offen.length > 8 ? `\n… und ${offen.length - 8} weitere` : ""}`)) return;
    setSumme(null);
    const ok = (await nebeneinander(offen, GLEICHZEITIG, (z) => eins(z))).filter(Boolean).length;
    setSumme(`${ok} von ${offen.length} Preisen bei eBay gesetzt${ok < offen.length ? `, ${offen.length - ok} mit Fehler (siehe Zeilen)` : ""}.`);
    if (neuLaden.current) clearTimeout(neuLaden.current);
    neuLaden.current = null;
    router.refresh();
  }

  return { status, summe, setze, setzeAlle };
}
