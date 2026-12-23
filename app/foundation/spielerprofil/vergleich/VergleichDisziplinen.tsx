"use client";

import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import { SkalaSchild } from "@/components/foundation/broadcast/WertKaestchen";
import { startet, type Beitrag, type Bereich } from "@/lib/foundation/spielerprofil-vergleich-modell";
import type { StartFelder } from "../start/start-felder";
import type { Auswertung, DisziplinReihe } from "./auswertung";
import { bereichText, EignungKaestchen, HoverInhalt, HoverReihe, Linie, SortKopf, sortiert, Unscharf, useSortierung } from "./teile";

/** Alle 20 Disziplinen: je Spieler Eignung und Beitrag zur Startreihe, hinten wer uns mehr hilft. */

const rund = (x: number) => Math.round(x);

function BeitragZelle({ b }: { b: Beitrag | null }) {
  if (!b) return <span className="vgl-bt is-bank">?</span>;
  const art = startet(b);
  if (art === "nein") return <span className="vgl-bt is-bank">Bank</span>;
  if (art === "vielleicht") return <span className="vgl-bt vgl-unscharf">bis +{rund(b.bis)}</span>;
  const text = rund(b.von) === rund(b.bis) ? `+${rund(b.von)}` : `+${rund(b.von)}–${rund(b.bis)}`;
  return (
    <span className="vgl-bt">
      <Unscharf b={b}>{text}</Unscharf>
    </span>
  );
}

function hover(r: DisziplinReihe, a: Auswertung, namen: (id: string) => string) {
  const zeilen: Array<[string, string]> = a.spieler.map((e, i) => {
    const b = r.beitraege[i];
    const wert = bereichText(r.werte[i]!, 0, "unbekannt");
    const lage = !b
      ? "nicht bekannt"
      : startet(b) === "nein"
        ? "Bank, Beitrag 0"
        : startet(b) === "vielleicht"
          ? `vielleicht Startreihe, Beitrag bis +${bereichText({ von: b.bis, bis: b.bis }, 1)}`
          : `Startreihe, Beitrag +${bereichText(b, 1)}`;
    return [e.s.name, `${wert} · ${lage}`];
  });
  const reihe = [...r.d.kader].sort((x, y) => y.wert - x.wert).slice(0, r.d.plaetze);
  const erste = reihe.slice(0, 3).map((k) => namen(k.playerId));
  const rest = reihe.length - erste.length;
  zeilen.push(["Unsere Startreihe heute", reihe.length ? `${erste.join(", ")}${rest > 0 ? ` und ${rest} weitere` : ""}` : "niemand"]);
  const letzter = reihe.at(-1);
  if (letzter && reihe.length >= r.d.plaetze) zeilen.push(["Letzter Startplatz", `${namen(letzter.playerId)} ${rund(letzter.wert)}`]);
  return <HoverInhalt titel={`${r.d.name} · ${r.d.plaetze} Plätze`} zeilen={zeilen} fuss="Beitrag: Eignung minus die des Spielers, der sonst auf diesem Platz stünde. Verletzte Mitspieler zählen nicht." />;
}

function fuehrungsZelle(r: DisziplinReihe, a: Auswertung) {
  const f = r.fuehrung;
  if (f.art === "keiner") return <span className="vgl-mehr is-leise">keiner spielt</span>;
  if (f.art === "unbekannt") return <span className="vgl-mehr is-leise">noch offen</span>;
  if (f.art === "gleich") return <span className="vgl-mehr is-leise">gleichauf</span>;
  const s = a.spieler[f.index]!.s;
  return (
    <span className="vgl-mehr">
      <b className={`is-${s.seite}`}>{s.kurz}</b> <small>{f.art === "sicher" ? `+${f.vorsprung}` : "wohl, noch offen"}</small>
    </span>
  );
}

export function VergleichDisziplinen({ a, felder, namen }: { a: Auswertung; felder: StartFelder; namen: (id: string) => string }) {
  const { sort, klick } = useSortierung();
  const reihen = sortiert<DisziplinReihe>(a.reihen, sort, (r, spalte) => {
    if (spalte === "name") return r.d.name;
    if (spalte === "plaetze") return r.d.plaetze;
    if (spalte === "mehr") return r.fuehrung.art === "sicher" ? r.fuehrung.vorsprung : null;
    const i = Number(spalte.slice(1));
    const b: Bereich | null = r.beitraege[i] ?? null;
    return b ? { von: b.von * 1000 + (r.werte[i]?.von ?? 0), bis: b.bis * 1000 + (r.werte[i]?.bis ?? 0) } : null;
  });
  const n = a.spieler.length;
  return (
    <section className="vgl-tafel vgl-disziplinen" data-testid="vergleich-disziplinen">
      <header>
        <h2>Disziplinen</h2>
        <span>Eignung und Beitrag zur Startreihe</span>
        <i>
          <SkalaSchild skala={felder.skala} name={felder.feldName} />
        </i>
      </header>
      <div className={`vgl-dtab hat-${n}`} role="table">
        <div className="vgl-dz vgl-dz--kopf" role="row">
          <SortKopf spalte="name" sort={sort} klick={klick} className="links">
            Disziplin
          </SortKopf>
          <SortKopf spalte="plaetze" sort={sort} klick={klick}>
            Plätze
          </SortKopf>
          {a.spieler.map((e, i) => (
            <SortKopf key={e.s.seite} spalte={`s${i}`} sort={sort} klick={klick}>
              <Linie seite={e.s.seite} />
              {e.s.kurz}
            </SortKopf>
          ))}
          <SortKopf spalte="mehr" sort={sort} klick={klick} className="links">
            hilft uns mehr
          </SortKopf>
        </div>
        {reihen.map((r) => (
          <HoverReihe key={r.d.id} inhalt={hover(r, a, namen)} className="vgl-dz" testId={`vergleich-disziplin-${r.d.id}`}>
            <span className="vgl-dz__name" style={{ ["--vgl-achse" as string]: `var(--bereich-${r.d.achse})` }}>
              <DisziplinIkon disciplineId={r.d.id} label={r.d.name} size="1.15em" rand="0" />
              <span>{r.d.name}</span>
            </span>
            <span className="vgl-dz__plaetze">{r.d.plaetze}</span>
            {a.spieler.map((e, i) => (
              <span key={e.s.seite} className="vgl-dz__wert">
                <EignungKaestchen wert={r.werte[i]!} feld={felder.disziplin(r.d.id)} felder={felder} />
                <BeitragZelle b={r.beitraege[i]!} />
              </span>
            ))}
            {fuehrungsZelle(r, a)}
          </HoverReihe>
        ))}
        <div className="vgl-dz vgl-dz--summe" role="row">
          <span className="vgl-dz__name">Alle 20</span>
          <span />
          {a.spieler.map((e) => (
            <span key={e.s.seite} className="vgl-dz__summe">
              <b>
                <Unscharf b={e.summe}>+{e.summe.von === e.summe.bis ? e.summe.von : `${e.summe.von}–${e.summe.bis}`}</Unscharf>
              </b>
              <small>{bereichText(e.startplaetze)} Startplätze</small>
            </span>
          ))}
          <span className="vgl-mehr">
            {a.spieler.map((e) => (
              <b key={e.s.seite} className={`is-${e.s.seite}`}>
                {e.vorn}
              </b>
            ))}
            <small>mal vorn</small>
          </span>
        </div>
      </div>
    </section>
  );
}
