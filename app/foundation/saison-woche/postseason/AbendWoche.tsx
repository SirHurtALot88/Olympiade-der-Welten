"use client";

/**
 * POSTSEASON WOCHE 2: DER GROSSE ABEND (Mockups saison-26-12, Bilder 4, 4b, 4c). Die Seite zeigt den Eingang, der Abend selbst
 * liegt bildschirmfüllend darüber: Tabelle, fünf Umschläge, drei eigene Momente. Er öffnet sich einmal von selbst und lässt sich
 * jederzeit schließen und wieder öffnen.
 */
import { useEffect, useMemo, useState } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import WochenSeite from "@/app/foundation/saison-woche/WochenSeite";
import type { WochenSeitenProps } from "@/app/foundation/saison-woche/types";
import GrosserAbend from "@/app/foundation/saison-woche/postseason/GrosserAbend";
import SommerGeldFlaeche from "@/app/foundation/saison-woche/postseason/SommerGeldFlaeche";
import RueckkaufKarten from "@/app/foundation/saison-woche/postseason/RueckkaufKarten";
import "@/app/foundation/saison-woche/postseason/postseason.css";
import { assistentinPortrait } from "@/lib/assistent/assistentin-portraet";
import { abendDaten, saisonSchicksal, teamKopf } from "@/lib/foundation/saison-woche/postseason-modell";
import { sommerGeldDaten, vorstandGesicht } from "@/lib/foundation/saison-woche/sommer-geld-modell";
import type { WochenAufgabe } from "@/lib/foundation/saison-woche/wochen-modell";
import { TeamLink } from "@/components/foundation/broadcast";

export default function AbendWoche(kontext: WochenSeitenProps) {
  const { gameState, teamId, saveId } = kontext;
  const daten = useMemo(() => abendDaten(gameState, teamId), [gameState, teamId]);
  const schicksal = useMemo(() => saisonSchicksal(gameState, teamId), [gameState, teamId]);
  const schluessel = `saisonAbend:${saveId}:${gameState.season.id}:${teamId}`;
  const [offen, setOffen] = useState(false);
  const [gesehen, setGesehen] = useState(false);
  // SOMMER_GELD: liegt ein Topf, ist diese Woche zuerst die Geld-Seite (der Abend liegt wie gehabt darüber).
  const geld = useMemo(() => sommerGeldDaten(gameState, teamId), [gameState, teamId]);
  const [liegen, setLiegen] = useState(false);

  // Einmal je Fenster und Saison von selbst.
  useEffect(() => {
    const merker = window.sessionStorage.getItem(schluessel);
    setGesehen(merker === "gesehen");
    setOffen(merker !== "gesehen");
  }, [schluessel]);

  const schliessen = () => {
    window.sessionStorage.setItem(schluessel, "gesehen");
    setGesehen(true);
    setOffen(false);
  };

  const aufgaben: WochenAufgabe[] = [
    ...(geld
      ? ([
          { id: "abrechnung", titel: "Abrechnung", hinweis: "gebucht", stand: "erledigt" },
          {
            id: "zuschlagen",
            titel: "Früh zuschlagen",
            hinweis: geld.ausgegeben > 0.04 ? "zugeschlagen" : liegen ? "liegen gelassen" : "die wichtigsten Wünsche der anderen auch",
            stand: geld.ausgegeben > 0.04 || liegen ? "erledigt" : "frei",
            oeffnen: () => kontext.oeffne.ansicht("marketV2"),
          },
        ] satisfies WochenAufgabe[])
      : []),
    { id: "abend", titel: "Der große Abend", kurz: "Der große Abend", hinweis: "Tabelle, Ehrungen, deine drei Momente", stand: gesehen ? "erledigt" : "offen", oeffnen: () => setOffen(true) },
  ];

  const team = teamKopf(gameState, teamId);
  const overlay = offen ? <GrosserAbend kontext={kontext} daten={daten} schicksal={schicksal} onFertig={schliessen} onSchliessen={schliessen} /> : null;
  if (geld) {
    return (
      <WochenSeite
        kontext={kontext}
        aufgaben={aufgaben}
        fertigHinweis="Danach kommen die Abschiede"
        nichtsTun={{ bild: assistentinPortrait(gameState), satz: "Das Geld bleibt auf dem Konto. Vor der neuen Saison redet dann aber der Vorstand mit." }}
        ergebnisse={{ 1: schicksal.titel }}
        spaltenRaster="minmax(0, 1fr) minmax(0, 2.15fr)"
        spalte={
          <section className="dsg-kasten">
            <h3>Zusagen</h3>
            <p>Wer jetzt unterschreibt, kommt zum Saisonwechsel an. Bezahlt wird sofort.</p>
            <button type="button" className="dwo-kn" onClick={() => kontext.oeffne.ansicht("erinnerungsfotos")}>
              Erinnerungsfotos
            </button>
          </section>
        }
      >
        <SommerGeldFlaeche
          daten={geld}
          vorstandBild={vorstandGesicht(gameState, teamId).bild}
          zumMarkt={() => kontext.oeffne.ansicht("marketV2")}
          zumGebaeude={() => kontext.oeffne.ansicht("facilitiesOverviewV2")}
          liegenLassen={() => setLiegen(true)}
          abgestiegen={schicksal.art === "abstieg"}
        />
        <RueckkaufKarten kontext={kontext} />
        {overlay}
      </WochenSeite>
    );
  }

  return (
    <WochenSeite
      kontext={kontext}
      aufgaben={aufgaben}
      fertigHinweis="Danach kommen die Abschiede"
      nichtsTun={{ bild: assistentinPortrait(gameState), satz: "Die Ehrungen gibt es auch ohne dich. Schön wäre es trotzdem, wenn du dabei bist." }}
      ergebnisse={{ 1: schicksal.titel }}
      spaltenRaster="minmax(0, 1fr)"
    >
      <section className="dpo dpo-eingang" data-testid="postseason-abend-eingang">
        <OptimizedMediaImage className="dpo-eingang__bild" src="/sprites/feier/buehne-liga2.png" alt="" fallbackLabel="" loading="eager" />
        <div className="dpo-eingang__text">
          <TeamLink id={team.teamId} als="span" className="durch-link"><OptimizedMediaImage className="dpo-logo" src={team.logoUrl} alt="" fallbackLabel="?" /></TeamLink>
          <h2>Der große Abend</h2>
          <p>
            {schicksal.titel} {schicksal.satz}
          </p>
          <div>
            <button type="button" className="dwo-haupt" onClick={() => setOffen(true)} data-testid="postseason-abend-oeffnen">
              {gesehen ? "Noch einmal ansehen" : "Den Abend ansehen"}
            </button>
            <button type="button" className="dwo-kn" onClick={() => kontext.oeffne.ansicht("erinnerungsfotos")}>
              Erinnerungsfotos
            </button>
          </div>
        </div>
      </section>
      <RueckkaufKarten kontext={kontext} />
      {overlay}
    </WochenSeite>
  );
}
