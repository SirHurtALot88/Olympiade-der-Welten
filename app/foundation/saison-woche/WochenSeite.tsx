"use client";

/**
 * RAHMEN jeder Woche ohne Spiel (Mockups saison-26-12 Ansicht 5 und saisonwochen-26-12): oben die drei Wochen des Blocks, darunter
 * die Fläche der Seite, rechts die gemeinsame Spalte. Eine Seite liefert nur ihre Aufgaben, ihre Fläche und ihre Sätze; Knopf,
 * Kopfzeile, „Fertig“ und Mitspieler erledigt der Rahmen.
 */
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import type { WochenSeitenProps } from "@/app/foundation/saison-woche/types";
import { useWochenFertig } from "@/app/foundation/saison-woche/use-wochen-fertig";
import WochenSpalte, { type WochenNichtsTun } from "@/app/foundation/saison-woche/WochenSpalte";
import { getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import { setWochenKopf } from "@/lib/foundation/saison-woche/wochen-kopf-store";
import {
  wochenKnopf,
  wochenKopfDaten,
  wochenMitspieler,
  wochenStreifen,
  type WochenAufgabe,
} from "@/lib/foundation/saison-woche/wochen-modell";

import "./saison-woche.css";

const STADION = "/sprites/stadion/stadion-grund.png";

export default function WochenSeite({
  kontext,
  aufgaben,
  leerText,
  fertigHinweis,
  nichtsTun,
  kiKnopf,
  vorFertig,
  spalte,
  spalteOben,
  ohneStreifen = false,
  ergebnisse,
  spaltenRaster,
  bild = STADION,
  warteText = "Die Woche wird abgeschlossen …",
  beschaeftigt = false,
  children,
}: {
  kontext: WochenSeitenProps;
  aufgaben: readonly WochenAufgabe[];
  leerText?: string | null;
  /** Was nach „Fertig“ passiert (steht beim Darüberfahren über dem Knopf der Kopfzeile). */
  fertigHinweis: string;
  nichtsTun?: WochenNichtsTun | null;
  kiKnopf?: { label?: string; onClick: () => void; gesperrt?: boolean; satz?: string } | null;
  /** Läuft vor „Fertig“ (z. B. liegengebliebene Vorschläge übernehmen); `false` bricht ab. */
  vorFertig?: () => Promise<boolean>;
  /** Kästen der Seite in der rechten Spalte, unter „Diese Woche“. */
  spalte?: ReactNode;
  /** Ganz oben in der rechten Spalte, über „Diese Woche“ (Winterpause: „Halbzeit“). */
  spalteOben?: ReactNode;
  /** Die Seite zeichnet ihre Wochenköpfe selbst (Winterpause: je Spalte des Bretts eine). */
  ohneStreifen?: boolean;
  /** Was in erledigten Wochen passiert ist, je Stelle im Block (1 bis 3). */
  ergebnisse?: Partial<Record<number, string>>;
  /** `grid-template-columns` der Fläche links neben der Spalte. */
  spaltenRaster?: string;
  bild?: string;
  /** Steht groß über der Seite, solange das Wochenende läuft (das dauert; nie still warten). */
  warteText?: string;
  /** Die Seite meldet selbst „fertig“ (z. B. „Die KI soll das machen“): dann läuft die Anzeige auch. */
  beschaeftigt?: boolean;
  children: ReactNode;
}) {
  const { gameState, teamId, halt, kalender } = kontext;
  const art = halt.woche.art === "spieltag" ? "preseason" : halt.woche.art;
  const fertig = useWochenFertig({ saveId: kontext.saveId, teamId, source: kontext.source, laden: kontext.laden });
  const knopf = wochenKnopf(halt, teamId, aufgaben);

  const onKnopf = () => {
    if (knopf.art === "weiter") knopf.aufgabe?.oeffnen?.();
    else if (knopf.art === "fertig") {
      void (async () => {
        if (vorFertig && !(await vorFertig())) return;
        await fertig.melde(halt.woche.nr, true, halt.marktRunde);
      })();
    }
    else if (knopf.art === "warten") void fertig.melde(halt.woche.nr, false, halt.marktRunde);
  };

  // Kopfzeile der App: derselbe Knopf, damit auch die Leertaste genau diesen Weg nimmt.
  const onKnopfRef = useRef(onKnopf);
  useEffect(() => {
    onKnopfRef.current = onKnopf;
  });
  const saisonNr = Number(gameState.season.id.match(/\d+/)?.[0] ?? 1);
  const kopf = wochenKopfDaten(kalender, saisonNr);
  const kopfSchluessel = JSON.stringify([kopf, knopf.kopfLabel, knopf.art, knopf.aufgabe?.status, fertig.laeuft]);
  useEffect(() => {
    if (!kopf) return;
    setWochenKopf({
      ...kopf,
      takt: {
        label: knopf.kopfLabel,
        title: fertigHinweis,
        onClick: () => onKnopfRef.current(),
        busy: fertig.laeuft,
        gesperrt: knopf.art === "gesperrt",
        status: knopf.aufgabe?.status,
        art: knopf.art,
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- der Schlüssel fasst alles zusammen, was die Kopfzeile zeigt
  }, [kopfSchluessel]);
  useEffect(() => () => setWochenKopf(null), []);

  const mitspieler = wochenMitspieler(halt, teamId).map((m) => {
    const team = gameState.teams.find((t) => t.teamId === m.teamId);
    return { ...m, logo: team ? getTeamLogoBrowserUrl(team.teamId, team.logoPath) : null };
  });

  return (
    <div className={`dwoche${ohneStreifen ? " is-ohne-streifen" : ""}`} data-testid="wochen-seite" data-woche={`${art}-${halt.woche.imBlock}`}>
      {ohneStreifen ? null : (
      <ol className="dwo-streifen" data-jetzt={halt.woche.imBlock}>
        {wochenStreifen(art, halt.woche.imBlock, ergebnisse).map((feld) => (
          <li key={feld.nr} className={`is-${feld.stand}`} aria-current={feld.stand === "jetzt" ? "step" : undefined}>
            {feld.stand === "jetzt" ? <OptimizedMediaImage className="dwo-streifen__bild" src={bild} alt="" fallbackLabel="" loading="eager" /> : null}
            <span>
              Woche {feld.nr}
              {feld.stand === "jetzt" ? " · jetzt" : feld.stand === "erledigt" ? " · erledigt" : ""}
            </span>
            <b>{feld.titel}</b>
            {feld.stand !== "jetzt" ? <small>{feld.unter}</small> : null}
          </li>
        ))}
      </ol>
      )}
      {beschaeftigt || (fertig.laeuft && knopf.art === "fertig") ? (
        <div className="dwo-warten" role="status" data-testid="wochen-warten">
          <div>
            <b>{warteText}</b>
            <i aria-hidden="true" />
            <small>Das kann bis zu einer Minute dauern.</small>
          </div>
        </div>
      ) : null}
      <div className="dwo-buehne">
        <div className="dwo-flaeche" style={spaltenRaster ? ({ gridTemplateColumns: spaltenRaster } as CSSProperties) : undefined}>
          {children}
        </div>
        <WochenSpalte
          aufgaben={aufgaben}
          leerText={leerText}
          nichtsTun={nichtsTun}
          mitspieler={mitspieler}
          kiKnopf={kiKnopf}
          knopf={knopf}
          onKnopf={onKnopf}
          laeuft={fertig.laeuft}
          fehler={fertig.fehler}
          oben={spalteOben}
        >
          {spalte}
        </WochenSpalte>
      </div>
    </div>
  );
}
