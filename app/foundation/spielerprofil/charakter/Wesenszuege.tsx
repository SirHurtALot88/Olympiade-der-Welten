"use client";

import type { ReactNode } from "react";

import type { Wesenszug } from "@/lib/persoenlichkeit/charakter-seite-modell";
import { praegendeZwei, type WesenszugWirkung } from "@/lib/persoenlichkeit/wesenszug-wirkung";
import { Tafel } from "../bausteine";
import { Hv, Wirk, type HoverInhalt } from "./teile";

/**
 * WESENSZUEGE als Karten: was jeder im Spiel bewirkt. Bis zwei Zuege je eine Karte (plus Herkunft bzw. „verdeckt“), bei mehr Zuegen kompakt
 * eine Zeile je Zug mit den zwei praegenden Wirkungen; alles Weitere steht im Hover (nie ein Seitenscroll).
 */

const wirkHover = (name: string, w: WesenszugWirkung): HoverInhalt => ({ titel: `${name}: ${w.name}`, zeilen: w.hover, fuss: w.hinweis });

const zugHover = (z: Wesenszug): HoverInhalt => ({
  titel: z.name,
  zeilen: z.wirkungen.map((w) => [w.name, w.wert]),
  fuss: z.wirkungen.length === 0 ? "Keine messbare Wirkung auf Training, Verhandlung, Fans oder Charakter." : undefined,
});

export type HerkunftZeile = { quelle: string; text: string; hover: Array<[string, string]> };

function Karte({ titel, klein, ton, hover, children }: { titel: ReactNode; klein: string; ton: "plus" | "minus" | "" | "zu"; hover: HoverInhalt | null; children: ReactNode }) {
  return (
    <div className={`chk-karte${ton ? ` is-${ton}` : ""}`}>
      <Hv h={hover} className="chk-karte__kopf">
        <h4>
          {titel}
          <small>{klein}</small>
        </h4>
      </Hv>
      {children}
    </div>
  );
}

export function Wesenszuege({
  zuege,
  herkunft = [],
  verdeckt = 0,
}: {
  zuege: Wesenszug[];
  herkunft?: HerkunftZeile[];
  verdeckt?: number;
}) {
  const gut = zuege.filter((z) => z.gut).length;
  const schwierig = zuege.length - gut;
  const kompakt = zuege.length > 3;
  const zusatz = !kompakt && zuege.length <= 2;
  const herkunftHover: HoverInhalt = {
    titel: "Was den Charakter mitprägt",
    zeilen: herkunft.map((h) => [h.quelle, h.text]),
    fuss: "Was genau wohin zieht, zeigt der Hover über jedem der neun Werte.",
  };
  const rechts = [zuege.length > 0 ? `${gut} gut · ${schwierig} schwierig` : "", verdeckt > 0 ? `${verdeckt} verdeckt` : ""].filter(Boolean).join(" · ");

  return (
    <Tafel
      titel="Wesenszüge"
      klein="was sie im Spiel bewirken"
      rechts={rechts ? <span className="chk-schild">{rechts}</span> : null}
      testId="spielerprofil-charakter-traits"
      koerperClass="chk-wzk"
    >
      {kompakt ? (
        <div className="chk-zugliste">
          {zuege.map((z) => (
            <Hv key={z.kennung} h={zugHover(z)} className="chk-zug" testId={`charakter-zug-${z.kennung}`}>
              <b className={z.gut ? "is-plus" : "is-minus"}>{z.name}</b>
              {praegendeZwei(z.wirkungen).map((w) => (
                <span key={`${w.id}-${w.name}`}>
                  {w.name} <em className={w.ton === "gut" ? "is-plus" : w.ton === "schlecht" ? "is-minus" : ""}>{w.wert}</em>
                </span>
              ))}
            </Hv>
          ))}
          {verdeckt > 0 ? (
            <div className="chk-zug is-zu">
              <b>{verdeckt} weitere</b>
              <span>durch Scouting aufzudecken</span>
            </div>
          ) : null}
        </div>
      ) : (
        <div className={`chk-wz-reihe${zuege.length === 3 ? " is-drei" : ""}`}>
          {zuege.map((z) => (
            <Karte key={z.kennung} titel={z.name} klein={z.gut ? "gut" : "schwierig"} ton={z.gut ? "plus" : "minus"} hover={zugHover(z)}>
              {z.wirkungen.slice(0, 5).map((w) => (
                <Wirk key={`${w.id}-${w.name}`} name={w.name} wert={w.wert} ton={w.ton} h={wirkHover(z.name, w)} />
              ))}
              {z.wirkungen.length === 0 ? <div className="is-stumm chk-leer">keine messbare Wirkung</div> : null}
            </Karte>
          ))}
          {zusatz && herkunft.length > 0 ? (
            <Karte titel="Herkunft" klein="prägt mit" ton="" hover={herkunftHover}>
              {herkunft.slice(0, 5).map((h) => (
                <Wirk key={h.quelle} name={h.quelle} wert={h.text} h={{ titel: h.quelle, zeilen: h.hover }} />
              ))}
            </Karte>
          ) : null}
          {verdeckt > 0 ? (
            <Karte titel={zuege.length === 0 ? (verdeckt === 1 ? "Ein Wesenszug" : `${verdeckt} Wesenszüge`) : verdeckt === 1 ? "Ein weiterer" : `${verdeckt} weitere`} klein="verdeckt" ton="zu" hover={{ titel: "Verdeckte Wesenszüge", fuss: "Mehr Scout-Wissen deckt sie auf. Vorher ist nicht bekannt, ob sie gut oder schwierig sind." }}>
              <Wirk name="Aufdecken" wert="durch Scouting" h={null} />
              <Wirk name="Gut oder schwierig" wert={<span className="chk-zu">?</span>} h={null} />
            </Karte>
          ) : null}
          {zuege.length === 0 && verdeckt === 0 ? <div className="is-stumm chk-leer">keine Wesenszüge</div> : null}
        </div>
      )}
    </Tafel>
  );
}
