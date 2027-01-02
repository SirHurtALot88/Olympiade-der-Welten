"use client";

/**
 * KADER-SEITE nach der Skizze vom 02.01. (`07-kader.png`): große Karten mit festen Plätzen, rechts der gewählte Spieler, unten der
 * Teamrang je Disziplin. Reine Anzeige: alle Zahlen kommen aus den vorhandenen Rechenstellen (gezeigt = gebucht), die Rechte und
 * Knopf-Zustände liefert `TeamModern.tsx`.
 */
import { useState, type CSSProperties, type ReactNode } from "react";

import { getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import KlassenFarbTag, { klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import { BcFormPfeil, BcMoralGesicht, NamenLink } from "@/components/foundation/broadcast";
import { LeidenMarken } from "@/components/foundation/leiden";
import { PassendText } from "@/components/foundation/PassendText";
import { ForderungsMarke } from "@/app/foundation/shared/ForderungsMarke";
import { getGrossePortraetUrl } from "@/lib/data/mediaAssets";
import { formatPpKarte, type KnopfStatus } from "@/lib/foundation/team-seite-karten";
import { BELASTUNG_GRENZEN_7, stufeFuer, stufenKlasse } from "@/lib/foundation/stufen-farbe";
import type { TeamAchse } from "@/lib/foundation/team-seite-modell";
import type { SpielerPpEinsaetze } from "@/lib/foundation/team-pp-einsaetze";
import type { FormMoralAnzeige } from "@/lib/lineups/form-moral-anzeige";
import type { ForderungsAnzeige } from "@/lib/morale/forderungs-anzeige";
import type { GameState } from "@/lib/data/olyDataTypes";

import "./kader-uebersicht.css";

const ACHSEN: ReadonlyArray<{ key: TeamAchse; kuerzel: string }> = [
  { key: "pow", kuerzel: "POW" },
  { key: "spe", kuerzel: "SPE" },
  { key: "men", kuerzel: "MEN" },
  { key: "soc", kuerzel: "SOC" },
];

const de = (x: number, stellen = 1) => x.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });

/** Eine Zahl in Stufenfarbe (Farbkonzept: die Farbe kommt immer aus `stufeFuer`). */
const farbklasse = (wert: number | null | undefined, feld: readonly number[], wenigerIstBesser = false) =>
  stufenKlasse(stufeFuer({ wert, skala: "liga", feld, wenigerIstBesser })?.farbe ?? null);

export type KarteDaten = {
  id: string;
  entryId: string;
  name: string;
  className: string;
  race: string | null;
  portrait: string | null;
  /** Gesamtwert bzw. Mitte der Stärke-Spanne (nur zum Färben). */
  ovr: number | null;
  ovrText: string;
  fm: FormMoralAnzeige | null;
  /** Saison-PP aus dem Punkte-Ledger. */
  pp: SpielerPpEinsaetze | null;
  /** Bereichswerte (Schnitt der je fünf Disziplinen): Zahl zum Färben und Text. */
  achsen: Array<{ wert: number | null; text: string }>;
  belastung: number | null;
  muede: boolean;
  kapitaen: boolean;
  verletztRest: string | null;
  verletztText: string | null;
  zuHaben: string | null;
  /** „läuft aus“: letzte Vertragssaison oder `null`, wenn der Vertrag weiterläuft. */
  laeuftAus: boolean;
  karriereEnde: boolean;
  leihe: boolean;
  gemerkt: boolean;
  forderungen: ForderungsAnzeige[] | null;
  alter: number | null;
};

export type DisziplinWert = { id: string; name: string; achse: TeamAchse; sortWert: number; text: string; feld: readonly number[]; stamm: boolean };

export type RechtsDaten = {
  charakter: string | null;
  disziplinen: DisziplinWert[];
  stammplaetze: number;
  vertragBis: number | null;
  /** Gehalt je Saison; `null` = nicht sichtbar. */
  gehalt: number | null;
  gehaltJeSpieltag: number | null;
  vertragsform: string;
  marktwert: string;
  /** Marktwert heute minus Kaufpreis; `null` ohne Kaufpreis oder im Nebel. */
  seitKauf: number | null;
};

export type RangZeile = { id: string; name: string; achse: TeamAchse; rang: number | null };

export function Bild({ url, name, sizes }: { url: string | null; name: string; sizes: string }) {
  const gross = getGrossePortraetUrl(url);
  const [ohneGross, setOhneGross] = useState(false);
  const [kaputt, setKaputt] = useState(false);
  if (!url || kaputt) return <span className="ku-ini" aria-hidden="true">{name.slice(0, 1)}</span>;
  const mitGross = gross && !ohneGross;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={mitGross ? "srcset" : "src"}
      className="ku-art"
      src={url}
      srcSet={mitGross ? `${url} 400w, ${gross} 1024w` : undefined}
      sizes={mitGross ? sizes : undefined}
      alt=""
      decoding="async"
      onError={() => (mitGross ? setOhneGross(true) : setKaputt(true))}
    />
  );
}

/** PP eines Bereichs wie auf der Karte: `null` ohne Einsatz in diesem Bereich. */
export const bereichsPp = (pp: SpielerPpEinsaetze | null, achse: TeamAchse): number | null =>
  pp && pp.jeDisziplin.some((d) => d.achse === achse) ? pp.achsen[achse] : null;

const besterBereich = (pp: SpielerPpEinsaetze | null) => Math.max(0, ...ACHSEN.map((a) => bereichsPp(pp, a.key) ?? 0));

/** PP unter dem Bereichswert, bester Bereich gelb. */
function BereichsPp({ pp, achse, kuerzel }: { pp: SpielerPpEinsaetze | null; achse: TeamAchse; kuerzel: string }) {
  const wert = bereichsPp(pp, achse);
  const beste = besterBereich(pp);
  return (
    <b className={`bc-t ku-ap${wert == null ? " leer" : wert === beste && beste > 0 ? " top" : ""}`} title={`PP in ${kuerzel} in dieser Saison`}>
      {wert == null ? "–" : de(wert)}
    </b>
  );
}

function Muedigkeit({ karte }: { karte: KarteDaten }) {
  if (karte.belastung == null) return <div className="ku-muede" />;
  return (
    <div
      className={`ku-muede ${stufenKlasse(stufeFuer({ wert: karte.belastung, skala: "fest", grenzen: BELASTUNG_GRENZEN_7, wenigerIstBesser: true })?.farbe ?? null)}`}
      data-testid="team-karte-erschoepfung"
      title={`Müdigkeit ${Math.round(karte.belastung)}${karte.muede ? " (müde)" : ""}: weniger ist besser`}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6M6 7v10M6 12h12M18 7v10M21 9v6" /></svg>
      <span><i style={{ width: `${Math.max(2, Math.min(100, karte.belastung))}%` }} /></span>
    </div>
  );
}

/** Zellen der Liste: Porträt, Bereichswerte mit PP, Form, Moral, Müdigkeit. Dieselben Bausteine wie auf der Karte. */
export function ListenPortraet({ karte }: { karte: KarteDaten }) {
  const farbe = klassenKartenfarbe(karte.className)?.farbe;
  return (
    <span className="ku-lbild" style={farbe ? ({ "--kf": farbe } as CSSProperties) : undefined}>
      <Bild url={karte.portrait} name={karte.name} sizes="48px" />
    </span>
  );
}

export function ListenBereiche({ karte, achsenFelder }: { karte: KarteDaten; achsenFelder: ReadonlyArray<readonly number[]> }) {
  return (
    <>
      {ACHSEN.map((a, i) => (
        <td key={a.key} className="ku-lb" data-testid={`team-liste-${a.key}`}>
          <span className={`bc-t ku-wert ${farbklasse(karte.achsen[i]!.wert, achsenFelder[i]!)}`} style={{ "--c": `var(--bereich-${a.key})` } as CSSProperties}>
            {karte.achsen[i]!.text}
          </span>
          <BereichsPp pp={karte.pp} achse={a.key} kuerzel={a.kuerzel} />
        </td>
      ))}
    </>
  );
}

export function ListenZustand({ karte }: { karte: KarteDaten }) {
  return (
    <>
      <td className="ku-lz">
        {karte.fm?.formVerfuegbar ? <span title={`Form: ${karte.fm.formWort}`}><BcFormPfeil stufe={karte.fm.formStufe} /></span> : "—"}
      </td>
      <td className="ku-lz">{karte.fm?.moral != null ? <BcMoralGesicht wert={karte.fm.moral} mitZahl={false} groesse={20} /> : "—"}</td>
      <td className="ku-lz ku-lm">{karte.belastung != null ? <Muedigkeit karte={karte} /> : "—"}</td>
    </>
  );
}

export function KaderKarten({
  karten,
  spalten,
  gewaehlt,
  onWaehle,
  onProfil,
  gameState,
  viewerTeamId,
  ovrName,
  ovrFeld,
  achsenFelder,
  frei,
}: {
  karten: KarteDaten[];
  spalten: number;
  gewaehlt: string | null;
  onWaehle: (id: string) => void;
  onProfil: (id: string, entryId: string) => void;
  gameState: GameState;
  viewerTeamId: string | null;
  ovrName: string;
  ovrFeld: readonly number[];
  achsenFelder: ReadonlyArray<readonly number[]>;
  /** Freie Plätze im Raster. */
  frei: ReactNode;
}) {
  return (
    <div className="ku-karten" style={{ "--sp": spalten } as CSSProperties} data-testid="team-kartenraster">
      {karten.map((k) => {
        const farbe = klassenKartenfarbe(k.className)?.farbe;
        return (
          <article
            key={k.entryId}
            className={`ku-karte${gewaehlt === k.id ? " is-gewaehlt" : ""}${k.verletztRest != null || k.karriereEnde ? " is-grau" : ""}`}
            style={farbe ? ({ "--kf": farbe } as CSSProperties) : undefined}
            tabIndex={0}
            aria-label={k.name}
            aria-current={gewaehlt === k.id ? "true" : undefined}
            data-testid="team-karte"
            data-player-id={k.id}
            onClick={() => onWaehle(k.id)}
            onKeyDown={(e) => {
              if (e.key === " ") return;
              if (e.key === "Enter" && e.target === e.currentTarget) onProfil(k.id, k.entryId);
            }}
          >
            <div className="ku-bild">
              <Bild url={k.portrait} name={k.name} sizes={`calc(80vw / ${spalten})`} />
              {k.kapitaen ? <span className="ku-kap">★ Kapitän</span> : null}
              <div className="ku-marken">
                {k.verletztRest != null ? (
                  <span className="ku-m rot" data-testid="team-karte-verletzung" title={k.verletztText ?? undefined}>⚠ {k.verletztRest}</span>
                ) : null}
                {/* Sportinvalide: die Verletzungs-Marke sagt schon „Karriereende“. */}
                {k.karriereEnde && !k.verletztRest?.includes("Karriereende") ? <span className="ku-m rot">⚠ Karriereende</span> : null}
                {k.zuHaben != null ? <span className="ku-m blau" title={k.zuHaben}>⇄ zu haben</span> : null}
                {k.laeuftAus ? <span className="ku-m gold">läuft aus</span> : null}
                {k.leihe ? <span className="ku-m" data-testid="team-karte-leihe">Leihspieler</span> : null}
                <LeidenMarken gameState={gameState} playerId={k.id} viewerTeamId={viewerTeamId} />
                {k.forderungen ? <ForderungsMarke forderungen={k.forderungen} kompakt /> : null}
              </div>
            </div>
            <div className="ku-info">
              <PassendText as="h3" mindest={0.7}>
                <NamenLink onOpen={() => onProfil(k.id, k.entryId)} titel={`${k.name} · Spielerprofil öffnen`} testId="team-karte-name">
                  {k.name}
                </NamenLink>
              </PassendText>
              <div className="ku-kopfzeile">
                <b className={`ku-ovr bc-t ${farbklasse(k.ovr, ovrFeld)}`}>{k.ovrText}</b>
                <small>{ovrName}</small>
                {k.fm?.formVerfuegbar ? (
                  <span className="ku-form" title={`Form: ${k.fm.formWort}`}><BcFormPfeil stufe={k.fm.formStufe} /></span>
                ) : null}
                {k.fm?.moral != null ? <BcMoralGesicht wert={k.fm.moral} mitZahl={false} groesse={18} /> : null}
                <span className="ku-pp" title="Player Points der laufenden Saison">
                  <b className="bc-t">{formatPpKarte(k.pp?.pp ?? null)}</b> <small>PP</small>
                </span>
              </div>
              <div className="ku-gitter">
                <small>Wert</small>
                {ACHSEN.map((a, i) => (
                  <b key={a.key} className={`bc-t ku-wert ${farbklasse(k.achsen[i]!.wert, achsenFelder[i]!)}`} style={{ "--c": `var(--bereich-${a.key})` } as CSSProperties} title={`${a.kuerzel}: Schnitt der fünf Disziplinen`}>
                    {k.achsen[i]!.text}
                  </b>
                ))}
                <small>PP</small>
                {ACHSEN.map((a) => (
                  <BereichsPp key={a.key} pp={k.pp} achse={a.key} kuerzel={a.kuerzel} />
                ))}
              </div>
              <Muedigkeit karte={k} />
            </div>
          </article>
        );
      })}
      {frei}
    </div>
  );
}

export function SpielerSpalte({
  karte,
  daten,
  eigenesTeam,
  verkaufen,
  verlaengern,
  onVerkaufen,
  onVerlaengern,
  onProfil,
  onMerken,
  transferliste,
}: {
  karte: KarteDaten;
  daten: RechtsDaten;
  eigenesTeam: boolean;
  /** `null`: kein Verwalten (fremdes Team). */
  verkaufen: KnopfStatus | null;
  verlaengern: KnopfStatus | null;
  onVerkaufen: () => void;
  onVerlaengern: () => void;
  onProfil: () => void;
  onMerken?: () => void;
  transferliste: ReactNode;
}) {
  const farbe = klassenKartenfarbe(karte.className)?.farbe;
  const pp = karte.pp;
  const punkte = pp?.jeDisziplin ?? [];
  const gezeigt = punkte.slice(0, 8);
  return (
    <aside className="ku-rechts" aria-label={`${karte.name}, Einzelheiten`} data-testid="team-spieler-spalte">
      <div className="ku-wer">
        <span className="ku-wer-bild" style={farbe ? ({ "--kf": farbe } as CSSProperties) : undefined}>
          <Bild url={karte.portrait} name={karte.name} sizes="96px" />
        </span>
        <div>
          <PassendText as="h2" mindest={0.6}>{karte.name}</PassendText>
          <p>
            <KlassenFarbTag className={karte.className} mitAchse={false} />
            {karte.alter != null ? <span data-testid="team-karte-alter"> · {karte.alter} Jahre</span> : null}
          </p>
          {daten.charakter ? <p className="ku-charakter">{daten.charakter}</p> : null}
        </div>
        {onMerken ? (
          <button
            type="button"
            className={`ku-stern${karte.gemerkt ? " is-gemerkt" : ""}`}
            aria-pressed={karte.gemerkt}
            aria-label={karte.gemerkt ? `${karte.name} von der Merkliste nehmen` : `${karte.name} merken`}
            title={karte.gemerkt ? "Von der Merkliste nehmen" : "Merken — bleibt auch nach einem Kauf auf der Liste"}
            onClick={onMerken}
          >
            {karte.gemerkt ? "★" : "☆"}
          </button>
        ) : null}
      </div>

      <header className="ku-h">
        <h3>So gut ist er</h3>
        <small title="Disziplinen, in denen er laut Reiter „Plätze“ einen Einsatzplatz hält">{daten.stammplaetze} Stammplätze</small>
      </header>
      <div className="ku-disz" data-testid="team-spieler-disziplinen">
        {ACHSEN.map((a) => (
          <div key={a.key} style={{ "--c": `var(--bereich-${a.key})` } as CSSProperties}>
            {daten.disziplinen
              .filter((d) => d.achse === a.key)
              .sort((x, y) => y.sortWert - x.sortWert || x.name.localeCompare(y.name, "de"))
              .map((d) => {
                const icon = getDisciplineIconSrc(d.id, d.name);
                return (
                  <span key={d.id} className="ku-d" title={`${d.name}${d.stamm ? " · Stammplatz" : ""}`}>
                    <span>
                      {icon ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={icon} alt="" width={22} height={22} />
                      ) : null}
                      <b className={`bc-t ${farbklasse(d.sortWert, d.feld)}`}>{d.text}</b>
                    </span>
                    <small>{d.name}</small>
                  </span>
                );
              })}
          </div>
        ))}
      </div>

      <header className="ku-h">
        <h3>Vertrag</h3>
      </header>
      <dl className="ku-vertrag">
        <div title={`Letzte Vertragssaison · Vertragsform: ${daten.vertragsform}`}>
          <dt>läuft bis</dt>
          <dd>{daten.vertragBis != null ? `Ende Saison ${daten.vertragBis}` : "—"}</dd>
        </div>
        {eigenesTeam ? (
          <div>
            <dt>Gehalt</dt>
            <dd className="bc-t">
              {daten.gehalt != null ? `${de(daten.gehalt)} C` : "—"}
              {daten.gehaltJeSpieltag != null ? <small> {de(daten.gehaltJeSpieltag, 2)} je Spieltag</small> : null}
            </dd>
          </div>
        ) : null}
        <div>
          <dt>Marktwert</dt>
          <dd className="bc-t">
            {daten.marktwert}
            {daten.seitKauf != null && Math.abs(daten.seitKauf) >= 0.05 ? (
              <em className={daten.seitKauf > 0 ? "plus" : "minus"} title="Veränderung seit dem Kauf">
                {" "}
                {daten.seitKauf > 0 ? "▲" : "▼"} {de(Math.abs(daten.seitKauf))}
              </em>
            ) : null}
          </dd>
        </div>
      </dl>

      <header className="ku-h">
        <h3>Seine Punkte</h3>
        <small>{pp && pp.einsaetze > 0 ? `${pp.einsaetze} ${pp.einsaetze === 1 ? "Einsatz" : "Einsätze"} · ${de(pp.pp)} PP` : "noch kein Einsatz"}</small>
      </header>
      <ul className="ku-punkte" data-testid="team-spieler-punkte">
        {gezeigt.map((d) => {
          const icon = getDisciplineIconSrc(d.disziplinId, d.name);
          return (
            <li key={d.disziplinId} title={`${d.name} · ${d.einsaetze} ${d.einsaetze === 1 ? "Einsatz" : "Einsätze"}`}>
              {icon ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={icon} alt="" width={20} height={20} />
              ) : null}
              <span>{d.name}</span>
              <b className="bc-t">{de(d.pp)}</b>
            </li>
          );
        })}
        {punkte.length > gezeigt.length ? <li className="mehr">+ {punkte.length - gezeigt.length} weitere Disziplinen</li> : null}
      </ul>

      <div className="ku-knoepfe">
        <button type="button" className="ku-knopf breit" onClick={onProfil} data-testid="team-spieler-profil">
          Profil öffnen
        </button>
        {verlaengern ? (
          <button
            type="button"
            className="ku-knopf"
            aria-disabled={!verlaengern.aktiv}
            title={verlaengern.titel}
            aria-label={`${karte.name} verlängern`}
            data-testid="team-karte-verlaengern"
            onClick={() => verlaengern.aktiv && onVerlaengern()}
          >
            Verlängern
          </button>
        ) : null}
        {verkaufen ? (
          <button
            type="button"
            className="ku-knopf"
            disabled={!verkaufen.aktiv}
            title={verkaufen.titel}
            aria-label={`${karte.name} verkaufen`}
            data-testid="team-karte-verkaufen"
            onClick={() => verkaufen.aktiv && onVerkaufen()}
          >
            Verkaufen
          </button>
        ) : null}
        {transferliste}
      </div>
    </aside>
  );
}

/** Teamrang je Disziplin (Rang 1 ist der beste), nach Bereichen gruppiert; heutige Disziplinen sind gerahmt. */
export function KaderRangLeiste({ zeilen, heute, feldGroesse, feldName }: { zeilen: readonly RangZeile[]; heute: ReadonlySet<string>; feldGroesse: number; feldName: string }) {
  const feld = Array.from({ length: feldGroesse }, (_, i) => i + 1);
  return (
    <section className="ku-leiste" aria-label={`Rang unseres Kaders je Disziplin in ${feldName}`} data-testid="team-disziplin-leiste">
      {ACHSEN.map((a) => (
        <div key={a.key} style={{ "--c": `var(--bereich-${a.key})` } as CSSProperties}>
          {zeilen
            .filter((z) => z.achse === a.key)
            .map((z) => {
              const icon = getDisciplineIconSrc(z.id, z.name);
              return (
                <span key={z.id} className={heute.has(z.id) ? "is-heute" : undefined} data-testid="ue-disziplin" title={`${z.name}: Rang ${z.rang ?? "—"} von ${feldGroesse} in ${feldName}${heute.has(z.id) ? " · heute am Spieltag" : ""}`}>
                  {icon ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={icon} alt="" width={26} height={26} />
                  ) : null}
                  <b className={`bc-t ${farbklasse(z.rang, feld, true)}`}>{z.rang != null ? `${z.rang}.` : "—"}</b>
                  <small>{z.name}</small>
                </span>
              );
            })}
        </div>
      ))}
    </section>
  );
}
