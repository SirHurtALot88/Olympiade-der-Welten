"use client";

/**
 * Office, Reiter „Vorstand und Ziele" (Mockup public/mockups/office-vorstand-21-11.html, Ansicht „vorstand").
 * Drei Spalten: Vertrauen (Bogen, Stufen, Raenge), Vorstandsziele (Widerspruchspruefung, Zielkarten,
 * Vertragslaufzeiten, Lieblingsspieler), Freigabe und Budgets (Quote, Kassenbalken, Toepfe, Sonderwege, Knopf zum Gespraech).
 * Alle Zahlen kommen aus `buildOfficeModell`; nichts wird hier neu gerechnet.
 */

import type { CSSProperties } from "react";

import { BcIcon, BcPanel } from "@/components/foundation/broadcast";
import { SkalaSchild } from "@/components/foundation/broadcast/WertKaestchen";
import { RangKaestchen } from "@/app/foundation/spielerprofil/stufen-anzeige";
import { CHARAKTER_TEXT } from "@/lib/finance/vorstand-gespraech";
import { GESPRAECHE_JE_SAISON } from "@/lib/finance/vorstand-gespraech-zustand";
import type { OfficeModell, OfficeZiel } from "@/lib/finance/office-modell";
import { stufeFuerVertrauen, ALLES_PUFFER_ANTEIL, vorstandBereichText, vorstandStufenBereiche } from "@/lib/finance/vorstand-budgetfreigabe";
import type { VorstandBitteArt } from "@/lib/data/olyDataTypes";
import { C, prozent, vz, vzKlasse, zahl } from "./office-format";
import { bisEinschlText } from "@/lib/contracts/vertragsende";

const STATUS_TEXT: Record<OfficeZiel["status"], string> = {
  completed: "Erfüllt",
  failed: "Verfehlt",
  at_risk: "Gefährdet",
  open: "Auf Kurs",
};
const BEREICH_TEXT: Record<OfficeZiel["bereich"], string> = { sport: "Sport", finanzen: "Finanzen", kader: "Kader", kabine: "Kabine" };

/** So prüft der Vorstand seine Ziele (früher vier offene Kästchen, 18.12. als Hover an der Widerspruchs-Prüfung). */
const VERGABE_SCHRITTE =
  "1 Erwartung: aus der Kaderstärke (beste 6), nie aus den Einsatzplätzen. 2 Ein Rang-Ziel: nur eines ist verbindlich, weitere Rang-Ziele sind Zusatzziele. 3 Paarprüfung: verlangt eines, was ein anderes verbietet, fliegt es raus. 4 Laufzeit: jedes Ziel sagt, bis wann es gilt und wann abgerechnet wird.";

/** Welche Ausgabe gegen welchen Topf zählt (früher eine offene Liste im rechten Block, 18.12. als Hover). */
const topfZuordnung = (erloesFrei: number) =>
  `Ablöse, Gebäude (Bau, Ausbau): Transfertopf. Neues Gehalt, Gehaltserhöhung: Gehaltstopf. Prämien: Gehaltstopf. Verkaufserlös: zu ${Math.round(erloesFrei * 100)} % frei. Gehalt eines verkauften Spielers: zu 100 % zurück.`;

/** Halbkreis 0 bis 10 mit den fünf Stufen als Segmente und einer Nadel. */
function Bogen({ wert }: { wert: number | null }) {
  const cx = 150;
  const cy = 140;
  const r = 118;
  const pt = (v: number, rr = r) => {
    const w = Math.PI + (Math.max(0, Math.min(10, v)) / 10) * Math.PI;
    return [cx + rr * Math.cos(w), cy + rr * Math.sin(w)] as const;
  };
  const bogen = (a: number, b: number) => {
    const [x1, y1] = pt(a);
    const [x2, y2] = pt(b);
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  };
  const segmente: Array<[number, number, string]> = [
    // Farbkonzept (Skala Fest): die fünf Stufenfarben, Blau ist das Beste. Die Grenzen sind die der Vorstandsstufen.
    [0, 1.5, "var(--stufe-rot)"],
    [1.5, 3, "var(--stufe-orange)"],
    [3, 5, "var(--stufe-gelb)"],
    [5, 7.5, "var(--stufe-gruen)"],
    [7.5, 10, "var(--stufe-blau)"],
  ];
  const [nx, ny] = pt(wert ?? 0, r - 18);
  const [ax, ay] = pt(wert ?? 0, r + 10);
  return (
    <svg className="off-bogen" viewBox="0 0 300 168" role="img" aria-label={`Vertrauen ${wert == null ? "—" : zahl(wert, 1)} von 10`}>
      {segmente.map(([a, b, f]) => (
        <path key={a} d={bogen(a + 0.06, b - 0.06)} stroke={f} strokeWidth="14" fill="none" opacity={wert != null && wert >= a ? 1 : 0.38} />
      ))}
      {[0, 1.5, 3, 5, 7.5, 10].map((v) => {
        const [tx, ty] = pt(v, r + 24);
        return (
          <text key={v} x={tx} y={ty} textAnchor="middle" dominantBaseline="middle" className="off-bogen__t">
            {String(v).replace(".", ",")}
          </text>
        );
      })}
      {wert != null ? <line x1={nx} y1={ny} x2={ax} y2={ay} stroke="var(--bc-creme)" strokeWidth="4" strokeLinecap="round" /> : null}
    </svg>
  );
}

function Zielkarte({ z, m }: { z: OfficeZiel; m: OfficeModell }) {
  const farbe =
    z.anzeigeStatus === "completed" ? "var(--bc-gut)" : z.anzeigeStatus === "failed" ? "var(--bc-warn)" : z.anzeigeStatus === "at_risk" ? "var(--bc-acht)" : "var(--bc-gut)";
  const liebling = z.id === "board-lieblingsspieler" ? m.liebling : null;
  const laufzeit = z.id === "board-vertragslaufzeiten" ? m.vertraege : null;
  return (
    <article className="off-ziel" style={{ "--pc": farbe } as CSSProperties} data-testid={`office-ziel-${z.id}`}>
      <div className="off-ziel__kopf">
        <span className="off-ziel__bereich">
          {BEREICH_TEXT[z.bereich]}
          {z.id === "board-lieblingsspieler" ? " · Lieblingsspieler" : z.id === "board-vertragslaufzeiten" ? " · Laufzeit-Quote" : ""}
        </span>
        <span className="off-marken">
          {z.neu ? <i className="is-neu">NEU</i> : null}
          <i className={z.mehrjaehrig ? "is-lang" : ""}>{z.laufzeitText}</i>
          <i className={`is-st-${z.anzeigeStatus}`} title={z.kursGrund}>{STATUS_TEXT[z.anzeigeStatus]}</i>
        </span>
      </div>
      <h3 className="off-ziel__titel">{z.label}</h3>
      {z.detail ? <p className="off-ziel__text" tabIndex={0} data-bc-tip={z.detail}>{z.detail}</p> : null}
      {laufzeit ? (
        <div className="off-balken" aria-label="Verträge nach Endsaison">
          {laufzeit.balken.map((b) => (
            <div key={b.saison} className="off-balken__s">
              <b className="bc-t">{b.n}</b>
              <i className={b.ueber ? "is-ueber" : ""} style={{ height: `${Math.max(6, (b.n / Math.max(1, laufzeit.kader)) * 100)}%` }} />
              <small>Ende S{b.saison}</small>
            </div>
          ))}
          <div className="off-balken__g">
            <strong className="bc-t">{laufzeit.grenze}</strong>
            <small>höchstens</small>
          </div>
        </div>
      ) : liebling ? (
        <div className="off-liebling">
          {liebling.portrait ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={liebling.portrait} alt={liebling.name} />
          ) : (
            <span className="off-liebling__ohne" aria-hidden="true" />
          )}
          <div>
            <b className="off-liebling__name">{liebling.name}</b>
            <small>
              {liebling.className ?? ""}
              {liebling.vertragBisSaison != null ? ` · Vertrag ${bisEinschlText(liebling.vertragBisSaison)}` : ""}
              {` · ${liebling.quelle === "vorsaison" ? "Bester der Vorsaison" : liebling.quelle === "marktwert" ? "Teuerster im Kader (Saisonstart)" : "Bester dieser Saison"}, PP ${zahl(liebling.pp, 1)}`}
            </small>
          </div>
          <div className="off-liebling__z">
            <strong className="bc-t">{z.ist}</strong>
            <small>{liebling.freigegeben ? "Verkauf freigegeben" : "Stand"}</small>
          </div>
        </div>
      ) : (
        <div className="off-ziel__ist">
          <span>
            Soll <b className="bc-t">{z.soll}</b>
          </span>
          <strong className="bc-t">{z.ist}</strong>
        </div>
      )}
      <div className="off-ziel__folge">
        <span>Erfüllt</span>
        <i className="is-plus">{vz(z.plus)} Vertrauen</i>
        {z.rewardCash > 0 ? <i className="is-plus">+{zahl(z.rewardCash, 1)} C Prämie</i> : null}
        <span>Verfehlt</span>
        <i className="is-minus">{vz(-z.minus)} Vertrauen</i>
        <small>kein Geldabzug</small>
        {z.hinweis ? (
          <span className="off-hinweis bc-tip-oben bc-tip-links" tabIndex={0} data-bc-tip={`Hinweis des Vorstands: ${z.hinweis}`}>
            <BcIcon name="info" /> Hinweis
          </span>
        ) : null}
      </div>
    </article>
  );
}

export function OfficeVorstandTab({
  m,
  onFrage,
  onSprechen,
  onFordertAnnehmen,
  fordert,
  kannSchreiben,
}: {
  m: OfficeModell;
  onFrage: (bitte: VorstandBitteArt) => void;
  onSprechen: () => void;
  onFordertAnnehmen?: () => void;
  fordert: boolean;
  kannSchreiben: boolean;
}) {
  const s = m.stand;
  const cs = CHARAKTER_TEXT[m.charakter];
  const frei = Math.max(0, s.investition.frei);
  const kasse = Math.max(m.kasse, 0.01);
  const gehaltPuffer = s.herleitung.gehaltspuffer;
  const ruecklage = s.herleitung.ruecklageZiel;
  const vorbehalt = Math.max(0, kasse - frei - gehaltPuffer - ruecklage);
  const teile: Array<[number, string, string]> = [
    [frei, "frei", "Transfer- und Investitionstopf, frei"],
    [vorbehalt, "vorb", "Vorbehalt des Vorstands"],
    [gehaltPuffer, "puf", "Gehaltspuffer, 7 Spieltage"],
    [ruecklage, "rue", "Notrücklage"],
  ];
  const teileSumme = Math.max(0.01, teile.reduce((a, t) => a + t[0], 0));
  const sichtbar = m.ziele;
  const aufKurs = sichtbar.filter((z) => z.anzeigeStatus === "completed" || z.anzeigeStatus === "open").length;
  const bereiche = vorstandStufenBereiche(m.stufenTabelle);
  const naechsteStufe = m.vertrauen != null ? stufeFuerVertrauen(Math.max(1, Math.min(10, m.vertrauen + m.hochrechnung.vertrauen)), m.stufenTabelle) : null;
  const paare = new Set<string>();
  for (let i = 0; i < sichtbar.length; i += 1) {
    for (let j = i + 1; j < sichtbar.length; j += 1) {
      const a = BEREICH_TEXT[sichtbar[i]!.bereich];
      const b = BEREICH_TEXT[sichtbar[j]!.bereich];
      if (a !== b) paare.add([a, b].sort().join(" ↔ "));
    }
  }
  return (
    <div className="off-gr off-gr--vorstand" data-testid="office-vorstand">
      {/* ---------------------------------------------------------------- Vertrauen */}
      <BcPanel titel="Vertrauen des Vorstands" aktionen={<><span className="off-tag">0 bis 10</span><SkalaSchild skala="fest" /></>} className="off-pan" bodyClassName="off-pan__k">
        <div className="off-gegenueber">
          <div>
            <h3>{cs.name}</h3>
            <small>
              Sparneigung {zahl(m.sparneigung, 1)} · {cs.satz}
            </small>
          </div>
        </div>
        <div className="off-bogenbox">
          <Bogen wert={m.vertrauen} />
          <div className="off-bogenbox__z">
            <strong className="bc-t">{m.vertrauen == null ? "—" : zahl(m.vertrauen, 1)}</strong>
            <span>/ 10</span>
          </div>
        </div>
        <div className="off-gk">Was das Vertrauen freigibt</div>
        <table className="off-stufen">
          <thead>
            <tr>
              <th>Vertrauen</th>
              <th>Ablösen, Gebäude</th>
              <th>Gehälter</th>
            </tr>
          </thead>
          <tbody>
            {m.stufen.map((st, i) => {
              const gehalt = Math.max(0.75, st.anteil);
              const bis = bereiche[i] ? vorstandBereichText(bereiche[i]!, " bis unter ") : "";
              return (
                <tr key={st.anteil} className={st.aktiv ? "is-aktiv" : ""}>
                  <td className="bc-t">{bis}</td>
                  <td className="bc-t">{prozent(st.anteil)}</td>
                  <td className="bc-t">{prozent(gehalt)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="off-gk">In der Liga</div>
        <ul className="off-liste off-liste--rang">
          {m.raenge.vertrauen ? (
            <li>
              <span className="off-liste__t">Vertrauen des Vorstands <small>höchstes = 1.</small></span>
              <b className="bc-t off-rang"><RangKaestchen rang={m.raenge.vertrauen.rang} von={m.raenge.vertrauen.von} text={`${m.raenge.vertrauen.rang}.`} feldName="der Liga" /> <small>von {m.raenge.vertrauen.von}</small></b>
            </li>
          ) : null}
          {m.raenge.gehaltskosten ? (
            <li>
              <span className="off-liste__t">Gehaltskosten <small>günstigstes = 1.</small></span>
              <b className="bc-t off-rang"><RangKaestchen rang={m.raenge.gehaltskosten.rang} von={m.raenge.gehaltskosten.von} text={`${m.raenge.gehaltskosten.rang}.`} feldName="der Liga" /> <small>von {m.raenge.gehaltskosten.von}</small></b>
            </li>
          ) : null}
          {m.raenge.kasse ? (
            <li>
              <span className="off-liste__t">Kasse <small>höchste = 1.</small></span>
              <b className="bc-t off-rang"><RangKaestchen rang={m.raenge.kasse.rang} von={m.raenge.kasse.von} text={`${m.raenge.kasse.rang}.`} feldName="der Liga" /> <small>von {m.raenge.kasse.von}</small></b>
            </li>
          ) : null}
        </ul>
      </BcPanel>

      {/* ---------------------------------------------------------------- Ziele */}
      <BcPanel
        titel="Vorstandsziele"
        kopfInhalt={<small className="off-sub">Saison {m.saisonNummer} · {sichtbar.length} Ziele, als Satz geprüft</small>}
        aktionen={<span className="off-tag is-gold">{aufKurs} von {sichtbar.length} auf Kurs</span>}
        className="off-pan"
        bodyClassName="off-pan__k"
      >
        <div className={`off-pruefung${m.widerspruch.ok ? "" : " is-konflikt"}`} data-testid="office-widerspruch" data-bc-tip={`${VERGABE_SCHRITTE}${paare.size > 0 ? ` Geprüfte Bereichspaare: ${[...paare].join(", ")}.` : ""}`}>
          <BcIcon name={m.widerspruch.ok ? "check" : "info"} />
          <div>
            <b>{m.widerspruch.ok ? "Widerspruchs-Prüfung bestanden." : "Widerspruch gefunden."}</b>{" "}
            {m.widerspruch.ok
              ? `Kein Ziel verlangt, was ein anderes verbietet (${m.widerspruch.paare} Paare geprüft).`
              : m.widerspruch.konflikte.map((k) => k.weil).join(" ")}
          </div>
        </div>
        <div className="off-zielraster">
          {sichtbar.slice(0, 6).map((z) => (
            <Zielkarte key={z.id} z={z} m={m} />
          ))}
          <div className="off-abrechnung">
            <div>
              <small>Abrechnung am Saisonende</small>
              <strong className={`bc-t ${vzKlasse(m.hochrechnung.vertrauen)}`}>{vz(m.hochrechnung.vertrauen)}</strong>
              <span>Vertrauen, Stand heute hochgerechnet</span>
            </div>
            <div>
              <small>Zielprämien</small>
              <strong className="bc-t">{C(m.hochrechnung.zielGeld, 1)}</strong>
              <span>Geld nur bei erfüllten Zielen, nie ein Abzug</span>
            </div>
            <div>
              <small>Freigabe nächste Saison</small>
              <strong className="bc-t">{naechsteStufe ? prozent(naechsteStufe.anteil) : "—"}</strong>
              <span>wenn es so bleibt</span>
            </div>
          </div>
        </div>
        {sichtbar.length > 6 ? (
          <ul className="off-liste">
            {sichtbar.slice(6).map((z) => (
              <li key={z.id}>
                <span className="off-liste__s" title={z.kursGrund}>{STATUS_TEXT[z.anzeigeStatus]}</span>
                <span className="off-liste__t">{z.label}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {m.verworfen.length > 0 ? (
          <div className="off-verworfen" data-testid="office-verworfen">
            <BcIcon name="info" />
            <div>
              {m.verworfen.map((v) => (
                <p key={v.ersetztDurch}>
                  <b>Bei der Vergabe verworfen:</b> <s>{v.label}</s> — {v.weil} Ersetzt durch „{v.ersetztDurch}“.
                </p>
              ))}
            </div>
          </div>
        ) : null}
      </BcPanel>

      {/* ---------------------------------------------------------------- Budgets */}
      <BcPanel titel="Freigabe und Budgets" className="off-pan" bodyClassName="off-pan__k">
        <div className="off-quote">
          <strong className="bc-t">{prozent(s.wirksamerAnteil)}</strong>
          <p tabIndex={0} data-bc-tip="Das Geld bleibt auf dem Konto; nur dieser Anteil darf für Ablösen, Gebäude und Gehälter ausgegeben werden. Die Sperre ist hart, für Mensch und KI gleich.">
            <b>Der Vorstand nimmt nichts weg.</b> Nur dieser Anteil der Kasse darf ausgegeben werden.
          </p>
        </div>
        <div className="off-gk">Kasse {C(m.kasse, 1)} · wie sie aufgeteilt ist</div>
        <div className="off-kasse">
          {teile.map(([v, k]) => (
            <i key={k} className={`is-${k}`} style={{ flexGrow: v / teileSumme, flexBasis: 0 }} />
          ))}
        </div>
        <ul className="off-kassenleg">
          {teile.map(([v, k, t]) => (
            <li key={k}>
              <i className={`is-${k}`} />
              <span>{t}</span>
              <b className="bc-t">{C(v, 1)}</b>
            </li>
          ))}
        </ul>
        <div className="off-toepfe">
          <div>
            <small>Transfer- und Investitionstopf</small>
            <strong className="bc-t">{C(s.investition.frei, 1)}</strong>
            <span>Ablösen, Gebäude · Verkaufserlöse zu {Math.round((s.erloesFrei ?? 1) * 100)} % frei</span>
          </div>
          <div>
            <small>Gehaltstopf, frei</small>
            <strong className="bc-t">{C(s.gehalt.frei, 1)}</strong>
            <span>je Saison · {C(s.gehalt.frei / Math.max(1, m.spieltageGesamt), 2)} je Spieltag · Quote {prozent(s.gehalt.quote)}, nie unter 75 %</span>
          </div>
        </div>
        <div className="off-gk">Sonderwege <small>im Transferfenster, ab Saison 2</small></div>
        <div className="off-weg">
          <div>
            <b>Notrücklage anzapfen</b>
            <small data-bc-tip={s.ruecklageAnzapfen.bereitsAngezapft > 0.004 ? undefined : "Kostet 0,25 Vertrauen je Viertel, wirksam bei der nächsten Festlegung."}>
              {s.ruecklageAnzapfen.bereitsAngezapft > 0.004
                ? `${C(s.ruecklageAnzapfen.bereitsAngezapft, 1)} angezapft, Vertrauen −${zahl(s.ruecklageAnzapfen.vertrauenskosten)}.`
                : `Bis ${C(s.herleitung.ruecklageZiel * 0.5, 1)} (die Hälfte des Ziels), kostet Vertrauen.`}
            </small>
          </div>
          <button type="button" className="off-btn" onClick={() => onFrage("anzapf")} disabled={!kannSchreiben || !s.gedeckelt}>
            Fragen
          </button>
        </div>
        <div className="off-weg">
          <div>
            <b>Alles auf eine Karte</b>
            <small data-bc-tip={s.alleAufEineKarte.aktiv ? undefined : `100 % in beiden Töpfen, Rücklage frei, ${Math.round(ALLES_PUFFER_ANTEIL * 100)} % Puffer. Ziel zwei Plätze besser: erreicht +0,75, verfehlt −1,0 Vertrauen.`}>
              {s.alleAufEineKarte.aktiv
                ? `Aktiv: Ziel Platz ${s.alleAufEineKarte.zustand?.zielRang} oder besser.`
                : "Alles freigeben, Ziel zwei Plätze besser."}
            </small>
          </div>
          {s.alleAufEineKarte.aktiv ? (
            <span className="off-tag is-gold">AKTIV</span>
          ) : fordert ? (
            <button type="button" className="off-btn is-ja" onClick={onFordertAnnehmen} disabled={!kannSchreiben}>
              Annehmen
            </button>
          ) : (
            <button type="button" className="off-btn" onClick={() => onFrage("alles")} disabled={!kannSchreiben || !s.gedeckelt}>
              Fragen
            </button>
          )}
        </div>
        <div className="off-gk off-gk--tip bc-tip-oben" tabIndex={0} data-bc-tip={topfZuordnung(s.erloesFrei ?? 1)}>
          Was gegen welchen Topf zählt <BcIcon name="info" />
        </div>
        <button type="button" className="off-haupt" onClick={onSprechen} disabled={!kannSchreiben || !s.gedeckelt} data-testid="office-zum-gespraech">
          <BcIcon name="liste" /> Mit dem Vorstand sprechen
        </button>
        <p className="off-fuss">
          Gespräche diese Saison <b className="bc-t">{m.gespraech.genutzt} von {GESPRAECHE_JE_SAISON}</b>
          {s.gedeckelt ? " · das zweite geht auch in der Saison" : " · in Saison 1 ist alles freigegeben"}
        </p>
      </BcPanel>
    </div>
  );
}
