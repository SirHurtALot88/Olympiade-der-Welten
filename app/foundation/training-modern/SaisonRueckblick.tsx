"use client";

/**
 * SAISON-RÜCKBLICK auf der Trainingsseite (Meldung `5hcq2p`). Reine Darstellung: jede Zahl kommt aus `buildSaisonSpotlight`
 * (`lib/foundation/saison-spotlight.ts`). Erklärungen nur als Hover; was nicht belegt ist, fehlt.
 */

import { useState, type CSSProperties, type ReactNode } from "react";

import { getClassIconSrc } from "@/app/foundation/classVisuals";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import { BcTable, type BcTableColumn } from "@/components/foundation/broadcast";
import { NamenLink } from "@/components/foundation/broadcast/NamenLink";
import { PassendText } from "@/components/foundation/PassendText";
import type { RueckblickAttribut, RueckblickSpieler, SaisonSpotlightModel } from "@/lib/foundation/saison-spotlight";
import { SpielerBildLink } from "@/app/foundation/shared/ProfilBild";

type Bilder = ReadonlyMap<string, { portrait?: string | null; entryId: string }>;
type Details = ((playerId: string, entryId: string) => void) | undefined;
type Sortierung = "name" | "attribute" | "klasse" | "marktwert" | "einsaetze";

const zahl = (v: number, stellen = 1) => v.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
const vz = (v: number, stellen = 1) => `${v > 0 ? "+" : ""}${zahl(v, stellen)}`;
const ton = (v: number) => (v > 0 ? "bc-delta bc-plus" : v < 0 ? "bc-delta bc-minus" : "bc-delta bc-null");
const strich = <span className="bc-null">—</span>;

function Klasse({ name }: { name: string }) {
  const f = klassenKartenfarbe(name);
  const src = getClassIconSrc(name);
  return (
    <span className="te-klasse" style={f ? ({ "--kf": f.farbe } as CSSProperties) : undefined}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" width={16} height={16} loading="lazy" />
      ) : null}
      {name}
    </span>
  );
}

function Name({ id, name, bilder, onDetails }: { id: string; name: string; bilder: Bilder; onDetails: Details }) {
  const entryId = bilder.get(id)?.entryId ?? id;
  if (!onDetails) return <>{name}</>;
  return (
    <NamenLink als="span" onOpen={() => onDetails(id, entryId)} titel={`${name} · Spielerprofil öffnen`} testId="rueckblick-spielername">
      {name}
    </NamenLink>
  );
}

function Bild({ id, name, bilder, klein }: { id: string; name: string; bilder: Bilder; klein?: boolean }) {
  const src = bilder.get(id)?.portrait;
  return (
    <span className={`te-med${klein ? " is-klein" : ""}`}>
      <SpielerBildLink id={id}><OptimizedMediaImage className="te-med__bild" src={src} alt="" fallback={<b>{name.slice(0, 1)}</b>} /></SpielerBildLink>
    </span>
  );
}

function AttributChip({ a }: { a: RueckblickAttribut }) {
  return (
    <span className="te-rb-chip" data-bc-tip={`${a.label}: ${zahl(a.from)} → ${zahl(a.to)}`}>
      {a.label} <b className={ton(a.delta)}>{vz(a.delta)}</b>
    </span>
  );
}

/** Die drei größten Veränderungen in Richtung der Gesamtzahl, dazu die größte Gegenbewegung, damit nichts schöngefärbt wird. */
function attributAuswahl(liste: RueckblickAttribut[], gesamt: number): RueckblickAttribut[] {
  const plus = liste.filter((a) => a.delta > 0);
  const minus = liste.filter((a) => a.delta < 0).reverse();
  return gesamt < 0 ? [...minus.slice(0, 3), ...plus.slice(0, 1)] : [...plus.slice(0, 3), ...minus.slice(0, 1)];
}

function Glanzlicht({ titel, spieler, bilder, onDetails, children }: { titel: string; spieler: RueckblickSpieler; bilder: Bilder; onDetails: Details; children: ReactNode }) {
  return (
    <article className="te-tafel te-rb-glanz" data-testid="rueckblick-glanzlicht">
      <Bild id={spieler.playerId} name={spieler.playerName} bilder={bilder} />
      <div>
        <h3>{titel}</h3>
        <PassendText as="strong" mindest={0.6}>
          <Name id={spieler.playerId} name={spieler.playerName} bilder={bilder} onDetails={onDetails} />
        </PassendText>
        <div className="te-rb-glanz__wert">{children}</div>
      </div>
    </article>
  );
}

function sortWert(z: RueckblickSpieler, s: Sortierung): number | string | null {
  if (s === "name") return z.playerName;
  if (s === "klasse") return z.classChange ? `0${z.classChange.to}` : `1${z.className ?? ""}`;
  if (s === "marktwert") return z.marketValueDelta;
  if (s === "einsaetze") return z.appearances;
  return z.attributeDelta;
}

export default function SaisonRueckblick({ model, bilder, onDetails }: { model: SaisonSpotlightModel; bilder: Bilder; onDetails: Details }) {
  const [sort, setSort] = useState<{ s: Sortierung; auf: boolean }>({ s: "attribute", auf: false });
  const zeilen = [...model.rows].sort((a, b) => {
    const x = sortWert(a, sort.s);
    const y = sortWert(b, sort.s);
    if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1;
    const r = typeof x === "string" ? x.localeCompare(y as string, "de") : x - (y as number);
    return sort.auf ? r : -r;
  });
  const kopf = (s: Sortierung, text: string, aufZuerst = false) => ({
    kopf: (
      <>
        {text}
        {sort.s === s ? (sort.auf ? " ▴" : " ▾") : ""}
      </>
    ),
    onKopf: () => setSort((alt) => ({ s, auf: alt.s === s ? !alt.auf : aufZuerst })),
    aktiv: sort.s === s,
  });

  const spalten: Array<BcTableColumn<RueckblickSpieler>> = [
    {
      key: "name",
      breite: "minmax(0,1.4fr)",
      ...kopf("name", "Spieler", true),
      render: (z) => (
        <span className="te-sp">
          <Bild id={z.playerId} name={z.playerName} bilder={bilder} klein />
          <PassendText as="strong" mindest={0.6}>
            <Name id={z.playerId} name={z.playerName} bilder={bilder} onDetails={onDetails} />
          </PassendText>
        </span>
      ),
    },
    {
      key: "klasse",
      breite: "minmax(0,1.3fr)",
      ...kopf("klasse", "Klasse", true),
      render: (z) =>
        z.classChange ? (
          <span className="te-rb-wechsel" data-bc-tip={z.classChange.grund ?? "Klasse gewechselt"}>
            <Klasse name={z.classChange.from} /> → <Klasse name={z.classChange.to} />
          </span>
        ) : z.className ? (
          <Klasse name={z.className} />
        ) : (
          strich
        ),
    },
    {
      key: "attribute",
      breite: "7em",
      rechts: true,
      ...kopf("attribute", "Attribute"),
      render: (z) => (z.attributeDelta == null ? strich : <b className={ton(z.attributeDelta)}>{vz(z.attributeDelta)}</b>),
    },
    {
      key: "details",
      breite: "minmax(0,2.6fr)",
      kopf: "Was sich bewegt hat",
      render: (z) => <span className="te-rb-chips">{z.attributes.length ? attributAuswahl(z.attributes, z.attributeDelta ?? 0).map((a) => <AttributChip key={a.attribute} a={a} />) : strich}</span>,
    },
    {
      key: "marktwert",
      breite: "minmax(0,1.3fr)",
      rechts: true,
      ...kopf("marktwert", "Marktwert"),
      render: (z) =>
        z.marketValueNow == null ? (
          strich
        ) : (
          <span className="te-rb-mw">
            <span title={model.marktwertModell && z.marketValueFrom == null ? "Der frühere Marktwert wurde nicht gespeichert." : undefined}>
              {z.marketValueFrom != null ? `${zahl(z.marketValueFrom, 2)} → ` : ""}
              {zahl(z.marketValueNow, 2)}
            </span>
            {z.marketValueDelta == null ? null : <b className={ton(z.marketValueDelta)}>{vz(z.marketValueDelta, 2)}</b>}
          </span>
        ),
    },
    {
      key: "einsaetze",
      breite: "6em",
      rechts: true,
      ...kopf("einsaetze", "Einsätze"),
      render: (z) => (z.appearances == null ? strich : z.appearances),
    },
  ];

  const sprung = [...model.rows].filter((z) => (z.attributeDelta ?? 0) > 0).sort((a, b) => b.attributeDelta! - a.attributeDelta!)[0];
  const werte = [...model.rows].filter((z) => (z.marketValueDelta ?? 0) > 0).sort((a, b) => b.marketValueDelta! - a.marketValueDelta!);
  // Möglichst drei verschiedene Gesichter.
  const wert = werte.find((z) => z !== sprung) ?? werte[0];
  const wechselListe = model.rows.filter((z) => z.classChange);
  const wechsler = wechselListe.find((z) => z !== sprung && z !== wert) ?? wechselListe[0];
  const platz = [
    model.rank != null && model.teamCount != null ? `Platz ${model.rank} von ${model.teamCount}${model.leagueLevel ? ` in Liga ${model.leagueLevel}` : ""}` : null,
    model.leagueMove,
    model.rankDelta ? `${Math.abs(model.rankDelta)} ${Math.abs(model.rankDelta) === 1 ? "Platz" : "Plätze"} ${model.rankDelta > 0 ? "gutgemacht" : "verloren"}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="te-rueckblick" data-testid="nl-saison-spotlight">
      <header className="te-rb-kopf">
        <h2>So lief {model.seasonLabelFrom}</h2>
        {platz ? <span>{platz}</span> : null}
      </header>
      <div className="te-rb-kacheln" data-testid="rueckblick-kacheln">
        {model.attributeDeltaTotal != null ? (
          <div className="te-tafel te-rb-kachel" data-bc-tip="Alle Attributveränderungen der Spieler, die schon letzte Saison im Team waren: Training, Spiel und Alter zusammen.">
            <strong className={ton(model.attributeDeltaTotal)}>{vz(model.attributeDeltaTotal)}</strong>
            <span>Attributpunkte</span>
          </div>
        ) : null}
        {model.comparedCount > 0 ? (
          <div className="te-tafel te-rb-kachel">
            <strong>
              {model.improvedCount}
              <small> / {model.comparedCount}</small>
            </strong>
            <span>Spieler verbessert</span>
          </div>
        ) : null}
        <div className="te-tafel te-rb-kachel">
          <strong>{model.classChangeCount}</strong>
          <span>Klassenwechsel</span>
        </div>
        {model.marketValueGain != null ? (
          <div className="te-tafel te-rb-kachel" data-bc-tip="Marktwert heute gegen den Stand vor der letzten Saison.">
            <strong className={ton(model.marketValueGain)}>{vz(model.marketValueGain, 2)}</strong>
            <span>Marktwert</span>
          </div>
        ) : null}
      </div>
      {sprung || wert || wechsler ? (
        <div className="te-rb-glanzreihe">
          {sprung ? (
            <Glanzlicht titel="Größter Sprung" spieler={sprung} bilder={bilder} onDetails={onDetails}>
              <b className={ton(sprung.attributeDelta!)}>{vz(sprung.attributeDelta!)}</b>
              <span className="te-rb-chips">{sprung.attributes.filter((a) => a.delta > 0).slice(0, 3).map((a) => <AttributChip key={a.attribute} a={a} />)}</span>
            </Glanzlicht>
          ) : null}
          {wert ? (
            <Glanzlicht titel="Wertvoller geworden" spieler={wert} bilder={bilder} onDetails={onDetails}>
              <b className={ton(wert.marketValueDelta!)}>{vz(wert.marketValueDelta!, 2)}</b>
              <span>
                {zahl(wert.marketValueFrom!, 2)} → {zahl(wert.marketValueNow!, 2)}
              </span>
            </Glanzlicht>
          ) : null}
          {wechsler ? (
            <Glanzlicht titel="Neue Klasse" spieler={wechsler} bilder={bilder} onDetails={onDetails}>
              <span className="te-rb-wechsel" data-bc-tip={wechsler.classChange!.grund ?? "Klasse gewechselt"}>
                <Klasse name={wechsler.classChange!.from} /> → <Klasse name={wechsler.classChange!.to} />
              </span>
            </Glanzlicht>
          ) : null}
        </div>
      ) : null}
      <section className="te-tafel te-rb-tabelle" data-testid="rueckblick-tabelle">
        <BcTable className="te-tbl te-tbl--rueckblick" spalten={spalten} zeilen={zeilen} zeilenKey={(z) => z.playerId} />
        {model.newcomers.length ? (
          <footer className="te-rb-fuss" data-testid="rueckblick-neu">
            <span>
              <b>Neu im Team:</b> {model.newcomers.map((n) => n.playerName).join(" · ")}
            </span>
          </footer>
        ) : null}
      </section>
    </div>
  );
}
