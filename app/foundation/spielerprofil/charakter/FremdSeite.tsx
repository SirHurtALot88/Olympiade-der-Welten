"use client";

import type { ReactNode } from "react";

import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";
import { pronomen } from "@/lib/text/pronomen";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import type { FremdSicht } from "@/lib/persoenlichkeit/charakter-seite-modell";
import { CHARAKTER_BEOBACHTET_AB, CHARAKTER_GESCOUTET_AB } from "@/lib/persoenlichkeit/persoenlichkeit-anzeige";
import { PERSOENLICHKEITS_WERTE, PERSOENLICHKEITS_WERT_NAME } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { Tafel } from "../bausteine";
import { BeziehungsAchse, StufeMarke } from "./EigenSeite";
import { KlubsTafel } from "./KlubsTafel";
import { Netz, type NetzAchse } from "./Netz";
import type { KlubSicht } from "@/lib/klub/klub-sicht";
import { Hv, Kachel, KlassenName, SortKopf, Verdeckt, vz, type HoverInhalt, type Sortierung } from "./teile";
import { Wesenszuege } from "./Wesenszuege";

/**
 * REITER „CHARAKTER“ fuer fremde Spieler (Mockup profil-rest-22-12/charakter.html, Fall „fremd“): nie eine Zahl zum Charakter, nur der Begriff (je nach
 * Scout-Wissen), sichtbare Wesenszuege, oeffentliche Fakten und wie UNSERE Spieler daneben stehen.
 */

export type MerkenKnopf = { verfuegbar: boolean; gemerkt: boolean; umschalten: () => void };

type Zeile = { punkt: "gut" | "warn" | "zu"; titel: ReactNode; unter: string; wert: ReactNode; h?: HoverInhalt | null };

function Liste({ zeilen }: { zeilen: Zeile[] }) {
  return (
    <>
      {zeilen.map((z, i) => (
        <Hv key={i} h={z.h ?? null} className="chk-fz">
          <i className={`is-${z.punkt}`} />
          <span>
            <b>{z.titel}</b>
            <small>{z.unter}</small>
          </span>
          <em>{z.wert}</em>
        </Hv>
      ))}
    </>
  );
}

const nie = <Verdeckt text="nie" />;

export function FremdSeite({
  data,
  sicht,
  band,
  merken,
  onOpenPlayer,
  klubs = null,
  logos,
  gesicht = () => null,
}: {
  data: PlayerDetailDrawerData;
  sicht: FremdSicht;
  /** Band „Vorgeschichte“ zwischen Kacheln und Raster. */
  band: ReactNode;
  merken: MerkenKnopf | null;
  onOpenPlayer?: (id: string) => void;
  klubs?: KlubSicht | null;
  logos?: ReadonlyMap<string, string>;
  /** Portraet-Adresse je Spieler (Liste unserer Spieler). */
  gesicht?: (id: string) => string | null;
}) {
  const name = data.name;
  const p = pronomen(data.gender);
  const klub = data.teamId ? data.teamName : null;
  const [sortUns, setSortUns] = useSeitenStand<Sortierung>("spielerprofil:charakter-unsere", null);
  const [sortWissen, setSortWissen] = useSeitenStand<Sortierung>("spielerprofil:charakter-wissen", null);
  const begriff = sicht.begriff;
  const spannen = data.scoutSpannen ?? null;
  const merkmalText = sicht.begriffMerkmale.map((m) => `${m.name} ${m.wort}`).join(" und ");
  // Nur Achsen, die bei JEDEM Traeger des Begriffs stimmen; der Rest der Definition ist fuer diesen Spieler nicht gesichert.
  const sicherText = Object.entries(sicht.sichereAchsen)
    .map(([k, richtung]) => `${PERSOENLICHKEITS_WERT_NAME[k as keyof typeof PERSOENLICHKEITS_WERT_NAME]} ${richtung}`)
    .join(" und ");
  const gleich = sicht.unsere.filter((z) => z.gruppe === "gleich");
  const gegen = sicht.unsere.filter((z) => z.gruppe === "gegen");
  const dazwischen = sicht.unsere.filter((z) => z.gruppe === "dazwischen");
  const verglichen = sicht.begriffMerkmale.length > 0;
  const sichtbar = sicht.wesenszuege.length;
  const alle = sichtbar + sicht.verdeckteWesenszuege;
  const zuegeNamen = sicht.wesenszuege.map((z) => z.name).join(", ");
  const spanneText = (s: { von: number; bis: number; exakt: boolean } | null | undefined) => (s ? (s.exakt || s.von === s.bis ? String(s.von) : `${s.von} bis ${s.bis}`) : null);
  const staerkeText = spanneText(spannen?.staerke) ?? sicht.beiUns?.staerke ?? null;
  const potenzialText = spanneText(spannen?.potenzial);

  const scoutHover: HoverInhalt = {
    titel: "Scout-Wissen",
    zeilen: [
      [`Unter ${CHARAKTER_BEOBACHTET_AB} %`, "Charakter unbekannt"],
      [`Ab ${CHARAKTER_BEOBACHTET_AB} %`, "Begriff"],
      [`${CHARAKTER_GESCOUTET_AB} %`, "Begriff und Beiwort"],
      ["Zahlen", "nie"],
    ],
    fuss: "Die neun Zahlen gibt es nur im eigenen Kader.",
  };

  const kacheln = (
    <div className="chk-kacheln">
      <Kachel
        testId="charakter-kachel-begriff"
        titel="Charakter"
        wert={begriff ?? "unbekannt"}
        unter={
          sicht.beiwort ? (
            <>
              <b>{sicht.beiwort}</b> · nie eine Zahl
            </>
          ) : (
            <>
              {begriff ? "nur der Begriff" : "noch nicht gesichtet"} · <b>nie eine Zahl</b>
            </>
          )
        }
        h={{
          titel: begriff ? `Begriff: ${begriff}` : "Charakter unbekannt",
          zeilen: [...sicht.begriffMerkmale.map((m) => [m.name, m.wort] as [string, string]), ["Scout-Wissen", `${sicht.wissen} %`]],
          fuss: "Bei fremden Spielern steht nur das Wort. Die neun Zahlen gibt es nur im eigenen Kader.",
        }}
      />
      <Kachel
        testId="charakter-kachel-moral"
        titel="Moral"
        wert={<Verdeckt />}
        unter={klub ? <>kennt nur <b>{klub}</b></> : <>ohne Klub</>}
        h={{ titel: "Moral", zeilen: [["Moral", "verdeckt"], ["Gründe", "verdeckt"], ["Wünsche", "verdeckt"]], fuss: "Moral, Gründe und Wünsche eines fremden Spielers erfährst du nie." }}
      />
      <Kachel
        testId="charakter-kachel-einsaetze"
        titel="Im Einsatz"
        wert={klub && sicht.einsaetze.spieltage > 0 ? `${sicht.einsaetze.spieltageMit} von ${sicht.einsaetze.spieltage}` : "—"}
        unter={klub ? <>Spieltagen mit <b>Einsatz</b></> : "vertragslos"}
        h={{
          titel: "Einsätze diese Saison",
          zeilen: [["Spieltage mit Einsatz", `${sicht.einsaetze.spieltageMit} von ${sicht.einsaetze.spieltage}`], ["Einsätze", String(sicht.einsaetze.spiele)], ["Zugesagte Rolle", "verdeckt"]],
          fuss: "Einsätze sieht jeder. Die Zusage im Vertrag kennt nur der Klub.",
        }}
      />
      <Kachel
        testId="charakter-kachel-beiuns"
        titel={`Bei uns wäre ${p.er}`}
        wert={sicht.beiUns ? <span className="chk-klein">{sicht.beiUns.von === sicht.beiUns.bis ? sicht.beiUns.von : `${sicht.beiUns.von} bis ${sicht.beiUns.bis}`}</span> : "—"}
        unter={
          sicht.beiUns ? (
            <>
              Stärke <b>{sicht.beiUns.staerke}</b> · wir höchstens {sicht.beiUns.unsereHoechste}
            </>
          ) : (
            "Stärke unbekannt"
          )
        }
        h={
          sicht.beiUns
            ? {
                titel: "Rolle bei uns",
                zeilen: [
                  [`${p.Sein("e")} Stärke`, sicht.beiUns.staerke ?? "—"],
                  ["Unser Stärkster", sicht.beiUns.unsereHoechste != null ? String(sicht.beiUns.unsereHoechste) : "—"],
                  ["Rolle bei uns", sicht.beiUns.von === sicht.beiUns.bis ? sicht.beiUns.von : `${sicht.beiUns.von} bis ${sicht.beiUns.bis}`],
                ],
                fuss: "Die Rolle folgt aus der Stärke im Kader. Gerechnet wird nur mit der Stärke, die wir sehen.",
              }
            : null
        }
      />
      <Kachel
        testId="charakter-kachel-beziehungen"
        titel="Beziehungen"
        wert={sicht.beziehungenGefuehrt ? `${sicht.kenntBeziehungen} bekannt` : "—"}
        unter={sicht.beziehungenGefuehrt ? <>aus Sicht <b>unserer</b> Spieler</> : "werden nicht geführt"}
        h={{
          titel: "Beziehungen zu unseren Spielern",
          zeilen: [
            ...sicht.unsere
              .filter((z) => z.beziehung && Math.abs(z.beziehung.hin) >= 10)
              .slice(0, 6)
              .map((z) => [`${z.name} zu ${p.ihm}`, `${vz(z.beziehung!.hin)} · ${z.beziehung!.stufeName}`] as [string, string]),
            [`${p.Sein("e")} Sicht`, "verdeckt"],
          ],
          fuss: "Was unsere Spieler von fremden Spielern halten, wissen wir. Die Gegenseite bleibt verdeckt.",
        }}
      />
      <Kachel
        testId="charakter-kachel-wissen"
        titel="Scout-Wissen"
        wert={`${sicht.wissen} %`}
        unter={sicht.wissen >= CHARAKTER_GESCOUTET_AB ? <>Begriff und <b>Beiwort</b> bekannt</> : <>ab <b>{CHARAKTER_GESCOUTET_AB} %</b> dazu das Beiwort</>}
        h={scoutHover}
      />
    </div>
  );

  const achsen: NetzAchse[] = PERSOENLICHKEITS_WERTE.map((k) => {
    const richtung = sicht.begriffMerkmale.find((m) => m.key === k)?.wort ?? null;
    return {
      key: k,
      zahl: null,
      wort: richtung,
      auffaellig: false,
      hover: {
        titel: PERSOENLICHKEITS_WERT_NAME[k],
        zeilen: richtung
          ? [["Laut Begriff", richtung], ["Zahl", "nur bei eigenen Spielern"]]
          : [["Wissen", "verdeckt"], ["Zahl", "nur bei eigenen Spielern"]],
        fuss: richtung ? `Das gehört zum Begriff „${begriff}“. Gemessen ist es nicht.` : undefined,
      },
    };
  });

  const stufe = sicht.wissen >= CHARAKTER_GESCOUTET_AB ? 2 : sicht.wissen >= CHARAKTER_BEOBACHTET_AB ? 1 : 0;
  const leiter: Array<[string, string]> = [
    [`unter ${CHARAKTER_BEOBACHTET_AB} %`, "unbekannt"],
    [`ab ${CHARAKTER_BEOBACHTET_AB} %`, "Begriff"],
    [`${CHARAKTER_GESCOUTET_AB} %`, "dazu Beiwort"],
    ["Zahlen", "nie"],
  ];

  const sicherZeilen: Zeile[] = [
    begriff
      ? { punkt: "gut", titel: `Begriff ${begriff}`, unter: sicherText || "welche Werte ihn tragen, bleibt offen", wert: "sicher" }
      : { punkt: "warn", titel: "Begriff", unter: `ab ${CHARAKTER_BEOBACHTET_AB} % Scout-Wissen`, wert: <Verdeckt /> },
    ...(sichtbar > 0 ? ([{ punkt: "gut", titel: sichtbar === 1 ? "Ein Wesenszug" : `${sichtbar} Wesenszüge`, unter: zuegeNamen, wert: "sicher" }] as Zeile[]) : []),
    ...(sicht.unterklassen.length > 0 ? ([{ punkt: "gut", titel: "Unterklassen", unter: sicht.unterklassen.join(", "), wert: "sicher" }] as Zeile[]) : []),
    ...(sicht.verdeckteWesenszuege > 0
      ? ([{ punkt: "warn", titel: sichtbar === 0 ? (sicht.verdeckteWesenszuege === 1 ? "Ein Wesenszug" : `${sicht.verdeckteWesenszuege} Wesenszüge`) : sicht.verdeckteWesenszuege === 1 ? "Ein weiterer Wesenszug" : `${sicht.verdeckteWesenszuege} weitere Wesenszüge`, unter: "Scouting deckt sie auf", wert: <Verdeckt /> }] as Zeile[])
      : []),
    { punkt: "zu", titel: "Die neun Werte als Zahl", unter: "gibt es nur im eigenen Kader", wert: nie },
  ];

  const links = (
    <Tafel
      titel="Charakter"
      klein="was wir wissen"
      rechts={<span className="chk-schild">Scout-Wissen {sicht.wissen} %</span>}
      testId="spielerprofil-charakter"
      koerperClass="chk-links"
    >
      <Netz achsen={achsen} kader={null} mitteText={begriff} />
      <Hv h={scoutHover} className="chk-leiter">
        {leiter.map(([ab, was], i) => (
          <span key={ab} className={i === stufe ? "is-an" : i === 3 ? "is-nie" : ""}>
            <small>{ab}{i === stufe ? " · heute" : ""}</small>
            <b>{was}</b>
          </span>
        ))}
      </Hv>
      <div className="chk-absatz">
        <span className="chk-ul">Was wir sicher wissen</span>
      </div>
      <div className="chk-fliste">
        <Liste zeilen={sicherZeilen} />
      </div>
      {merken?.verfuegbar ? (
        <Hv
          className="chk-scout"
          h={{
            titel: merken.gemerkt ? "Auf der Merkliste" : "Auf die Merkliste",
            zeilen: [["Scout-Wissen heute", `${sicht.wissen} %`]],
            fuss: "Merken ändert das Scout-Wissen nicht. Das wächst durch Scout-Aufträge und Beobachtung.",
          }}
        >
          <button type="button" className="spr-kn" aria-pressed={merken.gemerkt} onClick={merken.umschalten} data-testid="charakter-merken">
            {merken.gemerkt ? "Gemerkt" : "Merken"}
          </button>
        </Hv>
      ) : null}
    </Tafel>
  );

  const jeder: Zeile[] = [
    {
      punkt: "gut",
      titel: "Einsätze",
      unter: "Spieltage mit Einsatz diese Saison",
      wert: sicht.einsaetze.spieltage > 0 ? `${sicht.einsaetze.spieltageMit} von ${sicht.einsaetze.spieltage}` : "—",
    },
    { punkt: klub ? "gut" : "warn", titel: "Klub", unter: klub ? "öffentlich" : "ablösefrei zu haben", wert: klub ?? "vertragslos" },
    ...(sicht.bindungen.vertragBis != null
      ? ([{ punkt: sicht.bindungen.vertragBis <= 1 ? "warn" : "gut", titel: "Vertrag", unter: sicht.bindungen.vertragBis <= 1 ? "letztes Vertragsjahr" : "Restlaufzeit", wert: `${sicht.bindungen.vertragBis} ${sicht.bindungen.vertragBis === 1 ? "Saison" : "Saisons"}` }] as Zeile[])
      : []),
    {
      punkt: sicht.liebste ? "gut" : "zu",
      titel: "Liebste Disziplinen",
      unter: sicht.liebste ? "aus der Vorgeschichte" : "noch nicht gesichtet",
      wert: sicht.liebste ? sicht.liebste.map((d) => d.name).join(", ") || "keine" : <Verdeckt />,
    },
    ...(sicht.vorlieben
      ? ([{ punkt: "gut", titel: "Vorlieben im Training", unter: sicht.vorlieben.ungern ? `ungern ${sicht.vorlieben.ungern}` : "gesichtet", wert: sicht.vorlieben.gern.join(", ") || "—" }] as Zeile[])
      : []),
  ];
  const nurKlub: Zeile[] = [
    { punkt: "zu", titel: "Moral", unter: "Zahl und Gesicht", wert: <Verdeckt /> },
    { punkt: "zu", titel: "Gründe der Moral", unter: "was freut und ärgert", wert: <Verdeckt /> },
    { punkt: "zu", titel: "Wünsche an den Klub", unter: "Training, Einsätze, Rolle", wert: <Verdeckt /> },
    { punkt: "zu", titel: "Rolle im Vertrag", unter: "die Zusage", wert: <Verdeckt /> },
    ...(sicht.vorlieben ? [] : ([{ punkt: "zu", titel: "Vorlieben im Training", unter: "gern und ungern", wert: <Verdeckt /> }] as Zeile[])),
  ];

  type WissenZeile = { was: string; heute: ReactNode; voll: ReactNode };
  const wissenZeilen: WissenZeile[] = [
    { was: "Charakter", heute: sicht.beiwort ? "Begriff und Beiwort" : begriff ? "Begriff" : "unbekannt", voll: "Begriff und Beiwort" },
    { was: "Wesenszüge", heute: sicht.verdeckteWesenszuege > 0 ? `${sichtbar} von ${alle}` : alle > 0 ? `alle ${alle}` : "keine", voll: alle > 0 ? `alle ${alle}` : "keine" },
    ...(staerkeText ? [{ was: "Stärke", heute: staerkeText, voll: "genau" }] : []),
    ...(spannen
      ? [
          { was: "Attribute", heute: "einzeln aufgedeckt", voll: "genau" },
          { was: "Eignung je Disziplin", heute: "Spannen", voll: "genau" },
          ...(potenzialText ? [{ was: "Potenzial", heute: potenzialText, voll: "Spanne von 7" }] : []),
        ]
      : []),
    { was: "Moral und Wünsche", heute: nie, voll: nie },
  ];
  const wissenSortiert = sortWissen ? [...wissenZeilen].sort((a, b) => a.was.localeCompare(b.was, "de") * (sortWissen.ab ? -1 : 1)) : wissenZeilen;

  const mitte = (
    <div className="chk-mitte-spalte">
      <Wesenszuege zuege={sicht.wesenszuege} verdeckt={sicht.verdeckteWesenszuege} />
      <Tafel titel="Von außen zu sehen" klein={klub ? "Moral und Gründe kennt nur der Klub" : undefined} rechts={<span className="chk-schild">Moral verdeckt</span>} testId="spielerprofil-charakter-aussen" koerperClass="chk-aussen">
        <div className="chk-fliste">
          <span className="chk-ul">Was jeder sieht</span>
          <Liste zeilen={jeder} />
        </div>
        <div className="chk-fliste">
          <span className="chk-ul">{klub ? "Was nur der Klub weiß" : "Was verdeckt bleibt"}</span>
          <Liste zeilen={nurKlub} />
        </div>
      </Tafel>
      <Tafel titel="Was mehr Wissen aufdeckt" klein="heute und bei vollem Wissen" testId="spielerprofil-charakter-wissen" koerperClass="chk-wissen">
        <div className="chk-wi is-kopf">
          <SortKopf spalte="was" sortierung={sortWissen} onWahl={setSortWissen}>Was</SortKopf>
          <span>heute {sicht.wissen} %</span>
          <span>voll {CHARAKTER_GESCOUTET_AB} %</span>
        </div>
        {wissenSortiert.map((z) => (
          <div key={z.was} className="chk-wi">
            <span>{z.was}</span>
            <span>{z.heute}</span>
            <span>{z.voll}</span>
          </div>
        ))}
      </Tafel>
    </div>
  );

  const sortiert = sortUns
    ? [...sicht.unsere].sort((a, b) => {
        const d =
          sortUns.spalte === "name"
            ? a.name.localeCompare(b.name, "de")
            : sortUns.spalte === "begriff"
              ? a.begriff.localeCompare(b.begriff, "de")
              : sortUns.spalte === "werte"
                ? (a.werte[0]?.wert ?? 0) - (b.werte[0]?.wert ?? 0)
                : (a.beziehung?.hin ?? 0) - (b.beziehung?.hin ?? 0);
        return sortUns.ab ? -d : d;
      })
    : null;
  const gruppen = [
    { titel: "Vom gleichen Schlag", ton: "gut", liste: gleich },
    { titel: "Dazwischen", ton: "", liste: dazwischen },
    { titel: "Gegenpol", ton: "schwer", liste: gegen },
  ].filter((g) => g.liste.length > 0);
  const merkmalKopf = sicht.begriffMerkmale.map((m) => m.name).join(" · ");
  const zeile = (z: FremdSicht["unsere"][number]) => {
    const hover: HoverInhalt = {
      titel: `${z.name} und ${name}`,
      zeilen: [
        ...(z.beziehung
          ? ([
              [`${z.name} zu ${p.ihm}`, `${vz(z.beziehung.hin)} · ${z.beziehung.stufeName}`],
              [`${name} zu ${z.name}`, "verdeckt"],
            ] as Array<[string, string]>)
          : []),
        ...z.werte.map((w) => [`${w.name} von ${z.name}`, String(w.wert)] as [string, string]),
      ],
      fuss: "Die Sicht unserer Spieler kennen wir. Die Gegenseite bleibt verdeckt.",
    };
    return (
      <Hv key={z.id} h={hover} className="chk-mz" testId={`charakter-unser-${z.id}`} onClick={onOpenPlayer ? () => onOpenPlayer(z.id) : undefined} seitlich="links">
        <KlassenName name={z.name} klasse={z.klasse} bild={gesicht(z.id)} />
        <span className="chk-bg">{z.begriff}</span>
        <span>{z.beziehung ? <BeziehungsAchse b={z.beziehung} /> : "–"}</span>
        <span>
          <StufeMarke b={z.beziehung} />
        </span>
        <span className="chk-werte">
          {z.werte.map((w) => (
            <span key={w.name}>
              {w.name} <b>{w.wert}</b>
            </span>
          ))}
        </span>
      </Hv>
    );
  };

  const rechts = (
    <Tafel
      titel={`Würde ${p.er} zu uns passen?`}
      klein={verglichen ? "unser Kader neben dem Begriff" : undefined}
      rechts={<span className="chk-leg"><span><i />unser Spieler zu {p.ihm}</span></span>}
      testId="spielerprofil-charakter-kabine"
      koerperClass="chk-kabine"
    >
      {sicht.unsere.length === 0 ? (
        <div className="is-stumm chk-leer">Ohne eigenen Kader gibt es keinen Vergleich.</div>
      ) : (
        <>
          <div className="chk-fakten">
            <Hv className="chk-fakt" h={{ titel: "Begriff", zeilen: sicht.begriffMerkmale.map((m) => [m.name, m.wort]) }}>
              <span>{p.Sein("")} Begriff</span>
              <b>{begriff ?? "unbekannt"}</b>
              <small>{merkmalText || (begriff ? "kein Wert sticht heraus" : "noch nicht gesichtet")}</small>
            </Hv>
            <Hv className="chk-fakt" h={{ titel: "Vom gleichen Schlag", zeilen: gleich.map((z) => [z.name, z.begriff]) }}>
              <span>Vom gleichen Schlag</span>
              <b>{verglichen ? `${gleich.length} von ${sicht.unsere.length}` : "—"}</b>
              <small>{verglichen ? "ähnlich wie der Begriff" : "kein Vergleich möglich"}</small>
            </Hv>
            <Hv className="chk-fakt" h={{ titel: "Gegenpol", zeilen: gegen.map((z) => [z.name, z.begriff]) }}>
              <span>Gegenpol</span>
              <b>{verglichen ? `${gegen.length} von ${sicht.unsere.length}` : "—"}</b>
              <small>{verglichen ? "das Gegenteil des Begriffs" : "kein Vergleich möglich"}</small>
            </Hv>
          </div>
          <div className="chk-liste">
            <div className="chk-mz is-kopf">
              <SortKopf spalte="name" sortierung={sortUns} onWahl={setSortUns}>Unser Spieler</SortKopf>
              <SortKopf spalte="begriff" sortierung={sortUns} onWahl={setSortUns}>Begriff</SortKopf>
              <SortKopf spalte="beziehung" sortierung={sortUns} onWahl={setSortUns}>Beziehung</SortKopf>
              <SortKopf spalte="stufe" sortierung={sortUns} onWahl={setSortUns}>Stufe</SortKopf>
              {merkmalKopf ? <SortKopf spalte="werte" sortierung={sortUns} onWahl={setSortUns}>{merkmalKopf}</SortKopf> : <span />}
            </div>
            {sortiert
              ? sortiert.map(zeile)
              : verglichen
                ? gruppen.map((g) => (
                    <div key={g.titel} className="chk-gruppe" style={{ flexGrow: g.liste.length }}>
                      <Hv
                        className={`chk-grp is-${g.ton}`}
                        h={{ titel: g.titel, fuss: "Verglichen wird der Begriff des fremden Spielers mit den Zahlen unserer Spieler. Die eigenen Zahlen des fremden Spielers bleiben verdeckt." }}
                      >
                        {g.titel}
                      </Hv>
                      {g.liste.map(zeile)}
                    </div>
                  ))
                : sicht.unsere.map(zeile)}
          </div>
        </>
      )}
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
