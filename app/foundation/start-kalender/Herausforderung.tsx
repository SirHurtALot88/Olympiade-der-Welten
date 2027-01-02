"use client";

/**
 * „Da braut sich was zusammen“ (02.01.; Skizze 3 der Herausforderungen). Zeigt nur, was `herausforderungKarte` rechnet;
 * Nichtstun ist normal, ein zweiter Klick nimmt die Antwort zurück.
 */
import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import { Bild } from "@/app/foundation/start-kalender/teile";
import type { HerausforderungKarte as Karte } from "@/lib/herausforderung/anzeige";

import "./herausforderung.css";

const zahl = (n: number) => (n > 0 ? `+${String(n).replace(".", ",")}` : n < 0 ? `−${String(Math.abs(n)).replace(".", ",")}` : "±0");

function FansIkon() {
  return (
    <svg viewBox="0 0 24 24" aria-label="Fans" role="img" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="9" cy="8" r="3.5" />
      <path d="M3 20c0-4 2.5-6 6-6s6 2 6 6M16 5a3.5 3.5 0 0 1 0 6M18 14c2 .7 3 2.6 3 6" />
    </svg>
  );
}

function MoralIkon() {
  return (
    <svg viewBox="0 0 24 24" aria-label="Moral" role="img" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M8 14c1 1.4 2.4 2 4 2s3-.6 4-2M9 9.5h.01M15 9.5h.01" />
    </svg>
  );
}

export default function Herausforderung({
  k,
  spieltag,
  bild,
  gesperrt,
  onAntwort,
  onSpieler,
}: {
  k: Karte;
  spieltag: number | null;
  bild: (playerId: string) => { src: string | null; kuerzel: string };
  gesperrt: boolean;
  onAntwort: (antwort: "staerken" | "bremsen" | null) => void;
  onSpieler: (playerId: string) => void;
}) {
  const zu = gesperrt || !k.offen;
  const seite = (s: Karte["forderer"], david: boolean) => (
    <button type="button" className={`hf-seite${s.eigen ? " is-eigen" : " is-fremd"}${david ? " is-david" : ""}`} onClick={() => onSpieler(s.playerId)}>
      <Bild {...bild(s.playerId)} className="hf-bild" />
      <b>{s.name}</b>
    </button>
  );
  const gebremst = k.antwort === "bremsen" || k.abgewinkt;
  return (
    <section className={`skal-tafel hf${k.david ? " is-david" : ""}`} data-testid="start-herausforderung" aria-label="Herausforderung">
      <header>
        <h2>Da braut sich was zusammen</h2>
        <small>
          {spieltag != null ? `Spieltag ${spieltag} ` : ""}gegen {k.gegnerName}
        </small>
      </header>
      <div className="hf-kopf">
        <span>
          <DisziplinIkon disciplineId={k.disciplineId} label={k.disziplin} size="1.5em" rand="0.4em" />
          {k.disziplin}
        </span>
        <em data-bc-tip={k.erklaerung}>
          {k.david ? "↑ " : ""}
          {k.schild}
        </em>
      </div>
      <p className="hf-grund" data-bc-tip={k.erklaerung} tabIndex={0} data-testid="herausforderung-grund">
        {k.grund}
      </p>
      <div className="hf-duell">
        {seite(k.forderer, k.david)}
        <blockquote>„{k.spruch}“</blockquote>
        {seite(k.gefordert, false)}
      </div>
      {gebremst ? (
        <p className="hf-still" data-testid="herausforderung-gebremst">
          {k.antwort === "bremsen" ? (
            <>
              Du hast gebremst. Es fällt aus. <MoralIkon /> {zahl(k.bremsenMoral)}
            </>
          ) : (
            "Die anderen haben abgewinkt. Es fällt aus."
          )}
        </p>
      ) : (
        <div className="hf-kaesten">
          {k.kaesten.map((box) => (
            <div key={box.titel} className={`is-${box.ton}`}>
              <span>{box.titel}</span>
              <b>
                <FansIkon />
                {zahl(box.folge.fans)}
                <MoralIkon />
                {zahl(box.folge.moral)}
              </b>
            </div>
          ))}
        </div>
      )}
      <div className="hf-knoepfe">
        <button
          type="button"
          className="skal-knopf"
          aria-pressed={k.antwort === "staerken"}
          disabled={zu || k.abgewinkt}
          data-testid="herausforderung-staerken"
          data-bc-tip={k.staerkenHinweis}
          onClick={() => onAntwort(k.antwort === "staerken" ? null : "staerken")}
        >
          Rücken stärken
        </button>
        <button
          type="button"
          className="skal-knopf"
          aria-pressed={k.antwort === "bremsen"}
          disabled={zu || k.abgewinkt}
          data-testid="herausforderung-bremsen"
          data-bc-tip={k.bremsenHinweis}
          onClick={() => onAntwort(k.antwort === "bremsen" ? null : "bremsen")}
        >
          Bremsen
        </button>
      </div>
    </section>
  );
}
