"use client";

/**
 * SAISONVERLAUF FÜR FREMDE TEAMS (19.12., Scheibe F2; Mockup `schatten-ligen-teamprofil-19-12.html`, „Entwicklung“ und „Vermögen“).
 * Platz je Saison (mit Liga-Zugehörigkeit), Punkte je Saison (laufende Saison mit Hochrechnung), Vermögen je Saison (Kasse plus Kaderwert).
 * Alle Zahlen kommen aus `lib/foundation/team-reiter-modell.ts`. Abgeschlossene Saisons exakt, die laufende Kasse eines fremden Teams
 * nur als Bereich (schraffiert), nie als wahrer Wert. Erklärungen als Hover, keine Fließtexte. Der Ruf fehlt noch (R1a ist nicht auf `main`).
 */
import { marktwertAnzeigeText } from "@/lib/marktwert/marktwert-anzeige";
import type { CSSProperties } from "react";

import { de } from "@/app/foundation/transfermarkt-modern/tm-format";
import { BcPanel } from "@/components/foundation/broadcast";
import type {
  TeamVerlauf,
  VerlaufPp,
  VerlaufSaison,
} from "@/lib/foundation/team-reiter-modell";

import { f1 } from "./tue-bausteine";

const saisonText = (s: VerlaufSaison) =>
  s.laufend ? `S${s.nr} läuft` : `S${s.nr}`;
const zahl0 = (x: number | null) => (x == null ? "—" : de(Math.round(x), 0));

/** Platz je Saison: Linie, Rang 1 oben; bei Auf- oder Abstieg liegt die niedrigere Liga unter der höheren. */
function PlatzLinie({
  saisons,
  ligaTeams,
}: {
  saisons: VerlaufSaison[];
  ligaTeams: number;
}) {
  const n = Math.max(1, ligaTeams);
  const stufen = Math.max(1, ...saisons.map((s) => s.ligaStufe ?? 1));
  const gesamt = n * stufen;
  const mitPlatz = saisons.map((s) =>
    s.platz != null
      ? (((s.ligaStufe ?? 1) - 1) * n + s.platz - 0.5) / gesamt
      : null,
  );
  const x = (i: number) => ((i + 0.5) / saisons.length) * 100;
  const punkte = mitPlatz.map((y, i) =>
    y == null ? null : ([x(i), y * 100] as const),
  );
  const pfad = punkte
    .filter((p): p is readonly [number, number] => p != null)
    .map((p) => p.join(","))
    .join(" ");
  return (
    <div className="tue-pl" data-testid="tue-platzlinie">
      {stufen > 1
        ? Array.from({ length: stufen }, (_, i) => (
            <span
              key={i}
              className={`tue-pl__band${i % 2 ? " zwei" : ""}`}
              style={
                {
                  top: `${(i / stufen) * 100}%`,
                  height: `${100 / stufen}%`,
                } as CSSProperties
              }
            >
              <small>L{i + 1}</small>
            </span>
          ))
        : null}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={pfad} fill="none" vectorEffect="non-scaling-stroke" />
      </svg>
      {saisons.map((s, i) => {
        const p = punkte[i];
        if (!p) return null;
        return (
          <span
            key={s.seasonId}
            className={`tue-pl__pkt${s.laufend ? " jetzt" : ""}`}
            style={{ left: `${p[0]}%`, top: `${p[1]}%` }}
            title={`${saisonText(s)}: Platz ${s.platz}${s.ligaName ? ` in ${s.ligaName}` : ""}`}
          >
            <b className="bc-t">{s.platz}.</b>
          </span>
        );
      })}
    </div>
  );
}

function Achse({ saisons }: { saisons: VerlaufSaison[] }) {
  return (
    <div
      className="tue-achse"
      style={{
        gridTemplateColumns: `repeat(${saisons.length}, minmax(0, 1fr))`,
      }}
    >
      {saisons.map((s) => (
        <span key={s.seasonId} className={s.laufend ? "jetzt" : undefined}>
          {saisonText(s)}
        </span>
      ))}
    </div>
  );
}

function PunkteBalken({ saisons }: { saisons: VerlaufSaison[] }) {
  const max = Math.max(
    1,
    ...saisons.map((s) => Math.max(s.punkte ?? 0, s.hochrechnung ?? 0)),
  );
  return (
    <div
      className="tue-pb"
      style={{
        gridTemplateColumns: `repeat(${saisons.length}, minmax(0, 1fr))`,
      }}
      data-testid="tue-punktebalken"
    >
      {saisons.map((s) => (
        <div
          key={s.seasonId}
          className="tue-pb__s"
          title={`${saisonText(s)}: ${s.punkte != null ? f1(s.punkte).replace(",0", "") : "—"} Punkte${s.hochrechnung != null ? `, hochgerechnet ${s.hochrechnung} nach ${s.gesamt} Spieltagen` : ""}`}
        >
          <span className="tue-pb__z">
            {s.hochrechnung != null ? (
              <small className="bc-t">Hochr. {s.hochrechnung}</small>
            ) : null}
          </span>
          <div className="tue-pb__bahn">
            {s.hochrechnung != null && s.punkte != null ? <i className="tue-pb__hoch" style={{ height: `${(s.hochrechnung / max) * 100}%` }} /> : null}
            <i className={`tue-pb__bal${s.laufend ? " jetzt" : ""}`} style={{ height: `${((s.punkte ?? 0) / max) * 100}%` }}>
              <b className={`bc-t${s.hochrechnung != null ? " innen" : ""}`}>{s.punkte != null ? f1(s.punkte).replace(",0", "") : "—"}</b>
            </i>
          </div>
        </div>
      ))}
    </div>
  );
}


const BEREICHE: ReadonlyArray<{
  id: Exclude<keyof VerlaufPp, "gesamt">;
  kuerzel: string;
  name: string;
}> = [
  { id: "pow", kuerzel: "POW", name: "Power" },
  { id: "spe", kuerzel: "SPE", name: "Speed" },
  { id: "men", kuerzel: "MEN", name: "Mental" },
  { id: "soc", kuerzel: "SOC", name: "Social" },
];

const ppText = (x: number) => de(Math.round(x * 10) / 10, 1).replace(/,0$/, "");

/**
 * PP des Teams je Saison, aufgeteilt nach den vier Bereichen; hinter jedem Wert steht klein der Ligaplatz in diesem Bereich („#3“, Chris 20.12.): gestapelte Säulen (oben der Bereich ganz oben in der Reihenfolge POW, SPE, MEN, SOC)
 * und darunter eine kleine Tabelle mit denselben Zahlen. Es sind die echten Spieler-PP (nie Tabellenpunkte): abgeschlossene Saisons aus dem Saisonarchiv, die laufende Saison aus dem Punkte-Ledger.
 * Saisons ohne Aufteilung (altes Archiv) bleiben leer.
 */
export function PpBereiche({ saisons }: { saisons: VerlaufSaison[] }) {
  const max = Math.max(1, ...saisons.map((s) => s.pp?.gesamt ?? 0));
  const spalten: CSSProperties = {
    gridTemplateColumns: `calc(3.4 * var(--tsu)) repeat(${saisons.length}, minmax(0, 1fr))`,
  };
  return (
    <div className="tue-pp" data-testid="tue-pp-bereiche">
      <div className="tue-pp__chart" style={spalten}>
        <span className="tue-pp__skala bc-t" title="Summe der PP aller vier Bereiche in der Saison">
          PP
        </span>
        {saisons.map((s) => (
          <div
            key={s.seasonId}
            className="tue-pp__s"
            title={
              s.pp
                ? `${saisonText(s)}: ${ppText(s.pp.gesamt)} PP${s.ppRang?.gesamt != null ? `, Platz ${s.ppRang.gesamt} von ${s.ppRang.von} in der Liga` : ""} (${BEREICHE.map((b) => `${b.kuerzel} ${ppText(s.pp![b.id])}${s.ppRang?.[b.id] != null ? ` #${s.ppRang[b.id]}` : ""}`).join(", ")})`
                : `${saisonText(s)}: keine Aufteilung gespeichert`
            }
          >
            <span className="tue-pp__z bc-t">
              {s.pp ? ppText(s.pp.gesamt) : "—"}
              {s.ppRang?.gesamt != null ? <small className="tue-pp__rang">#{s.ppRang.gesamt}</small> : null}
            </span>
            <div className="tue-pp__bahn">
              {s.pp ? (
                <div
                  className={`tue-pp__saeule${s.laufend ? " jetzt" : ""}`}
                  style={{ height: `${(s.pp.gesamt / max) * 100}%` }}
                >
                  {BEREICHE.map((b) => (
                    <i
                      key={b.id}
                      className={`tue-pp__teil ${b.id}`}
                      style={{ flexGrow: s.pp![b.id] }}
                    />
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        ))}
      </div>
      <div className="tue-pp__tab" role="table" aria-label="PP je Bereich und Saison">
        {BEREICHE.map((b) => (
          <div key={b.id} className="tue-pp__zeile" style={spalten} role="row">
            <span className="tue-pp__name" title={`${b.name}: PP aus den Disziplinen dieses Bereichs`}>
              <i className={`tue-pp__punkt ${b.id}`} />
              {b.kuerzel}
            </span>
            {saisons.map((s) => (
              <span
                key={s.seasonId}
                className={`bc-t r${s.laufend ? " jetzt" : ""}`}
                title={
                  s.pp && s.pp.gesamt > 0
                    ? `${saisonText(s)} ${b.name}: ${ppText(s.pp[b.id])} PP, ${Math.round((s.pp[b.id] / s.pp.gesamt) * 100)} % der Saison${s.ppRang?.[b.id] != null ? `, Platz ${s.ppRang[b.id]} von ${s.ppRang.von} in der Liga` : ""}`
                    : undefined
                }
              >
                {s.pp ? ppText(s.pp[b.id]) : "—"}
                {s.ppRang?.[b.id] != null ? <small className="tue-pp__rang">#{s.ppRang[b.id]}</small> : null}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Spannen-Spiel, laufende Saison eines fremden Teams: „201–612“; sonst `null`. */
const kaderText = (s: VerlaufSaison) => (s.kaderwertSpanne ? marktwertAnzeigeText({ ...s.kaderwertSpanne, exakt: false }, 0) : null);

/** Kasse (Gold) auf Kaderwert (Blau). Die laufende Kasse eines fremden Teams ist schraffiert und trägt die Spanne. */
export function VermoegenBalken({ saisons }: { saisons: VerlaufSaison[] }) {
  const summe = (s: VerlaufSaison) =>
    (s.kaderwert ?? 0) + Math.max(0, s.kasse.hoehe ?? 0);
  const max = Math.max(
    1,
    ...saisons.map((s) =>
      s.kasse.exakt ? summe(s) : (s.kaderwert ?? 0) + (s.kasse.bis ?? 0),
    ),
  );
  return (
    <div
      className="tue-vm"
      style={{
        gridTemplateColumns: `repeat(${saisons.length}, minmax(0, 1fr))`,
      }}
      data-testid="tue-vermoegen"
    >
      {saisons.map((s) => {
        const kasse = Math.max(
          0,
          s.kasse.exakt ? (s.kasse.wert ?? 0) : (s.kasse.hoehe ?? 0),
        );
        const kasseH = s.kasse.exakt
          ? kasse
          : Math.max(0, (s.kasse.bis ?? 0) - (s.kasse.von ?? 0));
        const unten = s.kasse.exakt ? 0 : Math.max(0, s.kasse.von ?? 0);
        return (
          <div
            key={s.seasonId}
            className="tue-vm__s"
            title={`${saisonText(s)}: Kaderwert ${kaderText(s) ?? f1(s.kaderwert)} C, Kasse ${s.kasse.text ?? "—"} C${s.kasse.exakt ? "" : " (Bereich, im Nebel)"}`}
          >
            <span className="tue-vm__z bc-t">{s.kasse.text ?? "—"}</span>
            <div className="tue-vm__bahn">
              {kasseH > 0 ? (
                <i
                  className={`tue-vm__kasse${s.kasse.exakt ? "" : " nebel"}`}
                  style={{
                    height: `${(kasseH / max) * 100}%`,
                    bottom: `${(((s.kaderwert ?? 0) + unten) / max) * 100}%`,
                  }}
                />
              ) : null}
              {!s.kasse.exakt && unten > 0 ? (
                <i
                  className="tue-vm__kasse fest"
                  style={{
                    height: `${(unten / max) * 100}%`,
                    bottom: `${((s.kaderwert ?? 0) / max) * 100}%`,
                  }}
                />
              ) : null}
              <i
                className="tue-vm__wert"
                style={{ height: `${((s.kaderwert ?? 0) / max) * 100}%` }}
              >
                <b className="bc-t">{kaderText(s) ?? zahl0(s.kaderwert)}</b>
              </i>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function VermoegenKopf({ verlauf }: { verlauf: TeamVerlauf }) {
  return (
    <>
      <span
        className="tsm-tag"
        title="Kaderwert plus Kasse der laufenden Saison; die Kasse fremder Teams liegt im Nebel, daher nur ungefähr"
      >
        {verlauf.vermoegenSpanne
          ? `${marktwertAnzeigeText({ ...verlauf.vermoegenSpanne, exakt: false }, 0)} C`
          : verlauf.vermoegen != null
            ? `${verlauf.vermoegenCa ? "ca. " : ""}${de(Math.round(verlauf.vermoegen), 0)} C`
            : "—"}
      </span>
      <span className="tue-legende">
        <i className="gold" />
        Kasse <i className="blau" />
        Kaderwert
      </span>
    </>
  );
}

export default function TeamVerlaufPanels({
  verlauf,
  zurueck,
}: {
  verlauf: TeamVerlauf;
  /** Zurück zu „Heute gegen uns“ (nur beim Tagesgegner). */
  zurueck?: () => void;
}) {
  const s = verlauf.saisons;
  const jetzt = s.find((x) => x.laufend) ?? s.at(-1) ?? null;
  const vor = s.filter((x) => x !== jetzt).at(-1) ?? null;
  if (s.length === 0 || !jetzt) {
    return (
      <div className="tue-links">
        <BcPanel
          className="tue-entw"
          titel="Entwicklung"
          kopfInhalt={<span className="tue-hinweis">über die Saisons</span>}
        >
          <p className="tue-leer">Noch keine Saison gebucht.</p>
        </BcPanel>
      </div>
    );
  }
  return (
    <div className="tue-links" data-testid="team-ueberblick-verlauf">
      {zurueck ? (
        <button type="button" className="tue-zurueck" onClick={zurueck} data-testid="ue-links-heute">
          ‹ Heute gegen uns
        </button>
      ) : null}
      <BcPanel
        className="tue-entw"
        titel="Entwicklung"
        kopfInhalt={
          <>
            <span className="tue-hinweis">über die Saisons</span>
            <span
              className="tue-legende"
              title="Der Platz zählt in der Liga der jeweiligen Saison; die niedrigere Liga liegt unter der höheren"
            >
              Platz in der Liga
            </span>
          </>
        }
        data-testid="team-ueberblick-entwicklung"
      >
        <div className="tue-er">
          <div
            className="tue-er__kopf"
            title="Platz in der Tabelle der eigenen Liga zum Saisonende, bei der laufenden Saison der aktuelle Platz"
          >
            <small>Platz</small>
            <strong className="bc-t">
              {jetzt.platz != null ? `${jetzt.platz}.` : "—"}
            </strong>
            <span>
              {vor?.platz != null
                ? `Vorsaison ${vor.platz}.`
                : `von ${verlauf.ligaTeams}`}
            </span>
          </div>
          <div className="tue-er__chart">
            <PlatzLinie saisons={s} ligaTeams={verlauf.ligaTeams} />
          </div>
        </div>
        <div className="tue-er">
          <div
            className="tue-er__kopf"
            title="Punkte der Saison; bei der laufenden Saison als Hochrechnung auf alle Spieltage (Punkte je gespieltem Spieltag mal Spieltage der Saison)"
          >
            <small>Punkte</small>
            <strong className="bc-t">
              {jetzt.punkte != null ? f1(jetzt.punkte).replace(",0", "") : "—"}
            </strong>
            <span>
              {vor?.punkte != null
                ? `Vorsaison ${f1(vor.punkte).replace(",0", "")}`
                : jetzt.gespielt != null
                  ? `nach ${jetzt.gespielt} Spieltagen`
                  : " "}
            </span>
          </div>
          <div className="tue-er__chart">
            <PunkteBalken saisons={s} />
          </div>
        </div>
        <Achse saisons={s} />
      </BcPanel>

      <BcPanel
        className="tue-ppp"
        titel="PP nach Bereichen"
        kopfInhalt={
          <>
            <span className="tue-legende" title="Die PP der Saison, aufgeteilt nach den vier Bereichen">
              {BEREICHE.map((b) => (
                <span key={b.id} className="tue-legende__e">
                  <i className={`tue-pp__punkt ${b.id}`} />
                  {b.kuerzel}
                </span>
              ))}
            </span>
          </>
        }
        data-testid="team-ueberblick-pp"
      >
        <PpBereiche saisons={s} />
        <Achse saisons={s} />
      </BcPanel>

      <BcPanel
        className="tue-vmp"
        titel="Vermögen"
        kopfInhalt={<VermoegenKopf verlauf={verlauf} />}
        data-testid="team-ueberblick-vermoegen"
      >
        <div className="tue-vmp__chart">
          <VermoegenBalken saisons={s} />
          <Achse saisons={s} />
        </div>
      </BcPanel>
    </div>
  );
}
