"use client";

/**
 * Office, Ansicht „Prämien“ (Mockup public/mockups/office-neu-22-12/office.html?kachel=praemien).
 * Drei Spalten: die zwei Mannschaftsprämien mit ihren Stufen, der ganze Kader mit dem, was jeder mit den gewählten Stufen bekommt,
 * und der Gehaltstopf mit „Passt es in den Topf?“.
 * Gebaut sind die zwei Prämien, die Chris am 21.11. zuerst wollte: Siegprämie und Treueprämie bei Verlängerung. Sie zahlen aus dem
 * GEHALTSTOPF, die Sperre ist hart. Nur der Mensch nutzt sie; die KI noch nicht. Prämien bewegen die Moral, nie direkt die Leistung.
 * Stufen, Kosten und Sperre kommen aus `lib/finance/vorstand-praemien.ts`.
 */

import { JeSpieltag } from "@/components/ui/GameTerm";
import KlassenFarbTag from "@/app/foundation/KlassenFarbTag";
import VertragsEnde from "@/app/foundation/shared/VertragsEnde";
import { BcMoralGesicht } from "@/components/foundation/broadcast";
import { SeitenInfo } from "@/components/foundation/info-fenster/SeitenInfo";
import { useState } from "react";

import type { OfficeModell, OfficeSpielerZeile } from "@/lib/finance/office-modell";
import type { VorstandAktionFn } from "@/lib/finance/vorstand-aktion-typen";
import { EINSATZ_SCHNITT, SIEG_STUFEN, TREUE_STUFEN } from "@/lib/finance/vorstand-praemien";
import { pronomen } from "@/lib/text/pronomen";
import { C, prozent, zahl } from "./office-format";
import { SortKopf, SpielerZelle, sortiereZeilen, useSortierung } from "./office-liste";

import "./office-praemien.css";

type Spalte = "name" | "moral" | "gehalt" | "bis" | "sieg" | "treue" | "wirkung";

export function OfficePraemienTab({
  m,
  onAktion,
  kannSchreiben,
}: {
  m: OfficeModell;
  onAktion?: VorstandAktionFn;
  kannSchreiben: boolean;
}) {
  const p = m.praemien;
  const s = m.stand;
  const [sieg, setSieg] = useState(p.plan.siegStufe);
  const [treue, setTreue] = useState(p.plan.treueStufe);
  const { sort, waehle } = useSortierung<Spalte>({ spalte: "gehalt", abwaerts: true }, ["name"]);
  const [meldung, setMeldung] = useState<{ ton: "gut" | "acht"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const tage = p.vorschau.verbleibendeSpieltage;
  const auslaufende = p.spieler.filter((x) => x.auslaufend);
  const auslaufendGehalt = auslaufende.reduce((a, x) => a + x.gehaltSaison, 0);
  // Gleiche Rechnung wie die Vorschau des Spiels: Sieg erwartet = Satz × verbleibende Spieltage × Einsatz-Schnitt; Treue = Anteil aller auslaufenden Gehälter.
  const siegKosten = (stufe: number) => Math.round(SIEG_STUFEN[stufe]!.satz * tage * EINSATZ_SCHNITT * 100) / 100;
  const treueKosten = (stufe: number) => Math.round(TREUE_STUFEN[stufe]!.anteil * auslaufendGehalt * 100) / 100;
  const siegErwartet = siegKosten(sieg);
  const treueMoeglich = treueKosten(treue);
  const fest = Math.round((siegErwartet + treueMoeglich) * 100) / 100;
  const heute = Math.round((siegKosten(p.plan.siegStufe) + treueKosten(p.plan.treueStufe)) * 100) / 100;
  const frei = p.vorschau.gehaltFrei;
  const ueber = s.gedeckelt && fest > frei + 1e-9;
  const geaendert = sieg !== p.plan.siegStufe || treue !== p.plan.treueStufe;
  const darf = kannSchreiben && Boolean(onAktion) && !busy;

  const treueVon = (z: OfficeSpielerZeile) => (z.auslaufend && treue ? Math.round(z.gehaltSaison * TREUE_STUFEN[treue]!.anteil * 100) / 100 : null);
  const moralJeSpieler = (z: OfficeSpielerZeile) => SIEG_STUFEN[sieg]!.moral + (z.auslaufend ? TREUE_STUFEN[treue]!.moral : 0);
  const zeilen = sortiereZeilen(
    p.spieler,
    (z) => {
      switch (sort.spalte) {
        case "name":
          return z.name;
        case "moral":
          return z.moral;
        case "gehalt":
          return z.gehaltSaison;
        case "bis":
          return z.vertragBisSaison;
        case "sieg":
          return sieg ? SIEG_STUFEN[sieg]!.satz : null;
        case "treue":
          return treueVon(z);
        case "wirkung":
          return moralJeSpieler(z) || null;
      }
    },
    sort.abwaerts,
    (z) => z.name,
  );

  async function speichern() {
    if (!onAktion) return;
    setBusy(true);
    try {
      const r = await onAktion({ aktion: "praemien_setzen", siegStufe: sieg, treueStufe: treue });
      setMeldung({ ton: r.ok ? "gut" : "acht", text: r.meldung });
    } finally {
      setBusy(false);
    }
  }

  const moralWerte = p.spieler.map((x) => x.moral).filter((v): v is number => v != null);
  const moralMittel = moralWerte.length ? moralWerte.reduce((a, v) => a + v, 0) / moralWerte.length : null;
  const noetig = p.spieler
    .filter((x) => x.moral != null)
    .sort((a, b) => (a.moral ?? 0) - (b.moral ?? 0))
    .slice(0, 4);
  const stufen: Array<{ name: string; kosten: number; praefix: string; moral: number }> = [
    ...[1, 2].map((i) => ({ name: `Siegprämie ${SIEG_STUFEN[i]!.titel}`, kosten: siegKosten(i), praefix: "rund ", moral: SIEG_STUFEN[i]!.moral })),
    ...[1, 2].map((i) => ({ name: `Treueprämie ${TREUE_STUFEN[i]!.titel}`, kosten: treueKosten(i), praefix: "bis ", moral: TREUE_STUFEN[i]!.moral })),
  ];
  const passt = [
    ...stufen.map((x) => ({ name: x.name, kosten: x.kosten })),
    { name: "Beide auf der höchsten Stufe", kosten: Math.round((siegKosten(SIEG_STUFEN.length - 1) + treueKosten(TREUE_STUFEN.length - 1)) * 100) / 100 },
  ];
  const skala = Math.max(0.1, frei, ...passt.map((x) => x.kosten));
  const prozentVon = (v: number) => `${Math.max(0, Math.min(100, (v / skala) * 100))}%`;
  const liebWort = (z: OfficeSpielerZeile) => (z.liebling ? (pronomen(m.liebling?.geschlecht).key === "f" ? "Lieblingsspielerin" : "Lieblingsspieler") : null);
  const protokoll = p.plan.protokoll.slice(-4).map((x) => `${x.text}${x.betrag != null ? ` (${C(x.betrag)})` : ""}`);
  const gebucht = p.plan.siegGebucht + p.plan.treueGebucht;
  const stapel: Array<[number, string, string, string]> = [
    [s.gehalt.ausgegeben, "Gebunden durch Verträge", "var(--stufe-blau)", "Gehälter und gebuchte Prämien dieser Saison."],
    [fest, "Prämien, fest geplant", ueber ? "var(--stufe-rot)" : "var(--bc-gold)", "Was die gewählten Stufen voraussichtlich kosten."],
    [Math.max(0, frei - fest), "Frei", "#3a4458", "Bleibt für neue Verträge und Erhöhungen."],
  ];

  return (
    <div className="ov opr" data-testid="office-praemien">
      <SeitenInfo seite="office.praemien" />
      {/* ------------------------------------------------------------ Mannschaft */}
      <section className="ov-tafel" aria-label="Mannschaftsprämien">
        <header>
          <h2>Mannschaftsprämien</h2>
          <small>aus dem Gehaltstopf</small>
        </header>
        <div className="opr-wahl">
          <h3>Siegprämie</h3>
          <p>Für jeden Sieg bekommt jeder eingesetzte Spieler einen festen Betrag.</p>
          <div
            className="opr-stufen"
            role="group"
            aria-label="Siegprämie"
            data-bc-tip="Gebucht je Disziplin-Seite (D1, D2): im Duell zählt der Sieg über den Gegner, im Vierer-Feld nur Platz 1."
          >
            {SIEG_STUFEN.map((st, i) => (
              <button key={st.titel} type="button" aria-pressed={sieg === i} disabled={!darf} onClick={() => setSieg(i)} data-testid={`office-sieg-${i}`}>
                <b className="bc-t">{st.titel}</b>
                <small>{i === 0 ? "0 C" : "je Sieg und Einsatz"}</small>
              </button>
            ))}
          </div>
          <div className="opr-marken">
            <span className="ov-chip is-zu">
              {sieg !== p.plan.siegStufe ? `heute ${C(siegKosten(p.plan.siegStufe))} · neu ${C(siegErwartet)}` : `heute ${C(siegErwartet)} je Saison`}
            </span>
            <span className={`ov-chip ${sieg ? "is-gut" : "is-zu"}`}>{sieg ? `Moral +${SIEG_STUFEN[sieg]!.moral} je Sieg` : "keine Wirkung"}</span>
          </div>
        </div>
        <div className="opr-wahl">
          <h3>Treueprämie</h3>
          <p>Verlängert ein Spieler, bekommt er sofort einen Teil seines neuen Jahresgehalts.</p>
          <div className="opr-stufen" role="group" aria-label="Treueprämie">
            {TREUE_STUFEN.map((st, i) => (
              <button key={st.titel} type="button" aria-pressed={treue === i} disabled={!darf} onClick={() => setTreue(i)} data-testid={`office-treue-${i}`}>
                <b className="bc-t">{st.titel}</b>
                <small>{i === 0 ? "0 C" : "des neuen Gehalts"}</small>
              </button>
            ))}
          </div>
          <div className="opr-marken">
            <span className="ov-chip is-zu">{treue !== p.plan.treueStufe ? `heute ${C(treueKosten(p.plan.treueStufe))} · neu bis ${C(treueMoeglich)}` : `heute bis ${C(treueMoeglich)}`}</span>
            <span className={`ov-chip ${treue ? "is-gut" : "is-zu"}`}>{treue ? `Moral +${TREUE_STUFEN[treue]!.moral} für den Spieler` : "keine Wirkung"}</span>
          </div>
        </div>

        <div className="ov-zw">Was die Stufen kosten und bringen</div>
        <table className="ov-tab">
          <thead>
            <tr>
              <th>Stufe</th>
              <th>Kosten je Saison</th>
              <th>Moral</th>
            </tr>
          </thead>
          <tbody>
            {stufen.map((x) => (
              <tr key={x.name}>
                <td>{x.name}</td>
                <td className="bc-t">
                  {x.praefix}
                  {C(x.kosten, 1)}
                </td>
                <td className="bc-t opr-plus">+{x.moral}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="ov-zw">
          Wer es am nötigsten hat <small>niedrigste Moral</small>
        </div>
        <ul className="ol-zeilen">
          {noetig.map((z) => (
            <li key={z.playerId}>
              <SpielerZelle playerId={z.playerId} name={z.name} portrait={z.portrait} className={z.className} />
              <BcMoralGesicht wert={z.moral} />
            </li>
          ))}
        </ul>
        <p className="opr-hinweis">
          {auslaufende.length > 0
            ? `Die Treueprämie gilt nur für die ${auslaufende.length === 1 ? "eine Verlängerung" : `${auslaufende.length} Verträge`}, die nach Saison ${m.saisonNummer} auslaufen, und nur, wenn du verlängerst.`
            : `Nach Saison ${m.saisonNummer} läuft kein Vertrag aus. Die Treueprämie kostet deshalb zurzeit nichts.`}
        </p>
      </section>

      {/* ------------------------------------------------------------ Spieler */}
      <section className="ov-tafel" aria-label="Spielerprämien">
        <header>
          <h2>Spielerprämien</h2>
          <small>was jeder mit den gewählten Stufen bekommt</small>
          <span className="ov-schild">{p.spieler.length} Spieler</span>
        </header>
        <div className="ol-rahmen">
          <table className="ol-tabelle" data-testid="office-praemien-tabelle" style={{ ["--ol-n" as string]: zeilen.length }}>
            <thead>
              <tr>
                <SortKopf spalte="name" sort={sort} waehle={waehle} klasse="is-links">
                  Spieler
                </SortKopf>
                <SortKopf spalte="moral" sort={sort} waehle={waehle} klasse="is-mitte">
                  Moral
                </SortKopf>
                <SortKopf spalte="gehalt" sort={sort} waehle={waehle}>
                  Gehalt je Saison
                </SortKopf>
                <SortKopf spalte="bis" sort={sort} waehle={waehle}>
                  Vertrag bis
                </SortKopf>
                <SortKopf spalte="sieg" sort={sort} waehle={waehle}>
                  Siegprämie
                </SortKopf>
                <SortKopf spalte="treue" sort={sort} waehle={waehle}>
                  Treueprämie
                </SortKopf>
                <SortKopf spalte="wirkung" sort={sort} waehle={waehle} hinweis="Moral-Punkte: die Siegprämie bei jedem Sieg mit Einsatz, die Treueprämie einmal bei Verlängerung.">
                  Wirkung
                </SortKopf>
              </tr>
            </thead>
            <tbody>
              {zeilen.map((z) => {
                const t = treueVon(z);
                const lieb = liebWort(z);
                const moral = moralJeSpieler(z);
                return (
                  <tr key={z.playerId}>
                    <td className="is-links">
                      <SpielerZelle playerId={z.playerId} name={z.name} portrait={z.portrait} className={z.className}>
                        <small className="opr-klasse">
                          <KlassenFarbTag className={z.className} mitAchse={false} />
                          {lieb ? <em> · {lieb}</em> : null}
                        </small>
                      </SpielerZelle>
                    </td>
                    <td className="is-mitte">{z.moral == null ? <span className="ol-nix">–</span> : <BcMoralGesicht wert={z.moral} />}</td>
                    <td className="bc-t">
                      <b>{C(z.gehaltSaison, 1)}</b>
                      <small>{zahl(z.gehaltSpieltag, 2)} <JeSpieltag /></small>
                    </td>
                    <td className="bc-t">
                      <VertragsEnde saison={z.vertragBisSaison} />
                    </td>
                    <td className="bc-t">{sieg ? `${SIEG_STUFEN[sieg]!.titel} je Sieg` : <span className="ol-nix">–</span>}</td>
                    <td className="bc-t">{t == null ? <span className="ol-nix">–</span> : <b>{C(t)}</b>}</td>
                    <td className="bc-t opr-wirkung">
                      {moral ? (
                        <>
                          {sieg ? (
                            <span>
                              <b className="is-plus">+{SIEG_STUFEN[sieg]!.moral}</b> je Sieg
                            </span>
                          ) : null}
                          {z.auslaufend && treue ? (
                            <span>
                              <b className="is-plus">+{TREUE_STUFEN[treue]!.moral}</b> bei Verlängerung
                            </span>
                          ) : null}
                        </>
                      ) : (
                        <span className="ol-nix">–</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* ------------------------------------------------------------ Kosten */}
      <section className="ov-tafel" aria-label="Kosten und Wirkung">
        <header>
          <h2>Kosten und Wirkung</h2>
          <span className={`ov-chip ov-schild ${!s.gedeckelt ? "is-zu" : ueber ? "is-warn" : "is-gut"}`}>{!s.gedeckelt ? "ohne Deckel" : ueber ? "über dem Topf" : "im Rahmen"}</span>
        </header>
        <div className="ov-zw opr-oben">
          Gehaltstopf {C(s.gehalt.gesamt, 1)} <small>Freigabe {prozent(s.gehalt.quote)}</small>
        </div>
        <div className="ov-stapel" role="img" aria-label="Aufteilung des Gehaltstopfs">
          {stapel.map(([wert, name, farbe]) => (
            <i key={name} style={{ flexGrow: Math.max(0, wert), flexBasis: 0, background: farbe }} />
          ))}
        </div>
        <ul className="ol-zeilen">
          {stapel.map(([wert, name, farbe, satz]) => (
            <li key={name} tabIndex={0} data-bc-tip={satz}>
              <span>
                <i className="ol-punkt" style={{ background: farbe }} />
                {name}
              </span>
              <b className="bc-t">{C(wert, 1)}</b>
            </li>
          ))}
        </ul>

        <div className="ov-zw">Woraus die Summe besteht</div>
        <ul className="ol-zeilen">
          <li tabIndex={0} data-bc-tip={`${tage} Spieltage, im Schnitt ${EINSATZ_SCHNITT} eingesetzte Spieler und ein Sieg je Spieltag.`}>
            <span>Siegprämie, erwartet</span>
            <b className="bc-t">{C(siegErwartet)}</b>
          </li>
          <li>
            <span>Treueprämie, falls alle bleiben</span>
            <b className="bc-t">{C(treueMoeglich)}</b>
          </li>
          <li tabIndex={0} data-bc-tip={protokoll.length ? `Zuletzt: ${protokoll.join(" · ")}` : "Noch nichts gezahlt."}>
            <span>Schon gebucht in dieser Saison</span>
            <b className="bc-t">{C(gebucht)}</b>
          </li>
        </ul>

        <div className="ov-zw">Was es bringt</div>
        <div className="ov-zwei">
          <div className="ov-box">
            <span>Moral im Kader</span>
            <b>{moralMittel == null ? "—" : <BcMoralGesicht wert={moralMittel} />}</b>
            <em>{fest > 0 ? "im Schnitt, vor der Prämie" : "im Schnitt, ohne Prämie"}</em>
          </div>
          <div className="ov-box">
            <span>Vorstand</span>
            <b className="bc-t">±0,0</b>
            <em>Vertrauen bleibt gleich</em>
          </div>
        </div>

        <div className="ov-zw">
          Passt es in den Topf? <small>frei sind {C(frei, 1)}</small>
        </div>
        <div className="opr-passt">
          {passt.map((x) => {
            const zuViel = s.gedeckelt && x.kosten > frei + 1e-9;
            return (
              <div
                key={x.name}
                tabIndex={0}
                data-bc-tip={`Kosten je Saison, höchstens ${C(x.kosten)}. ${zuViel ? `Es fehlen ${C(x.kosten - frei)}: die Stufe geht erst, wenn ein Gehalt wegfällt oder der Vorstand mehr freigibt.` : `Danach bleiben ${C(Math.max(0, frei - x.kosten))} im Topf.`}`}
              >
                <span>{x.name}</span>
                <div className="opr-fuell">
                  <i style={{ width: prozentVon(x.kosten), background: zuViel ? "var(--stufe-rot)" : "var(--bc-gold)" }} />
                  <u style={{ left: prozentVon(frei) }} />
                </div>
                <b className={`bc-t ${zuViel ? "is-zu-viel" : ""}`}>{C(x.kosten, 1)}</b>
              </div>
            );
          })}
        </div>
        <p className="opr-hinweis">Der Strich zeigt, was frei ist.</p>

        {ueber ? (
          <p className="ov-warum" data-testid="office-praemien-sperre">
            Die Sperre ist hart: <strong>{C(fest)}</strong> geplant, <strong>{C(frei)}</strong> frei. Weniger wählen oder den Vorstand um Sonderbudget Gehalt bitten.
          </p>
        ) : null}
        {meldung ? <p className={`opr-meldung${meldung.ton === "gut" ? " is-gut" : ""}`}>{meldung.text}</p> : null}
        <button type="button" className="ov-sprich" disabled={!darf || ueber || !geaendert} onClick={speichern} data-testid="office-praemien-speichern">
          Prämien festlegen
        </button>
        <p className="ov-unter">{geaendert ? `Fest geplant ${C(fest)} statt ${C(heute)}. ` : ""}Gilt ab dem nächsten Spieltag, jederzeit änderbar.</p>
      </section>
    </div>
  );
}
