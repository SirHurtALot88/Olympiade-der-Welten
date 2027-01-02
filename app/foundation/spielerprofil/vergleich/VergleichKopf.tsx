"use client";

import type { ReactNode } from "react";

import ClassIcon from "@/app/foundation/ClassIcon";
import VertragsEnde from "@/app/foundation/shared/VertragsEnde";
import GrossesPortraet from "../GrossesPortraet";
import type { StartFelder } from "../start/start-felder";
import type { Auswertung, SpielerErgebnis } from "./auswertung";
import { bereichGeld, bereichText, EignungKaestchen, HoverInhalt, HoverReihe, Linie, summeText, Unscharf } from "./teile";
import type { VergleichSpieler } from "./vergleich-daten";
import { KlubName } from "../gemeinsam/KlubName";
import { SpielerLink } from "@/components/foundation/broadcast";

/** Obere Reihe: zwei oder drei Spielerkarten und rechts das Urteil. */

function kartenTitel(s: VergleichSpieler, profil: boolean): string {
  if (profil) return "Dieses Profil";
  if (s.eigen) return "Eigener Kader";
  if (s.vereinslos) return "Vertragslos";
  const wissen = s.modell.spannen ? Math.round(s.data.revealConfidencePct ?? 0) : null;
  return wissen == null ? "Fremd" : `Fremd · Scout-Wissen ${wissen} %`;
}

function Feld({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="vgl-feld">
      <small>{label}</small>
      <span>{children}</span>
    </div>
  );
}

export function SpielerKarte({ s, profil, felder, aktion }: { s: VergleichSpieler; profil: boolean; felder: StartFelder; aktion?: ReactNode }) {
  const teamName = s.data.teamName ?? "Vertragslos";
  return (
    <div className={`vgl-karte is-${s.seite}`} data-testid={`vergleich-karte-${s.seite}`}>
      <div className="vgl-karte__bild">
        <SpielerLink id={s.seite === "a" ? null : s.data.playerId} als="span" className="durch-link"><GrossesPortraet url={s.data.portraitUrl} name={s.name} /></SpielerLink>
      </div>
      <div className="vgl-karte__text">
        <div className="vgl-karte__titel">
          <Linie seite={s.seite} />
          <small>{kartenTitel(s, profil)}</small>
          {aktion}
        </div>
        <h3 title={s.name}><SpielerLink id={s.seite === "a" ? null : s.data.playerId} als="span">{s.name}</SpielerLink></h3>
        <div className="vgl-karte__zeile">
          <span className="vgl-karte__team" title={teamName}>
            <KlubName teamId={s.data.teamId} name={teamName} />
          </span>
          {s.modell.alter != null ? <span className="vgl-karte__alter">· {s.modell.alter} J.</span> : null}
          {s.data.className ? <ClassIcon classNameValue={s.data.className} showLabel /> : null}
        </div>
        <div className="vgl-karte__felder">
          <div className="vgl-karte__reihe">
            <Feld label="Stärke">
              <EignungKaestchen wert={s.staerke} feld={felder.staerke} felder={felder} skala={felder.staerke ? undefined : "fest"} />
            </Feld>
            <Feld label="Potenzial">
              <Unscharf b={s.potenzial}>{bereichText(s.potenzial, 0, "verdeckt")}</Unscharf>
            </Feld>
            <Feld label="Marktwert">
              <Unscharf b={s.marktwert}>{bereichGeld(s.marktwert)}</Unscharf>
            </Feld>
          </div>
          <div className="vgl-karte__reihe">
            <Feld label={s.eigen ? "Gehalt" : "Üblich"}>
              <Unscharf b={s.gehalt}>{bereichGeld(s.gehalt)}</Unscharf>
            </Feld>
            <Feld label="Vertrag">{s.vereinslos ? "frei" : <VertragsEnde saison={s.vertragsEnde} zweiteilig />}</Feld>
            <Feld label="Charakter">{s.charakter ?? <span className="vgl-verdeckt" title="Den Charakter kennen wir noch nicht.">?</span>}</Feld>
          </div>
        </div>
      </div>
    </div>
  );
}

/** „gleichauf“, Name oder „keiner“: Satz über dem Urteil. */
function Satz({ a }: { a: Auswertung }) {
  const { meiste, guenstigste } = a.urteil;
  const name = (i: number) => <em className={`is-${a.spieler[i]!.s.seite}`}>{a.spieler[i]!.s.name}</em>;
  if (meiste == null) return <p className="vgl-satz">Keiner von ihnen käme in unsere Startreihe.</p>;
  if (meiste === "gleich") {
    return <p className="vgl-satz">Sie helfen uns etwa gleich viel{guenstigste == null ? "." : <>, {name(guenstigste)} ist je Leistung am günstigsten.</>}</p>;
  }
  return (
    <p className="vgl-satz">
      {name(meiste.index)} hilft uns {meiste.sicher ? "" : "wohl "}am meisten
      {guenstigste == null ? "." : guenstigste === meiste.index ? " und ist je Leistung am günstigsten." : <>, {name(guenstigste)} ist je Leistung am günstigsten.</>}
    </p>
  );
}

function beitragHover(e: SpielerErgebnis) {
  return (
    <HoverInhalt
      titel={`${e.s.name} · Beitrag`}
      zeilen={[
        ["Beitrag aller 20 Disziplinen", summeText(e.summe)],
        ["Startplätze bei uns", bereichText(e.startplaetze)],
        ["Vorn in", `${e.vorn} von 20`],
        ["Kosten je Punkt Beitrag", kostenText(e.kosten)],
        ...(e.wirkung ? ([[e.s.eigen ? "Kaderstärke ohne ihn" : "Kaderstärke mit ihm", deltaText(e.wirkung.delta)]] as Array<[ReactNode, ReactNode]>) : []),
      ]}
      fuss="Beitrag: Eignung minus die des Spielers, der sonst auf diesem Platz stünde. Wer bei uns auf der Bank säße, hat 0. Die Beiträge sind einzeln gerechnet; kämen zwei zusammen, nähmen sie sich Plätze weg."
    />
  );
}

export function kostenText(k: { von: number; bis: number | null } | null): string {
  if (!k) return "—";
  const z = (x: number) => x.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (k.bis == null) return `ab ${z(k.von)} C`;
  return z(k.von) === z(k.bis) ? `${z(k.von)} C` : `${z(k.von)} bis ${z(k.bis)} C`;
}

export function deltaText(d: { von: number; bis: number }): string {
  const z = (x: number) => (Math.abs(x) < 0.05 ? "±0,0" : `${x > 0 ? "+" : "−"}${Math.abs(x).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`);
  return z(d.von) === z(d.bis) ? z(d.von) : `${z(d.von)} bis ${z(d.bis)}`;
}

export function Urteil({ a }: { a: Auswertung }) {
  const groesste = Math.max(1, ...a.spieler.map((e) => e.summe.bis));
  const bester = a.urteil.guenstigste;
  return (
    <section className="vgl-urteil" data-testid="vergleich-urteil">
      <header>
        <h2>Wer hilft uns wo mehr?</h2>
        <span>Beitrag zur Startreihe in allen 20 Disziplinen</span>
        <i>{a.nochOffen > 0 ? `${a.nochOffen} ${a.nochOffen === 1 ? "Disziplin" : "Disziplinen"} noch offen` : "gegen unseren Kader gerechnet"}</i>
      </header>
      <Satz a={a} />
      <div className="vgl-utab" role="table">
        <div className="vgl-uz vgl-uz--kopf" role="row">
          <span>Spieler</span>
          <span>vorn in</span>
          <span>Beitrag gesamt</span>
          <span>am stärksten in</span>
          <span>je Punkt Beitrag</span>
          <span>Kaderstärke</span>
        </div>
        {a.spieler.map((e, i) => (
          <HoverReihe key={e.s.seite} inhalt={beitragHover(e)} className="vgl-uz" testId={`vergleich-urteil-${e.s.seite}`}>
            <span className="vgl-uz__name">
              <Linie seite={e.s.seite} />
              {e.s.kurz}
            </span>
            <span>
              <b>{e.vorn}</b> <small>von 20</small>
            </span>
            <span className="vgl-uz__balken">
              <u aria-hidden>
                <i className={`is-${e.s.seite}`} style={{ width: `${(e.summe.bis / groesste) * 100}%` }} />
              </u>
              <b>
                <Unscharf b={e.summe}>{summeText(e.summe)}</Unscharf>
              </b>
            </span>
            <span className="vgl-uz__ecken" title={e.staerkstenIn.join(", ")}>
              {e.staerkstenIn.length > 0 ? e.staerkstenIn.join(", ") : "–"}
            </span>
            <span className={`vgl-uz__zahl${bester === i ? " is-bester" : ""}`}>{kostenText(e.kosten)}</span>
            <span className="vgl-uz__zahl">{e.wirkung ? `${e.s.eigen ? "ohne" : "mit"} ${deltaText(e.wirkung.delta)}` : "—"}</span>
          </HoverReihe>
        ))}
      </div>
    </section>
  );
}
