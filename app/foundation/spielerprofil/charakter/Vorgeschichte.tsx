"use client";

import { useEffect, useRef, useState } from "react";

import type { BeziehungenAnzeige, BeziehungsZeile } from "@/lib/beziehungen/beziehungen-anzeige";
import { pronomen } from "@/lib/text/pronomen";

/**
 * BAND „VORGESCHICHTE“ im Reiter Charakter (23.12.): links die Geschichte, rechts die Beziehungen des Spielers. Steht nur, wenn es
 * etwas zu zeigen gibt; Spieler ohne Geschichte und ohne Beziehungen behalten die Seite wie sie war. Fuer fremde Spieler gilt
 * beim Band der Scouting-Nebel wie bisher (`verdeckt`), die Geschichte selbst ist oeffentlich.
 */
function Chip({ z, titel, onOpenPlayer }: { z: BeziehungsZeile; titel: string; onOpenPlayer?: (id: string) => void }) {
  return (
    <button
      type="button"
      className="chk-vg-chip"
      style={{ borderColor: z.farbe }}
      title={titel}
      disabled={!onOpenPlayer}
      onClick={() => onOpenPlayer?.(z.spielerId)}
      data-testid={`vg-beziehung-${z.spielerId}`}
    >
      <b>{z.name}</b>
      <i style={{ color: z.farbe }}>{z.stufeName}</i>
    </button>
  );
}

export function vorgeschichteSichtbar(geschichte: string | null, beziehungen: BeziehungenAnzeige | null): boolean {
  if (geschichte) return true;
  return Boolean(beziehungen && !beziehungen.verdeckt && (beziehungen.freunde.length > 0 || beziehungen.rivalen.length > 0 || beziehungen.eingehend.length > 0));
}

/**
 * Die Geschichte im Band: hoechstens vier Zeilen. Ist sie laenger, steht „…“ am Ende und „Weiterlesen“ oeffnet den ganzen Text
 * ueber der Seite (`role="dialog"`: Escape schliesst ihn, die App blaettert dabei nicht zurueck).
 */
function Geschichte({ name, text }: { name: string; text: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [gekuerzt, setGekuerzt] = useState(false);
  // Offen gilt nur fuer genau diesen Text: beim Blaettern zum naechsten Spieler ist es wieder zu.
  const [offenFuer, setOffenFuer] = useState<string | null>(null);
  const offen = offenFuer === text;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const messe = () => setGekuerzt(el.scrollHeight > el.clientHeight + 2);
    messe();
    if (typeof ResizeObserver === "undefined") return;
    const beobachter = new ResizeObserver(messe);
    beobachter.observe(el);
    return () => beobachter.disconnect();
  }, [text]);
  useEffect(() => {
    if (!offen) return;
    const beiTaste = (ereignis: KeyboardEvent) => {
      if (ereignis.key === "Escape") setOffenFuer(null);
    };
    window.addEventListener("keydown", beiTaste);
    return () => window.removeEventListener("keydown", beiTaste);
  }, [offen]);
  return (
    <>
      <div ref={ref} className="chk-vg-text" data-testid="spielerprofil-geschichte">{text}</div>
      {gekuerzt ? (
        <button type="button" className="chk-vg-mehr" aria-expanded={offen} onClick={() => setOffenFuer(text)} data-testid="vg-weiterlesen">
          Weiterlesen
        </button>
      ) : null}
      {offen ? (
        <div className="chk-vg-ganz" role="dialog" aria-label={`Vorgeschichte von ${name}`} data-testid="vg-volltext">
          <header>
            <h3>Vorgeschichte: {name}</h3>
            <button type="button" className="spr-kn" onClick={() => setOffenFuer(null)} autoFocus data-testid="vg-schliessen">
              Schließen
            </button>
          </header>
          <p>{text}</p>
        </div>
      ) : null}
    </>
  );
}

export function Vorgeschichte({
  name,
  gender,
  geschichte,
  beziehungen,
  onOpenPlayer,
}: {
  name: string;
  gender: string | null | undefined;
  geschichte: string | null;
  beziehungen: BeziehungenAnzeige | null;
  onOpenPlayer?: (id: string) => void;
}) {
  const p = pronomen(gender);
  const eigene = beziehungen && !beziehungen.verdeckt ? [...beziehungen.freunde, ...beziehungen.rivalen] : [];
  const andere = beziehungen && !beziehungen.verdeckt ? beziehungen.eingehend : [];
  return (
    <section className="chk-vg" data-testid="charakter-vorgeschichte">
      <div className="chk-vg-spalte">
        <span className="chk-ul">Vorgeschichte</span>
        {geschichte ? (
          <Geschichte name={name} text={geschichte} />
        ) : (
          <div className="is-stumm">Zu {name} ist keine Geschichte aufgeschrieben.</div>
        )}
      </div>
      {beziehungen ? (
        <div className="chk-vg-spalte">
          <span className="chk-ul">Beziehungen</span>
          {beziehungen.verdeckt ? (
            <div className="is-stumm">Wen {p.er} mag und wen nicht, deckt erst das Scouting auf.</div>
          ) : eigene.length === 0 && andere.length === 0 ? (
            <div className="is-stumm">Noch keine.</div>
          ) : (
            <div className="chk-vg-chips">
              {eigene.map((z) => (
                <Chip key={z.spielerId} z={z} titel={`${name} sieht ${z.name} als ${z.stufeName}. ${z.anlass}`} onOpenPlayer={onOpenPlayer} />
              ))}
              {andere.length > 0 ? <span className="chk-vg-wer">Sicht der anderen:</span> : null}
              {andere.map((z) => (
                <Chip key={`von-${z.spielerId}`} z={z} titel={`${z.name} sieht ${name} als ${z.stufeName}. ${z.anlass}`} onOpenPlayer={onOpenPlayer} />
              ))}
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
