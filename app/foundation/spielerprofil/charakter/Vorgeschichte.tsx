"use client";

import { useEffect, useRef, useState } from "react";

import { NamenText } from "@/app/foundation/shared/NamenText";
import type { BeziehungenAnzeige, BeziehungsZeile } from "@/lib/beziehungen/beziehungen-anzeige";
import { FamilieZeichen } from "@/app/foundation/shared/FamilieZeichen";
import { TeamLink } from "@/components/foundation/broadcast";
import { pronomen } from "@/lib/text/pronomen";

/**
 * BAND „VORGESCHICHTE“ im Reiter Charakter (23.12.): links die Geschichte, rechts die Beziehungen des Spielers. Steht nur, wenn es
 * etwas zu zeigen gibt; Spieler ohne Geschichte und ohne Beziehungen behalten die Seite wie sie war. Fuer fremde Spieler gilt
 * beim Band der Scouting-Nebel wie bisher (`verdeckt`), die Geschichte selbst ist oeffentlich.
 */
/** Eine Beziehung mit Grund: Name (springt zum Spieler), Stufe als Wort, dahinter der Grund. */
function Zeile({ z, onOpenPlayer }: { z: BeziehungsZeile; onOpenPlayer?: (id: string) => void }) {
  return (
    <p className="chk-vg-zeile" style={{ borderColor: z.farbe }} title={z.narbe === "alt" ? "Eine Narbe bleibt, sie baut sich nur durch große Gegenereignisse ab." : undefined} data-testid={`vg-beziehung-${z.spielerId}`}>
      <button type="button" disabled={!onOpenPlayer} onClick={() => onOpenPlayer?.(z.spielerId)}>
        {z.name}
      </button>{" "}
      <i style={{ color: z.farbe }}>{z.familie ? <FamilieZeichen /> : null}{z.stufeName}</i>{" "}
      <span>
        {z.zusammen ? (
          <b className="chk-vg-zusammen" data-testid={`vg-zusammen-${z.spielerId}`}>
            {z.zusammen.vorspann}
            <TeamLink id={z.zusammen.klubId} als="span">{z.zusammen.klubName}</TeamLink>.{" "}
          </b>
        ) : null}
        {z.anlass}
      </span>
    </p>
  );
}

/** Die zwei Richtungen: was der Spieler von anderen hält, und wer ihn so sieht, ohne dass er es erwidert. */
function Listen({ name, eigene, andere, onOpenPlayer }: { name: string; eigene: BeziehungsZeile[]; andere: BeziehungsZeile[]; onOpenPlayer?: (id: string) => void }) {
  return (
    <>
      <section data-testid="vg-eigene">
        <span className="chk-vg-wer">{name} sieht{eigene.length > 0 ? ` (${eigene.length})` : ""}</span>
        {eigene.length > 0 ? eigene.map((z) => <Zeile key={z.spielerId} z={z} onOpenPlayer={onOpenPlayer} />) : <p className="is-stumm">Niemanden besonders.</p>}
      </section>
      {andere.length > 0 ? (
        <section data-testid="vg-andere">
          <span className="chk-vg-wer">So sehen andere {name} ({andere.length})</span>
          {andere.map((z) => <Zeile key={z.spielerId} z={z} onOpenPlayer={onOpenPlayer} />)}
        </section>
      ) : null}
    </>
  );
}

/**
 * Die Spalte „Beziehungen“ im Band: die Zeilen mit Grund zum Scrollen; „Alle ansehen“ öffnet beide Richtungen nebeneinander über
 * der Seite (bei Schlüsselfiguren sind es Dutzende).
 */
function Beziehungen({ name, eigene, andere, onOpenPlayer }: { name: string; eigene: BeziehungsZeile[]; andere: BeziehungsZeile[]; onOpenPlayer?: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [gekuerzt, setGekuerzt] = useState(false);
  const [offenFuer, setOffenFuer] = useState<string | null>(null);
  const offen = offenFuer === name;
  const anzahl = eigene.length + andere.length;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const messe = () => setGekuerzt(el.scrollHeight > el.clientHeight + 2);
    messe();
    if (typeof ResizeObserver === "undefined") return;
    const beobachter = new ResizeObserver(messe);
    beobachter.observe(el);
    return () => beobachter.disconnect();
  }, [eigene, andere]);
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
      <div ref={ref} className={`chk-vg-liste${gekuerzt ? " is-gekuerzt" : ""}`} tabIndex={0} aria-label={`Beziehungen von ${name}`}>
        <Listen name={name} eigene={eigene} andere={andere} onOpenPlayer={onOpenPlayer} />
      </div>
      {gekuerzt ? (
        <button type="button" className="chk-vg-mehr" aria-expanded={offen} onClick={() => setOffenFuer(name)} data-testid="vg-alle-beziehungen">
          Alle {anzahl} Beziehungen ansehen
        </button>
      ) : null}
      {offen ? (
        <div className="chk-vg-ganz is-bez" role="dialog" aria-label={`Beziehungen von ${name}`} data-testid="vg-beziehungen-ganz">
          <header>
            <h3>Beziehungen: {name}</h3>
            <button type="button" className="spr-kn" onClick={() => setOffenFuer(null)} autoFocus data-testid="vg-beziehungen-schliessen">
              Schließen
            </button>
          </header>
          <div className="chk-vg-beide">
            <Listen name={name} eigene={eigene} andere={andere} onOpenPlayer={onOpenPlayer} />
          </div>
        </div>
      ) : null}
    </>
  );
}

export function vorgeschichteSichtbar(geschichte: string | null, beziehungen: BeziehungenAnzeige | null): boolean {
  if (geschichte) return true;
  return Boolean(beziehungen && !beziehungen.verdeckt && (beziehungen.familie.length > 0 || beziehungen.freunde.length > 0 || beziehungen.rivalen.length > 0 || beziehungen.eingehend.length > 0));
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
      <div ref={ref} className="chk-vg-text" data-testid="spielerprofil-geschichte"><NamenText text={text} /></div>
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
          <p><NamenText text={text} /></p>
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
  const eigene = beziehungen && !beziehungen.verdeckt ? [...beziehungen.familie, ...beziehungen.freunde, ...beziehungen.rivalen] : [];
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
            <Beziehungen name={name} eigene={eigene} andere={andere} onOpenPlayer={onOpenPlayer} />
          )}
        </div>
      ) : null}
    </section>
  );
}
