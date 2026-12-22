"use client";

import { useMemo, useState, type ReactNode } from "react";

import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import { SkalaSchild, WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { NETZ_GRUPPEN, type NetzGruppeId } from "@/lib/foundation/disziplin-netz-modell";
import { ACHSEN, ATTRIBUT_LABEL, type AchseId } from "@/lib/foundation/spielerprofil-modell";
import type { LeistungStart } from "@/lib/foundation/spielerprofil-leistung-modell";
import {
  naechsteSortierung,
  sortiereNachDiff,
  vergleichDiff,
  type Diff,
  type DiffArt,
  type DiffSortierung,
} from "@/lib/foundation/spielerprofil-vergleich-modell";
import { marktwertGeld, Tafel, geld, zahl } from "../bausteine";
import VertragsEnde from "@/app/foundation/shared/VertragsEnde";
import { vertragsEndSaisonFuerSpieler } from "@/lib/contracts/vertragsende";
import { AttributWert, attributFarbWert } from "../stufen-anzeige";
import type { SpielerprofilModell } from "../use-spielerprofil-modell";
import { FeldKaestchen, type StartFelder } from "../start/start-felder";

/**
 * Die Listen unter dem Netz (Chris, 20.12.): Attribute, Disziplinen, Leistung, Vertrag und Markt, jeweils A | B | Unterschied.
 * Unterschied = A minus B aus Sicht des offenen Profils, Grün heißt A liegt vorn (bei „weniger ist besser“ umgekehrt). Im Nebel gilt wie
 * überall: Bereich statt Zahl, kein Unterschied (`vergleichDiff` liefert dann `null`). REINE ANZEIGE.
 */

export type Spieler = { data: PlayerDetailDrawerData; modell: SpielerprofilModell; leistung: LeistungStart | null };

type Zeile = {
  id: string;
  label: string;
  icon?: string;
  achse?: AchseId;
  gruppe?: NetzGruppeId;
  a: ReactNode;
  b: ReactNode;
  diff: Diff | null;
  /** Zusatzhinweis im Hover der Zeile. */
  tip?: string;
};

function DiffZelle({ diff }: { diff: Diff | null }) {
  if (!diff) return <span className="vgl-diff is-leer" title="Im Nebel gibt es keinen Unterschied">·</span>;
  return (
    <span className={`vgl-diff is-${diff.ton}`}>
      {diff.pfeil === "=" ? "" : `${diff.pfeil} `}
      {diff.text}
    </span>
  );
}

function ZeilenRaster({ zeilen, spalten = 1, aktivId }: { zeilen: Zeile[]; spalten?: 1 | 2; aktivId: NetzGruppeId | null }) {
  const proSpalte = Math.ceil(zeilen.length / spalten);
  return (
    <div className={`vgl-raster${spalten === 2 ? " ist-zwei" : ""}`} style={{ gridTemplateRows: `repeat(${proSpalte}, minmax(0, 2.4em))` }}>
      {zeilen.map((zeile) => (
        <div
          key={zeile.id}
          className={`vgl-z${aktivId != null && zeile.gruppe === aktivId ? " is-ecke" : ""}`}
          data-zeile={zeile.id}
          title={zeile.tip}
          style={zeile.achse ? { ["--vgl-achse" as string]: `var(--bereich-${zeile.achse})` } : undefined}
        >
          <span className={`vgl-name${zeile.achse ? " hat-achse" : ""}`}>
            {zeile.icon ? <DisziplinIkon disciplineId={zeile.icon} label={zeile.label} size="1.2em" rand="0" /> : null}
            <span>{zeile.label}</span>
          </span>
          <span className="vgl-w is-a">{zeile.a}</span>
          <span className="vgl-w is-b">{zeile.b}</span>
          <DiffZelle diff={zeile.diff} />
        </div>
      ))}
    </div>
  );
}

/** Legende der beiden Spieler im Tafelkopf (A hell, B violett gestrichelt). */
function Legende({ a, b }: { a: string; b: string }) {
  return (
    <span className="vgl-legende" aria-hidden>
      <span className="is-a">
        <u /> {a}
      </span>
      <span className="is-b">
        <u /> {b}
      </span>
    </span>
  );
}

const SORT_WORT: Record<DiffSortierung, string> = { standard: "Standard", vorsprung: "Vorsprung", rueckstand: "Rückstand" };

function SortKnopf({ art, setArt }: { art: DiffSortierung; setArt: (a: DiffSortierung) => void }) {
  return (
    <button
      type="button"
      className={`vgl-sort${art !== "standard" ? " is-an" : ""}`}
      onClick={() => setArt(naechsteSortierung(art))}
      title="Zeilen nach dem Unterschied sortieren: größter Vorsprung, größter Rückstand, Standardreihenfolge"
      data-testid="vergleich-sortierung"
    >
      ⇅ {SORT_WORT[art]}
    </button>
  );
}

const Zahl = ({ wert, stellen = 0, zusatz }: { wert: number | null | undefined; stellen?: number; zusatz?: string }) => (
  <b className="vgl-zahl">{wert == null || !Number.isFinite(wert) ? "—" : `${zahl(wert, stellen)}${zusatz ?? ""}`}</b>
);

/* ------------------------------------------------------------------ Zeilen */

function attributZeilen(a: Spieler, b: Spieler): Zeile[] {
  const zeilen: Zeile[] = [];
  const zeileVon = (s: Spieler) => new Map(s.data.attributeStats.map((z) => [z.key, z] as const));
  const za = zeileVon(a);
  const zb = zeileVon(b);
  for (const achse of ACHSEN) {
    for (const attribut of achse.attribute) {
      const ra = za.get(attribut);
      const rb = zb.get(attribut);
      const zelle = (z: typeof ra) => <AttributWert wert={z?.value ?? null} unten={attributFarbWert(z)} text={z?.rangeLabel ?? z?.ratingLabel ?? "?"} />;
      zeilen.push({
        id: attribut,
        label: ATTRIBUT_LABEL[attribut],
        achse: achse.id,
        a: zelle(ra),
        b: zelle(rb),
        diff: vergleichDiff(ra?.value, rb?.value),
      });
    }
  }
  return zeilen;
}

function disziplinZeilen(a: Spieler, b: Spieler, felder: StartFelder): Zeile[] {
  const gameState = a.modell.gameState;
  const zeilen: Zeile[] = [];
  const nebel = a.modell.nebel || b.modell.nebel;
  for (const gruppe of NETZ_GRUPPEN) {
    for (const id of gruppe.disziplinen) {
      const ra = a.data.disciplineValues.find((z) => z.id === id);
      const rb = b.data.disciplineValues.find((z) => z.id === id);
      const label = ra?.label ?? rb?.label ?? gameState?.disciplines.find((d) => d.id === id)?.name ?? id;
      const feld = felder.disziplin(id);
      zeilen.push({
        id,
        label,
        icon: id,
        gruppe: gruppe.id,
        a: <FeldKaestchen wert={ra?.value ?? null} spanne={a.modell.spannen?.disziplinen[ra?.id ?? ""]} feld={feld} felder={felder} modell={a.modell} />,
        b: <FeldKaestchen wert={rb?.value ?? null} spanne={b.modell.spannen?.disziplinen[rb?.id ?? ""]} feld={feld} felder={felder} modell={b.modell} />,
        diff: nebel ? null : vergleichDiff(ra?.value, rb?.value),
        tip: `${label} · Gruppe ${gruppe.name}`,
      });
    }
  }
  return zeilen;
}

function leistungZeilen(a: Spieler, b: Spieler, felder: StartFelder): Zeile[] {
  const nebel = a.modell.nebel || b.modell.nebel;
  const ligaName = a.modell.liga?.name ?? "Liga";
  const ovr = (s: Spieler) => (s.modell.nebel ? s.data.ovr : s.data.ovr != null && s.data.ovr > 0 ? s.data.ovr : null);
  // Stärke und Potenzial wie im Überblick aus den zwölf Attributen (`modell.staerkePotenzial`); im Nebel bleibt die bekannte Stärke.
  const staerke = (s: Spieler) => (s.modell.nebel ? ovr(s) : s.modell.staerkePotenzial.staerke);
  const staerkeFeld = (s: Spieler) => (s.modell.nebel ? felder.ovr : felder.staerke);
  const potenzial = (s: Spieler) => (s.modell.nebel ? null : s.modell.staerkePotenzial.potenzial);
  const pp = (s: Spieler, schluessel: "pp" | "schnitt", feld: "feldPpSaison" | "feldPpEinsatz") => {
    const wert = s.leistung?.[schluessel] ?? null;
    return wert == null ? <b className="vgl-zahl">—</b> : <WertKaestchen wert={wert} skala="liga" feld={s.leistung?.[feld]} feldName={ligaName} text={wert.toLocaleString("de-DE", { minimumFractionDigits: schluessel === "pp" ? 1 : 2, maximumFractionDigits: schluessel === "pp" ? 1 : 2 })} />;
  };
  const fest = (wert: number | null | undefined, nebelSeite: boolean) =>
    nebelSeite || wert == null ? <b className="vgl-zahl is-stumm">{nebelSeite ? "?" : "—"}</b> : <WertKaestchen wert={wert} skala="fest" feldName="Fest 0 bis 100" text={zahl(wert, 0)} />;
  const formA = a.modell.form?.formVerfuegbar ? a.modell.form.form : null;
  const formB = b.modell.form?.formVerfuegbar ? b.modell.form.form : null;
  const moralA = a.modell.form?.moral ?? a.data.morale?.morale ?? null;
  const moralB = b.modell.form?.moral ?? b.data.morale?.morale ?? null;
  const pot = (s: Spieler) =>
    s.modell.spannen?.potenzial ? (
      <FeldKaestchen wert={null} spanne={s.modell.spannen.potenzial} feld={felder.staerke} felder={felder} modell={s.modell} />
    ) : s.modell.nebel || potenzial(s) == null ? (
      <b className="vgl-zahl is-stumm">{s.modell.nebel ? "?" : "—"}</b>
    ) : (
      <FeldKaestchen wert={potenzial(s)} feld={felder.staerke} felder={felder} modell={s.modell} stellen={1} />
    );
  return [
    {
      id: "staerke",
      label: "Stärke",
      a: <FeldKaestchen wert={staerke(a)} spanne={a.modell.spannen?.staerke} feld={a.modell.spannen ? felder.staerke : staerkeFeld(a)} felder={felder} modell={a.modell} stellen={1} />,
      b: <FeldKaestchen wert={staerke(b)} spanne={b.modell.spannen?.staerke} feld={b.modell.spannen ? felder.staerke : staerkeFeld(b)} felder={felder} modell={b.modell} stellen={1} />,
      diff: nebel ? null : vergleichDiff(staerke(a), staerke(b), { stellen: 1 }),
    },
    { id: "potenzial", label: "Potenzial", a: pot(a), b: pot(b), diff: nebel ? null : vergleichDiff(potenzial(a), potenzial(b), { stellen: 1 }) },
    { id: "pp", label: "PP dieser Saison", a: pp(a, "pp", "feldPpSaison"), b: pp(b, "pp", "feldPpSaison"), diff: vergleichDiff(a.leistung?.pp ?? 0, b.leistung?.pp ?? 0, { stellen: 1 }) },
    { id: "schnitt", label: "PP je Einsatz", a: pp(a, "schnitt", "feldPpEinsatz"), b: pp(b, "schnitt", "feldPpEinsatz"), diff: vergleichDiff(a.leistung?.schnitt, b.leistung?.schnitt, { stellen: 2 }) },
    { id: "einsaetze", label: "Einsätze", a: <Zahl wert={a.leistung?.einsaetze ?? 0} />, b: <Zahl wert={b.leistung?.einsaetze ?? 0} />, diff: vergleichDiff(a.leistung?.einsaetze ?? 0, b.leistung?.einsaetze ?? 0) },
    { id: "mvp", label: "MVP", a: <Zahl wert={a.leistung?.mvp ?? 0} />, b: <Zahl wert={b.leistung?.mvp ?? 0} />, diff: vergleichDiff(a.leistung?.mvp ?? 0, b.leistung?.mvp ?? 0) },
    { id: "form", label: "Form", a: fest(formA, a.modell.nebel), b: fest(formB, b.modell.nebel), diff: nebel ? null : vergleichDiff(formA, formB) },
    { id: "moral", label: "Moral", a: fest(moralA, a.modell.nebel), b: fest(moralB, b.modell.nebel), diff: nebel ? null : vergleichDiff(moralA, moralB) },
  ];
}

function markZeilen(a: Spieler, b: Spieler): Zeile[] {
  const geldZelle = (wert: number | null | undefined, stellen: number) => <b className="vgl-zahl">{wert == null || !Number.isFinite(wert) ? "—" : geld(wert, stellen)}</b>;
  const zeilen: Zeile[] = [];
  const zeile = (id: string, label: string, wa: number | null | undefined, wb: number | null | undefined, stellen: number, art: DiffArt, zelle: (w: number | null | undefined) => ReactNode, tip?: string) =>
    zeilen.push({ id, label, a: zelle(wa), b: zelle(wb), diff: vergleichDiff(wa, wb, { stellen, art }), tip });
  zeile("alter", "Alter", a.modell.alter, b.modell.alter, 0, "neutral", (w) => <Zahl wert={w} zusatz=" J." />);
  // Scouting-Nebel: ist eine Seite nur als Spanne bekannt, steht die Spanne da und es gibt keinen Unterschied.
  const spanneZelle = (s: Spieler) =>
    s.data.marktwertSpanne && !s.data.marktwertSpanne.exakt ? <b className="vgl-zahl vgl-spanne">{marktwertGeld(s.data.marketValue, s.data.marktwertSpanne, 1)}</b> : geldZelle(s.data.marketValue, 1);
  const mwVerdeckt = [a, b].some((s) => s.data.marktwertSpanne && !s.data.marktwertSpanne.exakt);
  zeilen.push({ id: "marktwert", label: "Marktwert", a: spanneZelle(a), b: spanneZelle(b), diff: mwVerdeckt ? null : vergleichDiff(a.data.marketValue, b.data.marketValue, { stellen: 1, art: "mehr" }), tip: "Mehr ist grün" });
  zeile("gehalt", "Gehalt je Saison", a.data.salary, b.data.salary, 2, "weniger", (w) => geldZelle(w, 2), "Weniger Gehalt ist grün");
  const vertragZelle = (s: Spieler) => (
    <b className="vgl-zahl">
      <VertragsEnde saison={vertragsEndSaisonFuerSpieler(s.modell.gameState, s.data.playerId, s.data.teamId)} />
    </b>
  );
  zeilen.push({ id: "vertrag", label: "Vertrag", a: vertragZelle(a), b: vertragZelle(b), diff: null, tip: "Letzte Vertragssaison, keine Wertung" });
  zeile("kaufpreis", "Gekauft für", a.data.purchasePrice, b.data.purchasePrice, 1, "neutral", (w) => geldZelle(w, 1), "Keine Wertung");
  return zeilen;
}

/* ------------------------------------------------------------------ Tafeln */

function ListenTafel({
  titel,
  zeilen,
  spalten = 1,
  aktivId,
  sortierbar = false,
  a,
  b,
  klasse,
  testId,
  rechts,
}: {
  titel: string;
  zeilen: Zeile[];
  spalten?: 1 | 2;
  aktivId: NetzGruppeId | null;
  sortierbar?: boolean;
  a: string;
  b: string;
  klasse: string;
  testId: string;
  rechts?: ReactNode;
}) {
  const [art, setArt] = useState<DiffSortierung>("standard");
  const sortiert = useMemo(() => sortiereNachDiff(zeilen, (z) => z.diff, art), [zeilen, art]);
  return (
    <Tafel
      titel={titel}
      rechts={
        <>
          {sortierbar ? <SortKnopf art={art} setArt={setArt} /> : null}
          {rechts}
          <Legende a={a} b={b} />
        </>
      }
      className={`vgl-tafel ${klasse}`}
      testId={testId}
    >
      <ZeilenRaster zeilen={sortiert} spalten={spalten} aktivId={aktivId} />
    </Tafel>
  );
}

export function VergleichListen({
  a,
  b,
  felder,
  aktivId,
}: {
  a: Spieler;
  b: Spieler;
  felder: StartFelder;
  aktivId: NetzGruppeId | null;
}) {
  const kurzA = kurz(a.data.name);
  const kurzB = kurz(b.data.name);
  const attribute = useMemo(() => attributZeilen(a, b), [a, b]);
  const disziplinen = useMemo(() => disziplinZeilen(a, b, felder), [a, b, felder]);
  const leistung = useMemo(() => leistungZeilen(a, b, felder), [a, b, felder]);
  const markt = useMemo(() => markZeilen(a, b), [a, b]);
  return (
    <div className="vgl-listen" data-testid="vergleich-listen">
      <ListenTafel titel="Attribute" zeilen={attribute} aktivId={null} sortierbar a={kurzA} b={kurzB} klasse="vgl-attribute" testId="vergleich-attribute" rechts={<SkalaSchild skala="fest" name="Fest 0 bis 100" />} />
      <ListenTafel
        titel="Disziplinen"
        zeilen={disziplinen}
        spalten={2}
        aktivId={aktivId}
        sortierbar
        a={kurzA}
        b={kurzB}
        klasse="vgl-disziplinen"
        testId="vergleich-disziplinen"
        rechts={<SkalaSchild skala={felder.skala} name={felder.feldName} />}
      />
      <div className="vgl-rechts">
        <ListenTafel titel="Leistung" zeilen={leistung} aktivId={null} a={kurzA} b={kurzB} klasse="vgl-leistung" testId="vergleich-leistung" />
        <ListenTafel titel="Vertrag und Markt" zeilen={markt} aktivId={null} a={kurzA} b={kurzB} klasse="vgl-markt" testId="vergleich-markt" />
      </div>
    </div>
  );
}

export function kurz(name: string): string {
  return name.length > 9 ? (name.split(" ")[0] ?? name) : name;
}
