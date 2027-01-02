"use client";

import { createContext, useContext, useMemo, useState, type CSSProperties } from "react";

import { KlubSprung } from "@/app/foundation/spielerprofil/gemeinsam/KlubName";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import { erkenneNamen } from "@/lib/namen/erkennen";
import type { NamenInfo } from "@/lib/zeitung/typen";

import "./namen-text.css";

/** Die Profilseite stellt bereit, um wen es geht und wie man zu einem anderen Spieler springt (Gegenstueck zu `KlubSprung`). */
export const SpielerSprung = createContext<{ selbst: string; oeffne: ((playerId: string) => void) | null } | null>(null);

/** Die Karte beim Drueberfahren: Bild, Klasse, Verein. */
export function NamenKarte({ name, info, ort }: { name: string; info: NamenInfo; ort?: CSSProperties }) {
  return (
    <span className="namen-karte" role="tooltip" style={ort}>
      {info.bild ? <img src={info.bild} alt="" loading="lazy" /> : <i>{info.initialen}</i>}
      <span>
        <b>{name}</b>
        {info.klasse ? <small>{info.klasse}</small> : null}
        <small>{info.verein ?? "ohne Klub"}</small>
      </span>
    </span>
  );
}

/** Eine Geschichte mit anklickbaren Namen; ohne Sprungziel bleibt es beim Hover. */
export function NamenText({ text, selbstId }: { text: string; selbstId?: string }) {
  const gameState = useFoundationStateOptional()?.gameState;
  const sprungbrett = useContext(SpielerSprung);
  const selbst = selbstId ?? sprungbrett?.selbst;
  const zumSpieler = sprungbrett?.oeffne ?? null;
  const zumKlub = useContext(KlubSprung);
  // Die Geschichte steht in Kaesten, die abschneiden: die Karte wird deshalb am Bildschirm verankert.
  const [ort, setOrt] = useState<CSSProperties | undefined>(undefined);
  const verankere = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    setOrt({ position: "fixed", left: r.left, top: r.top, bottom: "auto", transform: "translateY(-100%)" });
  };
  const teile = useMemo(() => (gameState ? erkenneNamen(text, gameState, selbst) : [text]), [text, gameState, selbst]);
  return (
    <>
      {teile.map((s, i) => {
        if (typeof s === "string") return <span key={i}>{s}</span>;
        const sprung = s.id === selbst ? null : s.art === "spieler" ? zumSpieler : zumKlub;
        const ziel = s.art === "manager" ? (s.klubId ?? s.id) : s.id;
        return (
          <span key={i} className="namen-halt" onMouseEnter={(e) => verankere(e.currentTarget)} onFocus={(e) => verankere(e.currentTarget)}>
            <button type="button" className="namen-name" aria-disabled={!sprung} onClick={() => sprung?.(ziel)}>
              {s.name}
            </button>
            {s.kuerzel ? <small className="namen-kz"> {s.kuerzel}</small> : null}
            {s.art !== "klub" && s.info ? <NamenKarte name={s.name} info={s.info} ort={ort} /> : null}
          </span>
        );
      })}
    </>
  );
}
