"use client";

/**
 * BEKANNTE IM KADER (23.12.): Zeichen am Spieler (Draft-Brett, Top 3, Transfermarkt), Hinweis beim Darüberfahren und dieselben Zeilen
 * ausgeschrieben rechts beim gewählten Spieler. Daten: `lib/beziehungen/kader-bekannte.ts`, einmal je Kaderstand.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { BEZIEHUNG_STUFE_FARBE, BEZIEHUNG_STUFE_NAME, spielerBeziehungenVon, type BeziehungsStufe } from "@/lib/beziehungen/spieler-beziehungen";
import { storyAnlass, type LoreGrund } from "@/lib/beziehungen/beziehungen-anzeige";
import { kaderBekannteKarte, sichtbareBekannte, type Bekannter } from "@/lib/beziehungen/kader-bekannte";
import type { GameState } from "@/lib/data/olyDataTypes";
import "./kader-bekannte.css";

export const BEKANNT_FILTER_TEXT = "kennt jemanden im Kader";

/** Die Karte Kandidat → sichtbare Bekannte; `null` ohne Beziehungsstand (dann zeigt die Ansicht nichts, auch keinen Filter). */
export function useKaderBekannte(
  gameState: Pick<GameState, "seasonState"> | null | undefined,
  kaderIds: readonly string[],
  kandidaten: ReadonlyArray<{ id: string; offen: boolean }>,
  nameVon: (mateId: string) => string,
): Map<string, Bekannter[]> | null {
  const stand = spielerBeziehungenVon(gameState);
  // Der Schlüssel hängt nur am Kader, nicht an der Listen-Identität: gerechnet wird einmal je Kaderstand.
  const kaderSchluessel = [...kaderIds].sort().join("|");
  const karte = useMemo(() => kaderBekannteKarte(stand, kaderSchluessel ? kaderSchluessel.split("|") : []), [stand, kaderSchluessel]);
  const offenSchluessel = useMemo(() => (karte ? kandidaten.filter((k) => k.offen && karte.has(k.id)).map((k) => k.id).join("|") : ""), [karte, kandidaten]);
  return useMemo(() => {
    const offen = new Set(offenSchluessel.split("|"));
    return sichtbareBekannte(karte, (id) => offen.has(id), (id) => nameVon(id));
    // `nameVon` ist je Render neu; die Namen ändern sich nur mit dem Kader.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [karte, offenSchluessel]);
}

// Die Gründe stehen in der großen Quelldatei: sie wird erst geladen, wenn ein Hinweis offen ist.
let loreGeladen: LoreGrund = "laedt";
let loreLaden: Promise<void> | null = null;

function useLoreGrund(): LoreGrund {
  const [grund, setGrund] = useState<LoreGrund>(() => loreGeladen);
  useEffect(() => {
    if (grund !== "laedt") return;
    let weg = false;
    loreLaden ??= import("@/lib/beziehungen/lore-beziehungen").then(
      (m) => { loreGeladen = m.loreAnlass; },
      () => { loreGeladen = () => null; },
    );
    void loreLaden.then(() => { if (!weg) setGrund(() => loreGeladen); });
    return () => { weg = true; };
  }, [grund]);
  return grund;
}

function Stufe({ stufe }: { stufe: BeziehungsStufe }) {
  return (
    <span className="kb-stufe" style={{ ["--kb" as string]: BEZIEHUNG_STUFE_FARBE[stufe] }}>
      {BEZIEHUNG_STUFE_NAME[stufe]}
    </span>
  );
}

function BekanntZeilen({ kandidatId, kandidatName, bekannte }: { kandidatId: string; kandidatName: string; bekannte: Bekannter[] }) {
  const lore = useLoreGrund();
  return (
    <ul className="kb-liste">
      {bekannte.map((b) => {
        const grund =
          storyAnlass(kandidatId, b.mateId, lore) ??
          (lore === "laedt" ? "" : b.freund ? "Aus gemeinsamen Begegnungen in den Spielen gewachsen." : "Aus Zusammenstößen in den Spielen entstanden.");
        return (
          <li key={b.mateId} data-testid="kader-bekannt-eintrag">
            <b className="kb-name">{b.mateName}</b>
            <div className="kb-sicht">
              <span>{b.mateName} über {kandidatName}</span>
              {b.eigene ? <Stufe stufe={b.eigene} /> : <em>nichts Besonderes</em>}
            </div>
            <div className="kb-sicht">
              <span>{kandidatName} über {b.mateName}</span>
              {b.gegenVerdeckt ? <em className="nebel">zeigt erst das Scouting</em> : b.gegen ? <Stufe stufe={b.gegen} /> : <em>nichts Besonderes</em>}
            </div>
            {grund ? <p>{grund}</p> : null}
          </li>
        );
      })}
    </ul>
  );
}

/** Zwei Köpfe: derselbe Umriss für Freund und Feind, die Farbe sagt, was es ist. */
function Koepfe() {
  return (
    <svg viewBox="0 0 16 12" aria-hidden="true">
      <circle cx="5" cy="3.2" r="2.6" />
      <path d="M0 12c0-3.3 2.2-5.2 5-5.2s5 1.9 5 5.2z" />
      <circle cx="11.6" cy="3.6" r="2.2" />
      <path d="M11 12c0-2.1-.7-3.6-1.9-4.5.7-.4 1.5-.7 2.5-.7 2.6 0 4.4 2 4.4 5.2z" />
    </svg>
  );
}

/** Das kleine Zeichen: je Ton (Freund, Feind) eines, mit Anzahl ab zwei. Beim Darüberfahren der Hinweis mit Namen und Grund. */
export function BekanntZeichen({ kandidatId, kandidatName, bekannte, fokussierbar = true, ecke = false }: {
  kandidatId: string;
  kandidatName: string;
  bekannte: Bekannter[] | undefined;
  /** `false` innerhalb eines Knopfs (Top-3-Karte). */
  fokussierbar?: boolean;
  /** In Tabellenzeilen: sitzt unten am Porträt (Rasterspalte 2) und nimmt dem Namen keinen Platz weg. */
  ecke?: boolean;
}) {
  const [anker, setAnker] = useState<DOMRect | null>(null);
  useEffect(() => {
    if (!anker) return;
    const zu = () => setAnker(null);
    window.addEventListener("scroll", zu, true);
    window.addEventListener("blur", zu);
    return () => {
      window.removeEventListener("scroll", zu, true);
      window.removeEventListener("blur", zu);
    };
  }, [anker]);
  if (!bekannte?.length) return null;
  const gruppen = [bekannte.filter((b) => b.freund), bekannte.filter((b) => !b.freund)].filter((g) => g.length > 0);
  const auf = (el: Element) => setAnker(el.getBoundingClientRect());
  return (
    <span
      className={`kb-zeichen${ecke ? " ecke" : ""}`}
      // Leerer title: sonst legt sich der Zeilen-Tooltip des Browsers über den Hinweis.
      title=""
      tabIndex={fokussierbar ? 0 : undefined}
      aria-label={`Kennt aus deinem Kader: ${bekannte.map((b) => `${b.mateName} (${BEZIEHUNG_STUFE_NAME[b.stufe]})`).join(", ")}`}
      onMouseEnter={(e) => auf(e.currentTarget)}
      onMouseLeave={() => setAnker(null)}
      onFocus={(e) => auf(e.currentTarget)}
      onBlur={() => setAnker(null)}
      data-testid="kader-bekannt-zeichen"
    >
      {gruppen.map((g) => (
        <i key={g[0].freund ? "freund" : "feind"} className={g[0].freund ? "freund" : "feind"} style={{ ["--kb" as string]: BEZIEHUNG_STUFE_FARBE[g[0].stufe] }}>
          <Koepfe />
          {g.length > 1 ? <b>{g.length}</b> : null}
        </i>
      ))}
      {anker ? createPortal(<Hinweis anker={anker} kandidatId={kandidatId} kandidatName={kandidatName} bekannte={bekannte} />, document.body) : null}
    </span>
  );
}

function Hinweis({ anker, kandidatId, kandidatName, bekannte }: { anker: DOMRect; kandidatId: string; kandidatName: string; bekannte: Bekannter[] }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const lore = useLoreGrund();
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const rand = 8;
    let left = anker.right + 10;
    if (left + el.offsetWidth > window.innerWidth - rand) left = Math.max(rand, anker.left - 10 - el.offsetWidth);
    const top = Math.max(rand, Math.min(anker.top + anker.height / 2 - el.offsetHeight / 2, window.innerHeight - el.offsetHeight - rand));
    setPos({ left, top });
  }, [anker, lore]);
  return (
    <div ref={ref} className="kb-karte" role="tooltip" style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, visibility: pos ? "visible" : "hidden" }} data-testid="kader-bekannt-hinweis">
      <small>Kennt aus deinem Kader</small>
      <BekanntZeilen kandidatId={kandidatId} kandidatName={kandidatName} bekannte={bekannte} />
    </div>
  );
}

/** Rechte Spalte beim gewählten Spieler: dieselben Zeilen ausgeschrieben. */
export function BekanntBlock({ kandidatId, kandidatName, bekannte }: { kandidatId: string; kandidatName: string; bekannte: Bekannter[] | undefined }) {
  if (!bekannte?.length) return null;
  return (
    <div className="kb-block" data-testid="kader-bekannt-block">
      <small>Kennt aus deinem Kader</small>
      <BekanntZeilen kandidatId={kandidatId} kandidatName={kandidatName} bekannte={bekannte} />
    </div>
  );
}
