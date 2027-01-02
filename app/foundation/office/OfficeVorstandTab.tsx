"use client";

/**
 * Office, Ansicht „Vorstand“ (Mockup public/mockups/office-neu-22-12/office.html?kachel=vorstand).
 * Drei Spalten: Vertrauen (Bogen, Abstand zur nächsten Stufe, was freigegeben wird, was es bewegt, Ränge), Vorstandsziele als
 * Liste (Ziel, was noch fehlt, Stand, Wirkung aufs Vertrauen) mit der Abrechnung am Saisonende, Freigabe und Budgets.
 * Alle Zahlen kommen aus `buildOfficeModell`; hier wird nur angeordnet.
 */

import type { CSSProperties, ReactNode } from "react";

import { BcIcon } from "@/components/foundation/broadcast";
import { RangKaestchen } from "@/app/foundation/spielerprofil/stufen-anzeige";
import { lieblingVertragSatz } from "@/lib/board/liebling-ziel";
import { bisEinschlText } from "@/lib/contracts/vertragsende";
import { TRANSFER_BILANZ_SAISON_MAX } from "@/lib/board/transfer-bilanz-ziel";
import { LIEBLING_VERKAUF_VERTRAUEN, LIEBLING_VERLAENGERUNG_VERTRAUEN, VERTRAUEN_ZUSAGE_KOSTEN } from "@/lib/board/vorstand-ziele-erweitert";
import type { VorstandBitteArt } from "@/lib/data/olyDataTypes";
import type { GehaltsWunsch } from "@/lib/finance/liga-geld";
import type { OfficeModell, OfficeZiel } from "@/lib/finance/office-modell";
import { CHARAKTER_TEXT } from "@/lib/finance/vorstand-gespraech";
import { GESPRAECHE_JE_SAISON } from "@/lib/finance/vorstand-gespraech-zustand";
import { ALLES_PUFFER_ANTEIL, ANZAPFEN_VERTRAUEN_JE_VIERTEL, stufeFuerVertrauen, vorstandBereichText, vorstandStufenBereiche } from "@/lib/finance/vorstand-budgetfreigabe";
import { pronomen } from "@/lib/text/pronomen";
import { SpielerBildLink } from "@/app/foundation/shared/ProfilBild";
import { C, prozent, vz, vzKlasse, zahl } from "./office-format";

import "./office-vorstand.css";

const LAGE_TEXT: Record<OfficeZiel["anzeigeStatus"], string> = { completed: "Erfüllt", failed: "Verfehlt", at_risk: "Gefährdet", open: "Auf Kurs" };
const BEREICH_TEXT: Record<OfficeZiel["bereich"], string> = { sport: "Sport", finanzen: "Finanzen", kader: "Kader", kabine: "Kabine" };
/** Die Stufenfarben von oben (beste Stufe) nach unten. */
const STUFEN_FARBEN = ["var(--stufe-blau)", "var(--stufe-gruen)", "var(--stufe-gelb)", "var(--stufe-orange)", "var(--stufe-rot)"];

/** So prüft der Vorstand seine Ziele. */
const VERGABE_SCHRITTE =
  "1 Erwartung: aus der Kaderstärke (beste 6), nie aus den Einsatzplätzen. 2 Ein Rang-Ziel: nur eines ist verbindlich, weitere Rang-Ziele sind Zusatzziele. 3 Paarprüfung: verlangt eines, was ein anderes verbietet, fliegt es raus. 4 Laufzeit: jedes Ziel sagt, bis wann es gilt und wann abgerechnet wird.";

/** Welche Ausgabe gegen welchen Topf zählt. */
const topfZuordnung = (erloesFrei: number) =>
  `Ablöse, Gebäude (Bau, Ausbau): Transfertopf. Neues Gehalt, Gehaltserhöhung und Prämien: Gehaltstopf. Verkaufserlös: zu ${Math.round(erloesFrei * 100)} % frei. Gehalt eines verkauften Spielers: zu 100 % zurück.`;

const klasseVz = (v: number) => (v > 0 ? "is-plus" : v < 0 ? "is-minus" : "");
/** Vertrauen mit so vielen Stellen, wie gebucht wird (0,55 bleibt 0,55). */
const vertrauenText = (v: number) => vz(v, Math.abs(v * 10 - Math.round(v * 10)) > 0.001 ? 2 : 1);

/** Titel und Satz in Klartext; der ausführliche Text des Spiels steht im Hover. Unbekannte Ziele zeigen ihren eigenen Text. */
function klartext(z: OfficeZiel): { titel: string; text: ReactNode } {
  const ziel = z.rang ? (
    <b>
      Platz {z.rang.soll} oder besser
    </b>
  ) : null;
  if (z.id === "expectation-rank" && z.rang) {
    const erwartet = /#(\d+)\//.exec(z.detail ?? "")?.[1];
    return {
      titel: "Die Erwartung übertreffen",
      text: (
        <>
          {erwartet ? `Nach Kaderstärke wäre Platz ${erwartet} zu erwarten. ` : ""}Der Vorstand will {ziel}.
        </>
      ),
    };
  }
  if (z.id === "finance-salary-ratio" && z.rang) {
    return { titel: "Gehaltsquote in der oberen Hälfte", text: <>Deine Gehälter sollen im Vergleich zur Kasse nicht zu hoch sein. Ziel ist {ziel}.</> };
  }
  if (z.id === "roster-form-color-cover" && z.rang) {
    return { titel: "Formkarten gut ausspielen", text: <>Der Wert deiner gespielten Formkarten soll in der Liga auf {ziel} liegen.</> };
  }
  if (z.id === "player-top20-repeat") {
    return {
      titel: "Ein Spieler dreimal unter den besten 20",
      text: (
        <>
          Einer deiner Spieler soll an <b>drei Spieltagen</b> unter die besten 20 der Liga kommen.
        </>
      ),
    };
  }
  return { titel: z.label, text: z.detail };
}

/** Halbkreis 0 bis 10 mit den Stufen der gültigen Leiter als Segmente und einer Nadel. */
function Bogen({ wert, grenzen }: { wert: number | null; grenzen: number[] }) {
  const cx = 120;
  const cy = 124;
  const r = 94;
  const pt = (x: number, rr: number) => {
    const w = Math.PI * (1 - Math.max(0, Math.min(10, x)) / 10);
    return [cx + rr * Math.cos(w), cy - rr * Math.sin(w)] as const;
  };
  const marken = [0, ...grenzen, 10];
  const segmente = marken.slice(0, -1).map((a, i) => [a, marken[i + 1]!] as const);
  const farbe = (i: number) => [...STUFEN_FARBEN.slice(0, segmente.length)].reverse()[i]!;
  return (
    <svg viewBox="0 0 240 136" role="img" aria-label={`Vertrauen ${wert == null ? "—" : zahl(wert, 1)} von 10`}>
      {segmente.map(([a, b], i) => {
        const [x1, y1] = pt(a + 0.07, r);
        const [x2, y2] = pt(b - 0.07, r);
        const hier = wert != null && wert >= a && (wert < b || b === 10);
        return <path key={a} d={`M${x1.toFixed(1)} ${y1.toFixed(1)} A${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`} fill="none" stroke={farbe(i)} strokeWidth="13" opacity={hier ? 1 : 0.5} />;
      })}
      {marken.map((v) => {
        const [tx, ty] = pt(v, r + 17);
        return (
          <text key={v} x={tx} y={ty + 3}>
            {String(v).replace(".", ",")}
          </text>
        );
      })}
      {wert != null ? (
        <line x1={pt(wert, r - 13)[0]} y1={pt(wert, r - 13)[1]} x2={pt(wert, r + 13)[0]} y2={pt(wert, r + 13)[1]} stroke="var(--bc-creme)" strokeWidth="3.5" strokeLinecap="round" />
      ) : null}
    </svg>
  );
}

/** Die Spalte „Was noch fehlt“: Rangleiste, Punktekästchen oder Saisonlauf, darunter ein Satz. */
function Fortschritt({ z, m, onVerlaengern }: { z: OfficeZiel; m: OfficeModell; onVerlaengern?: (playerId: string, playerName: string) => void }) {
  if (z.art === "rang" && z.rang) {
    const { ist, soll, von } = z.rang;
    const luecke = ist == null ? null : ist - soll;
    return (
      <>
        <div className="ov-rang" style={{ gridTemplateColumns: `repeat(${von}, minmax(0, 1fr))` }} aria-label={`Platz ${ist ?? "noch offen"}, Ziel bis Platz ${soll}`}>
          {Array.from({ length: von }, (_, i) => (
            <i key={i} className={i + 1 === ist ? "is-ich" : i + 1 <= soll ? "is-ziel" : ""} />
          ))}
        </div>
        <div className="ov-skala">
          <span>Platz 1</span>
          <span>Ziel bis {soll}</span>
          <span>{von}</span>
        </div>
        <p className="ov-rest">
          {luecke == null ? "Noch kein Platz" : luecke > 0 ? `Noch ${luecke} ${luecke === 1 ? "Platz" : "Plätze"}` : luecke === 0 ? "Genau auf dem Zielplatz" : `${-luecke} ${luecke === -1 ? "Platz" : "Plätze"} Luft`}
        </p>
      </>
    );
  }
  if (z.art === "zaehler" && z.zaehler) {
    const { ist, soll } = z.zaehler;
    if (soll > 10) {
      return (
        <>
          <div className="ov-lauf">
            <i style={{ width: `${Math.min(100, (ist / soll) * 100)}%` }} />
          </div>
          <div className="ov-skala">
            <span>{ist} geschafft</span>
            <span>{soll} nötig</span>
          </div>
          <p className="ov-rest">{ist >= soll ? "Geschafft" : `Noch ${soll - ist}`}</p>
        </>
      );
    }
    return (
      <>
        <div className="ov-pips">
          {Array.from({ length: soll }, (_, i) => (
            <i key={i} className={i < ist ? "is-an" : ""} />
          ))}
        </div>
        <div className="ov-skala">
          <span>{Math.min(ist, soll)} geschafft</span>
          <span>{soll} nötig</span>
        </div>
        <p className="ov-rest">{ist >= soll ? "Geschafft" : `Noch ${soll - ist} Mal`}</p>
      </>
    );
  }
  if (z.art === "halten" && m.liebling?.vertrag) {
    return <LieblingsVertrag m={m} onVerlaengern={onVerlaengern} />;
  }
  if (z.art === "halten") {
    const offen = Math.max(0, m.spieltageGesamt - m.spieltag);
    return (
      <>
        <div className="ov-lauf">
          <i style={{ width: `${(m.spieltag / Math.max(1, m.spieltageGesamt)) * 100}%` }} />
        </div>
        <div className="ov-skala">
          <span>Spieltag {m.spieltag}</span>
          <span>Saisonende</span>
        </div>
        <p className="ov-rest">
          Noch {offen} {offen === 1 ? "Spieltag" : "Spieltage"}
          {m.liebling?.vertragBisSaison != null ? <small>Vertrag {bisEinschlText(m.liebling.vertragBisSaison)}</small> : null}
        </p>
      </>
    );
  }
  if (z.art === "laufzeit" && m.vertraege) {
    return (
      <>
        <div className="ov-enden">
          {m.vertraege.balken.map((b) => (
            <span key={b.saison}>
              <b className="bc-t">{b.n}</b>
              <i className={b.ueber ? "is-ueber" : ""} style={{ height: `${Math.max(8, (b.n / Math.max(1, m.vertraege!.kader)) * 100)}%` }} />
              <small>Ende S{b.saison}</small>
            </span>
          ))}
        </div>
        <p className="ov-rest">höchstens {m.vertraege.grenze} je Saisonende</p>
      </>
    );
  }
  return <p className="ov-rest">{z.kursGrund}</p>;
}

/** Verlängern-Ziel: statt des Saisonbalkens die Vertragslaufzeit und der direkte Weg an den Verhandlungstisch. */
function LieblingsVertrag({ m, onVerlaengern }: { m: OfficeModell; onVerlaengern?: (playerId: string, playerName: string) => void }) {
  const liebling = m.liebling!;
  const v = liebling.vertrag!;
  const spieltage = Math.max(0, m.spieltageGesamt - m.spieltag);
  const zusatz =
    v.stand === "verlaengert"
      ? "Verlängert"
      : v.auslaufenKostet
        ? `Läuft aus, noch ${spieltage} ${spieltage === 1 ? "Spieltag" : "Spieltage"} Zeit`
        : v.stand === "will_nicht"
          ? "Will zurzeit nicht verlängern"
          : v.stand === "erst_saisonende"
          ? "Verlängern erst am Saisonende"
          : v.stand === "erst_letztes_jahr"
            ? `Verlängern erst in Saison ${v.endSaison ?? "?"}`
            : v.stand === "volle_laufzeit"
              ? "Volle Laufzeit"
              : v.stand === "gerade_verlaengert"
                ? "Gerade erst verlängert"
                : v.laeuftAus
                  ? "Läuft mit dieser Saison aus"
                  : "Verlängern geht schon jetzt";
  return (
    <div className="ov-vertrag" data-testid="office-liebling-vertrag">
      <p className="ov-rest">
        Vertrag {bisEinschlText(v.endSaison)}
        <small>{zusatz}</small>
      </p>
      {v.stand === "jetzt" && onVerlaengern ? (
        <button type="button" className="ov-chip is-gut" onClick={() => onVerlaengern(liebling.playerId, liebling.name)} data-testid="office-liebling-verlaengern">
          Vertrag verlängern
        </button>
      ) : null}
    </div>
  );
}

function Stand({ z }: { z: OfficeZiel }) {
  if (z.art === "halten") return <b className="ov-stand__wort">{z.ist}</b>;
  if (z.art === "rang" && z.rang) {
    return (
      <>
        <b className="bc-t">{z.rang.ist == null ? "—" : `${z.rang.ist}.`}</b>
        <small>Soll {z.rang.soll}.</small>
      </>
    );
  }
  if (z.art === "zaehler" && z.zaehler) {
    return (
      <>
        <b className="bc-t">
          {z.zaehler.ist} / {z.zaehler.soll}
        </b>
        <small>{z.zaehler.soll} nötig</small>
      </>
    );
  }
  return (
    <>
      {/* Lange Wörter („eingefroren“) klein, sonst laufen sie in die Vertrauen-Spalte. */}
      <b className={z.ist.length > 7 ? "bc-t ov-stand__wort" : "bc-t"}>{z.ist}</b>
      <small>Soll {z.soll}</small>
    </>
  );
}

function ZielZeile({ z, m, onVerlaengern }: { z: OfficeZiel; m: OfficeModell; onVerlaengern?: (playerId: string, playerName: string) => void }) {
  const liebling = z.art === "halten" ? m.liebling : null;
  // Anrede und Fürwörter kommen immer vom Spieler.
  const p = liebling ? pronomen(liebling.geschlecht) : null;
  const klar = klartext(z);
  const vertrag = liebling?.vertrag ?? null;
  const satz = vertrag && liebling && p ? lieblingVertragSatz(vertrag, liebling.name, p) : null;
  const titel = liebling && p ? (vertrag ? `Vertrag mit ${liebling.name} verlängern` : `${p.key === "f" ? "Lieblingsspielerin" : "Lieblingsspieler"} ${liebling.name} halten`) : klar.titel;
  const text: ReactNode =
    satz && liebling ? (
      <>
        Der Vorstand hängt an {liebling.name}. {satz.vor}
        {satz.fett ? <b>{satz.fett}</b> : null}
        {satz.nach}
      </>
    ) : liebling && p ? (
      <>
        Der Vorstand hängt an {liebling.name}. {p.Er} soll <b>bis zum Saisonende</b> im Kader bleiben.
      </>
    ) : (
      klar.text
    );
  const lage = z.anzeigeStatus === "failed" || z.lageSchlecht ? "is-schlecht" : z.anzeigeStatus === "at_risk" || z.unterschriftFehlt ? "is-warn" : "is-gut";
  const hinweis = [z.detail, z.hinweis ? `Hinweis des Vorstands: ${z.hinweis}` : null, z.kursGrund].filter(Boolean).join(" ");
  return (
    <article className={`ov-zeile ${lage}`} data-testid={`office-ziel-${z.id}`}>
      <i className="ov-zeile__balken" aria-hidden="true" />
      <div className={`ov-ziel${liebling?.portrait ? " mit-bild" : ""}`}>
        {liebling?.portrait ? (
          // eslint-disable-next-line @next/next/no-img-element
          <SpielerBildLink id={liebling.playerId}>
            <img src={liebling.portrait} alt={liebling.name} />
          </SpielerBildLink>
        ) : null}
        <div>
          <div className="ov-marken">
            <span>
              {z.bereichText ?? BEREICH_TEXT[z.bereich]} · {z.laufzeitText}
            </span>
            {z.freiwillig ? <i className="is-zu">Freiwillig</i> : null}
            {z.neu ? <i className="is-neu">Neu</i> : null}
            <i className={lage} title={z.kursGrund}>
              {z.ohneWirkung ? "keine Wirkung" : z.unterschriftFehlt ? "Offen" : (z.lageText ?? LAGE_TEXT[z.anzeigeStatus])}
            </i>
          </div>
          <h3>{titel}</h3>
          {text ? (
            <p tabIndex={0} data-bc-tip={hinweis}>
              {text}
            </p>
          ) : null}
          {z.tipp ? <p className="ov-tipp" title={z.tipp}>Das kannst du tun: {z.tipp}</p> : null}
        </div>
      </div>
      <div className="ov-fehlt">
        <Fortschritt z={z} m={m} onVerlaengern={onVerlaengern} />
      </div>
      <div className="ov-stand">
        <Stand z={z} />
      </div>
      <div className="ov-folge">
        {z.ohneWirkung ? <span>keine Wirkung</span> : (z.stufen ?? [{ wort: "Erfüllt", delta: z.plus }, { wort: "Verfehlt", delta: -z.minus }]).map((s) => (
          <span key={s.wort}>
            {s.wort}
            <i className={`bc-t ${klasseVz(s.delta)}`}>{vertrauenText(s.delta)}</i>
          </span>
        ))}
        {z.rewardCash > 0 ? (
          <span>
            Prämie<i className="bc-t is-plus">+{zahl(z.rewardCash, 1)} C</i>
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
  onVerlaengern,
  fordert,
  kannSchreiben,
  wunsch = null,
}: {
  m: OfficeModell;
  /** Startdraft mit gemeinsamer Kasse: Wunsch des Vorstands statt der nie bindenden Obergrenze. */
  wunsch?: GehaltsWunsch | null;
  onFrage: (bitte: VorstandBitteArt) => void;
  onSprechen: () => void;
  onFordertAnnehmen?: () => void;
  /** Lieblingsspieler verlängern: öffnet den Verhandlungstisch. Fehlt er, gibt es den Knopf nicht (nur lesen). */
  onVerlaengern?: (playerId: string, playerName: string) => void;
  fordert: boolean;
  kannSchreiben: boolean;
}) {
  const s = m.stand;
  const cs = CHARAKTER_TEXT[m.charakter];
  const v = m.vertrauen;

  // Stufen der gültigen Leiter, beste zuerst (wie `m.stufen`).
  const bereiche = vorstandStufenBereiche(m.stufenTabelle);
  const grenzen = m.stufenTabelle.map((st) => st.abVertrauen).filter(Number.isFinite).sort((a, b) => a - b);
  const aktiv = m.stufen.findIndex((st) => st.aktiv);
  const hoeher = aktiv > 0 ? m.stufenTabelle[aktiv - 1]! : null;
  const hier = aktiv >= 0 ? m.stufenTabelle[aktiv]! : null;
  const tiefer = aktiv >= 0 && aktiv < m.stufenTabelle.length - 1 ? m.stufenTabelle[aktiv + 1]! : null;
  const hoechste = m.stufenTabelle[0]!;

  const ziele = m.ziele;
  const gezaehlt = ziele.filter((z) => !z.ohneWirkung);
  const aufKurs = gezaehlt.filter((z) => (z.anzeigeStatus === "completed" || z.anzeigeStatus === "open") && !z.unterschriftFehlt).length;
  const summeSchlecht = ziele.reduce((a, z) => a + z.szenario.verfehlt, 0);
  const summeGut = ziele.reduce((a, z) => a + z.szenario.erfuellt, 0);
  const liebling = m.liebling;
  const lp = liebling ? pronomen(liebling.geschlecht) : null;
  const halbzeit = Math.floor(m.spieltageGesamt / 2);
  const bewegt: Array<[string, string, string]> = [
    ["Ziele am Saisonende", `${vz(summeSchlecht)} bis ${vz(summeGut)}`, ""],
    [`Transfer-Bilanz nach Spieltag ${halbzeit} und ${m.spieltageGesamt}`, `bis ±${zahl(TRANSFER_BILANZ_SAISON_MAX, 1)}`, ""],
    ...(liebling && lp
      ? ([
          [`${liebling.name} verlängern`, vertrauenText(LIEBLING_VERLAENGERUNG_VERTRAUEN), "is-plus"],
          [`${liebling.name} verkaufen${liebling.vertrag?.auslaufenKostet ? " oder auslaufen lassen" : ""}`, vertrauenText(LIEBLING_VERKAUF_VERTRAUEN), "is-minus"],
        ] as Array<[string, string, string]>)
      : []),
    ["Im Gespräch Vertrauen einsetzen", vertrauenText(VERTRAUEN_ZUSAGE_KOSTEN), "is-minus"],
    ["Notrücklage anzapfen, je Viertel", vertrauenText(-ANZAPFEN_VERTRAUEN_JE_VIERTEL), "is-minus"],
    ["Alles auf eine Karte", "+0,75 oder −1,0", ""],
  ];
  const raenge: Array<[string, OfficeModell["raenge"]["kasse"], string]> = [
    ["Vertrauen", m.raenge.vertrauen, "Rang 1 hat das höchste Vertrauen."],
    ["Gehaltskosten", m.raenge.gehaltskosten, "Rang 1 ist das günstigste Team."],
    ["Kasse", m.raenge.kasse, "Rang 1 hat die vollste Kasse."],
  ];

  const abrechnung: Array<[string, number, boolean]> = [
    ["Alle verfehlt", m.hochrechnung.verfehlt, false],
    ["Bleibt es wie heute", m.hochrechnung.heute, true],
    ["Alle erfüllt", m.hochrechnung.erfuellt, false],
  ];

  // Kasse aufgeteilt (Rest nach frei, Gehaltspuffer und Rücklage ist der Vorbehalt).
  const frei = Math.max(0, s.investition.frei);
  const kasse = Math.max(m.kasse, 0.01);
  const gehaltPuffer = s.herleitung.gehaltspuffer;
  const ruecklage = s.herleitung.ruecklageZiel;
  // Die Aufteilung zeigt nur Geld, das da ist: Puffer und Ruecklage sind Ziele und koennen groesser als die Kasse sein.
  const kasseDa = Math.max(0, m.kasse);
  const pufferGedeckt = Math.min(gehaltPuffer, Math.max(0, kasseDa - frei));
  const ruecklageGedeckt = Math.min(ruecklage, Math.max(0, kasseDa - frei - pufferGedeckt));
  const vorbehalt = Math.max(0, kasse - frei - gehaltPuffer - ruecklage);
  const teile: Array<[number, string, string]> = [
    [frei, "frei", "Frei für Ablösen und Gebäude"],
    [vorbehalt, "vorb", "Vorbehalt des Vorstands"],
    [pufferGedeckt, "puf", pufferGedeckt < gehaltPuffer - 0.05 ? `Gehaltspuffer für 7 Spieltage (Ziel ${zahl(gehaltPuffer, 1)} C)` : "Gehaltspuffer für 7 Spieltage"],
    [ruecklageGedeckt, "rue", ruecklageGedeckt < ruecklage - 0.05 ? `Notrücklage (Ziel ${zahl(ruecklage, 1)} C)` : "Notrücklage"],
  ];
  const teileSumme = Math.max(0.01, teile.reduce((a, t) => a + t[0], 0));
  const gehaltGebunden = s.gehalt.ausgegeben;
  const anteilVon = (teil: number, ganz: number) => `${Math.max(0, Math.min(100, ganz > 0 ? (teil / ganz) * 100 : 0))}%`;
  const fragenGeht = kannSchreiben && s.gedeckelt;
  const spaeter = s.gedeckelt ? "nur ansehen" : "ab Saison 2";
  const gespraecheOffen = s.gedeckelt && m.gespraech.frei > 0;

  return (
    <div className="ov" data-testid="office-vorstand">
      {/* ---------------------------------------------------------------- Vertrauen */}
      <section className="ov-tafel" aria-label="Vertrauen des Vorstands">
        <header>
          <h2>Vertrauen</h2>
          <small>des Vorstands</small>
          <span className="ov-schild" tabIndex={0} data-bc-tip={`${cs.satz} Sparneigung ${zahl(m.sparneigung, 1)} von 10.`}>
            {cs.name}
          </span>
        </header>
        <div className="ov-uhr">
          <Bogen wert={v} grenzen={grenzen} />
          <div className="ov-uhr__zahl">
            <b className="bc-t">{v == null ? "—" : zahl(v, 1)}</b>
            <small>/ 10</small>
            <span>
              {aktiv >= 0 ? `Stufe ${m.stufen.length - aktiv} von ${m.stufen.length} · ` : ""}Freigabe {prozent(s.wirksamerAnteil)}
            </span>
          </div>
        </div>
        <div className="ov-zwei">
          <div className="ov-box">
            <span>{hoeher ? `Bis ${prozent(hoeher.anteil)} Freigabe` : "Höchste Stufe"}</span>
            <b className="bc-t is-plus">
              {hoeher && v != null ? zahl(Math.max(0, hoeher.abVertrauen - v), 1) : "—"}
              {hoeher ? <small>fehlen noch</small> : null}
            </b>
          </div>
          <div className="ov-box">
            <span>{tiefer ? `Bis ${prozent(tiefer.anteil)} Freigabe` : "Unterste Stufe"}</span>
            <b className="bc-t is-acht">
              {tiefer && hier && v != null ? zahl(Math.max(0, v - hier.abVertrauen), 1) : "—"}
              {tiefer ? <small title="So viele Vertrauenspunkte darfst du verlieren, bevor die nächstniedrigere Freigabe greift.">Punkte Puffer</small> : null}
            </b>
          </div>
        </div>
        <div className="ov-zw">Was das Vertrauen freigibt</div>
        <table className="ov-tab">
          <thead>
            <tr>
              <th>Vertrauen</th>
              <th>Ablösen, Gebäude</th>
              <th>Gehälter</th>
            </tr>
          </thead>
          <tbody>
            {m.stufen.map((st, i) => (
              <tr key={st.anteil} className={st.aktiv ? "is-aktiv" : ""}>
                <td>
                  <i style={{ background: STUFEN_FARBEN[i] }} />
                  {bereiche[i] ? vorstandBereichText(bereiche[i]!, " bis unter ") : ""}
                </td>
                <td className="bc-t">{prozent(st.anteil)}</td>
                <td className="bc-t">{prozent(Math.max(0.75, st.anteil))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="ov-zw">Was das Vertrauen bewegt</div>
        <ul className="ov-bewegt">
          {bewegt.map(([was, wert, klasse]) => (
            <li key={was}>
              <span>{was}</span>
              <b className={`bc-t ${klasse}`}>{wert}</b>
            </li>
          ))}
        </ul>
        <div className="ov-zw">
          In der Liga <small>Rang 1 ist der beste</small>
        </div>
        <div className="ov-drei">
          {raenge.map(([name, r, satz]) => (
            <div key={name} className="ov-box" tabIndex={0} data-bc-tip={satz}>
              <span>{name}</span>
              <b>{r ? <RangKaestchen rang={r.rang} von={r.von} text={`${r.rang}.`} feldName="der Liga" /> : "—"}</b>
            </div>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------------------- Ziele */}
      <section className="ov-tafel ov-tafel--mitte" aria-label="Vorstandsziele">
        <header>
          <h2>Vorstandsziele</h2>
          <small>
            Saison {m.saisonNummer} · abgerechnet nach Spieltag {m.spieltageGesamt}
          </small>
          {m.verworfen.length > 0 ? (
            <span className="ov-chip is-zu" tabIndex={0} data-testid="office-verworfen" data-bc-tip={m.verworfen.map((x) => `Bei der Vergabe verworfen: ${x.label}. ${x.weil} Ersetzt durch „${x.ersetztDurch}“.`).join(" ")}>
              {m.verworfen.length} ersetzt
            </span>
          ) : null}
          <span
            className={`ov-chip ${m.widerspruch.ok ? "is-gut" : "is-warn"}`}
            tabIndex={0}
            data-testid="office-widerspruch"
            data-bc-tip={`${m.widerspruch.ok ? `Kein Ziel verlangt, was ein anderes verbietet (${m.widerspruch.paare} Paare geprüft). ` : `${m.widerspruch.konflikte.map((k) => k.weil).join(" ")} `}${VERGABE_SCHRITTE}`}
          >
            {m.widerspruch.ok ? "✓ Ohne Widerspruch" : "Widerspruch gefunden"}
          </span>
          <span className="ov-schild">
            {aufKurs} von {gezaehlt.length} auf Kurs
          </span>
        </header>
        <div className="ov-kopf" aria-hidden="true">
          <span />
          <span>Ziel</span>
          <span>Was noch fehlt</span>
          <span>Stand</span>
          <span>Vertrauen</span>
        </div>
        <div className="ov-ziele">
          {ziele.map((z) => (
            <ZielZeile key={z.id} z={z} m={m} onVerlaengern={kannSchreiben ? onVerlaengern : undefined} />
          ))}
        </div>
        <div className="ov-abr">
          <div className="ov-zw">
            Abrechnung am Saisonende <small>Wo dein Vertrauen landet, je nachdem wie die Ziele ausgehen</small>
          </div>
          <div className="ov-vier">
            {abrechnung.map(([titel, ende, an]) => {
              const delta = v == null ? 0 : Math.round((ende - v) * 10) / 10;
              const danach = stufeFuerVertrauen(ende, m.stufenTabelle).anteil;
              return (
                <div key={titel} className={`ov-box${an ? " is-an" : ""}`}>
                  <span>{titel}</span>
                  <b className="bc-t">
                    {zahl(ende, 1)}
                    <small className={vzKlasse(delta)}>{vz(delta, 1)}</small>
                  </b>
                  <em>Freigabe danach {prozent(danach)}</em>
                </div>
              );
            })}
            <div className="ov-box">
              <span>Zielprämien</span>
              <b className="bc-t">{C(m.hochrechnung.zielGeld, 1)}</b>
              <em>nie ein Geldabzug</em>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- Freigabe und Budgets */}
      <section className="ov-tafel" aria-label="Freigabe und Budgets">
        <header>
          <h2>Freigabe und Budgets</h2>
          <span className="ov-info bc-tip-links" tabIndex={0} data-bc-tip={topfZuordnung(s.erloesFrei ?? 1)} aria-label="Was gegen welchen Topf zählt">
            i
          </span>
        </header>
        <div className="ov-gross">
          <b className="bc-t">{prozent(s.wirksamerAnteil)}</b>
          <p tabIndex={0} data-bc-tip="Das Geld bleibt auf dem Konto; nur dieser Anteil darf für Ablösen, Gebäude und Gehälter ausgegeben werden. Die Sperre ist hart, für Mensch und KI gleich.">
            <strong>So viel der Kasse darfst du ausgeben.</strong> Der Vorstand nimmt dir nichts weg, er hält nur einen Teil zurück.
          </p>
        </div>
        <div className="ov-zw">
          Kasse {C(m.kasse, 1)} <small>so ist sie aufgeteilt</small>
        </div>
        <div className="ov-stapel">
          {teile.map(([x, k]) => (
            <i key={k} className={`is-${k}`} style={{ flexGrow: x / teileSumme, flexBasis: 0 }} />
          ))}
        </div>
        <ul className="ov-leg">
          {teile.map(([x, k, t]) => (
            <li key={k}>
              <i className={`is-${k}`} />
              <span>{t}</span>
              <b className="bc-t">{C(x, 1)}</b>
            </li>
          ))}
        </ul>
        <div className="ov-zwei">
          <div className="ov-box">
            <span>Für Ablösen und Gebäude</span>
            <b className="bc-t">
              {C(frei, 1)}
              <small>frei</small>
            </b>
            <u>
              <i style={{ width: anteilVon(s.investition.ausgegeben, s.investition.gesamt), background: "var(--stufe-orange)" }} />
            </u>
            <em>
              {s.investition.ausgegeben >= s.investition.gesamt - 0.05
                ? `Topf ${C(s.investition.gesamt, 1)} · alles ausgegeben`
                : `${C(s.investition.ausgegeben, 1)} von ${C(s.investition.gesamt, 1)} ausgegeben`}
            </em>
          </div>
          <div className="ov-box">
            <span>Für Gehälter</span>
            <b className="bc-t">
              {C(wunsch ? (wunsch.ueber > 0 ? wunsch.ueber : wunsch.frei) : s.gehalt.frei, 1)}
              <small>{wunsch ? (wunsch.ueber > 0 ? "⚠ über Wunsch" : "bis Wunsch") : "frei"}</small>
            </b>
            <u>
              <i style={{ width: anteilVon(gehaltGebunden, wunsch ? Math.max(wunsch.wunsch, gehaltGebunden) : s.gehalt.gesamt), background: wunsch && wunsch.ueber > 0 ? "var(--stufe-rot)" : "var(--stufe-blau)" }} />
            </u>
            <em title={wunsch ? "In Saison 1 ist der Wunsch des Vorstands keine harte Grenze." : undefined}>
              {wunsch ? <>{C(gehaltGebunden, 1)} gebunden · Wunsch höchstens {C(wunsch.wunsch, 1)}</> : <>{C(gehaltGebunden, 1)} von {C(s.gehalt.gesamt, 1)} gebunden</>}
            </em>
          </div>
        </div>
        {s.gedeckelt && frei < 0.05 ? (
          <p className="ov-warum">
            <strong>Warum {C(0, 1)} frei sind:</strong> Für Ablösen und Gebäude ist nichts mehr übrig. Was noch in der Kasse liegt, sind Vorbehalt, Gehaltspuffer und Rücklage.
          </p>
        ) : null}
        <div className="ov-zw">So bekommst du wieder Spielraum</div>
        <div className="ov-wege">
          <div className="ov-weg" data-bc-tip="Verkaufen geht nur in den Transferfenstern. Vormerken kannst du jederzeit.">
            <div>
              <h4>Spieler verkaufen</h4>
              <p>Der Erlös ist sofort frei.</p>
            </div>
            <div className="ov-weg__w">
              <b className="bc-t">{prozent(s.erloesFrei ?? 1)}</b>
              <small>des Erlöses</small>
            </div>
            <span className="ov-chip is-gut">geht immer</span>
          </div>
          <div className="ov-weg">
            <div>
              <h4>Freigabe anheben</h4>
              <p>Im Gespräch um eine Stufe mehr bitten.</p>
            </div>
            <div className="ov-weg__w">
              <b className="bc-t">{hoeher ? `+${C(vorbehalt, 1)}` : "—"}</b>
              <small>der Vorbehalt</small>
            </div>
            {!hoeher ? (
              <span className="ov-chip is-zu">schon alles frei</span>
            ) : gespraecheOffen && kannSchreiben ? (
              <button type="button" className="ov-chip is-gut" onClick={() => onFrage("stufe")}>
                Fragen
              </button>
            ) : (
              <span className="ov-chip is-zu">{s.gedeckelt ? "kein Gespräch frei" : "ab Saison 2"}</span>
            )}
          </div>
          <div className="ov-weg">
            <div>
              <h4>Vertrauen auf {zahl(hoechste.abVertrauen, 1)} bringen</h4>
              <p>Dann gibt der Vorstand alles frei.</p>
            </div>
            <div className="ov-weg__w">
              <b className="bc-t">{hoeher ? `+${C(vorbehalt, 1)}` : "—"}</b>
              <small>der Vorbehalt</small>
            </div>
            <span className={`ov-chip ${hoeher ? "" : "is-gut"}`}>{v != null && v < hoechste.abVertrauen ? `es fehlen ${zahl(hoechste.abVertrauen - v, 1)}` : "erreicht"}</span>
          </div>
          <div className="ov-weg" data-bc-tip={`Kostet ${zahl(ANZAPFEN_VERTRAUEN_JE_VIERTEL, 2)} Vertrauen je Viertel, wirksam bei der nächsten Festlegung. Im Transferfenster, ab Saison 2.`}>
            <div>
              <h4>Notrücklage anzapfen</h4>
              <p>
                {s.ruecklageAnzapfen.bereitsAngezapft > 0.004
                  ? `${C(s.ruecklageAnzapfen.bereitsAngezapft, 1)} angezapft, Vertrauen −${zahl(s.ruecklageAnzapfen.vertrauenskosten)}.`
                  : "Bis zur Hälfte der Rücklage."}
              </p>
            </div>
            <div className="ov-weg__w">
              <b className="bc-t">+{C(ruecklage * 0.5, 1)}</b>
              <small>kostet Vertrauen</small>
            </div>
            {fragenGeht ? (
              <button type="button" className="ov-chip is-gut" onClick={() => onFrage("anzapf")}>
                Fragen
              </button>
            ) : (
              <span className="ov-chip is-zu">{spaeter}</span>
            )}
          </div>
          <div className="ov-weg" data-bc-tip={`100 % in beiden Töpfen, Rücklage frei, ${Math.round(ALLES_PUFFER_ANTEIL * 100)} % Puffer. Ziel zwei Plätze besser: erreicht +0,75, verfehlt −1,0 Vertrauen. Im Transferfenster, ab Saison 2.`}>
            <div>
              <h4>Alles auf eine Karte</h4>
              <p>{s.alleAufEineKarte.aktiv ? `Ziel Platz ${s.alleAufEineKarte.zustand?.zielRang} oder besser.` : "Alles frei, dafür zwei Plätze mehr als Ziel."}</p>
            </div>
            <div className="ov-weg__w">
              <b className="bc-t">{prozent(1)}</b>
              <small>Freigabe</small>
            </div>
            {s.alleAufEineKarte.aktiv ? (
              <span className="ov-chip is-gut">aktiv</span>
            ) : fordert ? (
              <button type="button" className="ov-chip is-gold" onClick={onFordertAnnehmen} disabled={!kannSchreiben}>
                Annehmen
              </button>
            ) : fragenGeht ? (
              <button type="button" className="ov-chip is-gut" onClick={() => onFrage("alles")}>
                Fragen
              </button>
            ) : (
              <span className="ov-chip is-zu">{spaeter}</span>
            )}
          </div>
        </div>
        <button type="button" className="ov-sprich" onClick={onSprechen} disabled={!kannSchreiben || !s.gedeckelt} data-testid="office-zum-gespraech">
          Mit dem Vorstand sprechen
        </button>
        <p className="ov-unter">
          {s.gedeckelt ? (
            <>
              Noch{" "}
              <b>
                {m.gespraech.frei} von {GESPRAECHE_JE_SAISON}
              </b>{" "}
              Gesprächen in dieser Saison frei
            </>
          ) : (
            "In Saison 1 ist alles freigegeben"
          )}
        </p>
      </section>
    </div>
  );
}
