import type { ZweiJaAnzeige } from "@/lib/wechsel/zwei-ja-spielstand";

import "./zwei-ja.css";

type Seite = ZweiJaAnzeige["spieler"];

const ANTWORT = { ja: { wort: "Ja", klasse: "g" }, knapp: { wort: "Knapp", klasse: "a" }, nein: { wort: "Nein", klasse: "w" } } as const;

function Zeile({ titel, seite, ja }: { titel: string; seite: Seite; ja: boolean }) {
  // „Knapp“ ist schon entschieden: ja heisst, er geht mit, nein heisst, er laesst es.
  const stand = seite.antwort === "knapp" ? ANTWORT.knapp : ja ? ANTWORT.ja : ANTWORT.nein;
  return (
    <div className="zwei-ja-seite">
      <div className="zwei-ja-kopf">
        <span>{titel}</span>
        <b className={stand.klasse}>{stand.wort}</b>
      </div>
      <ul>
        {seite.gruende.map((g) => (
          <li key={g.satz} className={g.dafuer ? "g" : "w"}>
            <i aria-label={g.dafuer ? "dafür" : "dagegen"}>{"▮".repeat(g.staerke)}</i>
            {g.satz}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** ZWEI JA (28.12.): was Spieler und Klub zu diesem Wechsel sagen, mit den zwei bis drei stärksten Gründen. */
export function ZweiJaKasten({ zweiJa, klub = true }: { zweiJa: ZweiJaAnzeige; klub?: boolean }) {
  return (
    <section className="zwei-ja" data-testid="tisch-zwei-ja">
      <Zeile titel="Was er denkt" seite={zweiJa.spieler} ja={zweiJa.spielerJa} />
      {klub && zweiJa.klub.gruende.length > 0 ? <Zeile titel="Was euer Klub denkt" seite={zweiJa.klub} ja={zweiJa.klubJa} /> : null}
    </section>
  );
}
