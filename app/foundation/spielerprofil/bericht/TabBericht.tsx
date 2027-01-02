"use client";

/**
 * REITER „BERICHT“ (24.12.; Zielbilder `abnahme/scout-bericht-24-12/*-v3.png`): die begründete Meinung des Scouts zu einem fremden Spieler.
 * Aufbau wie der Überblick (links Porträt und Attribute), die Mitte trägt Meinung und Kadervergleich, rechts Passung, Geld und Unklares.
 * Alle Zahlen und Texte kommen fertig vom Server (`scout-begruendung.ts`); hier wird nur angezeigt.
 */
import ClassIcon from "@/app/foundation/ClassIcon";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import { RasseIkon } from "@/app/foundation/RaceIcon";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { pronomen, type Pronomen } from "@/lib/text/pronomen";
import { fertigesKaestchen } from "@/lib/foundation/stufen-farbe";
import type { BegruendungWert, ScoutBegruendung, ScoutPassZeile } from "@/lib/scouting/scout-begruendung";
import type { ScoutPlanSpieler } from "@/lib/scouting/scout-plan-ansicht";
import { SCOUT_NOTE_MAX, scoutNoteFarbe, type ScoutNoteTeilId } from "@/lib/scouting/scout-plan-note";
import { spanneText } from "@/app/foundation/scouting-plan/Werte";
import { StartAttribute } from "../start/StartAttribute";
import { StartBild } from "../start/StartBild";
import type { SpielerprofilModell } from "../use-spielerprofil-modell";
import { useScoutBericht } from "./use-scout-bericht";
import "../start/start.css";
import "./bericht.css";

const TEIL_NAME: Record<ScoutNoteTeilId, string> = { staerke: "Stärke", team: "Bringt uns", kabine: "Kabine", zukunft: "Zukunft", alter: "Alter" };
const BEREICHE = ["power", "speed", "mental", "social"] as const;

/** „**Wort**“ im Muster ist `*Wort*`: fett. */
export function Fett({ text }: { text: string }) {
  return <>{text.split(/\*([^*]+)\*/g).map((t, i) => (i % 2 ? <b key={i}>{t}</b> : t))}</>;
}

const zahl = (v: number, stellen = 1) => v.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });

function Pfeil({ wert }: { wert: number }) {
  if (wert === 0) return <em className="sbr-null">± 0</em>;
  return (
    <em className={wert > 0 ? "sbr-auf" : "sbr-ab"}>
      {wert > 0 ? "▲ +" : "▼ −"}
      {Math.abs(wert).toLocaleString("de-DE")}
    </em>
  );
}

function Kasten({ wert }: { wert: BegruendungWert }) {
  if (!wert) return <span className="sbr-frage">?</span>;
  return <span className={fertigesKaestchen(wert.klasse, !wert.exakt)}>{spanneText(wert)}</span>;
}

function Kopf({ titel, klein, rechts }: { titel: string; klein?: string; rechts?: React.ReactNode }) {
  return (
    <header className="sbr-th">
      <h2>{titel}</h2>
      {klein ? <small>{klein}</small> : null}
      {rechts ? <span className="sbr-re">{rechts}</span> : null}
    </header>
  );
}

function Urteil({ spieler }: { spieler: ScoutPlanSpieler }) {
  const note = spieler.note;
  const farbe = scoutNoteFarbe(note?.stufe);
  const z = note?.zerlegung;
  return (
    <div className="sbr-urteil">
      <div className={`sbr-note${farbe ? ` sbr-n-${farbe}` : ""}`} data-testid="scout-bericht-note">
        <b>{note?.text ?? "?"}</b>
        <small>{note ? note.sicher : "zu wenig gesehen"}</small>
      </div>
      <div className="sbr-urteil__text">
        <p className="sbr-rat" data-testid="scout-bericht-rat">{spieler.meinung.rat}</p>
        {note ? <p className="sbr-rolle">{note.wort}: {note.grund}</p> : null}
        {z ? (
          <div className="sbr-punkte" data-testid="scout-bericht-punkte">
            {z.teile.map((t) => (
              <span key={t.id}>
                {TEIL_NAME[t.id]} {t.id === "alter" ? <Pfeil wert={t.punkte} /> : <em className="sbr-null">{t.punkte} von {SCOUT_NOTE_MAX[t.id]}</em>}
              </span>
            ))}
            <span>
              = <b>{z.summe} Punkte</b>
            </span>
            {z.kappung ? (
              <span className="sbr-kappung">
                gekappt auf <b>{z.kappung.auf}</b>: {z.kappung.grund}
              </span>
            ) : null}
          </div>
        ) : (
          <p className="sbr-rolle">Zu wenig gesehen für eine Note.</p>
        )}
      </div>
    </div>
  );
}

function Kacheln({ spieler, belege }: { spieler: ScoutPlanSpieler; belege: ScoutBegruendung["belege"] }) {
  const kachel = (name: string, inhalt: React.ReactNode, unten: string) => (
    <div className="sbr-ka">
      <span>{name}</span>
      {inhalt}
      <small>{unten}</small>
    </div>
  );
  return (
    <div className="sbr-ks">
      {kachel("Stärke", <b className="sbr-kw"><Kasten wert={spieler.staerke} /></b>, belege.staerke)}
      {kachel("Potenzial", <b className="sbr-kw"><Kasten wert={spieler.potenzial} /></b>, belege.potenzial)}
      {kachel("Marktwert", <b className="sbr-kg">{spanneText(spieler.marktwert, 1)} <small>C</small></b>, belege.marktwert)}
      {kachel("Gehalt je Saison", <b className="sbr-kg">{spanneText(spieler.gehalt, 1)} <small>C</small></b>, belege.gehalt)}
    </div>
  );
}

function Stichworte({ titel, liste, auf }: { titel: string; liste: ScoutBegruendung["dafuer"]; auf: boolean }) {
  return (
    <>
      <h4>{titel}</h4>
      {liste.length ? (
        liste.map((x) => (
          <div className="sbr-pk" key={x.text} title={x.ohneNote ? "Zählt nicht in die Note." : undefined}>
            <i className={auf ? "sbr-auf" : "sbr-ab"}>{auf ? "▲" : "▼"}</i>
            <b>{x.text}</b>
          </div>
        ))
      ) : (
        <div className="sbr-pk">
          <i>–</i>
          <span>nichts Besonderes</span>
        </div>
      )}
    </>
  );
}

function Lane({ d }: { d: ScoutBegruendung["kader"][number] }) {
  const platz = d.platzVon === d.platzBis ? `Platz ${d.platzVon}` : `Platz ${d.platzVon} bis ${d.platzBis}`;
  return (
    <div className="sbr-lane">
      <div className="sbr-dn">
        <DisziplinIkon disciplineId={d.id} size="2.4em" />
        <div>
          <b>{d.name}</b>
          <small>{platz} bei dir</small>
        </div>
      </div>
      <div className="sbr-reihe">
        {d.reihe.map((x, i) => (
          <div key={x.id} className={`sbr-ch${x.er ? " is-er" : ""}${x.er && x.wert && !x.wert.exakt ? " is-vage" : ""}${x.bank ? " is-bank" : ""}${x.bank && !d.reihe[i - 1]?.bank ? " is-grenze" : ""}`}>
            {x.bank && !d.reihe[i - 1]?.bank ? <em>Bank</em> : null}
            <OptimizedMediaImage className="sbr-por" src={getPlayerPortraitBrowserUrl(x.id, x.portraitUrl, x.portraitPath)} alt={x.name} fallbackLabel={x.name} fallback={<span className="sbr-por" />} />
            <Kasten wert={x.wert} />
            <small>{x.name}</small>
          </div>
        ))}
      </div>
    </div>
  );
}

function AlleDisziplinen({ liste }: { liste: ScoutBegruendung["verstaerkung"] }) {
  const platz = (x: ScoutBegruendung["verstaerkung"][number]) => (x.platzVon === x.platzBis ? `${x.platzVon}.` : `${x.platzVon}–${x.platzBis}.`);
  const vergleichbar = liste.some((x) => x.hilft != null);
  return (
    <>
      <div className="sbr-summe">
        <b>{vergleichbar ? <><i className="sbr-auf">▲</i> Verstärkung in {liste.filter((x) => x.hilft).length} von {liste.length} Disziplinen</> : "Dein Kader ist noch zu klein für einen Vergleich"}</b>
        <small>Wert und Platz in deinem Kader</small>
      </div>
      <div className="sbr-alle">
        {BEREICHE.map((bereich) => (
          <div key={bereich} className={`sbr-bereich is-${bereich}`}>
            {liste
              .filter((x) => x.kategorie === bereich)
              .map((x) => (
                <div className="sbr-az" key={x.id}>
                  <DisziplinIkon disciplineId={x.id} size="1.25em" rand="0" />
                  <span title={x.name}>{x.name}</span>
                  <Kasten wert={x.wert} />
                  <b>{platz(x)}</b>
                  <i className="sbr-auf">{x.hilft ? "▲" : ""}</i>
                </div>
              ))}
          </div>
        ))}
      </div>
    </>
  );
}

function PassZeile({ z }: { z: ScoutPassZeile }) {
  let marke: React.ReactNode = null;
  if (z.punkte != null) marke = <Pfeil wert={z.punkte} />;
  else if (z.unklar) marke = <em className="sbr-unklar">noch unklar</em>;
  else if (z.pfeile != null) marke = z.pfeile === 0 ? <em className="sbr-null">neutral</em> : <em className={z.pfeile > 0 ? "sbr-auf" : "sbr-ab"}>{(z.pfeile > 0 ? "▲" : "▼").repeat(Math.abs(z.pfeile))}{z.art === "wechsel" ? " käme" : ""}</em>;
  return (
    <div className="sbr-fz">
      <span>{z.label}</span>
      <div>
        <b>{z.text}</b>
        {z.klein ? <small>{z.klein}</small> : null}
      </div>
      {marke}
    </div>
  );
}

function Budget({ geld, p }: { geld: ScoutBegruendung["geld"]; p: Pronomen }) {
  const { rest, offen, gehalt } = geld;
  const anteil = (v: number) => (rest && rest > 0 ? Math.max(0, Math.min(100, (v / rest) * 100)) : 0);
  const schnitt = rest && rest > 0 ? rest / offen : 0;
  return (
    <section className="sbr-tafel">
      <Kopf titel={`Passt ${p.er} ins Budget?`} />
      {geld.satz ? <p className="sbr-satz">{geld.satz}</p> : null}
      {rest != null && rest > 0 ? (
        <div className="sbr-budget">
          <div className="sbr-budget__kopf">
            <span>Von deinem Restgehalt</span>
            <small>
              {zahl(rest)} C für {offen === 1 ? "einen Platz" : `${offen} Plätze`}
            </small>
          </div>
          <div className="sbr-bahn">
            {offen > 1 ? <s style={{ left: `${anteil(schnitt)}%` }} /> : null}
            <u style={{ left: `${Math.min(anteil(gehalt.von), 97)}%`, width: `${Math.max(0, anteil(gehalt.bis) - anteil(gehalt.von))}%` }} />
          </div>
          <div className="sbr-skala">
            {offen > 1 ? <span className="sbr-je" style={{ left: `${anteil(schnitt)}%` }}>Schnitt {zahl(schnitt)} C</span> : null}
            <span>0 C</span>
            <span>{zahl(rest)} C</span>
          </div>
        </div>
      ) : null}
    </section>
  );
}

export function TabBericht({ data, modell }: { data: PlayerDetailDrawerData; modell: SpielerprofilModell }) {
  const p = pronomen(data.gender);
  const { bericht, fehler } = useScoutBericht(data.playerId);
  if (!bericht) {
    return (
      <div className="spr-tab sbr sbr-leer" data-testid="spielerprofil-tab-bericht">
        <p>{fehler ?? "Der Scout sucht seine Notizen …"}</p>
      </div>
    );
  }
  const { spieler, begruendung: b } = bericht;
  return (
    <div className="spr-tab sbr" data-testid="spielerprofil-tab-bericht">
      <section className="sbr-kopf">
        <div className="sbr-wer">
          <h2 title={data.name}>{data.name}</h2>
          <p>
            <ClassIcon classNameValue={data.className} />
            <span className="sbr-rasse">
              <RasseIkon race={data.race} />
              {data.race}
            </span>
          </p>
          <p className="sbr-leise">{[spieler.alter != null ? `${spieler.alter} Jahre` : null, b.vertrag].filter(Boolean).join(" · ")}</p>
          <div className="sbr-wissen">
            Gescoutet
            <i>
              <u style={{ width: `${spieler.wissen}%` }} />
            </i>
            <b>{spieler.wissen} %</b>
          </div>
        </div>
        <Urteil spieler={spieler} />
        <Kacheln spieler={spieler} belege={b.belege} />
      </section>
      <div className="sbr-drei">
        <div className="sbr-spalte">
          <StartBild data={data} modell={modell} kaderPlatz={null} />
          <StartAttribute data={data} modell={modell} entwicklung={null} />
        </div>
        <div className="sbr-spalte">
          <section className="sbr-tafel sbr-mein">
            <div>
              <Kopf titel="Das meint dein Scout" />
              {spieler.meinung.absaetze.map((t) => (
                <p key={t}>
                  <Fett text={t} />
                </p>
              ))}
            </div>
            <div className="sbr-dd">
              <Stichworte titel="Dafür" liste={b.dafuer} auf />
              <Stichworte titel="Dagegen" liste={b.dagegen} auf={false} />
            </div>
          </section>
          <section className="sbr-tafel sbr-kader">
            <Kopf titel="In deinem Kader" klein={`${p.sein("e")} drei besten Disziplinen`} rechts={<span className="sbr-schild">Absolut</span>} />
            {b.kader.map((d) => (
              <Lane key={d.id} d={d} />
            ))}
            <AlleDisziplinen liste={b.verstaerkung} />
          </section>
        </div>
        <div className="sbr-spalte">
          <section className="sbr-tafel sbr-passt">
            <Kopf titel={`Passt ${p.er} zu uns?`} rechts={b.passt.summe != null ? <span className="sbr-gross"><Pfeil wert={b.passt.summe} /></span> : null} />
            {b.passt.zeilen.map((z) => (
              <PassZeile key={z.art} z={z} />
            ))}
          </section>
          <Budget p={p} geld={b.geld} />
          <section className="sbr-tafel">
            <Kopf titel="Noch unklar" />
            {b.unklar.zeilen.map((x) => (
              <div className="sbr-pk sbr-pk--frage" key={x.titel}>
                <i>?</i>
                <div>
                  <b>{x.titel}</b>
                  <small>{x.text}</small>
                </div>
              </div>
            ))}
            <p className="sbr-weiter">{b.unklar.weiter}</p>
          </section>
        </div>
      </div>
    </div>
  );
}
