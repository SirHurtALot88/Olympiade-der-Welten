"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { MarktZeile } from "@/lib/report/marktZeilen";
import { eur } from "./heuteFormat";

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
 * „Alle Vorschläge“ nacheinander mit einer Sammel-Bestätigung und Ergebnis je Zeile.
 */
export function useVkUebernehmen() {
  const router = useRouter();
  const [status, setStatus] = useState<Record<string, VkStatus>>({});
  const [summe, setSumme] = useState<string | null>(null);

  async function eins(z: MarktZeile, preis: number | null = z.vorschlag): Promise<boolean> {
    if (preis == null) return false;
    setStatus((s) => ({ ...s, [z.articleId]: { art: "laeuft" } }));
    const gesetzt = (hinweise?: string[], zusatz?: string) => {
      setStatus((s) => ({ ...s, [z.articleId]: { art: "ok", text: `Bei eBay gesetzt: ${eur(preis)}${zusatz ? ` · ${zusatz}` : ""}${hinweise?.length ? ` · ${hinweise.join(" · ")}` : ""}` } }));
      void setzeErledigt(z, true);
      return true;
    };
    const url = `/api/article-price/${encodeURIComponent(z.articleId)}`;
    let status = 0;
    try {
      const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ price: preis }) });
      status = res.status;
      const b = (await res.json().catch(() => ({}))) as { message?: string; hinweise?: string[] };
      if (res.ok) return gesetzt(b.hinweise);
      // Antwort ohne Meldung von LEC (502/503/504 vom Server davor, z. B. beim Neustart): erst bei eBay nachsehen, ob der Preis trotzdem gesetzt ist.
      if (b.message) {
        setStatus((s) => ({ ...s, [z.articleId]: { art: "fehler", text: b.message! } }));
        return false;
      }
    } catch {
      status = 0;
    }
    const grund = status ? `Server antwortet mit Fehler ${status}` : "Keine Verbindung zum Server";
    setStatus((s) => ({ ...s, [z.articleId]: { art: "laeuft", text: "Prüfe bei eBay …" } }));
    for (let i = 0; i < 4; i++) {
      await new Promise((r) => setTimeout(r, i === 0 ? 1500 : 4000));
      try {
        const r = await fetch(url, { cache: "no-store" });
        const b = (await r.json().catch(() => null)) as { preis?: number | null } | null;
        if (r.ok && b && typeof b.preis === "number") {
          if (Math.abs(b.preis - preis) < 0.005) {
            // Preis steht bei eBay; LEC-Seite einmal still nachziehen (setzt dieselbe Zahl noch einmal, ändert nichts).
            void fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ price: preis }) }).catch(() => undefined);
            return gesetzt(undefined, "nach Serverfehler bei eBay geprüft");
          }
          setStatus((s) => ({ ...s, [z.articleId]: { art: "fehler", text: `NICHT gesetzt (${grund}). Bei eBay steht weiter ${eur(b.preis!)}. Bitte noch einmal klicken.` } }));
          return false;
        }
      } catch {
        // Server noch nicht wieder da: nächster Versuch.
      }
    }
    setStatus((s) => ({ ...s, [z.articleId]: { art: "fehler", text: `Unklar (${grund}), der Preis bei eBay ließ sich nicht prüfen. Bitte im Artikel nachsehen.` } }));
    return false;
  }

  async function setze(z: MarktZeile, preis: number): Promise<void> {
    setSumme(null);
    await eins(z, preis);
    router.refresh();
  }

  async function setzeAlle(liste: MarktZeile[]): Promise<void> {
    const offen = liste.filter((z) => z.vorschlag != null && status[z.articleId]?.art !== "ok");
    if (offen.length === 0) return;
    const vorschau = offen.slice(0, 8).map((z) => `${z.name}: ${z.vk != null ? eur(z.vk) : "?"} → ${eur(z.vorschlag!)}`).join("\n");
    if (!window.confirm(`${offen.length} Preise bei eBay setzen?\n\n${vorschau}${offen.length > 8 ? `\n… und ${offen.length - 8} weitere` : ""}`)) return;
    setSumme(null);
    let ok = 0;
    for (const z of offen) if (await eins(z)) ok++;
    setSumme(`${ok} von ${offen.length} Preisen bei eBay gesetzt${ok < offen.length ? `, ${offen.length - ok} mit Fehler (siehe Zeilen)` : ""}.`);
    router.refresh();
  }

  return { status, summe, setze, setzeAlle };
}
