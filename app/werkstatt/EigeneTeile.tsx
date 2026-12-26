"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import type { WerkstattAusschnitt, WerkstattEintrag } from "@/lib/werkstatt/typen";

/** Bausteine für selbst angelegte Figuren: Namensfeld, Bild mit Upload, Gesicht wählen. */

export function NameFeld({
  eintrag, name, gesperrt, onChange,
}: {
  eintrag: WerkstattEintrag; name: string; gesperrt: boolean; onChange: (name: string) => void;
}) {
  const sauber = name.replace(/\s+/g, " ").trim();
  const geprueft = sauber === eintrag.name;
  const { vergeben, verwandt } = eintrag.eigen!.namen;
  const [farbe, text] = !sauber
    ? ["mut", "Jeder Name darf nur einmal vorkommen, auch nicht ähnlich geschrieben."]
    : !geprueft
      ? ["mut", "Name wird geprüft …"]
      : vergeben.length
        ? ["red", `Schon vergeben oder zu ähnlich: ${vergeben.join(", ")}`]
        : ["green", `Name ist frei${verwandt.length ? `. Ein gemeinsames Wort mit ${verwandt.join(", ")}` : ""}`];
  return (
    <div className="ww-namensfeld">
      <input
        type="text"
        aria-label="Name der Figur"
        placeholder="Name der Figur"
        maxLength={60}
        value={name}
        readOnly={gesperrt}
        // Frisch angelegt: direkt lostippen.
        autoFocus={!eintrag.name && !gesperrt}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
      />
      <div className={`ww-namensinfo ww-c-${farbe}`} role="status">{text}</div>
    </div>
  );
}

export function EigenesBild({
  eintrag, darf, onEintrag, onMeldung,
}: {
  eintrag: WerkstattEintrag; darf: boolean; onEintrag: (e: WerkstattEintrag) => void; onMeldung: (m: string) => void;
}) {
  const [laedt, setLaedt] = useState(false);
  const [waehlt, setWaehlt] = useState(false);
  const [drueber, setDrueber] = useState(false);
  const wahl = useRef<HTMLInputElement | null>(null);

  const senden = async (init: RequestInit) => {
    const res = await fetch(`/api/werkstatt/eigene/${eintrag.id}/bild`, init);
    const json = (await res.json().catch(() => ({}))) as { eintrag?: WerkstattEintrag; fehler?: string[]; message?: string };
    if (!res.ok || !json.eintrag) throw new Error(json.fehler?.join(", ") ?? json.message ?? "Bild nicht gespeichert");
    onEintrag(json.eintrag);
  };

  const hochladen = async (datei: File | undefined) => {
    if (!datei || !darf) return;
    setLaedt(true);
    onMeldung("");
    try {
      const form = new FormData();
      form.append("bild", datei);
      await senden({ method: "POST", body: form });
      setWaehlt(true);
    } catch (grund) {
      onMeldung(grund instanceof Error ? grund.message : "Bild nicht gespeichert");
    } finally {
      setLaedt(false);
      if (wahl.current) wahl.current.value = "";
    }
  };

  return (
    <div className="ww-bildspalte">
      <button
        type="button"
        className={`ww-gross ww-ablage${drueber ? " ww-drueber" : ""}`}
        style={eintrag.bildUrl ? { backgroundImage: `url(${eintrag.bildUrl})` } : undefined}
        disabled={!darf || laedt}
        aria-label={eintrag.bildUrl ? "Anderes Bild hochladen" : "Bild hochladen"}
        onClick={() => wahl.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrueber(true); }}
        onDragLeave={() => setDrueber(false)}
        onDrop={(e) => { e.preventDefault(); setDrueber(false); void hochladen(e.dataTransfer.files[0]); }}
      >
        {laedt ? <span>Bild wird verarbeitet …</span> : eintrag.bildUrl ? null : <span><b>Bild hochladen</b>Klicken oder Datei hierher ziehen</span>}
      </button>
      <input ref={wahl} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => void hochladen(e.target.files?.[0])} />
      {eintrag.bildUrl && darf ? (
        <div className="ww-bildknoepfe">
          <span className="ww-gesicht" style={{ backgroundImage: `url(${eintrag.bildKleinUrl})` }} title="So sieht die kleine Vorschau aus" />
          <button type="button" onClick={() => setWaehlt(true)}>Gesicht wählen</button>
          <button type="button" disabled={laedt} onClick={() => wahl.current?.click()}>Anderes Bild</button>
        </div>
      ) : null}
      {waehlt && eintrag.eigen?.bildGrossUrl && eintrag.eigen.ausschnitt ? (
        <GesichtWahl
          url={eintrag.eigen.bildGrossUrl}
          start={eintrag.eigen.ausschnitt}
          onZu={() => setWaehlt(false)}
          onFertig={(a) => {
            setWaehlt(false);
            senden({ method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(a) })
              .catch((g: Error) => onMeldung(g.message));
          }}
        />
      ) : null}
    </div>
  );
}

const grenze = (n: number, max: number) => Math.min(max, Math.max(0, n));

/** Quadrat über dem Bild verschieben und in der Größe einstellen. */
function GesichtWahl({
  url, start, onFertig, onZu,
}: {
  url: string; start: WerkstattAusschnitt; onFertig: (a: WerkstattAusschnitt) => void; onZu: () => void;
}) {
  const [a, setA] = useState(start);
  const flaeche = useRef<HTMLDivElement | null>(null);
  const zug = useRef<{ dx: number; dy: number } | null>(null);

  useEffect(() => {
    const taste = (e: globalThis.KeyboardEvent) => e.key === "Escape" && onZu();
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [onZu]);

  const setze = (x: number, y: number, kante: number) => setA({ x: grenze(x, 1 - kante), y: grenze(y, 1 - kante), kante });
  const punkt = (e: PointerEvent) => {
    const r = flaeche.current!.getBoundingClientRect();
    return { px: (e.clientX - r.left) / r.width, py: (e.clientY - r.top) / r.height };
  };
  const greifen = (e: PointerEvent) => {
    e.preventDefault();
    const { px, py } = punkt(e);
    const drin = px >= a.x && px <= a.x + a.kante && py >= a.y && py <= a.y + a.kante;
    zug.current = drin ? { dx: px - a.x, dy: py - a.y } : { dx: a.kante / 2, dy: a.kante / 2 };
    flaeche.current!.setPointerCapture(e.pointerId);
    setze(px - zug.current.dx, py - zug.current.dy, a.kante);
  };
  const ziehen = (e: PointerEvent) => {
    if (!zug.current) return;
    const { px, py } = punkt(e);
    setze(px - zug.current.dx, py - zug.current.dy, a.kante);
  };
  const pfeile = (e: KeyboardEvent) => {
    const schritt: Record<string, [number, number]> = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] };
    const s = schritt[e.key];
    if (!s) return;
    e.preventDefault();
    setze(a.x + s[0], a.y + s[1], a.kante);
  };
  const groesse = (kante: number) => setze(a.x + (a.kante - kante) / 2, a.y + (a.kante - kante) / 2, kante);
  const vorschau = 160 / a.kante;

  return (
    <div className="ww-dialog" role="dialog" aria-modal="true" aria-label="Gesicht wählen">
      <div className="ww-dialogkasten">
        <h2>Gesicht wählen</h2>
        <p>Zieh das Quadrat auf das Gesicht. Es erscheint überall dort, wo die Figur klein gezeigt wird.</p>
        <div className="ww-dialoginhalt">
          <div ref={flaeche} className="ww-schnitt" style={{ backgroundImage: `url(${url})` }} onPointerDown={greifen} onPointerMove={ziehen} onPointerUp={() => (zug.current = null)} onPointerCancel={() => (zug.current = null)}>
            <span tabIndex={0} aria-label="Ausschnitt, mit den Pfeiltasten verschieben" onKeyDown={pfeile} style={{ left: `${a.x * 100}%`, top: `${a.y * 100}%`, width: `${a.kante * 100}%`, height: `${a.kante * 100}%` }} />
          </div>
          <div className="ww-dialogseite">
            <span className="ww-probe" style={{ backgroundImage: `url(${url})`, backgroundSize: `${vorschau}px ${vorschau}px`, backgroundPosition: `${-a.x * vorschau}px ${-a.y * vorschau}px` }} />
            <label>Größe
              <input type="range" min={0.15} max={1} step={0.01} value={a.kante} onChange={(e) => groesse(Number(e.target.value))} />
            </label>
            <button type="button" className="ww-ja" onClick={() => onFertig(a)}>Gesicht übernehmen</button>
            <button type="button" onClick={onZu}>Abbrechen</button>
          </div>
        </div>
      </div>
    </div>
  );
}
