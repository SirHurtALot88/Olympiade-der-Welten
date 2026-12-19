"use client";

import type { AnspruchAnzeige } from "@/lib/market/vereinsruf";

import { HoverKarte } from "./HoverKarte";

function kurzText(a: AnspruchAnzeige): string {
  const kern = a.anspruch != null ? `Anspruch ${a.anspruch}` : a.wort ? `Anspruch ${a.wort}` : "Anspruch ?";
  if (!a.passung) return kern;
  return `${kern} · ${a.passung.passt ? "passt" : "zu klein"}`;
}

const kopfTon = (a: AnspruchAnzeige) => (a.passung ? (a.passung.passt ? "gut" : "warn") : undefined);

/**
 * ANSPRUCH DES SPIELERS als kleine Marke (Scheibe R1a, nur Anzeige): „Anspruch 72 · passt“ beim eigenen Spieler, „Anspruch hoch“ bei fremden
 * Spielern mit Beobachtung, mit voller Scouting-Stufe zusaetzlich „passt“ oder „zu klein“. Die Zusammensetzung steht im Hover. Ohne Wissen (0)
 * erscheint nichts. `className` traegt die Marken-Optik der Seite; `kurz` zeigt nur einen Punkt (Markt: gruen passt, rot zu klein, grau ohne Urteil).
 */
export function AnspruchMarke({ anzeige, className = "tag", kurz = false }: { anzeige: AnspruchAnzeige | null | undefined; className?: string; kurz?: boolean }) {
  if (!anzeige || anzeige.wissen === 0) return null;
  const art = anzeige.passung ? (anzeige.passung.passt ? " g" : " w") : "";
  if (kurz) {
    // Enge Zeilen (Markt, Name ohne Platz fuer Text): ein Punkt, gruen = Ruf passt, rot = zu klein, grau = Anspruch bekannt, noch kein Urteil.
    return (
      <HoverKarte testId="anspruch-marke" className={`ap-punkt${art}`} kopf={anzeige.titel} kopfTon={kopfTon(anzeige)} zeilen={anzeige.hover.map((z) => ({ name: z.name, wert: z.wert, ton: z.ton }))} fuss="Nur Anzeige: wirkt noch auf keine Zusage.">
        {""}
      </HoverKarte>
    );
  }
  return (
    <HoverKarte
      testId="anspruch-marke"
      className={`${className}${art}`}
      kopf={anzeige.titel}
      kopfTon={kopfTon(anzeige)}
      zeilen={anzeige.hover.map((z) => ({ name: z.name, wert: z.wert, ton: z.ton }))}
      fuss="Nur Anzeige: wirkt noch auf keine Zusage."
    >
      {kurzText(anzeige)}
    </HoverKarte>
  );
}

/** Zeile im Spielerprofil (Klassen `spr-zeile`): links „Anspruch“, rechts die Marke. Bei Wissen 0 steht ehrlich „unbekannt“. */
export function AnspruchZeile({ anzeige }: { anzeige: AnspruchAnzeige | null | undefined }) {
  if (!anzeige) return null;
  const unbekannt = anzeige.wissen === 0;
  return (
    <div className="spr-zeile" data-testid="spielerprofil-anspruch">
      <span>
        Anspruch<small>an den Verein</small>
      </span>
      {unbekannt ? (
        <HoverKarte as="strong" className="spr-t" kopf={anzeige.titel} zeilen={[]} testId="anspruch-zeile">
          unbekannt
        </HoverKarte>
      ) : (
        <HoverKarte
          as="strong"
          className="spr-t"
          kopf={anzeige.titel}
          kopfTon={kopfTon(anzeige)}
          zeilen={anzeige.hover.map((z) => ({ name: z.name, wert: z.wert, ton: z.ton }))}
          fuss="Nur Anzeige: wirkt noch auf keine Zusage."
          testId="anspruch-zeile"
        >
          {kurzText(anzeige).replace(/^Anspruch /, "")}
        </HoverKarte>
      )}
    </div>
  );
}
