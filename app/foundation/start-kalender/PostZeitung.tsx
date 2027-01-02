"use client";

/** „Post und Zeitung“ unter dem nächsten Spiel (Chris 02.01.): die neuesten Briefe und die Titelmeldungen, je ein Klick weiter. */
import { useEffect, useState } from "react";

import { Bild } from "@/app/foundation/start-kalender/teile";
import type { GameInboxItem } from "@/lib/data/olyDataTypes";
import type { Ausgabe } from "@/lib/zeitung/typen";
import { klartext } from "@/lib/zeitung/sprache";

const BRIEFE = 4;
const MELDUNGEN = 4;

export default function PostZeitung(props: {
  briefe: GameInboxItem[];
  ungelesen: ReadonlySet<string>;
  saveId: string;
  /** Wechselt mit dem Spieltag: dann wird die neue Ausgabe geholt. */
  stand: string;
  onBrief: (item: GameInboxItem) => void;
  onPostfach: () => void;
  onZeitung: () => void;
}) {
  const [ausgabe, setAusgabe] = useState<Ausgabe | null>(null);
  const { saveId, stand } = props;
  useEffect(() => {
    if (!saveId) return undefined;
    let abgebrochen = false;
    fetch(`/api/zeitung?${new URLSearchParams({ saveId })}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((antwort: { ok?: boolean; ausgabe?: Ausgabe }) => {
        if (!abgebrochen && antwort.ok && antwort.ausgabe) setAusgabe(antwort.ausgabe);
      })
      .catch(() => undefined);
    return () => {
      abgebrochen = true;
    };
  }, [saveId, stand]);

  // Aufmacher zuerst (Platz A), die Tabelle steht schon rechts.
  const meldungen = [...(ausgabe?.meldungen ?? [])]
    .filter((m) => klartext(m.titel).trim())
    .sort((a, b) => a.platz.localeCompare(b.platz))
    .slice(0, MELDUNGEN);
  const briefe = props.briefe.slice(0, BRIEFE);

  return (
    <section className="skal-tafel skal-post" data-testid="start-post" aria-label="Post und Zeitung">
      <header>
        <h2>Post</h2>
        <button type="button" className="skal-mehr" onClick={props.onPostfach}>
          Postfach ›
        </button>
      </header>
      <ul className="skal-briefe">
        {briefe.map((b) => (
          <li key={b.itemId}>
            <button type="button" className={props.ungelesen.has(b.itemId) ? "is-neu" : ""} title={b.description} onClick={() => props.onBrief(b)} data-testid="start-brief">
              <i aria-hidden="true">✉</i>
              <span>{b.title}</span>
            </button>
          </li>
        ))}
        {briefe.length === 0 ? <li className="skal-still">Keine weitere Post.</li> : null}
      </ul>
      <header>
        <h2>Zeitung</h2>
        <button type="button" className="skal-mehr" onClick={props.onZeitung}>
          Arenabote ›
        </button>
      </header>
      <ul className="skal-meldungen">
        {meldungen.map((m) => (
          <li key={m.z}>
            <button type="button" onClick={props.onZeitung} data-testid="start-meldung">
              <Bild src={m.bild?.src ?? null} kuerzel={m.bild?.initialen ?? m.rubrik.slice(0, 1)} className="skal-zbild" />
              <span>
                <small>{m.rubrik}</small>
                <b>{klartext(m.titel)}</b>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
