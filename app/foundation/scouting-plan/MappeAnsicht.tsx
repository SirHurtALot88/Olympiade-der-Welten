"use client";

/** Reiter „Scout-Mappe“: alle Spieler, über die das Team etwas weiß, als sortierbare Tabelle mit Bericht (Mockup Ansicht „mappe“). */
import { bereichFarbTip } from "@/lib/foundation/bereich-relativ";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";

import "@/app/foundation/shared/portraet-vorschau.css";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import SpaltenGriff from "@/app/foundation/shared/SpaltenGriff";
import { useSpaltenLayout } from "@/app/foundation/shared/spalten-layout";
import type { GameState, ScoutProfilSuche } from "@/lib/data/olyDataTypes";
import { leseFavoritenIds, setzeFavorit } from "@/lib/merkliste/spieler-favoriten";
import type { ScoutPlanAnsicht, ScoutPlanSpieler } from "@/lib/scouting/scout-plan-ansicht";
import { getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { auslandLogoUrl } from "@/lib/schatten/ausland-logo";
import { ALTER_STUFEN, passtStamm, VERTRAG_STUFEN, type StammFilter } from "@/lib/market/spieler-filter";
import { GESCHLECHTER } from "@/lib/market/transfermarkt-weitere-filter";

import SpielerFoto from "./SpielerFoto";
import { aufTransferliste, istSchnaeppchen } from "./mappe-filter";
import { urteilZeilen } from "./urteil-zeilen";
import SpielerKarte from "./SpielerKarte";
import { MAPPE_SPALTEN, mappeSpaltenVorlage } from "./mappe-spalten";
import { NoteHover } from "./NoteHover";
import { profilMarken } from "./profil-marken";
import { Fit, Geld, Klasse, mitte, Ring, Wert } from "./Werte";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";
import { SpielerLink } from "@/components/foundation/broadcast";

type Spalte = "rang" | "name" | "alter" | "wissen" | "staerke" | "potenzial" | "pow" | "spe" | "men" | "soc" | "verein" | "marktwert" | "abloese" | "beste" | "gehalt" | "bezahlbar" | "fit" | "urteil";

const SPALTEN: Array<[Spalte, string]> = [
  ["name", "Spieler"], ["alter", "Alter"], ["wissen", "Wissen"], ["staerke", "Stärke"], ["potenzial", "Potenzial"], ["pow", "POW"], ["spe", "SPE"], ["men", "MEN"], ["soc", "SOC"],
  ["verein", "Verein"], ["marktwert", "Marktwert"], ["abloese", "Zu zahlen"], ["beste", "Beste Disziplin"], ["gehalt", "Gehalt"], ["bezahlbar", "Bezahlbar"], ["fit", "Fit"], ["rang", "Note"], ["urteil", "Urteil des Scouts"],
];

/** Sortierwert nur aus dem, was angezeigt wird (Mitte der Spanne), nie aus dem wahren Wert. */
function sortWert(s: ScoutPlanSpieler, spalte: Spalte): number | string {
  switch (spalte) {
    case "name": return s.name;
    case "alter": return s.alter ?? -1;
    case "wissen": return s.wissen;
    case "staerke": return mitte(s.staerke);
    case "potenzial": return mitte(s.potenzial);
    case "pow": case "spe": case "men": case "soc": return mitte(s.achsen[spalte]);
    case "marktwert": return (s.marktwert.von + s.marktwert.bis) / 2;
    case "verein": return s.verein ?? "";
    case "abloese": return s.zuZahlen?.sortWert ?? -1;
    case "bezahlbar": return s.bezahlbar ? 1 : 0;
    case "beste": return mitte(s.beste?.wert ?? null);
    case "gehalt": return (s.gehalt.von + s.gehalt.bis) / 2;
    case "fit": return s.fit ?? -999;
    case "urteil": return s.meinung.rat;
    default: return s.rang;
  }
}

type Props = {
  ansicht: ScoutPlanAnsicht;
  /** Welche Auswahl der Mappe offen ist: "alle", "welt" oder die Nummer eines Suchprofils (von den Reitern der Seite gesteuert). */
  filter: string;
  onFilter: (filter: string) => void;
  /** Die gespeicherten Suchen der eigenen Profile, in der Reihenfolge der Reiter (nach ihnen ordnet auch der Server die Zeilen zu). */
  profile: ScoutProfilSuche[];
  /** Führt zu Schritt 1, mit diesem Profil ausgewählt. */
  onProfilAendern: (i: number) => void;
  /** Die Spieler der sichtbaren Seite: für sie werden die Akten im Voraus geholt. */
  onSichtbar: (ids: string[]) => void;
  gewaehlt: string | null;
  onGewaehlt: (id: string | null) => void;
  gameState: GameState;
  teamId: string;
  saveId: string;
  /** Vor bzw. während des Drafts: führt ans Draft-Brett mit eingeschaltetem Merkliste-Filter (`null`: kein Draft offen). */
  onInDenDraft?: (() => void) | null;
  kannSchreiben: boolean;
  onAendern: (aenderung: (aktuell: GameState) => GameState) => void;
  onOpenPlayer: (id: string) => void;
};

export default function MappeAnsicht(p: Props) {
  const mappe = useMemo(() => p.ansicht.mappe ?? [], [p.ansicht.mappe]);
  const geldMax = { marktwert: p.ansicht.marktwertMax, gehalt: p.ansicht.gehaltMax };
  const { filter, onFilter: setFilter } = p;
  const [sort, setSort] = useSeitenStand<{ spalte: Spalte; auf: boolean }>("mappe:sort", { spalte: "rang", auf: false });
  const [seite, setSeite] = useSeitenStand("mappe:seite", 0);
  const [stamm, setStamm] = useSeitenStand<StammFilter & { nurBezahlbar?: boolean; nurListe?: boolean; nurSchnaeppchen?: boolean }>("mappe:stamm", {});
  const [mehr, setMehr] = useState(false);
  // Die Spalte „Zu zahlen“ nur, wenn sie irgendwo mehr sagt als der Marktwert (gelistet oder ablösefrei).
  const mitZuZahlen = mappe.some((s) => s.zuZahlen);
  const [jeSeite, setJeSeite] = useState(12);
  // Favoriten direkt aus dem Spielstand (nicht aus der Server-Ansicht): der Stern leuchtet sofort, auch vor dem nächsten Speichern.
  const favoriten = useMemo(() => leseFavoritenIds(p.gameState, { teamId: p.teamId }), [p.gameState, p.teamId]);
  const freieFavoriten = useMemo(() => {
    const vergeben = new Set(p.gameState.rosters.map((r) => r.playerId));
    return [...favoriten].filter((id) => !vergeben.has(id)).length;
  }, [favoriten, p.gameState.rosters]);
  // 23.12.: Favoriten, die ein anderes Team im Draft dieser Saison gezogen hat, bleiben in der Mappe und heißen „weg an …“.
  const wegAn = useMemo(() => {
    const draft = p.gameState.seasonState.ligaDraft;
    if (!draft || draft.saisonId !== p.gameState.season.id) return new Map<string, string>();
    const gezogen = new Set(draft.verlauf.filter((e) => e.art === "pick").map((e) => e.playerId));
    const namen = new Map(p.gameState.teams.map((t) => [t.teamId, t.name]));
    return new Map(
      p.gameState.rosters
        .filter((r) => r.teamId !== p.teamId && gezogen.has(r.playerId) && favoriten.has(r.playerId))
        .map((r) => [r.playerId, namen.get(r.teamId) ?? r.teamId]),
    );
  }, [p.gameState, p.teamId, favoriten]);
  const tabelle = useRef<HTMLDivElement>(null);
  const spalten = useSpaltenLayout("scoutmappe", MAPPE_SPALTEN);
  const { vorlage, minBreite } = mappeSpaltenVorlage(spalten.breiten, mitZuZahlen ? [] : ["abloese"]);
  const bild = spalten.breiten.por!;
  const griff = (id: string) => <SpaltenGriff layout={spalten} def={MAPPE_SPALTEN.find((d) => d.id === id)!} gemessen />;

  // So viele Zeilen, wie ohne Scrollen passen.
  useLayoutEffect(() => {
    const el = tabelle.current;
    if (!el) return;
    const messen = () => {
      const zeile = el.querySelector<HTMLElement>(".sp-zr");
      const kopf = el.querySelector<HTMLElement>(".sp-zk");
      if (!zeile || !kopf) return;
      setJeSeite(Math.max(1, Math.floor((el.clientHeight - kopf.offsetHeight) / zeile.offsetHeight)));
    };
    messen();
    const beobachter = new ResizeObserver(messen);
    beobachter.observe(el);
    return () => beobachter.disconnect();
  }, [mappe.length, bild]);

  // „Ganze Mappe“ (Chris, 24.12./01.01.): nur die Spieler aus den eigenen Suchprofilen, ohne Weltstars (die haben ihren Reiter).
  const inGanzerMappe = (s: ScoutPlanSpieler) => !s.weltstar && (p.profile.length === 0 || s.profile.length > 0);
  const setzeStamm = (teil: Partial<typeof stamm>) => {
    setStamm((alt) => ({ ...alt, ...teil }));
    setSeite(0);
  };
  const um = <T,>(werte: T[] | undefined, x: T): T[] => (werte?.includes(x) ? werte.filter((y) => y !== x) : [...(werte ?? []), x]);
  const chip = (an: boolean, text: string, klick: () => void, titel?: string) => (
    <button key={text} type="button" title={titel} className={`sp-tag kl${an ? " an" : ""}`} aria-pressed={an} onClick={klick}>
      {text}
    </button>
  );
  const mehrAktiv = (stamm.geschlecht?.length ?? 0) + (stamm.rassen?.length ?? 0);
  const filterAktiv = Boolean(stamm.vertrag || stamm.alter?.length || stamm.nurBezahlbar || stamm.nurListe || stamm.nurSchnaeppchen || mehrAktiv);

  const liste = useMemo(() => {
    const gefiltert = mappe.filter(
      (s) =>
        (filter === "alle" || filter === "favoriten" ? inGanzerMappe(s) : filter === "welt" ? s.weltstar : s.profile.includes(Number(filter))) &&
        passtStamm({ alter: s.alter, geschlecht: s.geschlecht, rasse: s.rasse, vereinslos: s.verein == null }, stamm) &&
        (!stamm.nurBezahlbar || s.bezahlbar) &&
        (!stamm.nurListe || aufTransferliste(s)) &&
        (!stamm.nurSchnaeppchen || istSchnaeppchen(s)),
    );
    const richtung = sort.auf ? 1 : -1;
    return [...gefiltert].sort((a, b) => {
      const x = sortWert(a, sort.spalte);
      const y = sortWert(b, sort.spalte);
      const d = typeof x === "string" ? x.localeCompare(String(y), "de") : x - (y as number);
      return d * richtung || (a.id < b.id ? -1 : 1);
    });
  }, [mappe, filter, sort, favoriten, stamm, p.profile.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const seiten = Math.max(1, Math.ceil(liste.length / jeSeite));
  const blatt = Math.min(seite, seiten - 1);
  const zeilen = liste.slice(blatt * jeSeite, blatt * jeSeite + jeSeite);
  // Die Karte bleibt beim gewählten Spieler, solange ihn die Liste zeigt; sonst der erste der Liste.
  const karte = p.gewaehlt && liste.some((s) => s.id === p.gewaehlt) ? p.gewaehlt : liste[0]?.id ?? null;
  const karteZeile = liste.find((s) => s.id === karte) ?? null;
  const sichtbar = zeilen.map((s) => s.id).join(",");
  useEffect(() => {
    p.onSichtbar(sichtbar ? sichtbar.split(",") : []);
  }, [sichtbar]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (karte && p.gewaehlt !== karte) p.onGewaehlt(karte);
  }, [karte, p.gewaehlt]); // eslint-disable-line react-hooks/exhaustive-deps

  const stern = (s: ScoutPlanSpieler) => {
    if (!p.kannSchreiben) return;
    const an = !favoriten.has(s.id);
    p.onAendern((aktuell) => setzeFavorit({ gameState: aktuell, teamId: p.teamId, playerId: s.id, an, saveId: p.saveId }));
  };

  const reiter = (id: string, text: string, n: number, titel?: string) => (
    <button key={id} type="button" title={titel} className={`sp-tag${filter === id ? " an" : ""}`} onClick={() => { setFilter(id); setSeite(0); }}>
      {text} · {n}
    </button>
  );

  const profilNr = filter !== "alle" && filter !== "welt" ? Number(filter) : null;
  const gesucht = profilNr != null ? p.profile[profilNr] : undefined;
  const marken = (i: number) => (p.profile[i] ? profilMarken(p.profile[i]!, p.ansicht.disziplinen) : []);

  return (
    <div className="sp-buehne mappe">
      <section className="sp-pan">
        <div className="sp-pk">
          {filter === "welt" ? (
            <h2>Weltstars</h2>
          ) : (
            <div className="sp-tags" role="group" aria-label="Suchprofil">
              {reiter("alle", "Alle Profile", mappe.filter(inGanzerMappe).length, "Die Spieler aus deinen Suchprofilen. Weltstars haben ihren eigenen Reiter.")}
              {p.profile.map((_, i) => reiter(String(i), `Profil ${i + 1}`, mappe.filter((s) => s.profile.includes(i)).length, `Gesucht: ${marken(i).join(" · ")}`))}
            </div>
          )}
          <span className="sp-sp" />
          <small>★ steht auch auf der Merkliste im Draft und im Markt.</small>
          {spalten.angepasst ? (
            <button type="button" className="sp-tag" onClick={spalten.zuruecksetzen} title="Spaltenbreiten und Bildgröße auf Standard" data-testid="scout-mappe-spalten-zuruecksetzen">Spalten ↺</button>
          ) : null}
          {p.onInDenDraft ? (
            <button type="button" className="sp-indraft" onClick={p.onInDenDraft} disabled={freieFavoriten === 0} title={freieFavoriten === 0 ? "Setz zuerst bei einem Spieler den Stern." : "Öffnet das Draft-Brett mit eingeschaltetem Merkliste-Filter."} data-testid="scout-mappe-in-den-draft">
              {freieFavoriten === 1 ? "Mit 1 Favorit in den Draft" : `Mit ${freieFavoriten} Favoriten in den Draft`} ›
            </button>
          ) : null}
        </div>
        {profilNr != null && gesucht ? (
          <div className="sp-suche" data-testid="scout-mappe-suche">
            <span className="sp-gk">Gesucht</span>
            {marken(profilNr).map((m) => (
              <span key={m} className="sp-marke">{m}</span>
            ))}
            <span className="sp-sp" />
            <button type="button" className="sp-aendern" onClick={() => p.onProfilAendern(profilNr)} data-testid="scout-mappe-suche-aendern">ändern ›</button>
          </div>
        ) : null}
        <div className="sp-suche" data-testid="scout-mappe-filter">
          <span className="sp-gk">Filter</span>
          {p.ansicht.vertragWaehlbar ? VERTRAG_STUFEN.map(([id, text]) => chip(stamm.vertrag === id, text, () => setzeStamm({ vertrag: stamm.vertrag === id ? null : id }))) : null}
          {ALTER_STUFEN.map((a) => chip(Boolean(stamm.alter?.includes(a.id)), a.label, () => setzeStamm({ alter: um(stamm.alter, a.id) })))}
          {chip(Boolean(stamm.nurBezahlbar), "bezahlbar", () => setzeStamm({ nurBezahlbar: !stamm.nurBezahlbar }), "Nur wer heute mit Gehalt und Ablöse ins Geld passt")}
          {p.ansicht.vertragWaehlbar ? chip(Boolean(stamm.nurListe), "Transferliste", () => setzeStamm({ nurListe: !stamm.nurListe }), "Nur wen sein Klub gerade abgeben will") : null}
          {chip(Boolean(stamm.nurSchnaeppchen), "Schnäppchen", () => setzeStamm({ nurSchnaeppchen: !stamm.nurSchnaeppchen }), "Jetzt zu haben (Transferliste oder vereinslos), hilft uns (Note 1 bis 3) und ist günstig für die Leistung")}
          <button type="button" className={`sp-tag kl${mehrAktiv ? " an" : ""}`} aria-expanded={mehr} onClick={() => setMehr(!mehr)}>
            Mehr Filter{mehrAktiv ? ` · ${mehrAktiv}` : ""} {mehr ? "▴" : "▾"}
          </button>
          {filterAktiv ? <button type="button" className="sp-aendern" onClick={() => setzeStamm({ vertrag: null, alter: [], geschlecht: [], rassen: [], nurBezahlbar: false, nurListe: false, nurSchnaeppchen: false })}>Filter zurücksetzen</button> : null}
          {mehr ? (
            <div className="sp-mehr">
              {GESCHLECHTER.map((g) => chip(Boolean(stamm.geschlecht?.includes(g.key)), g.label, () => setzeStamm({ geschlecht: um(stamm.geschlecht, g.key) })))}
              <span className="sp-trenner" />
              {p.ansicht.rassen.map((r) => chip(Boolean(stamm.rassen?.includes(r)), r, () => setzeStamm({ rassen: um(stamm.rassen, r) })))}
            </div>
          ) : null}
        </div>
        <div
          className="sp-tabelle"
          ref={tabelle}
          style={{
            "--sp-spalten": vorlage,
            "--sp-minbreite": `calc(${minBreite} * var(--u))`,
            "--sp-bild": `calc(${bild} * var(--u))`,
            // Größer als Standard: Hochformat, die Zeile wächst mit.
            "--sp-bildhoehe": `calc(${spalten.zeilenMin > 0 ? bild * 1.15 : bild} * var(--u))`,
            "--sp-zeile": `calc(${spalten.zeilenMin} * var(--u))`,
          } as CSSProperties}
        >
          <div className="sp-zk">
            <span />
            <span className="sp-kopfzelle" title="Bildgröße: am rechten Rand ziehen">Bild{griff("por")}</span>
            {SPALTEN.filter(([id]) => mitZuZahlen || id !== "abloese").map(([id, text]) => (
              <span key={id} className="sp-kopfzelle">
                <button
                  type="button"
                  // Die Farbe der Beträge ist kein Höhenmaß, sondern das Preis-Urteil der Scout-Note (`preisUrteil`).
                  title={id === "gehalt" ? "Farbe: Gehalt im Verhältnis zur Leistung. Blau oder grün heißt günstig, orange oder rot heißt teuer." : undefined}
                  className={`${sort.spalte === id ? "an" : ""}${id === "pow" || id === "spe" || id === "men" || id === "soc" ? ` kf ${id}` : ""}`}
                  aria-sort={sort.spalte === id ? (sort.auf ? "ascending" : "descending") : "none"}
                  onClick={() => { setSort((s) => ({ spalte: id, auf: s.spalte === id ? !s.auf : id === "name" })); setSeite(0); }}
                >
                  {text}
                  {sort.spalte === id ? (sort.auf ? " ▲" : " ▼") : ""}
                </button>
                {/* Die letzte Spalte nimmt den Rest und hat darum keinen Griff. */}
                {id === "urteil" ? null : griff(id === "rang" ? "note" : id)}
              </span>
            ))}
          </div>
          {zeilen.map((s) => (
            <div key={s.id} className={`sp-zr${s.id === karte ? " an" : ""}${wegAn.has(s.id) ? " weg" : ""}`} onClick={() => p.onGewaehlt(s.id)} data-testid="scout-plan-zeile">
              <button type="button" className={`sp-stern${favoriten.has(s.id) ? " an" : ""}`} aria-label={favoriten.has(s.id) ? "Favorit entfernen" : "Als Favorit merken"} onClick={(e) => { e.stopPropagation(); stern(s); }}>
                ★
              </button>
              <SpielerLink id={s.id} als="span" className="durch-link"><SpielerFoto s={s} /></SpielerLink>
              <span className="sp-wer">
                <button type="button" className="sp-zeilenname sp-link" title="Profil öffnen" onClick={(e) => { e.stopPropagation(); p.onOpenPlayer(s.id); }} data-testid="scout-mappe-name">{s.name}</button>
                <small>
                  <Klasse klasse={s.klasse} />
                  {wegAn.has(s.id) ? <em data-testid="scout-mappe-weg">weg an {wegAn.get(s.id)}</em> : s.rasse}
                </small>
              </span>
              <span>{s.alter ?? "?"}</span>
              <Ring prozent={s.wissen} klein />
              <span><Wert wert={s.staerke} /></span>
              <span><Wert wert={s.potenzial} /></span>
              <span><Wert wert={s.achsen.pow} tip={bereichFarbTip()} /></span>
              <span><Wert wert={s.achsen.spe} tip={bereichFarbTip()} /></span>
              <span><Wert wert={s.achsen.men} tip={bereichFarbTip()} /></span>
              <span><Wert wert={s.achsen.soc} tip={bereichFarbTip()} /></span>
              <span className={`sp-verein${s.verein ? "" : " frei"}`} title={s.verein ?? "Hat keinen Klub."}>
                {s.vereinId ? <OptimizedMediaImage className="sp-klublogo" src={istAuslandKlubId(s.vereinId) ? auslandLogoUrl(s.vereinId) : getTeamLogoBrowserUrl(s.vereinId, null)} alt="" fallbackLabel="" /> : null}
                <span>{s.verein ?? "vereinslos"}</span>
              </span>
              <Geld wert={s.marktwert} max={geldMax.marktwert} />
              {!mitZuZahlen ? null : s.zuZahlen ? (
                <span className={`sp-zahlen${s.zuZahlen.frei ? " frei" : ""}`} title={s.zuZahlen.hover}>
                  <b>{s.zuZahlen.text}</b>
                  {s.zuZahlen.klein ? <small>{s.zuZahlen.klein}</small> : null}
                </span>
              ) : (
                <span className="sp-zahlen leer" title={s.verein ? "Steht nicht auf der Transferliste: den Preis nennt der Klub erst in der Verhandlung." : "Vereinslos: kostet den Marktwert."}>–</span>
              )}
              <span className="sp-beste">
                {s.beste ? (<><Wert wert={s.beste.wert} /><small>{s.beste.name}</small></>) : "?"}
              </span>
              <Geld wert={s.gehalt} max={geldMax.gehalt} urteil={s.note?.preis} />
              <span className={`sp-bezahlbar ${s.bezahlbar ? "ja" : "nein"}`} title={s.bezahlbar ? "Gehalt und Ablöse passen heute in dein Geld." : "Gehalt oder Ablöse passen heute nicht in dein Geld."}>{s.bezahlbar ? "ja" : "nein"}</span>
              <Fit s={s} />
              <NoteHover s={s} />
              <span className={`sp-urt${s.meinung.rat === "Vergeben." ? " vergeben" : ""}`}>
                <b>{s.note && s.meinung.rat !== "Vergeben." ? s.note.kurz.kopf : urteilZeilen(s.meinung).haupt}</b>
                <small>{s.note ? (s.meinung.rat === "Vergeben." ? s.note.kurz.kopf : s.note.kurz.zeile) : urteilZeilen(s.meinung).neben}</small>
              </span>
            </div>
          ))}
          {liste.length === 0 ? <p className="sp-leer">Noch keine Spieler in dieser Ansicht. Schick deine Scouts los oder warte auf den nächsten Spieltag.</p> : null}
        </div>
        <div className="sp-blaettern">
          <button type="button" disabled={blatt === 0} onClick={() => setSeite(blatt - 1)}>‹ zurück</button>
          <span>Seite {blatt + 1} von {seiten} · {liste.length} Spieler</span>
          <button type="button" disabled={blatt >= seiten - 1} onClick={() => setSeite(blatt + 1)}>weiter ›</button>
        </div>
      </section>
      <section className="sp-pan">
        <div className="sp-pk">
          <h2>Spielerbericht</h2>
          <span className="sp-sp" />
          {karte ? (
            <button type="button" className="sp-zumprofil" onClick={() => p.onOpenPlayer(karte)} data-testid="scout-mappe-zum-profil">Zum Profil ›</button>
          ) : null}
        </div>
        <div className="sp-pb">
          {karteZeile ? (
            <SpielerKarte spieler={karteZeile} bericht={p.ansicht.bericht?.spieler.id === karteZeile.id ? p.ansicht.bericht : null} onOpenPlayer={p.onOpenPlayer} urteil geldMax={geldMax} />
          ) : (
            <p className="sp-leer">Wähle einen Spieler.</p>
          )}
        </div>
      </section>
    </div>
  );
}
