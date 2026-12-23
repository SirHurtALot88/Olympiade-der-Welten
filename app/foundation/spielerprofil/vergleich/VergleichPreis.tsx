"use client";

import type { ReactNode } from "react";

import VertragsEnde from "@/app/foundation/shared/VertragsEnde";
import { SPIELTAGE_JE_SAISON } from "@/lib/foundation/spielerprofil-modell";
import { besterIndex, genau, type Bereich } from "@/lib/foundation/spielerprofil-vergleich-modell";
import { traitAnzeige } from "@/lib/traits/trait-anzeige";
import { zahl } from "../bausteine";
import type { Auswertung, SpielerErgebnis } from "./auswertung";
import { deltaText, kostenText } from "./VergleichKopf";
import { bereichGeld, bereichText, HoverInhalt, HoverReihe, Linie, summeText, Unscharf } from "./teile";

/** Rechts: was jeder kostet und bringt (bester Wert je Zeile grün) und was sein Fehlen bzw. Kommen am Kader ändert. */

type Zeile = {
  id: string;
  label: string;
  erklaerung: string;
  zellen: ReactNode[];
  bester: number | null;
};

const dez = (x: number, stellen: number) => x.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });

const zellenText = (b: Bereich | null, stellen: number, leer = "—") => (b ? <Unscharf b={b}>{bereichText(b, stellen, leer)}</Unscharf> : <span className="vgl-leise">{leer}</span>);

const geldText = (b: Bereich | null, stellen = 1, leer = "—") => (b ? <Unscharf b={b}>{bereichGeld(b, stellen)}</Unscharf> : <span className="vgl-leise">{leer}</span>);

function wesenszuege(e: SpielerErgebnis) {
  const { traitsPositive, traitsNegative, hiddenPositiveTraitCount, hiddenNegativeTraitCount } = e.s.data;
  const sichtbar = traitsPositive.length + traitsNegative.length;
  const verdeckt = hiddenPositiveTraitCount + hiddenNegativeTraitCount;
  if (verdeckt > 0) return `${sichtbar} von ${sichtbar + verdeckt} gesichtet`;
  return sichtbar === 0 ? "keine" : `${traitsPositive.length} gut · ${traitsNegative.length} schwierig`;
}

/** Gehalt + Ablöse über `ABLOESE_SAISONS`: was er in drei Saisons zusammen kostet. */
function dreiSaisons(e: SpielerErgebnis): Bereich | null {
  const { gehalt, abloese } = e.s;
  if (!gehalt || !abloese) return null;
  return { von: abloese.bereich.von + gehalt.von * 3, bis: abloese.bereich.bis + gehalt.bis * 3 };
}

/** PP je Einsatz, hochgerechnet auf eine Saison, je 1 C Gehalt. */
function ppJeGehalt(e: SpielerErgebnis): Bereich | null {
  const schnitt = e.s.leistung?.schnitt;
  const gehalt = e.s.gehalt;
  if (schnitt == null || !gehalt || gehalt.von <= 0) return null;
  const saison = schnitt * SPIELTAGE_JE_SAISON;
  return { von: saison / gehalt.bis, bis: saison / gehalt.von };
}

function mwJeStaerke(e: SpielerErgebnis): Bereich | null {
  const { marktwert, staerke } = e.s;
  if (!marktwert || !staerke || staerke.von <= 0) return null;
  return { von: marktwert.von / staerke.bis, bis: marktwert.bis / staerke.von };
}

function gruppen(a: Auswertung): Array<{ titel: string; zeilen: Zeile[] }> {
  const sp = a.spieler;
  const zeile = (id: string, label: string, erklaerung: string, zelle: (e: SpielerErgebnis) => ReactNode, besser?: { werte: Array<Bereich | null>; richtung: "hoch" | "tief"; stellen?: number }): Zeile => ({
    id,
    label,
    erklaerung,
    zellen: sp.map(zelle),
    bester: besser ? besterIndex(besser.werte, besser.richtung, besser.stellen) : null,
  });
  const moral = sp.map((e) => (e.s.moral == null ? null : genau(Math.round(e.s.moral))));
  const ablb = sp.map((e) => (e.s.abloese && !e.s.eigen ? e.s.abloese.bereich : null));
  const drei = sp.map(dreiSaisons);
  const ppGehalt = sp.map(ppJeGehalt);
  const kosten = sp.map((e) => (e.kosten && e.kosten.bis != null ? { von: e.kosten.von, bis: e.kosten.bis } : null));
  const mw = sp.map(mwJeStaerke);
  return [
    {
      titel: "Person",
      zeilen: [
        zeile("alter", "Alter", "Alter heute.", (e) => (e.s.modell.alter == null ? "—" : `${e.s.modell.alter} J.`)),
        zeile("potenzial", "Potenzial", "Wie weit er noch wachsen kann. Bei Fremden nur ein Bereich.", (e) => zellenText(e.s.potenzial, 0, "verdeckt"), { werte: sp.map((e) => e.s.potenzial), richtung: "hoch" }),
        zeile("moral", "Moral", "Stimmung heute. Die Stimmung fremder Spieler kennen wir nicht.", (e) => (e.s.moral == null ? <span className="vgl-verdeckt">?</span> : zahl(e.s.moral, 0)), { werte: moral, richtung: "hoch" }),
        zeile("wesen", "Wesenszüge", "Gute und schwierige Wesenszüge, soweit bekannt.", (e) => (
          <span title={[...e.s.data.traitsPositive, ...e.s.data.traitsNegative].map((t) => traitAnzeige(t)).join(", ") || undefined}>{wesenszuege(e)}</span>
        )),
      ],
    },
    {
      titel: "Kosten",
      zeilen: [
        zeile("abloese", "Ablöse für uns", "Marktwert mal Vertragslage (wie viel Restlaufzeit er hat). Bei Fremden aus der sichtbaren Marktwert-Spanne.", (e) =>
          e.s.abloese ? (e.s.abloese.wort ? <span className="vgl-leise">{e.s.abloese.wort}</span> : geldText(e.s.abloese.bereich)) : "—", { werte: ablb, richtung: "tief", stellen: 1 }),
        zeile("gehalt", "Gehalt je Saison", "Eigene Spieler: ihr Vertrag. Fremde: marktübliches Gehalt zu ihrem Marktwert; was sie wirklich fordern, sagen sie erst in der Verhandlung.", (e) => (
          <>
            {geldText(e.s.gehalt)}
            {e.s.eigen ? null : <small> marktüblich</small>}
          </>
        ), { werte: sp.map((e) => e.s.gehalt), richtung: "tief", stellen: 1 }),
        zeile("vertrag", "Vertrag", "Letzte Vertragssaison.", (e) => (e.s.vereinslos ? "vertragslos" : <VertragsEnde saison={e.s.vertragsEnde} />)),
        zeile("drei", "Drei Saisons zusammen", "Ablöse plus drei Saisons Gehalt.", (e) => geldText(dreiSaisons(e)), { werte: drei, richtung: "tief", stellen: 1 }),
      ],
    },
    {
      titel: "Leistung",
      zeilen: [
        zeile("pp", "Player Points bisher", "Player Points dieser Saison, dahinter die Zahl der Einsätze.", (e) =>
          e.s.leistung ? (
            <>
              {dez(e.s.leistung.pp, 1)} <small>in {e.s.leistung.einsaetze}</small>
            </>
          ) : (
            "—"
          ), { werte: sp.map((e) => (e.s.leistung ? genau(e.s.leistung.pp) : null)), richtung: "hoch", stellen: 1 }),
        zeile("ppje", "Player Points je Einsatz", "Schnitt je Einsatz dieser Saison.", (e) => (e.s.leistung?.schnitt == null ? "—" : dez(e.s.leistung.schnitt, 2)), {
          werte: sp.map((e) => (e.s.leistung?.schnitt == null ? null : genau(e.s.leistung.schnitt))),
          richtung: "hoch",
          stellen: 2,
        }),
        zeile("beitrag", "Beitrag zur Startreihe", "Summe über alle 20 Disziplinen, siehe Tabelle links.", (e) => <Unscharf b={e.summe}>{summeText(e.summe)}</Unscharf>, { werte: sp.map((e) => e.summe), richtung: "hoch" }),
      ],
    },
    {
      titel: "Preis je Leistung",
      zeilen: [
        zeile("ppc", "Player Points je 1 C Gehalt", `Player Points je Einsatz, hochgerechnet auf ${SPIELTAGE_JE_SAISON} Spieltage, geteilt durch das Gehalt.`, (e) => zellenText(ppJeGehalt(e), 1), { werte: ppGehalt, richtung: "hoch", stellen: 1 }),
        zeile("kpp", "Kosten je Punkt Beitrag", "Gehalt plus ein Drittel der Ablöse, geteilt durch den Beitrag zur Startreihe.", (e) => kostenText(e.kosten), { werte: kosten, richtung: "tief", stellen: 2 }),
        zeile("mwst", "Marktwert je Punkt Stärke", "Marktwert geteilt durch die Stärke.", (e) => geldText(mwJeStaerke(e), 2), { werte: mw, richtung: "tief", stellen: 2 }),
      ],
    },
  ];
}

export function VergleichPreis({ a }: { a: Auswertung }) {
  const n = a.spieler.length;
  return (
    <section className="vgl-tafel vgl-preis" data-testid="vergleich-preis">
      <header>
        <h2>Preis und Leistung</h2>
        <span>was jeder kostet und was er dafür bringt</span>
        <i>Grün = bester Wert</i>
      </header>
      <div className={`vgl-ptab hat-${n}`} role="table">
        <div className="vgl-pz vgl-pz--kopf" role="row">
          <span>Was</span>
          {a.spieler.map((e) => (
            <span key={e.s.seite}>
              <Linie seite={e.s.seite} />
              {e.s.kurz}
            </span>
          ))}
        </div>
        {gruppen(a).map((g) => (
          <div key={g.titel} className="vgl-pgruppe" role="rowgroup">
            <small>{g.titel}</small>
            {g.zeilen.map((z) => (
              <HoverReihe key={z.id} className="vgl-pz" testId={`vergleich-zeile-${z.id}`} inhalt={<HoverInhalt titel={z.label} zeilen={[]} fuss={z.erklaerung} />}>
                <span>{z.label}</span>
                {z.zellen.map((zelle, i) => (
                  <span key={a.spieler[i]!.s.seite} className={z.bester === i ? "is-bester" : undefined}>
                    {zelle}
                  </span>
                ))}
              </HoverReihe>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

export function VergleichWirkung({ a, namen }: { a: Auswertung; namen: (id: string) => string }) {
  const heute = a.spieler.find((e) => e.wirkung)?.wirkung?.heute ?? null;
  return (
    <section className="vgl-tafel vgl-wirkung" data-testid="vergleich-wirkung">
      <header>
        <h2>Wirkung im Kader</h2>
        <span>wer rückt nach, wer wird verdrängt</span>
        {heute != null ? <i>Kaderstärke heute {dez(heute, 1)}</i> : null}
      </header>
      {a.spieler.map((e) => {
        const w = e.wirkung;
        if (!w) return null;
        const eigen = e.s.eigen;
        const liste = w.andere.map((x) => `${namen(x.playerId)} ${x.anzahl}×`);
        const wort = e.s.verletzt && eigen ? "verletzt, zählt gerade nicht mit" : liste.length === 0 ? (eigen ? "niemand rückt nach" : "er käme in keine Startreihe") : `${eigen ? "rücken nach" : "verdrängt"}: ${liste.slice(0, 3).join(", ")}${liste.length > 3 ? ` und ${liste.length - 3} weitere` : ""}`;
        const d = (w.delta.von + w.delta.bis) / 2;
        return (
          <HoverReihe
            key={e.s.seite}
            className="vgl-wz"
            testId={`vergleich-wirkung-${e.s.seite}`}
            inhalt={
              <HoverInhalt
                titel={`${eigen ? "Ohne" : "Mit"} ${e.s.name}`}
                zeilen={[
                  ["Kaderstärke heute", dez(w.heute, 1)],
                  ["Änderung", deltaText(w.delta)],
                  ...w.andere.map((x): [string, string] => [namen(x.playerId), `${x.anzahl} Disziplin${x.anzahl === 1 ? "" : "en"}`]),
                ]}
                fuss="Kaderstärke: je Disziplin der Schnitt der besten sechs, darüber der Schnitt aller 20. Verletzte zählen nicht."
              />
            }
          >
            <Linie seite={e.s.seite} />
            <span>
              <b>
                {eigen ? "Ohne" : "Mit"} {e.s.name}
              </b>
              <small>{wort}</small>
            </span>
            <span className={`vgl-wz__delta${d > 0.049 ? " is-plus" : d < -0.049 ? " is-minus" : ""}`}>
              <b>{deltaText(w.delta)}</b>
              <small>Kaderstärke</small>
            </span>
          </HoverReihe>
        );
      })}
    </section>
  );
}
