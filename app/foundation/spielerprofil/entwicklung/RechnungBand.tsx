"use client";

/**
 * Band „Die Rechnung“ (Entwurf §5): warum der Spieler wächst. Eigener Baustein, damit es sich mit einer Zeile in `TabEntwicklung.tsx`
 * wieder entfernen lässt (Chris, 22.12.). Zahlen in Punkten im Attribut-Schnitt (12 Attributpunkte = 1 Punkt).
 */
import type { ReactNode } from "react";

import { LERNTEMPO_WORT, alterGrund, potenzialGrund } from "@/lib/training/wachstums-rechnung";
import { WACHSTUMS_FORMEL } from "@/lib/training/wachstums-formel";
import { Tipp, de, vz, type TippZeile } from "./bausteine";
import type { EntwicklungsModell } from "./entwicklung-modell";

function Block({ name, wert, wie, art, titel, zeilen, text }: { name: string; wert: ReactNode; wie: ReactNode; art?: string; titel: string; zeilen?: TippZeile[]; text?: string }) {
  return (
    <Tipp titel={titel} zeilen={zeilen} text={text} className={`ew-fb ${art ?? ""}`}>
      <span className="ew-gk">{name}</span>
      <span className="ew-fb__w">{wert}</span>
      <span className="ew-fb__wie">{wie}</span>
    </Tipp>
  );
}

const faktorText = (f: number) => `× ${de(f, 2)}`;

export function RechnungBand({ modell, name, luftSpanne }: { modell: EntwicklungsModell; name: string; /** Unsicheres Potenzial: Luft nur als Spanne (Stärke-Punkte), sonst `null`. */ luftSpanne?: string | null }) {
  const r = modell.rechnung;
  const alt = modell.alt;
  if (!modell.eigen) {
    return (
      <div className="ew-rech" data-testid="entwicklung-rechnung">
        <h2>
          Die Rechnung<small>nur bei eigenen Spielern</small>
        </h2>
        <div className="ew-hinweis">
          <span className="ew-gk">Fremder Spieler</span>
          <b>Training, Lerntempo und Potenzial eines fremden Spielers kennt nur sein Klub.</b>
        </div>
      </div>
    );
  }
  if (!r && !alt) {
    return (
      <div className="ew-rech" data-testid="entwicklung-rechnung">
        <h2>Die Rechnung</h2>
        <div className="ew-hinweis">
          <b>Für {name} gibt es gerade kein Trainingsziel, darum keine Prognose.</b>
        </div>
      </div>
    );
  }
  const von = modell.staerkeStart;
  const ende = modell.staerkeEnde;
  const ergebnis = von != null && ende != null ? ende - von : null;
  const bisher = von != null && modell.staerkeJetzt != null ? modell.staerkeJetzt - von : null;
  // „Stärke“ steht überall auf der Skala der Welt; die Rechnung selbst läuft im echten Attribut-Schnitt, damit sie aufgeht.
  // Liegen Start und Ende auf derselben ganzen Zahl, eine Nachkommastelle, sonst stünde „76 auf 76“ da.
  const stellen = von != null && ende != null && Math.round(modell.relativ(von)) === Math.round(modell.relativ(ende)) ? 1 : 0;
  const staerke = (roh: number | null) => (roh == null ? "–" : de(modell.relativ(roh), stellen));
  const erg = (
    <Tipp
      titel="Ergebnis der Saison"
      zeilen={[
        ["Stärke zum Saisonstart", staerke(von)],
        ["Stärke heute", staerke(modell.staerkeJetzt)],
        ["Stärke am Saisonende (Prognose)", staerke(ende)],
        ["Echter Attribut-Schnitt", `${de(von)} → ${de(ende)}`],
        ["davon bisher", vz(bisher)],
      ]}
      text="Gerechnet wird im Schnitt der zwölf Attribute. Die Stärke ist derselbe Schnitt auf der Skala der Welt."
      className={`ew-fb is-erg${ergebnis != null && ergebnis < -0.05 ? " is-minus-erg" : ""}`}
    >
      <span className="ew-gk">Diese Saison</span>
      <span className="ew-fb__w">
        {vz(ergebnis, 2)} <small>im Schnitt</small>
      </span>
      <span className="ew-fb__wie">
        Stärke {staerke(von)} auf {staerke(ende)}
      </span>
    </Tipp>
  );

  if (r) {
    const beiAlter = WACHSTUMS_FORMEL.alter.regel.map(([a, f]): TippZeile => [`bis ${a} Jahre`, faktorText(f)]);
    return (
      <div className="ew-rech" data-testid="entwicklung-rechnung">
        <h2>
          Die Rechnung<small>so entsteht die Veränderung</small>
        </h2>
        <div className="ew-formel">
          <span className="ew-kl">(</span>
          <Block name="Training" art="is-t" wert={de(r.training / 12, 2)} wie={modell.trainingGrund} titel="Training" text="Was das Training in dieser Saison bringt, vor Alter, Lerntempo und Potenzial." />
          <span className="ew-op">+</span>
          <Block
            name="Leistung"
            art="is-l"
            wert={de(r.leistung / 12, 2)}
            wie={`${r.einsaetze} ${r.einsaetze === 1 ? "Einsatz" : "Einsätze"} bisher${r.einsatzWert !== undefined ? (r.einsatzWert != null ? ` · Ø Wert ${r.einsatzWert}` : "") : r.rang ? ` · Rang ${r.rang.rang} von ${r.rang.von}` : ""}`}
            titel="Leistung"
            text={r.einsatzWert !== undefined ? "Jeder Einsatz zählt für sich: der Platz im Feld an diesem Tag. 100 ist die Mitte des Felds." : "Kommt aus den Einsätzen. Wer in seiner Marktwert-Klasse vorne steht, bekommt mehr."}
          />
          <span className="ew-op">+</span>
          <Block name="Grundentwicklung" art="is-g" wert={de(r.grund / 12, 2)} wie="wächst von allein mit" titel="Grundentwicklung" text="Die wächst jeder Spieler, auch ohne Einsatz." />
          <span className="ew-kl">)</span>
          <span className="ew-op">×</span>
          <Block name="Alter" art="is-f" wert={faktorText(r.alter)} wie={alterGrund(r.alterJahre, r.alter, r.verlaufWort)} titel="Alter (normaler Verlauf)" zeilen={beiAlter} text="Frühblüher und Spätzünder haben eine andere Kurve. Junge Spieler bis 25 bekommen obendrauf einen Nachwuchs-Schub, der hier schon drin ist." />
          <span className="ew-op">×</span>
          <Block
            name="Lerntempo"
            art="is-f"
            wert={faktorText(r.lerntempo)}
            wie={LERNTEMPO_WORT[r.lerntempoTyp]}
            titel="Lerntempo"
            zeilen={(Object.keys(WACHSTUMS_FORMEL.lerntempo) as Array<keyof typeof LERNTEMPO_WORT>).map((k): TippZeile => [LERNTEMPO_WORT[k], faktorText(WACHSTUMS_FORMEL.lerntempo[k])])}
          />
          <span className="ew-op">×</span>
          <Block
            name="Potenzial"
            art="is-f"
            wert={faktorText(r.potenzial)}
            wie={luftSpanne ? `Luft ${luftSpanne} · geschätzt` : potenzialGrund(r.staerke, r.potenzialWert, r.potenzialHeute)}
            titel="Potenzialbremse"
            text={`Ab ${WACHSTUMS_FORMEL.potenzialSpanne} Punkten Luft keine Bremse, je näher am Potenzial, desto weniger kommt an.${luftSpanne ? " Hier steht die Schätzung; wie viel wirklich in ihm steckt, ist noch offen." : ""}`}
          />
          {(r.ansehen ?? 1) > 1.0005 ? (
            <>
              <span className="ew-op">×</span>
              <Block name="Liga-Ansehen" art="is-f" wert={faktorText(r.ansehen!)} wie="bessere Ausbildung" titel="Liga-Ansehen" text="Unsere Ligen gelten mehr als früher, deshalb lernen unsere Kaderspieler etwas schneller." />
            </>
          ) : null}
          {r.abbau / 12 >= 0.005 ? (
            <>
              <span className="ew-op">−</span>
              <Block name="Abbau" art="is-ab" wert={de(r.abbau / 12, 2)} wie="Alter und allgemeiner Abbau" titel="Abbau" text="Geht nach den Faktoren vom Zuwachs ab." />
            </>
          ) : null}
          {Math.abs(r.grenze) / 12 >= 0.005 ? (
            <>
              <span className="ew-op">{r.grenze < 0 ? "−" : "+"}</span>
              <Block name="Grenze" art="is-ab" wert={de(Math.abs(r.grenze) / 12, 2)} wie="Tempo- und Obergrenze" titel="Tempo- und Obergrenze" text="Mehr geht in einer Saison bzw. über die Obergrenze eines Attributs nicht." />
            </>
          ) : null}
          {Math.abs(r.sonstiges) / 12 >= 0.005 ? (
            <>
              <span className="ew-op">{r.sonstiges < 0 ? "−" : "+"}</span>
              <Block name="Sonstiges" art="is-ab" wert={de(Math.abs(r.sonstiges) / 12, 2)} wie="Ereignisse u. Ä." titel="Sonstiges" />
            </>
          ) : null}
          <span className="ew-op">=</span>
          {erg}
        </div>
      </div>
    );
  }

  return (
    <div className="ew-rech" data-testid="entwicklung-rechnung">
      <h2>
        Die Rechnung<small>alte Wachstumsregel</small>
      </h2>
      <div className="ew-formel">
        <Block name="Training" art="is-t" wert={de(alt!.training / 12, 2)} wie={modell.trainingGrund} titel="Training" text="Gebucht und Prognose. Alter und Potenzial sind in diesem Spielstand schon in der Menge enthalten." />
        <span className="ew-op">+</span>
        <Block name="Leistung" art="is-l" wert={de(alt!.leistung / 12, 2)} wie={`${modell.einsaetze} ${modell.einsaetze === 1 ? "Einsatz" : "Einsätze"} bisher`} titel="Leistung" text="Kommt aus den Einsätzen." />
        <span className="ew-op">−</span>
        <Block name="Abbau" art="is-g" wert={de(alt!.abbau / 12, 2)} wie="Alter und allgemeiner Abbau" titel="Abbau" />
        <span className="ew-op">=</span>
        {erg}
        <div className="ew-ab is-text">Die neue Rechnung mit Alter, Lerntempo und Potenzial gilt erst in neuen Spielen.</div>
      </div>
    </div>
  );
}
