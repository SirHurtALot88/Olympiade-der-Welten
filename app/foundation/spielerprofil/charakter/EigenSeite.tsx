"use client";

import type { CSSProperties, ReactNode } from "react";

import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";
import { pronomen } from "@/lib/text/pronomen";
import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { BcMoralGesicht } from "@/components/foundation/broadcast";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import type { EigenSicht, Beziehungsbild, MitSpieler } from "@/lib/persoenlichkeit/charakter-seite-modell";
import { PERSOENLICHKEIT_AUFFAELLIG, PERSOENLICHKEITS_WERTE } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { traitAnzeige } from "@/lib/traits/trait-anzeige";
import { familienWort } from "@/lib/beziehungen/familie";
import { Tafel } from "../bausteine";
import { MoralGruende, MoralVerlauf } from "./MoralBild";
import { KlubsKachel, KlubsTafel } from "./KlubsTafel";
import { Netz, type NetzAchse } from "./Netz";
import type { KlubSicht } from "@/lib/klub/klub-sicht";
import { de, Gesicht, Hv, Kachel, KlassenName, SortKopf, vz, Wirk, type HoverInhalt, type Sortierung } from "./teile";
import { Wesenszuege } from "./Wesenszuege";

/** REITER „CHARAKTER“ fuer Spieler des aktiven Managers (Mockup profil-rest-22-12/charakter.html, Fall „s1“). */

const bzPos = (v: number) => Math.max(3, Math.min(97, 50 + (v / 30) * 50));

export function BeziehungsAchse({ b }: { b: Beziehungsbild }) {
  return (
    <span className="chk-bz" aria-hidden="true">
      <i style={{ left: `${bzPos(b.hin)}%` }} />
      {b.zurueck == null ? <em>?</em> : <u style={{ left: `${bzPos(b.zurueck)}%` }} />}
    </span>
  );
}

export function StufeMarke({ b }: { b: Beziehungsbild | null }) {
  if (!b) return <span className="chk-sf">–</span>;
  return (
    <span className="chk-sf" style={{ color: b.farbe, borderColor: b.farbe }}>
      {b.stufeName}
    </span>
  );
}

const STUFEN_HINWEIS = "Alle beginnen bei null. Ab +10 Bekannter, ab +30 Freund, ab −10 Reibung, ab −30 Rivale.";

function MitSpielerZeile({ m, name, bild, onOpenPlayer }: { m: MitSpieler; name: string; bild: string | null; onOpenPlayer?: (id: string) => void }) {
  const hover: HoverInhalt = {
    titel: `${name} und ${m.name}`,
    zeilen: [
      ...(m.beziehung
        ? ([
            [`${name} zu ${m.name}`, `${vz(m.beziehung.hin)} · ${m.beziehung.stufeName}`],
            [`${m.name} zu ${name}`, m.beziehung.zurueck == null ? "verdeckt" : vz(m.beziehung.zurueck)],
          ] as Array<[string, string]>)
        : []),
      ["Abstand im Charakter", `Ø ${de(m.abstand)} Punkte`],
      ...m.groesste.map((u) => [u.name, `${u.wir} : ${u.er}`] as [string, string]),
    ],
    fuss: "Beziehungen wachsen nur aus Begegnungen in echter Nähe: Hilfe, Windschatten, gemeinsame Aktion, Rempler, Foul.",
  };
  return (
    <Hv h={hover} className="chk-mz" testId={`charakter-mit-${m.id}`} onClick={onOpenPlayer ? () => onOpenPlayer(m.id) : undefined} seitlich="links">
      <KlassenName name={m.name} klasse={m.klasse} bild={bild} />
      <span className="chk-bg">{m.begriff}</span>
      <span>{m.beziehung ? <BeziehungsAchse b={m.beziehung} /> : "–"}</span>
      <span>
        <StufeMarke b={m.beziehung} />
      </span>
      <span className="chk-aehn">
        <span className="chk-aehn__bahn">
          <i style={{ width: `${Math.max(0, 100 - m.abstand * 2.5)}%` }} />
        </span>
        <span>
          {m.unterschied.name} <b>{m.unterschied.wir} : {m.unterschied.er}</b>
        </span>
      </span>
    </Hv>
  );
}

export function EigenSeite({
  data,
  sicht,
  gebucht,
  band,
  onOpenPlayer,
  klubs = null,
  logos,
  gesicht = () => null,
}: {
  data: PlayerDetailDrawerData;
  sicht: EigenSicht;
  gebucht: number;
  /** Band „Vorgeschichte“ zwischen Kacheln und Raster. */
  band: ReactNode;
  onOpenPlayer?: (id: string) => void;
  klubs?: KlubSicht | null;
  logos?: ReadonlyMap<string, string>;
  /** Portraet-Adresse je Spieler (Kabine). */
  gesicht?: (id: string) => string | null;
}) {
  const name = data.name;
  const p = pronomen(data.gender);
  const [sortWerte, setSortWerte] = useSeitenStand<Sortierung>("spielerprofil:charakter-werte", null);
  const [sortMit, setSortMit] = useSeitenStand<Sortierung>("spielerprofil:charakter-kabine", null);
  const m = sicht.moral;
  const kap = sicht.kapitaen;
  const auffaellig = sicht.werte.filter((w) => w.auffaellig).sort((a, b) => Math.abs(b.wert - 50) - Math.abs(a.wert - 50)).slice(0, 2);
  const tag = m.vorher ? m.wert! - m.vorher.wert : null;
  const wuenscheErfuellt = sicht.wuensche.filter((w) => w.status === "fulfilled").length;

  const herHover = (w: EigenSicht["werte"][number]): HoverInhalt => {
    const h = w.herleitung;
    const teile: Array<[string, number]> = [
      ["Klasse", h.klasse],
      ["Unterklassen", h.unterklassen],
      ["Attribute", h.attribute],
      ["Gesinnung", h.gesinnung],
      ["Ausprägung", h.auspraegung],
    ];
    return {
      titel: w.name,
      zeilen: [
        ["Ausgangswert", String(h.basis)],
        ...h.traitBeitraege.map((b) => [traitAnzeige(b.name), vz(b.delta)] as [string, string]),
        ...teile.filter(([, v]) => Math.abs(v) >= 0.5).map(([n, v]) => [n, vz(Math.round(v))] as [string, string]),
        ...(h.festgelegt === undefined ? [] : [["Festgelegt", String(h.festgelegt)] as [string, string]]),
        ["Heute", String(w.wert)],
        ["Veränderung", h.praegung !== 0 ? vz(h.praegung) : "noch keine"],
        ["Kader-Schnitt", String(w.kaderSchnitt)],
        ["Rang im Kader", `${w.rang}. von ${sicht.rolle.kader}`],
      ],
      fuss: "Der Wert kann sich ändern: höchstens 10 je Saison, 30 über die ganze Laufbahn. Am Ende wird auf 1 bis 100 begrenzt.",
    };
  };

  const achsen: NetzAchse[] = PERSOENLICHKEITS_WERTE.map((k) => {
    const w = sicht.werte.find((x) => x.key === k)!;
    return { key: k, zahl: w.wert, wort: null, auffaellig: w.auffaellig != null, hover: herHover(w) };
  });

  const werteSortiert = sortWerte
    ? [...sicht.werte].sort((a, b) => {
        const d = sortWerte.spalte === "name" ? a.name.localeCompare(b.name, "de") : sortWerte.spalte === "kader" ? a.kaderSchnitt - b.kaderSchnitt : sortWerte.spalte === "rang" ? b.rang - a.rang : a.wert - b.wert;
        return sortWerte.ab ? -d : d;
      })
    : sicht.werte;

  const mit = sicht.kabine.mitspieler;
  const mitSortiert = sortMit
    ? [...mit].sort((a, b) => {
        const d =
          sortMit.spalte === "name"
            ? a.name.localeCompare(b.name, "de")
            : sortMit.spalte === "begriff"
              ? a.begriff.localeCompare(b.begriff, "de")
              : sortMit.spalte === "beziehung" || sortMit.spalte === "stufe"
                ? (a.beziehung?.hin ?? 0) - (b.beziehung?.hin ?? 0)
                : b.abstand - a.abstand;
        return sortMit.ab ? -d : d;
      })
    : null;
  const drittel = Math.max(1, Math.round(mit.length / 3));
  const gruppen = [
    { titel: "Ticken ähnlich", ton: "gut", liste: mit.slice(0, drittel) },
    { titel: "Dazwischen", ton: "", liste: mit.slice(drittel, mit.length - drittel) },
    { titel: "Ticken ganz anders", ton: "schwer", liste: mit.slice(Math.max(drittel, mit.length - drittel)) },
  ].filter((g) => g.liste.length > 0);

  const kacheln = (
    <div className={`chk-kacheln${klubs ? " is-sieben" : ""}`}>
      <Kachel
        testId="charakter-kachel-begriff"
        titel="Charakter"
        wert={sicht.begriff}
        unter={
          auffaellig.length > 0 ? (
            <>
              auffällig: {auffaellig.map((w, i) => (
                <span key={w.key}>
                  {i > 0 ? " · " : ""}
                  <b>
                    {w.name} {w.wert}
                  </b>
                </span>
              ))}
            </>
          ) : (
            "kein Wert sticht heraus"
          )
        }
        h={{
          titel: `Begriff: ${sicht.begriff}`,
          zeilen: [
            ...sicht.begriffGruende.map((g) => [`${g.wertName} ${g.richtung}`, `${g.wert} · zählt ${g.gewicht > 1 ? "doppelt" : "einfach"}`] as [string, string]),
            ["Passung zum Begriff", sicht.passung > 0 ? `${Math.round(sicht.passung * 100)} %` : "–"],
          ],
          fuss: "Der Begriff fasst die neun Werte in einem Wort zusammen. Andere Klubs sehen nur dieses Wort, nie die Zahlen.",
        }}
      />
      <Kachel
        testId="charakter-kachel-moral"
        titel="Moral"
        wert={m.wert != null ? <BcMoralGesicht wert={m.wert} mitZahl groesse={24} /> : "—"}
        unter={
          <>
            {tag != null ? (
              <>
                <b className={tag > 0 ? "is-plus" : tag < 0 ? "is-minus" : ""}>{tag > 0 ? "▲ " : tag < 0 ? "▼ " : ""}{vz(tag)}</b> an Spieltag {m.vorher!.spieltag}
                {m.rang != null ? " · " : ""}
              </>
            ) : null}
            {m.rang != null ? (
              <>
                <b>Nr. {m.rang}</b> von {m.kaderWerte.length} im Kader
              </>
            ) : null}
          </>
        }
        h={{
          titel: "Moral",
          zeilen: [
            ...(m.wert != null ? ([["Heute", String(m.wert)]] as Array<[string, string]>) : []),
            ...(m.vorher ? ([["Vor dem letzten Spieltag", String(m.vorher.wert)]] as Array<[string, string]>) : []),
            ...(m.kaderSchnitt != null ? ([["Kader-Schnitt", String(m.kaderSchnitt)]] as Array<[string, string]>) : []),
            ...(m.vertrag ? ([["Stimmung zum Vertrag", m.vertrag]] as Array<[string, string]>) : []),
          ],
          fuss: "Die Gründe stehen in der Tafel Moral.",
        }}
      />
      <Kachel
        testId="charakter-kachel-rolle"
        titel="Rolle"
        wert={sicht.rolle.name}
        unter={<>zugesagt: <b>{sicht.rolle.zugesagt ?? "nichts"}</b></>}
        h={{
          titel: "Rolle im Kader",
          zeilen: [
            ["Aus der Stärke", `${sicht.rolle.ausStaerke} (${sicht.rolle.rang}. von ${sicht.rolle.kader})`],
            ["Erwartet", sicht.rolle.name],
            ["Zugesagt im Vertrag", sicht.rolle.zugesagt ?? "nichts"],
            ["Einsätze diese Saison", `${sicht.rolle.einsaetze} an ${sicht.rolle.spieltage} Spieltagen`],
          ],
          fuss: sicht.rolle.zugesagt ? `Wird die Zusage gebrochen, kostet das Moral (${vz(sicht.rolle.gebrochenMoral)}).` : "Die Rolle folgt aus der Stärke im Kader; Egomanen, Diven und Ehrgeizige erwarten eine Stufe mehr.",
        }}
      />
      <Kachel
        testId="charakter-kachel-kapitaen"
        titel="Kapitän"
        wert={kap ? (kap.id === data.playerId ? "selbst" : kap.name) : "—"}
        unter={kap ? <>{p.sein("e")} Führung <b>{kap.fuehrung}</b> · Teamgeist <b>{kap.teamgeist}</b></> : "kein Kapitän"}
        h={
          kap
            ? {
                titel: "Kapitän und Führung",
                zeilen: [
                  ["Kapitän", kap.name + (kap.vorschlag ? " (Vorschlag)" : "")],
                  ["Führung des Kapitäns", String(kap.kapitaenFuehrung)],
                  [`Führung von ${name}`, String(kap.fuehrung)],
                  [`Teamgeist von ${name}`, String(kap.teamgeist)],
                ],
                fuss: "Führung zählt bei der Kapitänswahl mit 1,0 je 10 Punkte über 50, Teamgeist mit 0,5.",
              }
            : null
        }
      />
      <Kachel
        testId="charakter-kachel-beziehungen"
        titel="Beziehungen"
        wert={sicht.beziehungen.zahlen.length > 0 ? sicht.beziehungen.zahlen.map((z) => `${z.anzahl} ${z.name}`).slice(0, 1).join("") : "keine"}
        unter={sicht.beziehungen.namen.length > 0 ? <b>{sicht.beziehungen.namen.join(", ")}</b> : sicht.beziehungen.gefuehrt ? "wachsen aus den Spielen" : "werden nicht geführt"}
        h={{
          titel: "Beziehungen",
          zeilen: sicht.beziehungen.zahlen.map((z) => [z.name, String(z.anzahl)]),
          fuss: STUFEN_HINWEIS,
        }}
      />
      {klubs ? <KlubsKachel sicht={klubs} /> : null}
      <Kachel
        testId="charakter-kachel-liebt"
        titel="Liebt"
        wert={
          sicht.liebste.length > 0 ? (
            <span className="chk-iks">
              {sicht.liebste.map((d) => (
                <DisziplinIkon key={d.id} disciplineId={d.id} label={d.name} size="1.6em" rand="0" />
              ))}
            </span>
          ) : (
            "—"
          )
        }
        unter={sicht.liebste.length > 0 ? <b>{sicht.liebste.map((d) => d.name).join(", ")}</b> : "keine"}
        h={{
          titel: "Liebste Disziplinen",
          zeilen: sicht.liebste.map((d) => [d.name, d.eignung != null ? `Eignung ${de(d.eignung)}` : "—"]),
          fuss: "Aus der Vorgeschichte, bleibt die ganze Laufbahn.",
        }}
      />
    </div>
  );

  const links = (
    <Tafel
      titel="Charakter"
      klein="neun Werte von 1 bis 100"
      rechts={<span className="chk-leg"><span><i />{name}</span><span><i className="k" />Kader</span><span><i className="m" />Mitte 50</span></span>}
      testId="spielerprofil-charakter"
      koerperClass="chk-links"
    >
      <Netz achsen={achsen} kader={PERSOENLICHKEITS_WERTE.map((k) => sicht.werte.find((w) => w.key === k)!.kaderSchnitt)} mitteText={null} />
      <div className="chk-wt-tab" data-testid="charakter-werte-tabelle">
        <div className="chk-wt-zeile is-kopf">
          <SortKopf spalte="name" sortierung={sortWerte} onWahl={setSortWerte}>Wert</SortKopf>
          <SortKopf spalte="wert" sortierung={sortWerte} onWahl={setSortWerte}>{name}</SortKopf>
          <SortKopf spalte="kader" sortierung={sortWerte} onWahl={setSortWerte}>Kader</SortKopf>
          <SortKopf spalte="rang" sortierung={sortWerte} onWahl={setSortWerte}>Rang</SortKopf>
          <span>Veränd.</span>
        </div>
        {werteSortiert.map((w) => (
          <Hv key={w.key} h={herHover(w)} className="chk-wt-zeile" testId={`charakter-wert-${w.key}`} seitlich="rechts">
            <span>{w.name}</span>
            <b className={w.auffaellig ? "is-auf" : ""}>{w.wert}</b>
            <span className="is-leise">{w.kaderSchnitt}</span>
            <span>{w.rang}. <small>von {sicht.rolle.kader}</small></span>
            <span className="is-stumm">–</span>
          </Hv>
        ))}
      </div>
      <div className="chk-absatz">
        <span className="chk-ul">Woher {p.sein("")} Charakter kommt</span>
      </div>
      <div className="chk-her">
        {sicht.herkunft.filter((h) => h.prozent > 0).map((h) => (
          <Hv key={h.id} h={{ titel: h.name, zeilen: [["Anteil an allen Ausschlägen", `${h.prozent} %`], ["Bei " + name, h.was]], fuss: "Was genau wohin zieht, zeigt der Hover über jedem der neun Werte." }} className={`chk-her__teil is-${h.id}`} style={{ flexGrow: h.prozent } as CSSProperties} />
        ))}
      </div>
      <div className="chk-hl">
        {sicht.herkunft.filter((h) => h.prozent > 0).map((h) => (
          <span key={h.id}>
            <i className={`is-${h.id}`} />
            {h.name} <b>{h.prozent} %</b>
          </span>
        ))}
      </div>
      {sicht.begriffGruende.length > 0 ? (
        <>
          <div className="chk-absatz">
            <span className="chk-ul">Warum „{sicht.begriff}“</span>
          </div>
          {sicht.begriffGruende.map((g) => (
            <Hv
              key={g.wertName}
              className="chk-warum"
              h={{ titel: `${sicht.begriff}: ${g.wertName}`, zeilen: [["Der Begriff verlangt", g.richtung], [`Bei ${name}`, String(g.wert)], ["Gewicht", g.gewicht > 1 ? "doppelt" : "einfach"]] }}
            >
              <i className={g.passt && Math.abs(g.wert - 50) >= PERSOENLICHKEIT_AUFFAELLIG ? "is-gut" : g.passt ? "is-warn" : ""} />
              <span>
                {g.wertName} {g.richtung}
              </span>
              <b>{g.wert}</b>
            </Hv>
          ))}
        </>
      ) : null}
    </Tafel>
  );

  const mitte = (
    <div className="chk-mitte-spalte">
      <Wesenszuege zuege={sicht.wesenszuege} herkunft={sicht.herkunftKarte} />
      <Tafel titel="Moral" klein="mit Gründen" rechts={m.wert != null ? <BcMoralGesicht wert={m.wert} mitZahl groesse={20} /> : null} testId="spielerprofil-charakter-moral" koerperClass="chk-moral">
        <MoralVerlauf moral={m} gebucht={gebucht} />
        <MoralGruende moral={m} />
      </Tafel>
      <Tafel
        titel="Vorlieben und Wünsche"
        klein={sicht.wuensche.length > 0 ? `${wuenscheErfuellt} von ${sicht.wuensche.length} Wünschen erfüllt` : undefined}
        testId="spielerprofil-charakter-vorlieben"
        koerperClass="chk-wz"
      >
        <div className="chk-karte">
          <h4>Liebste Disziplinen<small>bleibt</small></h4>
          {sicht.liebste.map((d) => (
            <Wirk
              key={d.id}
              name={<><DisziplinIkon disciplineId={d.id} label={d.name} size="1.1em" />{d.name}</>}
              wert={<WertKaestchen wert={d.eignung} skala="fest" ohneHover />}
              h={{ titel: d.name, zeilen: [["Eignung", d.eignung != null ? de(d.eignung) : "—"], ...(d.rang != null ? ([["Rang im Kader", `${d.rang}. von ${sicht.rolle.kader}`]] as Array<[string, string]>) : []), ...(d.plaetze != null ? ([["Plätze je Spiel", String(d.plaetze)]] as Array<[string, string]>) : [])] }}
            />
          ))}
          {sicht.liebste.length === 0 ? <div className="is-stumm">keine</div> : null}
        </div>
        <div className="chk-karte">
          <h4>Im Training<small>diese Saison</small></h4>
          {sicht.training ? (
            sicht.training.map((t) => (
              <Wirk
                key={`${t.art}-${t.disziplinId}`}
                name={`${t.art === "gern" ? "Gern" : "Ungern"}: ${t.name}`}
                wert={t.imPlan ? `${vz(t.moral)} Moral` : "nicht im Plan"}
                ton={t.imPlan ? (t.moral > 0 ? "gut" : "schlecht") : ""}
                h={{
                  titel: t.art === "gern" ? "Trainiert gern" : "Trainiert ungern",
                  zeilen: [[t.name, t.imPlan ? `im Plan, ${vz(t.moral)} Moral` : "nicht im Plan"]],
                  fuss: t.art === "gern" ? "Je Saison zwei Disziplinen, die gern trainiert werden." : "Ist die Disziplin nicht im Plan, gibt es keinen Abzug.",
                }}
              />
            ))
          ) : (
            <div className="is-stumm">keine Vorlieben in diesem Spiel</div>
          )}
        </div>
        <div className="chk-karte">
          <h4>Wünsche an dich<small>{sicht.wuensche.length > 0 ? `${wuenscheErfuellt} von ${sicht.wuensche.length}` : ""}</small></h4>
          {sicht.wuensche.slice(0, 3).map((w) => (
            <Wirk
              key={w.id}
              name={w.label}
              wert={w.status === "fulfilled" ? `erfüllt ${vz(w.lohn)}` : w.status === "failed" ? `verfehlt ${vz(-Math.abs(w.strafe))}` : w.status === "at_risk" ? "gefährdet" : "offen"}
              ton={w.status === "fulfilled" ? "gut" : w.status === "failed" || w.status === "at_risk" ? "schlecht" : ""}
              h={{ titel: w.label, zeilen: [["Erfüllt", vz(w.lohn)], ["Verfehlt", vz(-Math.abs(w.strafe))]], fuss: w.detail }}
            />
          ))}
          {sicht.wuensche.length > 3 ? (
            <Wirk name={`und ${sicht.wuensche.length - 3} weitere`} wert="" h={{ titel: "Weitere Wünsche", zeilen: sicht.wuensche.slice(3).map((w) => [w.label, w.status === "fulfilled" ? "erfüllt" : w.status === "failed" ? "verfehlt" : "offen"]) }} />
          ) : null}
          {sicht.wuensche.length === 0 ? <div className="is-stumm">keine Wünsche</div> : null}
        </div>
      </Tafel>
    </div>
  );

  const rechts = (
    <Tafel
      titel="Kabine"
      klein={`mit wem ${p.er} kann`}
      rechts={<span className="chk-leg"><span><i />{p.sein("e")} Sicht</span><span><i className="o" />Gegenseite</span></span>}
      testId="spielerprofil-charakter-kabine"
      koerperClass="chk-kabine"
    >
      <div className="chk-fakten">
        <Hv className="chk-fakt" h={{ titel: "Rolle", zeilen: [["Aus der Stärke", sicht.rolle.ausStaerke], ["Zugesagt", sicht.rolle.zugesagt ?? "nichts"]] }}>
          <span>Rolle</span>
          <b>{sicht.rolle.name}</b>
          <small>{sicht.rolle.rang}. von {sicht.rolle.kader}</small>
        </Hv>
        <Hv className="chk-fakt" h={kap ? { titel: "Kapitän", zeilen: [["Kapitän", kap.name], ["Führung", String(kap.kapitaenFuehrung)]] } : null}>
          <span>Kapitän</span>
          <b className="chk-fakt__wer">{kap ? <><Gesicht bild={gesicht(kap.id)} />{kap.name}</> : "—"}</b>
          <small>{kap ? `Führung ${kap.kapitaenFuehrung} · ${name} ${kap.fuehrung}` : ""}</small>
        </Hv>
        <Hv
          className="chk-fakt"
          h={{
            titel: "Abstand im Charakter",
            zeilen: [...mit.slice(0, 3), ...mit.slice(-3)].filter((x, i, a) => a.indexOf(x) === i).map((x) => [x.name, `Ø ${de(x.abstand)}`]),
            fuss: "Mittlerer Unterschied über alle neun Werte. Die drei nächsten und die drei fernsten.",
          }}
        >
          <span>Abstand zum Kader</span>
          <b>{sicht.kabine.abstand != null ? `${de(sicht.kabine.abstand)} Punkte` : "—"}</b>
          <small>{sicht.kabine.naechster ? <>am nächsten: <span className="chk-wer"><Gesicht bild={gesicht(sicht.kabine.mitspieler[0]!.id)} />{sicht.kabine.naechster}</span></> : ""}</small>
        </Hv>
      </div>
      <div className="chk-liste">
        <div className="chk-mz is-kopf">
          <SortKopf spalte="name" sortierung={sortMit} onWahl={setSortMit}>Mitspieler</SortKopf>
          <SortKopf spalte="begriff" sortierung={sortMit} onWahl={setSortMit}>Begriff</SortKopf>
          <SortKopf spalte="beziehung" sortierung={sortMit} onWahl={setSortMit}>Beziehung</SortKopf>
          <SortKopf spalte="stufe" sortierung={sortMit} onWahl={setSortMit}>Stufe</SortKopf>
          <SortKopf spalte="aehnlich" sortierung={sortMit} onWahl={setSortMit}>Ähnlich · größter Unterschied</SortKopf>
        </div>
        {mitSortiert
          ? mitSortiert.map((x) => <MitSpielerZeile key={x.id} m={x} name={name} bild={gesicht(x.id)} onOpenPlayer={onOpenPlayer} />)
          : gruppen.map((g) => (
              <div key={g.titel} className="chk-gruppe" style={{ flexGrow: g.liste.length }}>
                <Hv className={`chk-grp is-${g.ton}`} h={{ titel: g.titel, fuss: "Je ein Drittel des Kaders nach dem mittleren Unterschied der neun Werte." }}>{g.titel}</Hv>
                {g.liste.map((x) => <MitSpielerZeile key={x.id} m={x} name={name} bild={gesicht(x.id)} onOpenPlayer={onOpenPlayer} />)}
              </div>
            ))}
        {sicht.kabine.gegner.length > 0 ? (
          <>
            {/* Verwandte ausserhalb des Kaders heissen nie „Gegner“. */}
            <div className="chk-grp">{sicht.kabine.gegner.some((g) => familienWort(data.playerId, g.id)) ? "Außerhalb des Kaders" : "Gegner aus den Spielen"}</div>
            {sicht.kabine.gegner.map((g) => (
              <Hv
                key={g.id}
                className="chk-mz"
                testId={`charakter-gegner-${g.id}`}
                onClick={onOpenPlayer ? () => onOpenPlayer(g.id) : undefined}
                seitlich="links"
                h={{ titel: `${name} und ${g.name}`, zeilen: [[`${name} zu ${g.name}`, `${vz(g.beziehung.hin)} · ${g.beziehung.stufeName}`], [`${g.name} zu ${name}`, g.beziehung.zurueck == null ? "verdeckt" : vz(g.beziehung.zurueck)], ["Klub", g.teamName ?? "vertragslos"]], fuss: STUFEN_HINWEIS }}
              >
                <KlassenName name={g.name} klasse={g.klasse} bild={gesicht(g.id)} />
                <span className="chk-bg">{g.teamName ?? "vertragslos"}</span>
                <span><BeziehungsAchse b={g.beziehung} /></span>
                <span><StufeMarke b={g.beziehung} /></span>
                <span />
              </Hv>
            ))}
          </>
        ) : null}
      </div>
    </Tafel>
  );

  return (
    <>
      {kacheln}
      {band}
      <div className="chk-grid">
        {links}
        {mitte}
        {klubs ? (
          <div className="chk-mitte-spalte chk-rechts-spalte">
            <KlubsTafel sicht={klubs} name={name} gender={data.gender} logos={logos ?? new Map()} />
            {rechts}
          </div>
        ) : (
          rechts
        )}
      </div>
    </>
  );
}
