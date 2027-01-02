"use client";

/**
 * VERHANDLUNGSTISCH (Stempel `angebotsTisch`, Doku `docs/regeln/angebots-tisch.md`), Mockup `verhandeln.js`/`tisch.js` vom 26.12.
 * Ein Fenster für jedes Angebot: links das Gegenüber mit fünf Geduldspunkten, in der Mitte mein Paket, rechts der Spieler und die Annäherung.
 * Der Preis jeder Aktion steht vor dem Klick (`tischPreis`, dieselbe Funktion wie beim Buchen).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import ClassIcon from "@/app/foundation/ClassIcon";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import GrossesPortraet from "@/app/foundation/spielerprofil/GrossesPortraet";
import {
  TISCH,
  tischBetrag,
  tischFragePreis,
  tischKlauselWert,
  tischNeinFolge,
  tischPaketWert,
  tischPreis,
  type TischPaket,
  type TischRaten,
} from "@/lib/market/angebots-tisch";
import { RUECKKAUF, rueckkaufBasis, rueckkaufPreis, rueckkaufSatz } from "@/lib/market/rueckkauf";
import { ANGEBOTS_TISCH_EREIGNIS, type AngebotsTischZiel } from "@/lib/foundation/angebots-tisch-ruf";
import type { TischAnsicht, TischFrage, TischZugEingabe } from "@/lib/market/angebots-tisch-zug";

import "./angebots-tisch.css";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";
import { useZuBeiTeamseite } from "@/app/foundation/verhandlung/use-zu-bei-teamseite";

export type TischSende = (daten: Record<string, unknown>) => Promise<{ success?: boolean; error?: string | null; ansicht?: TischAnsicht | null; angebotId?: string | null }>;

const zahl = (wert: number) => new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 }).format(wert);
const c = (wert: number) => `${zahl(wert)} C`;
const spanne = (von: number, bis: number, einheit = " C") => (Math.abs(bis - von) < 0.05 ? `${zahl(von)}${einheit}` : `${zahl(von)} bis ${zahl(bis)}${einheit}`);
const halbe = (wert: number) => Math.round(wert * 2) / 2;
const punktWort = (n: number) => `${n} ${n === 1 ? "Geduldspunkt" : "Geduldspunkte"}`;

const GRUENDE: Record<string, string> = {
  budget_reicht_nicht: "Das Geld reicht dafür nicht.",
  vorstand_budget: "Der Vorstand gibt dafür nicht frei.",
  zu_viele_offene: "Du hast schon zu viele Angebote offen.",
  verhandlung_gesperrt: "Dieser Klub spricht gerade nicht mit dir.",
  nicht_mehr_offen: "Das Gespräch ist schon beendet.",
  letztes_angebot: "Jetzt geht nur noch Einschlagen oder Aufstehen.",
  keine_punkte: "Dafür reicht die Geduld nicht mehr.",
  schon_gefragt: "Das hast du gerade schon gefragt.",
  kein_ki_gegenueber: "Dieses Angebot kommt von einem Menschen, antworte im Postfach.",
  regel_aus: "Für diesen Spielstand gibt es den Verhandlungstisch nicht.",
  unverkaeuflich: "Er ist gerade nicht zu haben.",
  tausch_will_nicht: "Der Tauschspieler macht den Wechsel nicht mit.",
  erst_bieten: "Erst ein Angebot hinlegen.",
  kein_fenster: "In dieser Saison öffnet kein Kauffenster mehr.",
  schon_verkauft: "Er ist schon vergeben.",
  vertrag_endet: "Sein Vertrag läuft aus, er ist nur noch ablösefrei zu haben.",
  player_sold_this_season_unavailable: "Du hast ihn diese Saison verkauft.",
};

const FRAGEN: Record<"verkauf" | "kauf", TischFrage[]> = {
  verkauf: ["spielraum", "zahlung", "weiterverkauf", "tauschwunsch"],
  kauf: ["zahlung", "tauschwunsch", "weiterverkauf", "spielraum"],
};

/** Hängt einmal in der Spielhülle und öffnet den Tisch auf `oeffneAngebotsTisch`. */
export function AngebotsTischHost({ sende, onSpieler }: { sende: TischSende; onSpieler: (playerId: string) => void }) {
  const [ziel, setZiel] = useState<AngebotsTischZiel | null>(null);
  // Die Spielhülle baut `sende` bei jedem Rendern neu; der Tisch darf deshalb nicht neu laden.
  const sendeRef = useRef(sende);
  useEffect(() => {
    sendeRef.current = sende;
  });
  const stabil = useCallback<TischSende>((daten) => sendeRef.current(daten), []);
  useEffect(() => {
    const hoert = (ereignis: Event) => setZiel((ereignis as CustomEvent<AngebotsTischZiel>).detail);
    window.addEventListener(ANGEBOTS_TISCH_EREIGNIS, hoert);
    return () => window.removeEventListener(ANGEBOTS_TISCH_EREIGNIS, hoert);
  }, []);
  if (!ziel || typeof document === "undefined") return null;
  return createPortal(
    <AngebotsTischFenster
      key={`${ziel.angebotId ?? ""}|${ziel.playerId ?? ""}`}
      ziel={ziel}
      sende={stabil}
      onZu={() => setZiel(null)}
      onWechsel={setZiel}
      onSpieler={(id) => {
        setZiel(null);
        onSpieler(id);
      }}
    />,
    document.body,
  );
}

function startPaket(a: TischAnsicht): TischPaket {
  const faktor = a.richtung === "verkauf" ? 1.1 : 0.9;
  const basis = a.meinPaket;
  if (basis) {
    return {
      abloese: halbe(basis.betrag - (a.stand.tauschWert ?? 0)),
      raten: (Math.min(2, basis.raten) as TischRaten) ?? 0,
      weiterverkauf: basis.klauseln?.weiterverkaufProzent ?? 0,
      bonus: basis.klauseln?.einsatzBonus?.betrag ?? 0,
      zuschuss: a.stand.zuschussAnteil > 0,
      rueckkauf: basis.klauseln?.rueckkauf ?? a.ihrRueckkauf ?? null,
      tausch: basis.tausch ? { playerId: basis.tausch, wert: a.stand.tauschWert ?? 0 } : null,
    };
  }
  // Beim Kauf nie mehr vorschlagen, als ich zahlen darf (Kasse, Vorstand); sonst endet schon der erste Klick in einer Absage.
  const darf = a.richtung === "kauf" ? Math.min(a.kasseFrei, a.vorstandFrei ?? Infinity) : Infinity;
  const vorschlag = Math.min(halbe(a.stand.ihr * faktor), Math.floor(darf * 2) / 2);
  return { abloese: Math.max(0.5, vorschlag), raten: 0, weiterverkauf: 0, bonus: 0, zuschuss: false, tausch: null };
}

function paketText(a: TischAnsicht, paket: TischPaket, name: (id: string) => string): string {
  const teile: string[] = [];
  if (paket.tausch) teile.push(name(paket.tausch.playerId));
  if (paket.abloese < 0) teile.push(`du zahlst ${c(-paket.abloese)} drauf`);
  else if (paket.abloese > 0) teile.push(paket.raten === 0 ? c(paket.abloese) : `${c(paket.abloese)} in ${paket.raten + 1} Raten`);
  if (paket.weiterverkauf > 0) teile.push(`${paket.weiterverkauf} % vom Weiterverkauf`);
  if (paket.bonus > 0) teile.push(`${c(paket.bonus)} nach ${TISCH.bonusEinsaetze} Einsätzen`);
  if (paket.rueckkauf) teile.push(`${a.richtung === "kauf" ? "Rückkaufrecht für sie" : "Rückkaufrecht für dich"} (${Math.round(paket.rueckkauf.faktor * 100)}\u00a0%)`);
  if (a.richtung === "kauf" && paket.zuschuss) teile.push(`${a.gegen.name} zahlt das halbe Gehalt bis Saisonende`);
  return teile.join(" und ") || c(0);
}

const ZAHLWEISEN = ["alles sofort", "2 Raten", "3 Raten"] as const;

/** Die Zeilen der Handschlag-Karte: was wirklich gebucht wird (beim Verkauf ihr letztes Angebot, beim Kauf meins). */
function abschlussZeilen(a: TischAnsicht, paket: TischPaket, name: (id: string) => string): Array<[string, string]> {
  const verkauf = a.richtung === "verkauf";
  const mein = a.meinPaket;
  const klauseln = verkauf ? a.ihrKlauseln : (mein?.klauseln ?? null);
  const tausch = verkauf ? (a.ihrTausch?.name ?? null) : mein?.tausch ? name(mein.tausch) : null;
  const gesamt = verkauf ? (a.ihrBetrag ?? 0) : (mein?.betrag ?? 0);
  const tauschWert = verkauf ? (a.ihrTausch?.wert ?? 0) : mein?.tausch ? (paket.tausch?.wert ?? 0) : 0;
  // Beim Verkauf mit Tausch kann ihr Spieler mehr zählen als mein Preis: dann zahle ich drauf, und das muss auf der Karte stehen.
  const geld: [string, string] = verkauf && gesamt < tauschWert ? ["Du zahlst drauf", c(tauschWert - gesamt)] : ["Ablöse", c(Math.max(0, gesamt - tauschWert))];
  const zeilen: Array<[string, string]> = [geld, ["Zahlung", ZAHLWEISEN[(verkauf ? a.ihrRaten : mein?.raten) ?? 0] ?? ZAHLWEISEN[0]]];
  if (klauseln?.weiterverkaufProzent) zeilen.push(["Anteil am Weiterverkauf", `${klauseln.weiterverkaufProzent} %`]);
  if (klauseln?.einsatzBonus) zeilen.push([`Bonus nach ${TISCH.bonusEinsaetze} Einsätzen`, c(klauseln.einsatzBonus.betrag)]);
  if (klauseln?.rueckkauf) zeilen.push([verkauf ? "Rückkaufrecht für dich" : `Rückkaufrecht für ${a.gegen.name}`, `zurück für ${c(rueckkaufPreis(rueckkaufBasis(gesamt, klauseln), klauseln.rueckkauf))}, ${klauseln.rueckkauf.sommer === 1 ? "1 Sommer" : "2 Sommer"}`]);
  if (tausch) zeilen.push([verkauf ? "Du bekommst dazu" : "Du gibst dazu", tausch]);
  if (!verkauf && a.stand.zuschussAnteil > 0) zeilen.push(["Gehalt bis Saisonende", `${a.gegen.name} zahlt die Hälfte`]);
  return zeilen;
}

function ihrText(a: TischAnsicht): string {
  if (!a.ihrText) return "ihre Forderung";
  const teile = [a.ihrTausch ? `${a.ihrTausch.name} und ${a.ihrText}` : a.ihrText];
  if (a.ihrKlauseln?.weiterverkaufProzent) teile.push(`${a.ihrKlauseln.weiterverkaufProzent} % vom Weiterverkauf`);
  if (a.ihrKlauseln?.einsatzBonus) teile.push(`${c(a.ihrKlauseln.einsatzBonus.betrag)} Bonus`);
  if (a.ihrRueckkauf) teile.push(rueckkaufSatz(a.ihrRueckkauf));
  return teile.join(" und ");
}

export function AngebotsTischFenster({
  ziel,
  sende,
  onZu,
  onWechsel,
  onSpieler,
}: {
  ziel: AngebotsTischZiel;
  sende: TischSende;
  onZu: () => void;
  onWechsel: (ziel: AngebotsTischZiel) => void;
  onSpieler: (playerId: string) => void;
}) {
  const [a, setA] = useState<TischAnsicht | null>(null);
  const [paket, setPaket] = useState<TischPaket | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [wahl, setWahl] = useState(false);
  /** A8: nach „Einschlagen“ sofort sagen, dass etwas passiert (das Buchen dauert ein paar Sekunden). */
  const [bucht, setBucht] = useState(false);
  const [aktuell, setAktuell] = useState<AngebotsTischZiel>(ziel);

  const lade = useCallback(
    async (wohin: AngebotsTischZiel) => {
      const antwort = await sende({ aktion: "tisch_ansicht", angebotId: wohin.angebotId ?? undefined, playerId: wohin.playerId ?? undefined });
      if (!antwort.success || !antwort.ansicht) {
        setFehler(GRUENDE[antwort.error ?? ""] ?? "Dieses Gespräch ist nicht möglich.");
        return;
      }
      setA(antwort.ansicht);
      setPaket((alt) => alt ?? startPaket(antwort.ansicht!));
    },
    [sende],
  );
  useEffect(() => {
    void lade(ziel);
  }, [lade, ziel]);
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.key === "Escape") onZu();
      if (e.code === "Space") e.stopPropagation();
    };
    window.addEventListener("keydown", taste, true);
    return () => window.removeEventListener("keydown", taste, true);
  }, [onZu]);
  useZuBeiTeamseite(onZu);

  const zug = async (eingabe: TischZugEingabe): Promise<TischAnsicht | null> => {
    if (!a || laeuft) return null;
    setLaeuft(true);
    setBucht(eingabe.art === "einschlagen");
    setFehler(null);
    const antwort = await sende({ aktion: "tisch_zug", angebotId: aktuell.angebotId ?? a.angebotId ?? undefined, playerId: aktuell.playerId ?? undefined, zug: eingabe });
    setLaeuft(false);
    setBucht(false);
    if (!antwort.success) {
      setFehler(GRUENDE[antwort.error ?? ""] ?? "Das geht gerade nicht.");
      return null;
    }
    if (antwort.angebotId) setAktuell((alt) => ({ ...alt, angebotId: antwort.angebotId }));
    if (antwort.ansicht) setA(antwort.ansicht);
    // Gebucht, aber ohne neue Ansicht: trotzdem den Handschlag zeigen statt schweigend stehenzubleiben.
    else if (eingabe.art === "einschlagen") setA((alt) => (alt ? { ...alt, ausgang: "einig" } : alt));
    else await lade({ ...aktuell, angebotId: antwort.angebotId ?? aktuell.angebotId });
    return antwort.ansicht ?? null;
  };

  const name = useMemo(() => {
    const karte = new Map<string, string>();
    for (const k of a?.kandidaten ?? []) karte.set(k.playerId, k.name);
    return (id: string) => karte.get(id) ?? "Tauschspieler";
  }, [a]);

  if (!a || !paket) {
    return (
      <div className="atisch" data-testid="angebots-tisch">
        <div className="atisch-leer">
          <p>{fehler ?? "Der Tisch wird gedeckt."}</p>
          <button type="button" className="kn" onClick={onZu}>Zurück</button>
        </div>
      </div>
    );
  }

  const s = a.stand;
  const verkauf = a.richtung === "verkauf";
  const werte = a.werte;
  const meinWert = tischPaketWert(paket, werte, a.richtung);
  const preis = tischPreis(a.richtung, meinWert, s.ihr, s.letzterWert);
  const folge = tischNeinFolge(s.punkte, preis);
  const zuPunkte = Math.min(preis.preis, s.punkte);
  const beendet = Boolean(a.ausgang) || a.geschlossen;
  const kurz = a.gegen.gm?.split(" ")[0] ?? a.gegen.name;
  const tauschKandidat = paket.tausch ? a.kandidaten.find((k) => k.playerId === paket.tausch!.playerId) : null;
  // Beim Kauf zahlt nie der andere Klub drauf (wie auf dem Server).
  const untergrenze = paket.tausch ? (verkauf ? -paket.tausch.wert + 0.5 : 0) : 0.5;
  const obergrenze = halbe(Math.max(s.ihr * (verkauf ? 2 : 1.5), a.spieler.mwBis * 1.5, paket.abloese, 5));
  // Schon der sofortige Teil passt nicht in die Kasse oder ins freie Vorstandsbudget: dann lehnt der Server ab, also vorher sagen.
  const sofortFaellig = verkauf ? -paket.abloese : tischBetrag(paket).sofort - (paket.tausch?.wert ?? 0);
  const ueberKasse = sofortFaellig > Math.max(0, a.kasseFrei) + 1e-9;
  const ueberVorstand = !ueberKasse && a.vorstandFrei != null && sofortFaellig > a.vorstandFrei + 1e-9;
  const zuTeuer = ueberKasse || ueberVorstand;
  const setze = (teil: Partial<TischPaket>) => setPaket((alt) => ({ ...(alt ?? paket), ...teil }));
  // Wie im Mockup: kommt ein Tauschspieler dazu oder geht, gleicht das Bargeld den Wert aus, der Gesamtwert bleibt.
  const setzeTausch = (neu: TischPaket["tausch"]) => {
    const bar = halbe(paket.abloese + (paket.tausch?.wert ?? 0) - (neu?.wert ?? 0));
    setze({ tausch: neu, abloese: Math.max(neu ? (verkauf ? -neu.wert + 0.5 : 0) : 0.5, bar) });
  };
  const anderesGebot = a.bieter.filter((b) => b.angebotId !== a.angebotId && b.betrag > (a.ihrBetrag ?? 0));
  const druckKostet = verkauf && anderesGebot.length > 0 ? 0 : 1;
  const druckGeht = !s.druck && !s.letztes && a.angebotId != null && s.punkte > druckKostet && (verkauf || a.ihrText != null);
  const fragePreis = tischFragePreis(s.fragen);
  const naechsteFrage = FRAGEN[a.richtung][s.fragen % FRAGEN[a.richtung].length]!;
  const eins = preis.preis === 0;

  const satz = a.ausgang
    ? ""
    : s.letztes
      ? "Aufgebraucht. Jetzt gilt nur noch Ja oder Nein."
      : folge !== "weiter" && preis.preis > 0
        ? `Vorsicht! Sagt ${kurz} nein, ${folge === "geplatzt" ? "platzt das Gespräch" : "kommt das letzte Angebot"}.`
        : preis.preis > 0
          ? `Sagt ${kurz} nein, kostet das ${punktWort(preis.preis)}.${preis.stur ? " Du gibst nicht nach." : ""}`
          : Math.abs(meinWert - s.ihr) <= Math.max(0.05, s.ihr * TISCH.kostenlos)
            ? "Genau das liegt schon auf dem Tisch."
            : verkauf ? "Das ist nicht mehr, als sie schon bieten." : "Das ist so viel, wie sie wollen, oder mehr.";

  const stufe = s.punkte <= 1 ? "rot" : s.punkte <= 2 ? "orange" : "gruen";

  const schieber = (label: string, wert: number, min: number, max: number, schritt: number, einheit: string, aendern: (v: number) => void, marke: number | null, zusatz?: string) => (
    <div className="pkt">
      <div className="pl">
        <b>{label}</b>
        {zusatz ? <small>{zusatz}</small> : null}
      </div>
      <div className="reg">
        <button type="button" aria-label={`${label} weniger`} onClick={() => aendern(Math.max(min, wert - schritt))}>−</button>
        <div className="bahnr">
          {marke != null ? (
            <span className="marke" style={{ ["--x" as string]: String(Math.max(0, Math.min(1, (marke - min) / Math.max(0.5, max - min)))) }} title="Dort steht die Gegenseite">
              <Wappen team={a.gegen} />
            </span>
          ) : null}
          <input type="range" aria-label={label} min={min} max={max} step={schritt} value={wert} onChange={(e) => aendern(Number(e.target.value))} />
        </div>
        <button type="button" aria-label={`${label} mehr`} onClick={() => aendern(Math.min(max, wert + schritt))}>+</button>
      </div>
      <output>{zahl(wert)}{einheit}</output>
    </div>
  );

  const mitte = beendet ? (
    <div className={`vertrag ${a.ausgang === "einig" ? "" : "aus"}`} data-testid="tisch-ende">
      {a.ausgang === "einig" ? (
        <>
          <span>Einig in Runde {s.runde}</span>
          <h2><SpielerLink id={a.spieler.playerId} als="span">{a.spieler.name}</SpielerLink></h2>
          <dl>
            {abschlussZeilen(a, paket, name).map(([was, wieviel]) => <div key={was}><dt>{was}</dt><dd>{wieviel}</dd></div>)}
          </dl>
          <i className="stempel">Handschlag</i>
          <p>{verkauf ? "Der Wechsel läuft im nächsten Fenster." : "Jetzt fehlt noch das Ja des Spielers."}</p>
          <button type="button" className="haupt" onClick={() => (verkauf ? onZu() : onSpieler(a.spieler.playerId))}>
            {verkauf ? "Zurück" : `Weiter: Gespräch mit ${a.spieler.name}`}
          </button>
        </>
      ) : (
        <>
          <span>Nach {s.runde} {s.runde === 1 ? "Runde" : "Runden"}</span>
          <h2>{a.ausgang === "geplatzt" ? "Geplatzt" : "Vorbei"}</h2>
          <p>{a.ausgang === "geplatzt" ? "Dieser Klub redet drei Spieltage lang nicht mehr mit dir." : (a.grundText ?? "Kein Geschäft.")}</p>
          <button type="button" className="haupt" onClick={onZu}>Zurück</button>
        </>
      )}
    </div>
  ) : wahl && !s.letztes ? (
    <Tauschwahl
      a={a}
      gewaehlt={paket.tausch?.playerId ?? null}
      onZu={() => setWahl(false)}
      onWaehlen={async (id, wert) => {
        if (s.ja.includes(id)) {
          setzeTausch({ playerId: id, wert });
          setWahl(false);
          return;
        }
        const neu = await zug({ art: "tausch_fragen", playerId: id });
        if (neu?.stand.ja.includes(id)) {
          // Erst nach dem Ja steht der genaue Wert fest; genau der wird gebucht.
          setzeTausch({ playerId: id, wert: neu.kandidaten.find((k) => k.playerId === id)?.wert ?? wert });
          setWahl(false);
        }
      }}
    />
  ) : (
    <>
      <div className="punkte">
        {schieber("Ablöse", paket.abloese, untergrenze, obergrenze, 0.5, " C", (v) => setze({ abloese: halbe(v) }), s.ihr, paket.abloese < 0 ? `du zahlst ${c(-paket.abloese)} drauf` : undefined)}
        {werte.ratenErlaubt ? (
          <div className="pkt">
            <div className="pl"><b>Zahlung</b></div>
            <div className="opt" style={{ ["--n" as string]: 3 }}>
              {ZAHLWEISEN.map((text, i) => (
                <button type="button" key={text} aria-pressed={paket.raten === i} onClick={() => setze({ raten: i as TischRaten })} disabled={paket.abloese <= 0 && i > 0}>
                  {text}
                  {verkauf && a.angebotId != null && a.ihrRaten === i ? <i className="ihre" title="So will die Gegenseite zahlen"><Wappen team={a.gegen} /></i> : null}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {werte.klauselnErlaubt ? schieber("Anteil am Weiterverkauf", paket.weiterverkauf, 0, 30, 5, " %", (v) => setze({ weiterverkauf: v }), a.ihrKlauseln?.weiterverkaufProzent ?? (verkauf ? 0 : null)) : null}
        {werte.klauselnErlaubt && werte.bonusMax > 0 ? schieber(`Bonus nach ${TISCH.bonusEinsaetze} Einsätzen`, paket.bonus, 0, werte.bonusMax, 0.5, " C", (v) => setze({ bonus: halbe(v) }), a.ihrKlauseln?.einsatzBonus?.betrag ?? (verkauf ? 0 : null)) : null}
        {werte.rueckkaufPotenzial != null ? (
          <div className="pkt">
            <div className="pl">
              <b>{verkauf ? "Rückkaufrecht für dich" : "Rückkaufrecht für sie"}</b>
              <small>{paket.rueckkauf ? `zurück für ${rueckkaufPreis(rueckkaufBasis(tischBetrag(paket).betrag, paket.bonus > 0 ? { einsatzBonus: { einsaetze: TISCH.bonusEinsaetze, betrag: paket.bonus } } : null), paket.rueckkauf).toLocaleString("de-DE")} C` : ""}</small>
            </div>
            <div className="rueck">
              <div className="opt" style={{ ["--n" as string]: 3 }}>
                {([0, 1, 2] as const).map((n) => (
                  <button type="button" key={n} aria-pressed={(paket.rueckkauf?.sommer ?? 0) === n} onClick={() => setze({ rueckkauf: n === 0 ? null : { faktor: paket.rueckkauf?.faktor ?? RUECKKAUF.kiVerlangt.faktor, sommer: n } })}>
                    {n === 0 ? "keins" : n === 1 ? "1 Sommer" : "2 Sommer"}
                    {!verkauf && a.ihrRueckkauf?.sommer === n ? <i className="ihre" title="Das verlangt die Gegenseite"><Wappen team={a.gegen} /></i> : null}
                  </button>
                ))}
              </div>
              {paket.rueckkauf ? (
                <div className="faktor">
                  <button type="button" aria-label="Rückkaufpreis weniger" onClick={() => setze({ rueckkauf: { ...paket.rueckkauf!, faktor: Math.max(RUECKKAUF.faktorMin, Math.round((paket.rueckkauf!.faktor - RUECKKAUF.faktorSchritt) * 100) / 100) } })}>−</button>
                  <output>{Math.round(paket.rueckkauf.faktor * 100)}{"\u00a0%"}</output>
                  <button type="button" aria-label="Rückkaufpreis mehr" onClick={() => setze({ rueckkauf: { ...paket.rueckkauf!, faktor: Math.min(RUECKKAUF.faktorMax, Math.round((paket.rueckkauf!.faktor + RUECKKAUF.faktorSchritt) * 100) / 100) } })}>+</button>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
        <div className="pkt">
          <div className="pl"><b>Tauschspieler</b></div>
          <div className="opt tausch">
            <button type="button" aria-pressed={!paket.tausch} onClick={() => setzeTausch(null)}><span>keiner</span></button>
            {tauschKandidat ? (
              <button type="button" aria-pressed="true" onClick={() => setWahl(true)}>
                {tauschKandidat.portrait ? <SpielerLink id={tauschKandidat.playerId} als="span" className="durch-link"><OptimizedMediaImage src={tauschKandidat.portrait} alt={tauschKandidat.name} className="bild" /></SpielerLink> : null}
                <span><SpielerLink id={tauschKandidat.playerId} als="span">{tauschKandidat.name}</SpielerLink><small>zählt {c(paket.tausch!.wert)}</small></span>
              </button>
            ) : null}
            <button type="button" onClick={() => setWahl(true)} disabled={a.kandidaten.length === 0 || a.angebotId == null}>
              <span>{tauschKandidat ? "Anderen aussuchen" : verkauf ? `Aus dem Kader der ${a.gegen.name} aussuchen` : "Einen von deinen dazugeben"}{a.angebotId == null ? <small>nach dem ersten Angebot</small> : null}</span>
            </button>
          </div>
        </div>
        {!verkauf && werte.zuschussWert > 0 ? (
          <div className="pkt">
            <div className="pl"><b>Gehalt bis Saisonende</b><small>{a.zuschuss ? "wie viel das ist, hängt am Gehalt" : ""}</small></div>
            <div className="opt" style={{ ["--n" as string]: 2 }}>
              <button type="button" aria-pressed={!paket.zuschuss} onClick={() => setze({ zuschuss: false })}>zahlst du ganz</button>
              <button type="button" aria-pressed={paket.zuschuss} onClick={() => setze({ zuschuss: true })}>{a.gegen.name} zahlt die Hälfte</button>
            </div>
          </div>
        ) : null}
      </div>
      {!verkauf && paket.tausch && paket.abloese <= 0 && paket.tausch.wert > s.ihr + 0.05 ? (
        <p className="zuteuer" role="status">{tauschKandidat?.name ?? "Dein Spieler"} allein ist ihnen mehr wert, als sie verlangen.</p>
      ) : null}
      {a.warnung && !beendet ? <p className="zuteuer" role="status">{a.warnung}</p> : null}
      {ueberKasse ? <p className="zuteuer" role="status">Deine freie Kasse ({c(Math.max(0, a.kasseFrei))}) reicht dafür nicht.</p> : null}
      {ueberVorstand ? <p className="zuteuer" role="status">Der Vorstand gibt für die Ablöse höchstens {c(Math.max(0, a.vorstandFrei ?? 0))} frei.</p> : null}
      <div className="paket">
        <div><small>Dein Angebot</small><b>{paketText(a, paket, name)}</b></div>
        <div>
          <small>{verkauf ? "Für dich wert, alles zusammen" : "Kostet dich, alles zusammen"}</small>
          {/* Der Zuschuss wird nicht abgezogen: die Differenz nennte sein halbes Gehalt. */}
          <b className="gold">{c(verkauf ? meinWert : Math.max(0, Math.round((paket.abloese + (paket.tausch?.wert ?? 0) + tischKlauselWert(paket, werte)) * 100) / 100))}</b>
          {!verkauf && paket.zuschuss ? <small>davon ab: das halbe Gehalt bis Saisonende</small> : null}
        </div>
      </div>
      <div className="tun">
        <button type="button" className="kn" onClick={() => void zug({ art: "nachfragen", frage: naechsteFrage })} disabled={laeuft || a.gefragt || s.letztes || a.angebotId == null || s.punkte <= fragePreis}>
          Nachfragen
          <small>{a.gefragt ? "wieder nach der nächsten Runde" : a.angebotId == null ? "nach dem ersten Angebot" : fragePreis === 0 ? "kostet nichts" : `kostet ${punktWort(fragePreis)}`}</small>
        </button>
        <button type="button" className="kn" onClick={() => void zug({ art: "druck" })} disabled={laeuft || !druckGeht}>
          {verkauf ? (anderesGebot.length ? "Mit dem anderen Gebot drohen" : "Mit Absage drohen") : "Aufstehen und warten"}
          <small>{s.druck ? "schon versucht" : !verkauf && !a.ihrText ? "erst nach ihrer Antwort" : `nur einmal, ${druckKostet === 0 ? "kostet nichts" : "kostet 1 Punkt"}`}</small>
        </button>
        <i />
        {s.letztes ? (
          <>
            <button type="button" className="kn" onClick={() => void zug({ art: "aufstehen" })} disabled={laeuft}>Aufstehen<small>dann ist es vorbei</small></button>
            <button type="button" className="haupt" onClick={() => void zug({ art: "einschlagen" })} disabled={laeuft}>Einschlagen<small>{ihrText(a)}</small></button>
          </>
        ) : (
          <>
            <button type="button" className="kn ja" onClick={() => void zug({ art: "einschlagen" })} disabled={laeuft || !a.ihrText || a.angebotId == null}>
              Einschlagen<small>{a.ihrText ? ihrText(a) : "erst bieten"}</small>
            </button>
            <button type="button" className="haupt" data-testid="tisch-legen" onClick={() => void zug({ art: "legen", paket })} disabled={laeuft || zuTeuer || (eins && verkauf && a.angebotId == null)}>
              Angebot hinlegen
              <small>Runde {s.runde}, {preis.preis === 0 ? "kostet nichts" : `bei Nein −${zuPunkte || preis.preis} Punkte`}</small>
            </button>
          </>
        )}
      </div>
    </>
  );

  const bisher = s.log.filter((l) => l.mein != null).slice(-5);
  const skala = Math.max(1, ...s.log.flatMap((l) => [l.ihr, l.mein ?? 0]));

  return (
    <div className="atisch" data-testid="angebots-tisch" role="dialog" aria-modal="true" aria-label={`Verhandlung um ${a.spieler.name}`}>
      <header className="kopf">
        <TeamLink id={a.ich.teamId} als="span" className="durch-link"><Wappen team={a.ich} gross /></TeamLink>
        <div>
          <span>{verkauf ? "Verkauf" : "Kauf"}</span>
          <h2><SpielerLink id={a.spieler.playerId} als="span">{a.spieler.name}</SpielerLink></h2>
        </div>
        <div className="weiter">
          <button type="button" onClick={onZu} data-testid="tisch-zurueck">Zurück</button>
          <small>{beendet ? "" : "Das Gespräch bleibt offen"}</small>
        </div>
      </header>
      <div className="buehne">
        <section className={`t gegner ${s.punkte <= 1 ? "wut" : s.punkte <= 2 ? "nah" : ""}`}>
          {verkauf && a.bieter.length > 1 ? (
            <div className="zwei">
              {a.bieter.slice(0, 2).map((b) => (
                <button type="button" key={b.angebotId} aria-pressed={b.angebotId === a.angebotId} onClick={() => onWechsel({ angebotId: b.angebotId })}>
                  <TeamLink id={b.team.teamId} als="span" className="durch-link"><Wappen team={b.team} /></TeamLink>
                  <span><TeamLink id={b.team.teamId} als="span">{b.team.name}</TeamLink><small>bietet {c(b.betrag)}</small></span>
                </button>
              ))}
            </div>
          ) : null}
          <div className="gb">
            {a.gegen.gmBild ? <OptimizedMediaImage src={a.gegen.gmBild} alt={a.gegen.gm ?? a.gegen.name} className="gmbild" loading="eager" fallback={<Wappen team={a.gegen} riesig />} /> : <TeamLink id={a.gegen.teamId} als="span" className="durch-link"><Wappen team={a.gegen} riesig /></TeamLink>}
            <div><h2>{a.gegen.gm ?? <TeamLink id={a.gegen.teamId} als="span">{a.gegen.name}</TeamLink>}</h2>{a.gegen.gm ? <small><TeamLink id={a.gegen.teamId} als="span">{a.gegen.name}</TeamLink></small> : null}</div>
          </div>
          <div className={`ged ${stufe} ${folge !== "weiter" ? "eng" : ""}`} data-testid="tisch-geduld">
            <header><b>Geduld</b><strong>{s.punkte}<small> von {TISCH.punkte}</small></strong></header>
            <div>
              {Array.from({ length: TISCH.punkte }, (_, i) => (
                <i key={i} className={i < s.punkte - (s.letztes || beendet ? 0 : zuPunkte) ? "voll" : i < s.punkte ? "voll droht" : ""} />
              ))}
            </div>
            <p>{satz}</p>
          </div>
          <p className="sagt">„{s.spruch}“</p>
        </section>
        <section className={`t mitte ${s.letztes && !beendet ? "letzt" : ""}`}>
          {s.letztes && !beendet ? <span className="chip">Letztes Angebot</span> : null}
          {fehler ? <p className="fehler" role="alert">{fehler}</p> : null}
          {bucht ? <p className="bucht" role="status">Eingeschlagen. Der Wechsel wird gebucht …</p> : null}
          {mitte}
        </section>
        <section className="t rechts">
          {a.spieler.portrait ? <SpielerLink id={a.spieler.playerId} als="span" className="durch-link"><GrossesPortraet url={a.spieler.portrait} name={a.spieler.name} className="gross" ersatzKlasse="gross kurz" /></SpielerLink> : null}
          <dl>
            <div><dt>Marktwert</dt><dd>{spanne(a.spieler.mwVon, a.spieler.mwBis)}</dd></div>
            {a.einordnung.staerke ? <div><dt>Stärke</dt><dd>{spanne(a.einordnung.staerke.von, a.einordnung.staerke.bis, "")}</dd></div> : null}
            {a.einordnung.potenzial ? <div><dt>Potenzial</dt><dd>{spanne(a.einordnung.potenzial.von, a.einordnung.potenzial.bis, "")}</dd></div> : null}
            {a.vertragslaufzeit != null ? <div><dt>Vertrag</dt><dd>noch {a.vertragslaufzeit} {a.vertragslaufzeit === 1 ? "Saison" : "Saisons"}</dd></div> : null}
            {a.spieler.gehalt != null ? <div><dt>Sein Gehalt</dt><dd>{c(a.spieler.gehalt)}</dd></div> : null}
          </dl>
          <h2>Annäherung</h2>
          <ol className="naeher">
            {bisher.length === 0 ? <li className="leer">Noch liegt nichts auf dem Tisch.</li> : null}
            {bisher.map((l, i) => {
              const x = (l.mein ?? 0) / skala;
              const y = l.ihr / skala;
              return (
                <li key={`${l.runde}-${i}`}>
                  <span>{l.runde}</span>
                  <div>
                    <i style={{ left: `${Math.min(x, y) * 100}%`, right: `${100 - Math.max(x, y) * 100}%` }} />
                    <b style={{ left: `${x * 100}%` }}><Wappen team={a.ich} /></b>
                    <b style={{ left: `${y * 100}%` }}><Wappen team={a.gegen} /></b>
                  </div>
                  <em>{c(Math.abs(l.ihr - (l.mein ?? 0)))}</em>
                </li>
              );
            })}
          </ol>
          {s.weiss.length ? (
            <div className="weiss">
              <h2>Was du weisst</h2>
              <ul>{s.weiss.slice(-3).map((w) => <li key={w}>{w}</li>)}</ul>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}

function Wappen({ team, gross, riesig }: { team: TischAnsicht["gegen"]; gross?: boolean; riesig?: boolean }) {
  const klasse = `wappen${gross ? " gross" : ""}${riesig ? " riesig" : ""}`;
  const kurz = <span className={`${klasse} kurz`}>{team.kurz}</span>;
  return team.logo ? <OptimizedMediaImage src={team.logo} alt={team.name} className={klasse} loading="eager" fallback={kurz} /> : kurz;
}

function Tauschwahl({ a, gewaehlt, onZu, onWaehlen }: { a: TischAnsicht; gewaehlt: string | null; onZu: () => void; onWaehlen: (playerId: string, wert: number) => Promise<void> }) {
  const [nach, setNach] = useState<"chance" | "mw">("chance");
  const s = a.stand;
  const verkauf = a.richtung === "verkauf";
  const zuWenig = s.punkte <= 1;
  // Sechzehn Kacheln wie im Mockup: die nicht wählbaren bleiben immer sichtbar (grau), der Rest füllt auf.
  const zu = a.kandidaten.filter((k) => k.gesperrt).slice(0, 6);
  const offen = a.kandidaten.filter((k) => !k.gesperrt).sort((x, y) => (nach === "chance" ? y.chance - x.chance : y.mwBis - x.mwBis)).slice(0, 16 - zu.length);
  const liste = nach === "chance" ? [...offen, ...zu] : [...offen, ...zu].sort((x, y) => y.mwBis - x.mwBis);
  return (
    <div className="auswahl" data-testid="tisch-tauschwahl">
      <header className="akopf">
        <div>
          <h2>{verkauf ? "Wen willst du dafür?" : "Wen gibst du dafür?"}</h2>
          <p>{zuWenig ? "Zu wenig Geduld. Noch einmal fragen geht nicht." : "Die Zahl ist die Chance auf ein Ja. Ein Nein kostet 1 Geduldspunkt."}</p>
        </div>
        <div className="sort">
          <button type="button" aria-pressed={nach === "chance"} onClick={() => setNach("chance")}>Chance</button>
          <button type="button" aria-pressed={nach === "mw"} onClick={() => setNach("mw")}>Marktwert</button>
        </div>
        <button type="button" className="kn" onClick={onZu}>Schließen</button>
      </header>
      <div className="ausw" style={{ ["--z" as string]: Math.max(4, Math.ceil(liste.length / 2)) }}>
        {liste.map((k) => {
          const nein = s.nein.includes(k.playerId);
          const ja = s.ja.includes(k.playerId);
          const stufe = nein ? "nein" : k.gesperrt ? "zu" : k.chance >= 60 ? "g" : k.chance >= 30 ? "o" : "r";
          return (
            <button type="button" key={k.playerId} className={stufe} disabled={nein || k.gesperrt != null || gewaehlt === k.playerId || (zuWenig && !ja)} onClick={() => void onWaehlen(k.playerId, k.wert)}>
              {k.portrait ? <OptimizedMediaImage src={k.portrait} alt={k.name} className="bild" fallback={<i />} /> : <i />}
              <span>
                <b><ClassIcon classNameValue={k.klasse} showLabel={false} /><SpielerLink id={k.playerId} als="span">{k.name}</SpielerLink></b>
                <small>{k.grund}</small>
              </span>
              <em>
                {spanne(k.mwVon, k.mwBis)}
                {k.gesperrt ? null : <small>zählt {k.wertGenau ? "" : "rund "}{c(k.wert)}</small>}
              </em>
              <strong>{gewaehlt === k.playerId ? "dabei" : nein ? "Nein" : k.gesperrt ? "–" : ja ? "Ja" : `${k.chance} %`}</strong>
            </button>
          );
        })}
      </div>
    </div>
  );
}
