"use client";

/**
 * Office, Ansicht „Bilanz“, der laufende Stand ab Spieltag 1 (Mockup public/mockups/office-neu-22-12/office.html?kachel=bilanz).
 * Links alle Neuzugänge der Saison, rechts wie weit es bis zum nächsten Urteil ist und wie es heute ausfiele.
 *
 * Alle Zahlen kommen aus `rechneTransferBilanzen` (`lib/board/transfer-bilanz.ts`), derselben Rechnung, die der Vorstand nach
 * Spieltag 10 und 20 bucht; hier wird sie nur mit dem heutigen Stand aufgerufen und nichts geschrieben. Das Soll ist damit das
 * der Regel (Liga-Median im Marktwert-Band beim Kauf) und steht erst ab den Mindest-Einsätzen.
 */

import { useMemo, type ReactNode } from "react";

import { BcMoralGesicht } from "@/components/foundation/broadcast";
import type { GameState, TransferBilanzStufe, TransferBilanzZeile } from "@/lib/data/olyDataTypes";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import {
  rechneTransferBilanzen,
  TRANSFER_BILANZ_GEWICHTE,
  TRANSFER_BILANZ_MINDEST_EINSAETZE,
  TRANSFER_BILANZ_STUFEN_WORT,
} from "@/lib/board/transfer-bilanz";
import { CHARAKTER_NAME } from "@/lib/board/transfer-bilanz-texte";
import {
  TRANSFER_BILANZ_HALBZEIT_MAX,
  TRANSFER_BILANZ_HALBZEIT_SUMME,
  TRANSFER_BILANZ_SAISON_MAX,
  TRANSFER_BILANZ_SAISON_SUMME,
  transferBilanzFuerAnlass,
} from "@/lib/board/transfer-bilanz-ziel";
import { transferBilanzLaeuft, transferBilanzWirktFuer } from "@/lib/resolve/transfer-bilanz-regel";
import { C, vz, zahl } from "./office-format";
import { SortKopf, SpielerZelle, sortiereZeilen, useSortierung } from "./office-liste";

import "./office-bilanz.css";

type Spalte = "name" | "abloese" | "gehalt" | "einsaetze" | "pp" | "ppje" | "soll" | "diff" | "mw" | "wert" | "moral" | "urteil";

const STUFEN_KLASSE: Record<TransferBilanzStufe, string> = { 0: "is-zu", 1: "is-warn", 2: "is-warn", 3: "", 4: "is-gut", 5: "is-gut" };
/** Farbe wie gezeigt: was auf eine Stelle gerundet ±0 ist, bleibt neutral. */
const vzKlasse = (v: number | null) => (v == null ? "ol-nix" : v >= 0.05 ? "is-plus" : v <= -0.05 ? "is-minus" : "");
const diffVon = (z: TransferBilanzZeile) => (z.ppJeEinsatz != null && z.sollPpJeEinsatz != null ? z.ppJeEinsatz - z.sollPpJeEinsatz : null);
const wertVon = (z: TransferBilanzZeile) => (z.marktwertJetzt != null && z.abloese > 0 ? z.marktwertJetzt - z.abloese : null);
const summe = (w: Array<number | null>) => w.reduce<number>((a, v) => a + (v ?? 0), 0);
const mitte = (w: Array<number | null>) => {
  const d = w.filter((v): v is number => v != null);
  return d.length ? d.reduce((a, v) => a + v, 0) / d.length : null;
};

export function OfficeBilanzLaufend({
  gameState,
  teamId,
  onOeffneProfil,
  kopfZusatz,
}: {
  gameState: GameState;
  teamId: string;
  onOeffneProfil?: (playerId: string) => void;
  /** Umschalter zur gebuchten Bilanz, sobald es eine gibt. */
  kopfZusatz?: ReactNode;
}) {
  const { sort, waehle } = useSortierung<Spalte>({ spalte: "abloese", abwaerts: true }, ["name"]);
  const tage = gameState.season.matchdayIds ?? [];
  const gespieltIdx = useMemo(() => {
    const ids = gameState.season.matchdayIds ?? [];
    return (gameState.seasonState.matchdayResults ?? [])
      .filter((e) => e.seasonId === gameState.season.id)
      .reduce((a, e) => Math.max(a, ids.indexOf(e.matchdayId ?? "")), -1);
  }, [gameState]);
  const gespielt = gespieltIdx + 1;
  const halbzeit = Math.floor(tage.length / 2);
  const halbzeitGebucht = transferBilanzFuerAnlass(gameState, teamId, "halbzeit") != null;
  const anlass = halbzeitGebucht || gespielt > halbzeit ? "ende" : "halbzeit";
  const zielTag = anlass === "halbzeit" ? halbzeit : tage.length;

  const b = useMemo(() => {
    const ids = gameState.season.matchdayIds ?? [];
    const matchdayId = ids[Math.max(0, gespieltIdx)];
    if (!matchdayId || !transferBilanzLaeuft(gameState)) return null;
    return rechneTransferBilanzen(gameState, { anlass, matchdayId, now: "" }, new Set([teamId]))[0] ?? null;
  }, [gameState, teamId, gespieltIdx, anlass]);

  const spieler = useMemo(() => new Map(gameState.players.map((p) => [p.id, p] as const)), [gameState.players]);
  const portrait = (id: string) => {
    const p = spieler.get(id);
    return p ? getPlayerPortraitBrowserUrl(p.id, p.portraitUrl, p.portraitPath) : null;
  };

  // Moral aus derselben Quelle wie im übrigen Office (gespeicherter Stand des eigenen Kaders).
  const moralVon = useMemo(
    () => new Map((gameState.playerMoraleState ?? []).filter((x) => x.teamId === teamId).map((x) => [x.playerId, x.morale] as const)),
    [gameState.playerMoraleState, teamId],
  );
  const moral = (z: TransferBilanzZeile) => moralVon.get(z.playerId) ?? z.moralJetzt;

  if (!b) {
    return (
      <div className="ov obi" data-testid="office-bilanz-laufend">
        <section className="ov-tafel">
          <header>
            <h2>Deine Neuzugänge</h2>
          </header>
          <p>Die Transfer-Bilanz ist in diesem Spiel abgeschaltet.</p>
        </section>
      </div>
    );
  }

  const zeilenAlle = b.zeilen;
  const zeilen = sortiereZeilen(
    zeilenAlle,
    (z) => {
      switch (sort.spalte) {
        case "name":
          return z.playerName;
        case "abloese":
          return z.abloese;
        case "gehalt":
          return z.gehaltSaison;
        case "einsaetze":
          return z.einsaetze;
        case "pp":
          return z.pp;
        case "ppje":
          return z.ppJeEinsatz;
        case "soll":
          return z.sollPpJeEinsatz;
        case "diff":
          return diffVon(z);
        case "mw":
          return z.marktwertJetzt;
        case "wert":
          return wertVon(z);
        case "moral":
          return moral(z);
        case "urteil":
          return z.bilanzwert;
      }
    },
    sort.abwaerts,
    (z) => z.playerName,
  );
  const slots = gespielt * 2;
  const abloesen = summe(zeilenAlle.map((z) => z.abloese));
  const pp = summe(zeilenAlle.map((z) => z.pp));
  const einsaetze = summe(zeilenAlle.map((z) => z.einsaetze));
  const teamPp = b.kader?.reduce((a, k) => a + k.pp, 0) ?? 0;
  const wertzuwachs = summe(zeilenAlle.map(wertVon));
  const mitUrteil = zeilenAlle.filter((z) => z.einsaetze >= TRANSFER_BILANZ_MINDEST_EINSAETZE).length;
  const moralSchnitt = mitte(zeilenAlle.filter((z) => !z.verkauft).map(moral));
  const draft = zeilenAlle.length > 0 && zeilenAlle.every((z) => z.quelle === "draft");

  const wirktMatchday = tage[anlass === "halbzeit" ? Math.max(0, halbzeit - 1) : tage.length - 1];
  const wirkt = transferBilanzWirktFuer(gameState, wirktMatchday);
  const maxWirkung = anlass === "halbzeit" ? TRANSFER_BILANZ_HALBZEIT_MAX : TRANSFER_BILANZ_SAISON_MAX;
  const stufe = b.gesamt.stufe;
  const wirkung = wirkt ? (anlass === "halbzeit" ? TRANSFER_BILANZ_HALBZEIT_SUMME : TRANSFER_BILANZ_SAISON_SUMME)[stufe] ?? 0 : 0;
  const gruppen: Array<[string, number, string]> = [
    ["Volltreffer oder gut angelegt", zeilenAlle.filter((z) => z.stufe >= 4).length, "is-plus"],
    ["Solide", zeilenAlle.filter((z) => z.stufe === 3).length, ""],
    ["Enttäuschend oder Fehlgriff", zeilenAlle.filter((z) => z.stufe === 1 || z.stufe === 2).length, "is-acht"],
    ["Noch kein Urteil", zeilenAlle.filter((z) => z.stufe === 0).length, ""],
  ];
  const gewichte = TRANSFER_BILANZ_GEWICHTE[b.charakter];
  const urteilName = anlass === "halbzeit" ? "Halbzeit-Bilanz" : "Schlussbilanz";
  const noch = Math.max(0, zielTag - gespielt);
  const erklaerung = (z: TransferBilanzZeile) => {
    const teile = [
      z.quelle === "draft" ? "Im Draft gekauft." : z.quelle === "liga" ? "Aus der Liga gekauft." : "Im Transferfenster gekauft.",
      `Ablöse ${C(z.abloese)}.`,
      z.sollPpJeEinsatz != null ? `Erwartung ${zahl(z.sollPpJeEinsatz)} PP je Einsatz (Liga-Median im Marktwert-Band beim Kauf).` : `Erwartung steht ab ${TRANSFER_BILANZ_MINDEST_EINSAETZE} Einsätzen.`,
      `Bisher ${zahl(z.pp, 1)} PP in ${z.einsaetze} Einsätzen.`,
      z.ausfallSpieltage ? `${z.ausfallSpieltage} Spieltage verletzt, zählt nicht gegen den Einsatz.` : "",
    ];
    return teile.filter(Boolean).join(" ");
  };

  return (
    <div className="ov obi" data-testid="office-bilanz-laufend">
      <section className="ov-tafel" aria-label="Neuzugänge">
        <header>
          <h2>Deine Neuzugänge</h2>
          <small>
            Saison {Number(/season-(\d+)/i.exec(gameState.season.id)?.[1]) || 1} · {gespielt > 0 ? `Stand nach Spieltag ${gespielt}` : "vor dem ersten Spieltag"}
            {draft ? ` · alle ${zeilenAlle.length} kamen im Draft` : ""}
          </small>
          {kopfZusatz}
          <span className="ov-schild">{noch > 0 ? `Urteil nach Spieltag ${zielTag}` : "Urteil steht an"}</span>
        </header>
        {zeilenAlle.length === 0 ? (
          <p className="obi-leer">Noch kein Neuzugang in dieser Saison. Sobald du jemanden holst, steht er hier.</p>
        ) : (
          <div className="ol-rahmen">
            <table className="ol-tabelle" data-testid="office-bilanz-tabelle" style={{ ["--ol-n" as string]: zeilen.length + 1 }}>
              <thead>
                <tr>
                  <SortKopf spalte="name" sort={sort} waehle={waehle} klasse="is-links">
                    Spieler
                  </SortKopf>
                  <SortKopf spalte="abloese" sort={sort} waehle={waehle}>
                    Ablöse
                  </SortKopf>
                  <SortKopf spalte="gehalt" sort={sort} waehle={waehle} hinweis="Gehalt je Saison.">
                    Gehalt
                  </SortKopf>
                  <SortKopf spalte="einsaetze" sort={sort} waehle={waehle}>
                    Einsätze
                  </SortKopf>
                  <SortKopf spalte="pp" sort={sort} waehle={waehle}>
                    PP
                  </SortKopf>
                  <SortKopf spalte="ppje" sort={sort} waehle={waehle}>
                    PP je Einsatz
                  </SortKopf>
                  <SortKopf spalte="soll" sort={sort} waehle={waehle} hinweis="PP je Einsatz, die der Vorstand beim Kauf erwarten durfte.">
                    Soll
                  </SortKopf>
                  <SortKopf spalte="diff" sort={sort} waehle={waehle}>
                    ± Soll
                  </SortKopf>
                  <SortKopf spalte="mw" sort={sort} waehle={waehle}>
                    Marktwert
                  </SortKopf>
                  <SortKopf spalte="wert" sort={sort} waehle={waehle} hinweis="Marktwert heute gegen die Ablöse.">
                    Wert ±
                  </SortKopf>
                  <SortKopf spalte="moral" sort={sort} waehle={waehle} klasse="is-mitte">
                    Moral
                  </SortKopf>
                  <SortKopf spalte="urteil" sort={sort} waehle={waehle} klasse="is-links">
                    Urteil heute
                  </SortKopf>
                </tr>
              </thead>
              <tbody>
                {zeilen.map((z) => {
                  const d = diffVon(z);
                  const w = wertVon(z);
                  const name = <SpielerZelle playerId={onOeffneProfil ? null : z.playerId} name={z.playerName} portrait={portrait(z.playerId)} className={z.className ?? ""}>
                    <small>{z.className}</small>
                    {z.verkauft ? <i className="ol-mk">verkauft</i> : null}
                  </SpielerZelle>;
                  return (
                    <tr key={z.playerId} data-testid="office-bilanz-zeile">
                      <td className="is-links">
                        {onOeffneProfil ? (
                          <button type="button" className="obi-name" onClick={() => onOeffneProfil(z.playerId)} title="Profil öffnen">
                            {name}
                          </button>
                        ) : (
                          name
                        )}
                      </td>
                      <td className="bc-t">{zahl(z.abloese, 1)}</td>
                      <td className="bc-t">{zahl(z.gehaltSaison, 1)}</td>
                      <td className="bc-t">
                        {z.einsaetze}
                        <small>von {slots}</small>
                      </td>
                      <td className="bc-t">
                        <b>{zahl(z.pp, 1)}</b>
                      </td>
                      <td className="bc-t">{z.ppJeEinsatz == null ? <span className="ol-nix">–</span> : zahl(z.ppJeEinsatz, 1)}</td>
                      <td className="bc-t ol-nix">{z.sollPpJeEinsatz == null ? "–" : zahl(z.sollPpJeEinsatz, 1)}</td>
                      <td className={`bc-t ${vzKlasse(d)}`}>{d == null ? "–" : vz(d)}</td>
                      <td className="bc-t">{z.marktwertJetzt == null ? "–" : zahl(z.marktwertJetzt, 1)}</td>
                      <td className={`bc-t ${vzKlasse(w)}`}>{w == null ? "–" : vz(w)}</td>
                      <td className="is-mitte">{z.verkauft || moral(z) == null ? <span className="ol-nix">–</span> : <BcMoralGesicht wert={moral(z)} />}</td>
                      <td className="is-links">
                        <span className={`ov-chip bc-tip-links ${STUFEN_KLASSE[z.stufe]}`} tabIndex={0} data-bc-tip={erklaerung(z)}>
                          {TRANSFER_BILANZ_STUFEN_WORT[z.stufe]}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td className="is-links">
                    {zeilenAlle.length} {zeilenAlle.length === 1 ? "Neuzugang" : "Neuzugänge"}
                  </td>
                  <td className="bc-t">{zahl(abloesen, 1)}</td>
                  <td className="bc-t">{zahl(summe(zeilenAlle.map((z) => z.gehaltSaison)), 1)}</td>
                  <td className="bc-t">{einsaetze}</td>
                  <td className="bc-t">{zahl(pp, 1)}</td>
                  <td className="bc-t">{einsaetze ? zahl(pp / einsaetze, 1) : "–"}</td>
                  <td />
                  <td />
                  <td className="bc-t">{zahl(summe(zeilenAlle.map((z) => z.marktwertJetzt)), 1)}</td>
                  <td className={`bc-t ${vzKlasse(wertzuwachs)}`}>{vz(wertzuwachs)}</td>
                  <td className="is-mitte">{moralSchnitt == null ? "–" : <BcMoralGesicht wert={moralSchnitt} />}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      <section className="ov-tafel" aria-label="Urteil des Vorstands">
        <header>
          <h2>Urteil des Vorstands</h2>
          <small>zweimal je Saison</small>
        </header>
        <div className="ov-zw obi-oben">
          Bis zur {urteilName} <small>{noch > 0 ? `noch ${noch} ${noch === 1 ? "Spieltag" : "Spieltage"}` : "jetzt fällig"}</small>
        </div>
        <div className="obi-lauf">
          <i style={{ width: `${Math.min(100, (gespielt / Math.max(1, zielTag)) * 100)}%` }} />
        </div>
        <div className="obi-skala">
          <span>Spieltag {gespielt}</span>
          <span>
            {anlass === "halbzeit" ? "Halbzeit" : "Saisonende"} nach {zielTag}
          </span>
        </div>
        <div className="ov-zw">Die Neuzugänge heute</div>
        <div className="ov-zwei">
          <div className="ov-box">
            <span>Ablösen</span>
            <b className="bc-t">{C(abloesen, 1)}</b>
            <em>
              für {zeilenAlle.length} Spieler
            </em>
          </div>
          <div className="ov-box">
            <span>PP der Neuen</span>
            <b className="bc-t">{zahl(pp, 1)}</b>
            <em>{teamPp > 0 ? `${Math.round((pp / teamPp) * 100)} % der Team-PP` : "noch keine Team-PP"}</em>
          </div>
          <div className="ov-box">
            <span>Wertzuwachs</span>
            <b className={`bc-t obi-${wertzuwachs <= -0.05 ? "minus" : wertzuwachs >= 0.05 ? "plus" : "null"}`}>{vz(wertzuwachs)} C</b>
            <em>Marktwert gegen Ablöse</em>
          </div>
          <div className="ov-box">
            <span>Schon ein Urteil</span>
            <b className="bc-t">
              {mitUrteil}
              <small>von {zeilenAlle.length}</small>
            </b>
            <em>ab {TRANSFER_BILANZ_MINDEST_EINSAETZE} Einsätzen</em>
          </div>
        </div>

        <div className="ov-zw">
          Wäre heute {anlass === "halbzeit" ? "Halbzeit" : "Saisonende"} <small>{TRANSFER_BILANZ_STUFEN_WORT[stufe]}</small>
        </div>
        <div className="obi-trend" role="img" aria-label={`Wirkung aufs Vertrauen ${vz(wirkung, 2)}`}>
          <i />
          <em style={{ left: `${50 + (wirkung / maxWirkung) * 50}%` }} />
        </div>
        <div className="obi-skala">
          <span>−{zahl(maxWirkung, 2)}</span>
          <span>±0</span>
          <span>+{zahl(maxWirkung, 2)}</span>
        </div>
        <ul className="ol-zeilen">
          {gruppen.map(([name, n, klasse]) => (
            <li key={name}>
              <span>{name}</span>
              <b className={`bc-t ${n ? klasse : ""}`}>{n} Spieler</b>
            </li>
          ))}
          <li
            tabIndex={0}
            data-bc-tip={wirkt ? "So würde der Vorstand heute buchen." : "In der ersten Saison zeigt der Vorstand sein Urteil, bucht aber kein Vertrauen: der Draft zählt nicht."}
          >
            <span>Wirkung aufs Vertrauen</span>
            <b className={`bc-t ${wirkung > 0 ? "is-plus" : wirkung < 0 ? "is-minus" : ""}`}>{wirkt ? vz(wirkung, 2) : "keine"}</b>
          </li>
        </ul>

        <div className="ov-zw">So urteilt er</div>
        <ul className="ol-zeilen">
          <li
            tabIndex={0}
            data-bc-tip={`Gewichtung: Leistung ${gewichte.leistung} %, Preis-Leistung ${gewichte.preis} %, Wertentwicklung ${gewichte.wert} %, Einsatz ${gewichte.einsatz} %.`}
          >
            <span>Vorstand</span>
            <b>{CHARAKTER_NAME[b.charakter]}</b>
          </li>
          <li>
            <span>Urteile</span>
            <b className="bc-t">
              nach Spieltag {halbzeit} und {tage.length}
            </b>
          </li>
          <li>
            <span>Gezählt wird ein Spieler</span>
            <b className="bc-t">ab {TRANSFER_BILANZ_MINDEST_EINSAETZE} Einsätzen</b>
          </li>
          <li>
            <span>Wirkung je Saison</span>
            <b className="bc-t">höchstens ±{zahl(TRANSFER_BILANZ_SAISON_MAX, 1)}</b>
          </li>
          <li>
            <span>Geld oder Sperre</span>
            <b>nie</b>
          </li>
        </ul>
        <p className="obi-fuss">Wer wieder verkauft wurde, steht weiter hier mit dem Vermerk „verkauft“.</p>
      </section>
    </div>
  );
}
