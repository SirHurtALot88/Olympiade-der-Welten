"use client";

import type { ReactNode } from "react";
import { NamenText } from "@/app/foundation/shared/NamenText";
import type { BeziehungenAnzeige, BeziehungsZeile } from "@/lib/beziehungen/beziehungen-anzeige";
import { FamilieZeichen } from "@/app/foundation/shared/FamilieZeichen";
import { SpielerKreis } from "@/app/foundation/legacy-lineup-lab/SpielerKreis";
import { Tafel } from "./bausteine";
import { TeamLink } from "@/components/foundation/broadcast";

/**
 * REITER „BEZIEHUNGEN“ der Spielerakte (Scheibe B3, 16.12.; Mockup `public/mockups/beziehungen-15-12.html`, Reiter 1; Konzept Abschnitt 6).
 * Links Freunde und Rivalen (bis zu drei je Seite), rechts „Sicht der anderen“, unten was es auf dem Feld bewirkt. Reine Anzeige.
 * Stufe als WORT (keine Zahl daneben), Bund in unserem hellen Blau, Narbe als Marke. Der Stand speichert keinen Ereignis-Text; der Satz unter dem Namen
 * nennt nur Tatsachen aus dem Stand (Story, Narbe, gleiches Team), nie einen erfundenen Anlass.
 */

const LEISTE_PLAETZE = [-3, -2, -1, 1, 2, 3] as const;

function Leiste({ zeile }: { zeile: BeziehungsZeile }) {
  return (
    <span className="spr-bz-leiste" aria-hidden="true">
      {LEISTE_PLAETZE.map((platz) => {
        const an = zeile.leiste !== 0 && Math.sign(platz) === Math.sign(zeile.leiste) && Math.abs(platz) <= Math.abs(zeile.leiste);
        const spitze = platz === zeile.leiste;
        return (
          <i
            key={platz}
            className={an ? "is-an" : ""}
            style={an ? { background: zeile.farbe, opacity: spitze ? 1 : 0.55 } : undefined}
            data-platz={platz}
          />
        );
      })}
    </span>
  );
}

function Karte({ zeile, onOpenPlayer, eingehendFuer }: { zeile: BeziehungsZeile; onOpenPlayer?: (id: string) => void; /** Name des Spielers der Akte: gesetzt = Karte der Gegenseite („X sieht Y als …“). */ eingehendFuer?: string }) {
  const inhalt = (
    <>
      <SpielerKreis klasse="spr-bz-por" spielerId={zeile.spielerId} url={zeile.portraitUrl} name={zeile.name} />
      <span className="spr-bz-kopf">
        <b className="spr-bz-name">{zeile.name}</b>
        <small>{zeile.teamName ? <TeamLink id={zeile.teamId} als="span">{zeile.teamName}</TeamLink> : "Vertragslos"}</small>
      </span>
      <span className="spr-bz-stufe">
        <strong style={{ color: zeile.farbe }} data-testid={`bz-stufe-${zeile.spielerId}`}>
          {zeile.familie ? <FamilieZeichen /> : null}
          {zeile.stufeName}
        </strong>
        {zeile.familie ? zeile.zoff ? <span className="spr-bz-narbe is-alt">zerstritten</span> : null : <Leiste zeile={zeile} />}
        {zeile.narbe ? (
          <span className={`spr-bz-narbe is-${zeile.narbe}`} title="Eine Narbe bleibt über die Saisons und baut sich nur durch große Gegenereignisse ab">
            Narbe
          </span>
        ) : null}
      </span>
      <span className="spr-bz-satz">
        {eingehendFuer ? <b>{zeile.name} sieht {eingehendFuer} als {zeile.stufeName}. </b> : null}
        {zeile.zusammen ? (
          <span className="spr-bz-zusammen" data-testid={`bz-zusammen-${zeile.spielerId}`}>
            {zeile.zusammen.vorspann}
            <TeamLink id={zeile.zusammen.klubId} als="span">{zeile.zusammen.klubName}</TeamLink>.{" "}
          </span>
        ) : null}
        {zeile.anlass}
        {!eingehendFuer && zeile.gegenStufeName ? (
          <>
            {" "}
            <em style={{ color: zeile.gegenFarbe ?? undefined }}>Umgekehrt: {zeile.gegenStufeName}.</em>
          </>
        ) : null}
      </span>
    </>
  );
  return onOpenPlayer ? (
    <button type="button" className="spr-bz-karte" style={{ borderLeftColor: zeile.farbe }} onClick={() => onOpenPlayer(zeile.spielerId)} data-testid={`bz-karte-${zeile.spielerId}`}>
      {inhalt}
    </button>
  ) : (
    <div className="spr-bz-karte" style={{ borderLeftColor: zeile.farbe }} data-testid={`bz-karte-${zeile.spielerId}`}>
      {inhalt}
    </div>
  );
}

const WIRKUNG_HOVER =
  "Was das auf dem Feld bewirkt (nur Neigung, höchstens ±0,3, nur bei Nähe; gilt im TDM und in der Zeitfahren-Rundfahrt): " +
  "Schützen und Helfen: Freund in Gefahr, dreht um, hilft früher. Revanche: Rivale als Ziel, wird eher aufs Korn genommen. " +
  "Schonen: Freund als Gegner, weniger Kontakt, fair. Zögern: Rivale im eigenen Team, hilft später, nie ganz verweigert. " +
  "Es steht die Stufe als Wort, keine Zahl. Bund in hellem Blau; Geschwister wie Kiti und Kati starten dort. Die Narbe baut sich nur durch große Gegenereignisse ab. Reibung und Bekannte sind Anzeige und Kommentar.";


function Huelle({ eingebettet, geschichte, children }: { eingebettet: boolean; geschichte?: string | null; children: ReactNode }) {
  return eingebettet ? (
    <>{children}</>
  ) : (
    <div className={`spr-tab spr-t-bez${geschichte ? " hat-geschichte" : ""}`} data-testid="spielerprofil-tab-beziehungen">
      {children}
      {geschichte ? (
        <Tafel titel="Geschichte" testId="spielerprofil-geschichte" className="spr-bez-story">
          <div className="spr-story"><NamenText text={geschichte} /></div>
        </Tafel>
      ) : null}
    </div>
  );
}

/**
 * Die Tafeln der Beziehungen. `eingebettet`: ohne eigene Seiten-Hülle, die Tafeln stehen im Reiter „Charakter“ (Chris 16.12.: ein gemeinsamer Reiter);
 * sonst der eigene Reiter „Beziehungen“ wie bisher (Regel `persoenlichkeitsRegel` nicht „neu“).
 */
export function BeziehungenTafeln({ name, anzeige, onOpenPlayer, eingebettet = false, geschichte }: { name: string; anzeige: BeziehungenAnzeige | null; onOpenPlayer?: (id: string) => void; eingebettet?: boolean; geschichte?: string | null }) {
  if (!anzeige) {
    return (
      <Huelle eingebettet={eingebettet} geschichte={geschichte}>
        <Tafel titel="Beziehungen" klein="Freunde und Rivalen, wie sie in den Spielen entstanden sind" testId="spielerprofil-beziehungen">
          <div className="spr-leer">Beziehungen werden in diesem Spiel noch nicht geführt.</div>
        </Tafel>
      </Huelle>
    );
  }
  if (anzeige.verdeckt) {
    return (
      <Huelle eingebettet={eingebettet} geschichte={geschichte}>
        <Tafel titel="Beziehungen" klein="verdeckt" testId="spielerprofil-beziehungen">
          <div className="spr-leer" data-testid="beziehungen-verdeckt">
            Wen {name} mag und wen nicht, deckt das Scouting auf. Solange {name} nicht voll gescoutet ist, bleibt das hier verdeckt.
          </div>
        </Tafel>
      </Huelle>
    );
  }
  const leer = anzeige.familie.length === 0 && anzeige.freunde.length === 0 && anzeige.rivalen.length === 0 && anzeige.eingehend.length === 0;
  return (
    <Huelle eingebettet={eingebettet} geschichte={geschichte}>
      <Tafel titel="Beziehungen" klein={<span title={WIRKUNG_HOVER}>Freunde und Rivalen aus Vorgeschichte und Spielen</span>} testId="spielerprofil-beziehungen" koerperClass="spr-bz-koerper">
        {leer ? (
          <div className="spr-leer" data-testid="beziehungen-leer">
            Noch keine Beziehung. Sie entsteht nur aus Begegnungen in echter Nähe: Windschatten, Hilfe, Rempler, Heilung und Ausschalten. Alles beginnt bei null.
          </div>
        ) : (
          <>
          {anzeige.familie.length > 0 ? (
            <section className="spr-bz-familie" data-testid="beziehungen-familie">
              <h3>Familie</h3>
              <div className="spr-bz-familie-karten">{anzeige.familie.map((z) => <Karte key={z.spielerId} zeile={z} onOpenPlayer={onOpenPlayer} />)}</div>
            </section>
          ) : null}
          <div className="spr-bz-spalten">
            <section className="spr-bz-spalte is-freund" data-testid="beziehungen-freunde">
              <h3>Freunde</h3>
              {anzeige.freunde.length > 0 ? anzeige.freunde.map((z) => <Karte key={z.spielerId} zeile={z} onOpenPlayer={onOpenPlayer} />) : <div className="spr-leer">Noch kein Freund.</div>}
            </section>
            <section className="spr-bz-spalte is-rivale" data-testid="beziehungen-rivalen">
              <h3>Rivalen</h3>
              {anzeige.rivalen.length > 0 ? anzeige.rivalen.map((z) => <Karte key={z.spielerId} zeile={z} onOpenPlayer={onOpenPlayer} />) : <div className="spr-leer">Noch kein Rivale.</div>}
            </section>
          </div>
          </>
        )}
      </Tafel>
      <Tafel titel="Sicht der anderen" klein={anzeige.eingehend.length > 0 ? `${anzeige.eingehend.length} deutlich, aber nicht erwidert` : "deutlich, aber nicht erwidert"} testId="spielerprofil-beziehungen-eingehend">
        {anzeige.eingehend.length > 0 ? (
          anzeige.eingehend.map((z) => <Karte key={z.spielerId} zeile={z} onOpenPlayer={onOpenPlayer} eingehendFuer={name} />)
        ) : (
          <div className="spr-leer">Niemand sieht {name} bisher deutlich anders, als es erwidert wird.</div>
        )}
      </Tafel>
    </Huelle>
  );
}

export function TabBeziehungen({ name, anzeige, onOpenPlayer, geschichte }: { name: string; anzeige: BeziehungenAnzeige | null; onOpenPlayer?: (id: string) => void; geschichte?: string | null }) {
  return <BeziehungenTafeln name={name} anzeige={anzeige} onOpenPlayer={onOpenPlayer} geschichte={geschichte} />;
}
