"use client";

import { moralWarnung } from "@/lib/morale/moral-absage-kern";
import { useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { frischVerlaengertGrund, frischVerlaengertKurz, frischVerlaengertText } from "@/lib/market/verlaengert-sperre";
import { ForderungsKnoepfe } from "@/app/foundation/shared/ForderungsMarke";
import VertragsEnde from "@/app/foundation/shared/VertragsEnde";
import { KonkurrenzKasten } from "@/app/foundation/shared/KonkurrenzKasten";
import { Rueckfrage } from "@/app/foundation/shared/Rueckfrage";
import { GEHALTS_LUECKE_WORT } from "@/lib/contracts/gehalts-lage";
import { formatNlNumber } from "@/components/foundation/new-look/nl-tones";
import { schmerzgrenzeFuer } from "@/lib/contracts/gehalts-schmerzgrenze";
import { abstiegsKlauselSatz } from "@/lib/contracts/abstiegs-klausel";
import { darfFreigegebenWerden, freigabeMoralPunkte, gibSpielerFrei, istFreigegeben } from "@/lib/contracts/vertrag-freigeben";
import type { AngebotKlauseln, GameState } from "@/lib/data/olyDataTypes";
import { gehaltsgeldAusStand } from "@/lib/finance/gehaltsgeld";
import { kaufRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { gehaltJeSpieltag } from "@/lib/foundation/spielerprofil-modell";
import {
  aufloesungsReihe,
  baueFahrplan,
  gehaltsFeld,
  leistungFuersGeld,
  offeneAbrechnung,
  verkaufswertAm,
  vertragsZeit,
} from "@/lib/foundation/spielerprofil-vertrag-modell";
import { verzichtAktiv } from "@/lib/market/aufloesung-verzicht";
import { buildOfficeModell } from "@/lib/finance/office-modell";
import { transferlisteStandFuer } from "@/lib/foundation/transferliste-anzeige";
import { ANGEBOT_STATUS_TEXT, angebotLebt, angeboteAnVerkaeufer, angeboteVonKaeufer, gebotText } from "@/lib/market/angebot-lesen";
import type { VerhandlungsWunsch } from "@/lib/market/angebot-verhandlung";
import { angebotVorgangFuer } from "@/lib/resolve/angebot-vorgang";
import { istAuslandKlubId, sichtFuerSpieler } from "@/lib/market/ausland-direktkauf";
import { oeffneLeihe } from "@/lib/foundation/leihe-ruf";
import { LEIHE_ZAHLEN, leihbarSperre, leiheFenster, leiheWegSperre } from "@/lib/leihe/leihe";
import { auslandKlubsMitPlatz, auslandLeiheMoeglich, keinAuslandsziel } from "@/lib/leihe/leihe-ausland";
import { zusagenReserviert } from "@/lib/market/kauf-zusage";
import { konkurrenzAngebot } from "@/lib/market/konkurrenz";
import { ausstiegGilt } from "@/lib/market/spieler-klauseln";
import { isTransferBuyPhaseOpen, isTransferSellPhaseOpen } from "@/lib/market/transfer-window-policy";
import { marktRundeVon } from "@/lib/season/markt-runden-stand";
import { vermittlerAktiv, VERMITTLER_VERKAUFSWERT_MAX, VERMITTLER_VERKAUFSWERT_MIN } from "@/lib/market/spielervermittler";
import { istSportinvalide, SPORTINVALIDE_TEXT } from "@/lib/alter/karriere-aus-lesen";
import { nachfolgerKommt } from "@/lib/resolve/menschen-regel";
import { istUnverkaeuflich, unverkaeuflichText } from "@/lib/market/unverkaeuflich";
import { vorvertraegeDerSaison, vorvertragAbSpieltag, vorvertragBestes, vorvertragEntscheidetNach, vorvertragFensterOffen, vorvertragZugesagt } from "@/lib/market/vorvertrag-lesen";
import { einsatzVersprechenFuer } from "@/lib/morale/einsatz-versprechen";
import { istOffeneForderung, offeneForderungenVon, type ForderungsAnzeige } from "@/lib/morale/forderungs-anzeige";
import { verlaengerungPlanAktivFuer } from "@/lib/resolve/verlaengerung-plan";
import { vorvertragAktivFuer } from "@/lib/resolve/vorvertrag";
import { saisonAnzeige } from "@/lib/season/season-label";
import { pronomen } from "@/lib/text/pronomen";

import { geld, marktwertGeld, zahl } from "./bausteine";
import type { SpielerprofilModell } from "./use-spielerprofil-modell";
import { verlaengernStand } from "./verlaengern-stand";
import { useVerlaengerungsForderung } from "./vertrag/useVerlaengerungsForderung";
import { VerhandlungsFenster } from "./VerhandlungsFenster";
import { VorvertragKasten } from "./VorvertragKasten";
import { Fahrplan, Legende } from "./vertrag/Fahrplan";
import { Absatz, GehaltsBahnen, GehaltStaffel, LeistungsTabelle, Tabelle, marktTippEigen } from "./vertrag/GehaltVergleich";
import { Tipp, type TippDaten } from "./vertrag/Tipp";
import { Saeulen, Zeile, type ListenZeile, type Saeule } from "./vertrag/WertVerkauf";
import { WasTun, type Aktion } from "./vertrag/WasTun";
import "./vertrag/vertrag.css";
import { TeamLink } from "@/components/foundation/broadcast";

/** Angebot an ein anderes Team (20.12., Stempel `angebotVorgang`): der Schreibweg der Shell. */
export type AngebotWeg = {
  /** Das aktive Team des Managers (der Kaeufer); `null`, wenn keins steuerbar ist. */
  meinTeamId: string | null;
  /** ABSCHLUSS_BESTAETIGUNG: nach der Einigung „Akzeptieren“ oder „Abbrechen“. */
  abschluss?: { kontext: import("@/app/foundation/abschluss/AbschlussKarte").AbschlussKontext; onFertig: () => void };
  /** `klauseln` (S7): Weiterverkaufsanteil und Einsatz-Bonus im Gebot (nur mit Stempel `verhandlungKlauseln`). */
  /** FREIGEBEN (Chris 22.12.): dem eigenen Spieler sagen, dass nicht verlaengert wird, oder das zuruecknehmen. */
  freigabe?: (teamId: string, playerId: string, action: "freigeben" | "zuruecknehmen") => Promise<{ ok: boolean; reason: string | null }>;
  /** VORVERTRAG (22.12.): Spieler mit auslaufendem Vertrag direkt ansprechen (lesen, bieten, zurueckziehen). */
  vorvertrag?: (
    playerId: string,
    aktion: "vorvertrag_lesen" | "vorvertrag_bieten" | "vorvertrag_zurueck",
    daten?: { gehalt?: number; laufzeit?: number; angebotId?: string; handgeldAufschlag?: number },
  ) => Promise<{ ok: boolean; reason: string | null; erwartet?: number | null; ansicht: import("@/lib/market/vorvertrag-ansicht").VorvertragAnsicht | null }>;
  biete: (playerId: string, betrag: number, raten?: { raten: number; sofort: number }, klauseln?: AngebotKlauseln | null) => Promise<{ ok: boolean; reason: string | null }>;
  /** VERHANDLUNG-GEDULD (21.12.): Wunschvorschlag des Verkaeufers (nur lesen); fehlt der Weg oder liefert er `null`, bleibt der Kasten bei der einen Runde. */
  wunsch?: (playerId: string, probe?: { klauseln: AngebotKlauseln | null; betrag?: number | null }) => Promise<VerhandlungsWunsch | null>;
  /** VERHANDLUNG-SPIELER (S5): das Gespraech mit dem Spieler nach der Klub-Einigung (lesen, bieten, Gegenforderung annehmen, Standard); fehlt der Weg, zeigt der Kasten es nicht. */
  spieler?: (
    angebotId: string,
    aktion: "spieler_lesen" | "spieler_bieten" | "spieler_gegen_annehmen" | "spieler_standard",
    daten?: { gehalt: number; laufzeit: number; rolle: string; form?: string; klausel?: boolean; klauselVielfaches?: number; freiwillig?: { ausstiegVielfaches: number | null; einsatzPraemie: boolean } },
  ) => Promise<{ ok: boolean; reason: string | null; gespraech: import("@/lib/market/spieler-gespraech").SpielerGespraechAnsicht | null }>;
  /** VERHANDLUNG-GEDULD: Gegenforderung annehmen oder ablehnen, Angebot zuruecknehmen, nachbessern (neue Runde mit Betrag und Zahlweise). */
  antworte?: (
    angebotId: string,
    antwort: "gegen_annehmen" | "gegen_ablehnen" | "zuruecknehmen" | "nachbessern",
    betrag?: number,
    raten?: { raten: number; sofort: number },
    klauseln?: AngebotKlauseln | null,
  ) => Promise<{ ok: boolean; reason: string | null }>;
};

export type VertragsAktionen = {
  /** Angebot an ein anderes Team machen (fremde Spieler); fehlt der Weg, zeigt das Profil keinen Kasten. */
  angebotWeg?: AngebotWeg;
  /** Gibt es das Recht, für dieses Team zu handeln (steuerbares Team, nicht schreibgeschützt)? */
  darfHandeln: boolean;
  /** Steuert der Betrachter das Team dieses Spielers? Dann gibt es kein „Scouten“ (eigene Spieler kennt man). */
  steuerbar?: boolean;
  grundGesperrt: string | null;
  onVerlaengern?: () => void;
  onVerkaufen?: () => void;
  /** Transferliste (22.12.): Fenster oeffnen; fehlt er, gibt es keinen Knopf. */
  onTransferliste?: () => void;
  /** Forderungen (O21): vorhandene Schreibwege der Shell; fehlen sie, zeigt die Seite nur die Marke ohne Knoepfe. */
  forderungen?: {
    darfHandeln: boolean;
    onAnnehmen?: (f: ForderungsAnzeige) => void;
    onAblehnen?: (f: ForderungsAnzeige) => void;
  };
};

const ABSICHT: Record<string, string> = {
  willing_to_extend: "verlängerungsbereit",
  short_term_only: "nur kurz binden",
  demands_raise: "fordert Aufwertung",
  considering_exit: "denkt an Wechsel",
  refuses_extension: "blockt Verlängerung",
  neutral: "neutral",
};

const FORDERUNG_STATUS: Record<string, string> = {
  open: "offen",
  fulfilled: "erfüllt",
  at_risk: "unter Druck",
  failed: "ignoriert",
};

const c = (wert: number | null | undefined, stellen = 1) => geld(wert, stellen);
/** Abzug mit Vorzeichen, bei einem Betrag, der auf null rundet, ohne (nie „−0,0 C“). */
const abzug = (wert: number | null | undefined) => (wert != null && Math.round(wert * 10) !== 0 ? `−${c(wert)}` : c(wert));
/** Immer eine Nachkommastelle („22,0“, nie „22“), damit Reihen gleich aussehen. */
const zahl1 = (wert: number) => formatNlNumber(wert, 1, 1);
const vz = (wert: number) => `${wert > 0 ? "+" : wert < 0 ? "−" : "±"}${zahl(Math.abs(wert), 1)}`;
const vzC = (wert: number) => <span className={wert >= 0 ? "is-plus" : "is-minus"}>{vz(wert)} C</span>;
/** Gehaltsunterschied (Chris, 25.12.): mehr Gehalt ist schlecht (rot), weniger gut (grün). */
const vzKosten = (wert: number) => <span className={wert > 0 ? "is-minus" : wert < 0 ? "is-plus" : undefined}>{vz(wert)} C</span>;

export function TabVertrag({
  data,
  modell,
  aktionen,
  onTab,
  merken,
}: {
  data: PlayerDetailDrawerData;
  modell: SpielerprofilModell;
  aktionen: VertragsAktionen;
  /** Reiterwechsel im Profil (Weg „Vergleichen“). */
  onTab?: (tab: "compare") => void;
  /** Merkliste des Betrachters (Weg „Merken“ bei fremden Spielern). */
  merken?: { verfuegbar: boolean; gemerkt: boolean; umschalten: () => void };
}) {
  // AUSLAND (27.12.): steht er bei einem Auslandsklub, hat er einen Vertrag dort (Sicht nur zur Anzeige), sonst hieß er „vertragslos“ ohne „Angebot machen“.
  const gameState = modell.gameState ? sichtFuerSpieler(modell.gameState, data.playerId) : null;
  const eintrag = gameState?.rosters.find((r) => r.playerId === data.playerId) ?? null;
  if (!gameState || !eintrag || !data.teamId) return <Vertragslos data={data} modell={modell} onTab={onTab} merken={merken} />;
  if (istSportinvalide(gameState, data.playerId)) return <KarriereAus data={data} modell={modell} gameState={gameState} eintrag={eintrag} />;
  return <MitVertrag data={data} modell={modell} aktionen={aktionen} onTab={onTab} merken={merken} gameState={gameState} eintrag={eintrag} />;
}

type ReiterProps = {
  data: PlayerDetailDrawerData;
  modell: SpielerprofilModell;
  onTab?: (tab: "compare") => void;
  merken?: { verfuegbar: boolean; gemerkt: boolean; umschalten: () => void };
};

type Kachel = { titel: string; wert: ReactNode; satz: ReactNode; tip: TippDaten; klein?: boolean; testId?: string };

function Kacheln({ kacheln }: { kacheln: Kachel[] }) {
  return (
    <div className="vtg-kr">
      {kacheln.map((k) => (
        <Tipp key={k.titel} daten={k.tip}>
          {(p) => (
            <div {...p} className="vtg-ok" data-testid={k.testId}>
              <h3>{k.titel}</h3>
              <strong className={k.klein ? "is-wort" : undefined}>{k.wert}</strong>
              <small>{k.satz}</small>
            </div>
          )}
        </Tipp>
      ))}
    </div>
  );
}

function Tafel({ titel, klein, rechts, className, children, testId }: { titel: string; klein?: string; rechts?: ReactNode; className?: string; children: ReactNode; testId?: string }) {
  return (
    <section className={`spr-pan vtg-pan${className ? ` ${className}` : ""}`} data-testid={testId}>
      <header className="spr-pk">
        <h2>{titel}</h2>
        {klein ? <small>{klein}</small> : null}
        <span className="spr-sp" />
        {rechts}
      </header>
      <div className="spr-pb">{children}</div>
    </section>
  );
}

function Schild({ text, tip, gut }: { text: string; tip: TippDaten; gut?: boolean }) {
  return (
    <Tipp<HTMLSpanElement> daten={tip}>
      {(p) => (
        <span {...p} className={`vtg-mk ${gut ? "is-gut" : "is-zu"} vtg-schild`}>
          {text}
        </span>
      )}
    </Tipp>
  );
}

/** KARRIEREENDE DURCH VERLETZUNG: kein Fahrplan, kein Verkauf, kein Weg, nur was noch gilt. */
function KarriereAus({ data, modell, gameState, eintrag }: { data: PlayerDetailDrawerData; modell: SpielerprofilModell; gameState: GameState; eintrag: GameState["rosters"][number] }) {
  const eigen = !modell.fremdesTeam;
  const zeit = vertragsZeit(gameState, eintrag);
  const gehalt = eigen ? data.salary ?? null : null;
  const offen = gehalt != null ? gehalt * ((zeit.spieltage - zeit.bezahlt) / zeit.spieltage) : null;
  const pr = pronomen(data.gender);
  const nachfolger = nachfolgerKommt(gameState);
  return (
    <div className="spr-tab vtg-seite" data-testid="spielerprofil-tab-vertrag">
      <Kacheln
        kacheln={[
          { titel: "Vertrag", wert: "bis Saisonende", klein: true, satz: <>noch <b>{zeit.spieltage - zeit.gespielt} Spieltage</b></>, tip: { titel: "Vertrag", hinweis: SPORTINVALIDE_TEXT }, testId: "spielerprofil-laufzeit" },
          ...(gehalt != null
            ? [{ titel: "Noch zu zahlen", wert: c(offen), satz: <>{c(gehaltJeSpieltag(gehalt), 2)} je Spieltag</>, tip: { titel: "Noch zu zahlen", hinweis: "Das Gehalt läuft bis zum Saisonende." } }]
            : []),
          { titel: "Danach", wert: "keine Kosten", klein: true, satz: "keine Abfindung, keine Ablöse", tip: { titel: "Danach", hinweis: "Der restliche Vertrag wird ohne Kosten aufgelöst." } },
        ]}
      />
      <Tafel titel="Karriereende" testId="spielerprofil-karriereende">
        <p className="vtg-aus">
          {data.name} muss {pr.sein("e")} Karriere beenden. {eigen ? "Das Gehalt läuft bis zum Saisonende, danach endet der Vertrag ohne Kosten." : "Der Vertrag endet zum Saisonende ohne Ablöse."}
          {nachfolger ? " Zu Beginn der neuen Saison kommt der Nachfolger." : ""}
        </p>
        <p className="vtg-aus is-leise">Verlängern, Verkaufen, Verleihen und Auflösen gibt es nicht mehr.</p>
      </Tafel>
    </div>
  );
}

function Vertragslos({ data, modell, onTab, merken }: ReiterProps) {
  const aktionen: Aktion[] = [
    ...(merken?.verfuegbar
      ? [{ id: "merken", knopf: merken.gemerkt ? "Gemerkt" : "Merken", gross: "Merkliste", grossText: "nur für dich sichtbar", fakten: [["Zu finden", "Scouting · Merkliste"]] as Aktion["fakten"], tip: { titel: "Merkliste", hinweis: "Ein Lesezeichen: es kostet nichts und deckt nichts auf. Nur du siehst, wen du dir merkst." }, onKlick: merken.umschalten }]
      : []),
    ...(onTab ? [{ id: "vergleichen", knopf: "Vergleichen", gross: "Vergleich", grossText: "gegen deinen Kader", fakten: [["Reiter", "Vergleich"]] as Aktion["fakten"], tip: { titel: "Vergleichen", hinweis: "Öffnet den Reiter Vergleich." }, onKlick: () => onTab("compare") }] : []),
  ];
  return (
    <div className="spr-tab vtg-seite" data-testid="spielerprofil-tab-vertrag">
      <Kacheln
        kacheln={[
          { titel: "Vertrag", wert: "vertragslos", klein: true, satz: "kein Klub, keine Ablöse", tip: { titel: "Vertragslos", hinweis: "Ohne Klub. Verpflichtet wird im Transfermarkt." } },
          { titel: "Marktwert", wert: marktwertGeld(data.marketValue, data.marktwertSpanne, 1), satz: data.marktwertSpanne && !data.marktwertSpanne.exakt ? "Spanne nach Scout-Wissen" : "heute", tip: { titel: "Marktwert", hinweis: "Der Marktwert folgt Stärke, Potenzial, Alter und Leistung." } },
        ]}
      />
      <div className="vtg-los">
        <Tafel titel="Was tun?" testId="spielerprofil-entscheidungen">
          <WasTun aktionen={aktionen} />
        </Tafel>
        <Tafel titel="Wert" klein="Marktwert je Saison" testId="spielerprofil-marktwert">
          <Saeulen punkte={marktwertSaeulen(data, modell)} />
        </Tafel>
      </div>
    </div>
  );
}

/** Die letzten Saisons aus dem Verlauf plus der Marktwert von heute; Fremde sehen Spannen. */
function marktwertSaeulen(data: PlayerDetailDrawerData, modell: SpielerprofilModell): Saeule[] {
  const frueher = data.historyRows.filter((z) => !z.isActiveSeason && z.marketValue != null).slice(-2);
  const punkt = (label: string, wert: number, spanne: { von: number; bis: number; exakt: boolean } | null | undefined, art: Saeule["art"], titel: string): Saeule =>
    spanne && !spanne.exakt
      ? { label, text: `${zahl(spanne.von, 0)}–${zahl(spanne.bis, 0)}`, wert: spanne.bis, von: spanne.von, art: "nebel", tip: { titel, zeilen: [["Spanne", marktwertGeld(wert, spanne)]] } }
      : { label, text: zahl1(wert), wert, art, tip: { titel, zeilen: [["Marktwert", c(wert)]] } };
  return [
    ...frueher.map((z) => punkt(saisonAnzeige(z.seasonName), z.marketValue!, modell.marktwertSpanneSaison(z.marketValue, false), undefined, `Marktwert ${saisonAnzeige(z.seasonName)}`)),
    ...(data.marketValue != null ? [punkt("Heute", data.marketValue, data.marktwertSpanne, "heute", "Marktwert heute")] : []),
  ];
}

function MitVertrag({
  data,
  modell,
  aktionen,
  onTab,
  merken,
  gameState,
  eintrag,
}: ReiterProps & { aktionen: VertragsAktionen; gameState: GameState; eintrag: GameState["rosters"][number] }) {
  const eigen = !modell.fremdesTeam;
  const teamId = eintrag.teamId;
  const klubName = data.teamName ?? "der Klub";
  const pr = pronomen(data.gender);
  const zeit = vertragsZeit(gameState, eintrag);
  const frei = istFreigegeben(gameState, eintrag);
  const klauselSatz = eigen ? abstiegsKlauselSatz(gameState, { teamId, eintrag, gehalt: eintrag.negotiatedAnnualSalary ?? eintrag.salary ?? null }) : null;
  const zugesagt = vorvertragZugesagt(gameState, data.playerId);
  const ausland = istAuslandKlubId(teamId);
  const meinTeamId = aktionen.angebotWeg?.meinTeamId ?? null;
  const spieler = gameState.players.find((p) => p.id === data.playerId) ?? null;
  const pendelnd = Boolean(!eigen && zugesagt?.bestaetigungOffen && zugesagt.zielTeamId === meinTeamId && aktionen.angebotWeg?.abschluss);
  const [freigabeFrage, setFreigabeFrage] = useState(false);
  const [vorvertragOffen, setVorvertragOffen] = useState(pendelnd);
  const [verhandlungOffen, setVerhandlungOffen] = useState(false);
  /** Dieselbe Zahl wie im Office beim Vorstand: das Vertrauen ins Team (nicht die Spielerbewertung der KI). */
  const vorstandVertrauen = useMemo(() => (eigen ? buildOfficeModell(gameState, teamId)?.vertrauen ?? null : null), [eigen, gameState, teamId]);
  const abrechnung = offeneAbrechnung(zeit);
  const vorvertrag = vorvertragAktivFuer(gameState) && !ausland;
  const abloese = data.transferContext.abloese && !data.transferContext.abloese.abloesefrei ? data.transferContext.abloese : null;
  const spanne = abloese?.spanne ?? null;
  const vkText = !abloese ? null : spanne ? `${zahl(spanne.von, 0)} bis ${zahl(spanne.bis, 0)} C` : c(abloese.richtpreis);
  /** Vor einer Spanne steht kein „≈“: sie ist selbst schon die Ungefaehr-Angabe (Scouting-Nebel). */
  const vkRund = vkText == null ? null : spanne ? vkText : `≈ ${vkText}`;
  const vkWinter =
    abloese && zeit.mitte != null && zeit.gespielt < zeit.mitte
      ? verkaufswertAm(gameState, abloese.richtpreis, abloese.restSaisons, zeit.vollRest, zeit.spieltage, zeit.mitte + 1)
      : null;
  const aufloesen = eigen ? aufloesungsReihe(gameState, eintrag, zeit) : null;
  const gehalt = eigen ? data.salary : null;
  const marktueblich = eigen ? data.normalSalary ?? null : null;
  // Seine Forderung ist die vom Verlaengerungsfenster, nicht das marktuebliche Gehalt (29.12.).
  const forderung = useVerlaengerungsForderung({
    aktiv: eigen && verlaengernStand(gameState, eintrag, aktionen, data.morale?.contractIntent).geht,
    gameState: modell.gameState,
    teamId,
    playerId: data.playerId,
    angebotWeg: aktionen.angebotWeg,
  });
  const grenze = eigen && zeit.letztesJahr ? schmerzgrenzeFuer(gameState, spieler, eintrag)?.gehalt ?? null : null;
  const feld = gehaltsFeld(gameState, eigen ? teamId : meinTeamId ?? teamId);
  const namen = new Map(gameState.players.map((p) => [p.id, p.name] as const));
  const kaderNamen = gameState.rosters
    .filter((r) => r.teamId === (eigen ? teamId : meinTeamId ?? ""))
    .map((r) => ({ name: namen.get(r.playerId) ?? r.playerId, gehalt: r.salary ?? 0, ich: r.playerId === data.playerId }));
  const rang = gehalt != null ? 1 + kaderNamen.filter((k) => k.gehalt > gehalt).length : null;
  const marktwertVon = (id: string) => (id === data.playerId ? data.marketValue ?? null : gameState.players.find((p) => p.id === id)?.marketValue ?? null);
  const leistung = eigen ? leistungFuersGeld(gameState, teamId, data.playerId, marktwertVon) : null;
  const rest = gehalt != null ? gehalt * ((zeit.spieltage - zeit.bezahlt) / zeit.spieltage) + zeit.spaeter.reduce((a, s) => a + s.gehalt, 0) : null;

  const rahmen = !eigen && meinTeamId ? kaufRahmen(gameState, meinTeamId) : null;
  const gebunden = !eigen && meinTeamId ? zusagenReserviert(gameState, meinTeamId) : null;
  const geldFrei = rahmen && gebunden ? (rahmen.gedeckelt && Number.isFinite(rahmen.abloeseFrei) ? Math.max(0, rahmen.abloeseFrei - gebunden.abloese) : gameState.teams.find((t) => t.teamId === meinTeamId)?.cash ?? null) : null;
  const gehaltFrei = rahmen && gebunden && rahmen.gedeckelt ? Math.max(0, gehaltsgeldAusStand(rahmen.stand, rahmen.pflichtKader).frei - gebunden.gehalt) : null;

  const fahrplan = baueFahrplan({
    gameState,
    entry: eintrag,
    playerName: data.name,
    klubName,
    eigen,
    darfHandeln: aktionen.darfHandeln,
    abloese: data.transferContext.abloese,
    forderung: forderung?.gehalt ?? null,
    pronomen: pr,
  });

  const angebote = eigen ? angeboteAnVerkaeufer(gameState, teamId).filter((a) => a.playerId === data.playerId) : [];
  const meineGebote = !eigen && meinTeamId ? angeboteVonKaeufer(gameState, meinTeamId).filter((a) => a.playerId === data.playerId) : [];
  const teamName = (id: string) => gameState.teams.find((t) => t.teamId === id)?.name ?? id;
  const wappen = (id: string) => <span className="vtg-wappen" aria-hidden="true">{(gameState.teams.find((t) => t.teamId === id)?.shortCode ?? teamName(id)).slice(0, 3)}</span>;
  const liste = transferlisteStandFuer(gameState, data.playerId);
  const werber = vorvertraegeDerSaison(gameState).filter((v) => v.playerId === data.playerId && (v.status === "offen" || v.status === "zugesagt"));

  const moral = modell.form?.moral ?? data.morale?.morale ?? null;
  const absicht = data.morale?.contractIntent ? ABSICHT[data.morale.contractIntent] ?? data.morale.contractIntent : null;
  const wuensche = data.demands ?? [];
  const erfuellt = wuensche.filter((f) => f.status === "fulfilled").length;

  /* ---------- Kacheln ---------- */
  const laufzeitKachel: Kachel = {
    titel: "Laufzeit",
    wert: zeit.endSaison != null ? <VertragsEnde saison={zeit.endSaison} /> : "offen",
    satz: zeit.letztesJahr ? (
      <>noch <b>{zeit.spieltage - zeit.gespielt} Spieltage</b> · letztes Vertragsjahr</>
    ) : (
      <>noch <b>{zeit.spieltage - zeit.gespielt} Spieltage</b> und <b>{zeit.spaeter.length} {zeit.spaeter.length === 1 ? "Saison" : "Saisons"}</b></>
    ),
    tip: {
      titel: "Laufzeit",
      zeilen: [
        ["Vertrag läuft", zeit.endSaison != null ? `bis einschließlich Saison ${zeit.endSaison}` : "offen"],
        ["Heute", `Saison ${zeit.saisonNr ?? "–"}, nach Spieltag ${zeit.gespielt}`],
        ["Offene Spieltage dieser Saison", zeit.spieltage - zeit.gespielt],
        ...(eigen && abrechnung ? [["Gehalt noch offen für", `${zeit.spieltage - zeit.gespielt} Spieltage und ${abrechnung.wort}`] as [string, string]] : []),
        ...zeit.spaeter.map((s): [string, string] => [`Saison ${s.saisonNr}`, "ganze Saison"]),
      ],
      hinweis:
        [
          zeit.letztesJahr ? (eigen ? `Nach Spieltag ${zeit.spieltage} ist ${pr.er} ohne Vertrag, wenn du nicht verlängerst.` : `Nach Spieltag ${zeit.spieltage} ist ${pr.er} ablösefrei, wenn ${klubName} nicht verlängert.`) : null,
          eigen ? abrechnung?.satz : null,
        ]
          .filter(Boolean)
          .join(" ") || undefined,
    },
    testId: "spielerprofil-laufzeit",
  };
  const gehaltKachel: Kachel = {
    titel: "Gehalt",
    wert: eigen ? (
      <>
        <span data-testid="spielerprofil-gehalt-saison">{c(gehalt)}</span>
        <em> je Saison</em>
      </>
    ) : (
      <span className="vtg-vd">verdeckt</span>
    ),
    satz: eigen ? (
      <>
        <span data-testid="spielerprofil-gehalt-spieltag">{c(gehaltJeSpieltag(gehalt), 2)} je Spieltag</span>
        {rang != null ? <> · <b>Nr. {rang}</b> von {kaderNamen.length} im Kader</> : null}
      </>
    ) : (
      "zeigt sich erst im Gespräch"
    ),
    tip: eigen
      ? {
          titel: "Gehalt",
          zeilen: [
            ["Je Saison", c(gehalt)],
            ["Je Spieltag", c(gehaltJeSpieltag(gehalt), 2)],
            ["Bisher gezahlt", c((gehaltJeSpieltag(gehalt) ?? 0) * zeit.bezahlt)],
            ...zeit.spaeter.map((s): [string, string] => [`Saison ${s.saisonNr}`, c(s.gehalt)]),
            ["Restgehalt gesamt", c(rest)],
          ],
          hinweis: abrechnung?.satz,
        }
      : { titel: "Gehalt", hinweis: "Was einzelne fremde Spieler verdienen, ist verdeckt." },
  };
  const delta = eigen && data.purchasePrice != null && data.marketValue != null ? data.marketValue - data.purchasePrice : null;
  const marktwertKachel: Kachel = {
    titel: "Marktwert",
    // Eine Spanne mit Nachkommastellen passt nicht in die Kachel; der Hover nennt sie genau.
    wert: marktwertGeld(data.marketValue, data.marktwertSpanne, data.marktwertSpanne && !data.marktwertSpanne.exakt ? 0 : 1),
    satz:
      delta != null ? (
        <>gekauft für {c(data.purchasePrice)} · <span className={delta >= 0 ? "is-plus" : "is-minus"}>{delta >= 0 ? "▲" : "▼"} {vz(delta)}</span></>
      ) : data.marktwertSpanne && !data.marktwertSpanne.exakt ? (
        "Spanne nach Scout-Wissen"
      ) : (
        "heute"
      ),
    tip: {
      titel: "Marktwert",
      zeilen: [
        ["Heute", marktwertGeld(data.marketValue, data.marktwertSpanne, 1)],
        ...(delta != null ? ([["Kaufpreis", c(data.purchasePrice)], ["Seit dem Kauf", `${vz(delta)} C`]] as Array<[string, string]>) : []),
        ...(modell.marketability ? ([["Vermarktbarkeit für dein Team", modell.marketability.text]] as Array<[string, string]>) : []),
      ],
      hinweis: "Der Marktwert folgt Stärke, Potenzial, Alter und Leistung.",
    },
    testId: "spielerprofil-marktwert-kachel",
  };
  const vkAnteil = abloese && !spanne && data.marketValue ? Math.round((abloese.richtpreis / data.marketValue) * 100) : null;
  const vkKachel: Kachel | null = abloese
    ? {
        titel: eigen ? "Verkauf bringt" : "Kauf kostet",
        wert: <span data-testid="spielerprofil-richtpreis-abloese">{vkRund}</span>,
        satz: (
          <>
            {vkAnteil != null ? <><b>{vkAnteil} %</b> vom Marktwert</> : eigen ? "Verkaufswert heute" : "Ablöse an den Klub"}
            {vkWinter != null && !spanne ? <> · im Winter noch <b>{c(vkWinter)}</b></> : null}
          </>
        ),
        tip: {
          titel: eigen ? "Verkaufswert heute" : "Ablöse heute",
          zeilen: [
            ["Marktwert", marktwertGeld(data.marketValue, data.marktwertSpanne, 1)],
            ["Vertragslage", `× ${zahl(abloese.faktoren.vertrag, 2)}`],
            [eigen ? "Verkaufswert heute" : "Ablöse heute", vkText ?? "–"],
          ],
          hinweis: abloese.hover,
        },
      }
    : null;
  // Teil `verzicht`: hier steht der Standard, seine Antwort gibt das Verkaufsfenster (dort wird auf dem Server gerechnet).
  const verzichtHinweis = verzichtAktiv(gameState) ? ` Ob ${pronomen(data.gender).er} auf einen Teil verzichtet, steht im Verkaufsfenster.` : "";
  /** Die Rechnung hinter der Abfindung, Zeile fuer Zeile (Kachel und Knopf zeigen denselben Hover). */
  const aufloesenZeilen: Array<[string, string]> = aufloesen
    ? [
        [`${zeit.spieltage - zeit.gespielt} offene Spieltage × ${c((gehalt ?? 0) / zeit.spieltage, 2)}`, c(((gehalt ?? 0) * (zeit.spieltage - zeit.gespielt)) / zeit.spieltage)],
        ...(abrechnung ? [[`${abrechnung.wort}, noch nicht abgerechnet`, c(((gehalt ?? 0) * abrechnung.anzahl) / zeit.spieltage, 2)] as [string, string]] : []),
        ...zeit.spaeter.map((s): [string, string] => [`Saison ${s.saisonNr}`, c(s.gehalt)]),
        ["Restgehalt", c(aufloesen.heute / aufloesen.anteil)],
        [`Davon ${Math.round(aufloesen.anteil * 100)} %`, c(aufloesen.heute)],
      ]
    : [];
  const vierte: Kachel | null = eigen
    ? aufloesen && zeit.heute != null
      ? {
          titel: "Auflösen kostet",
          wert: c(aufloesen.heute),
          satz: <>{Math.round(aufloesen.anteil * 100)} % vom Restgehalt · sofort frei</>,
          tip: {
            titel: "Vertrag auflösen",
            zeilen: aufloesenZeilen,
            hinweis: `Geht immer. Reicht die Kasse nicht, läuft die Summe in Raten je Spieltag. ${pr.Er} ist sofort frei.${verzichtHinweis}`,
          },
        }
      : null
    : geldFrei != null
      ? {
          titel: "Unser Geld",
          wert: c(geldFrei),
          satz: <>frei für Ablösen{gehaltFrei != null ? <> · <b>{c(gehaltFrei)}</b> für Gehalt</> : null}</>,
          tip: {
            titel: "Unser Geld",
            zeilen: [["Frei für Ablösen", c(geldFrei)], ...(gehaltFrei != null ? ([["Frei für Gehalt", c(gehaltFrei)]] as Array<[string, string]>) : [])],
            hinweis: "Dieselben Zahlen wie oben in der Kopfzeile und im Transfermarkt.",
          },
        }
      : null;
  const stimmungKachel: Kachel = eigen
    ? {
        titel: "Stimmung",
        wert: frei ? "wird nicht verlängert" : absicht ?? "–",
        klein: true,
        satz: (
          <>
            {moral != null ? <>Moral <b>{zahl(moral, 0)}</b></> : null}
            {wuensche.length > 0 ? <> · {erfuellt} von {wuensche.length} Wünschen erfüllt</> : null}
          </>
        ),
        tip: {
          titel: "Stimmung zum Vertrag",
          zeilen: [
            ...(absicht ? ([["Stimmung", absicht]] as Array<[string, string]>) : []),
            ...(moral != null ? ([["Moral", zahl(moral, 0)]] as Array<[string, string]>) : []),
            ["Wünsche erfüllt", `${erfuellt} von ${wuensche.length}`],
          ],
          hinweis: `Je besser die Moral, desto eher bleibt ${pr.er} und desto weniger Aufschlag verlangt ${pr.er}.`,
        },
      }
    : {
        titel: "Stimmung",
        wert: <span className="vtg-vd">verdeckt</span>,
        satz: modell.charakter?.begriff ? <>was wir wissen: <b>{modell.charakter.begriff}</b></> : "kennt nur der eigene Klub",
        tip: { titel: "Stimmung", hinweis: "Moral und Wünsche kennt nur der eigene Klub." },
      };
  const kacheln = [laufzeitKachel, gehaltKachel, marktwertKachel, vkKachel, vierte, stimmungKachel].filter((k): k is Kachel => k != null);

  /* ---------- Was tun ---------- */
  /** Laufende Spielstaende bekommen die Angebote aus dem Profil erst ab einem spaeteren Spieltag (Stempel `angebotVorgang`). */
  const angebotAb = gameState.seasonState.angebotVorgang?.wechsel.find((w) => w.format === "neu" && w.ab != null)?.ab ?? null;
  const angebotAbSpieltag = angebotAb != null ? (gameState.season.matchdayIds?.indexOf(angebotAb) ?? -1) + 1 || null : null;
  const spaeter = zeit.mitte != null && zeit.gespielt < zeit.mitte ? `Wechsel nach Spieltag ${zeit.mitte}` : "Wechsel zum Saisonwechsel";
  // Ist das Fenster offen (z. B. Winterpause), kommt der Wechsel gleich, nicht erst zum naechsten Termin.
  const gleich = marktRundeVon(gameState) != null ? "Wechsel am Ende dieser Runde" : "Wechsel sofort";
  const kaufWann = isTransferBuyPhaseOpen(gameState) ? gleich : spaeter;
  const verkaufWann = isTransferSellPhaseOpen(gameState) ? gleich : spaeter;

  const wege: Aktion[] = [];
  if (eigen) {
    const { geht: verlaengernGeht, kurz: verlaengernGrund, status } = verlaengernStand(gameState, eintrag, aktionen, data.morale?.contractIntent);
    const moral = frei ? null : moralWarnung(gameState, teamId, data.playerId);
    wege.push({
      id: "verlaengern",
      knopf: "Verlängern",
      art: "haupt",
      gesperrt: !verlaengernGeht,
      marke: moral
        ? { art: verlaengernGeht ? "gold" : "zu", text: moral.kurz }
        : verlaengernGeht
          ? { art: "gut", text: "geht jetzt" }
          : { art: "zu", text: verlaengernGrund ?? "geht nicht" },
      gross: forderung ? c(forderung.gehalt) : marktueblich != null ? c(marktueblich) : "–",
      grossText: forderung ? `verlangt ${pr.er} je Saison (${forderung.laufzeit} Saisons)` : "marktüblich je Saison",
      fakten: [
        ["Laufzeit", "2 bis 5 Saisons"],
        ["Zu heute", (forderung?.gehalt ?? marktueblich) != null && gehalt != null ? vzKosten((forderung?.gehalt ?? marktueblich)! - gehalt) : "–"],
        ["Untergrenze", grenze != null ? c(grenze) : "–"],
      ],
      tip: {
        titel: "Verlängern",
        zeilen: [...(forderung ? ([[`${pr.Er} verlangt`, c(forderung.gehalt)]] as Array<[string, string]>) : []), ["Marktüblich", c(marktueblich)], ...(grenze != null ? ([["Untergrenze", c(grenze)]] as Array<[string, string]>) : [])],
        hinweis: frei ? "Freigegeben: erst zurücknehmen." : moral ? moral.hilfe : status.aktiv ? "Öffnet die Verhandlung. Dort kommen Rolle, Klauseln und Boni dazu." : status.titel,
      },
      onKlick: aktionen.onVerlaengern,
      testId: "spielerprofil-verlaengern",
    });
    // WECHSELSPERRE (23.12.): gerade verlängert. Das Verkaufsfenster bleibt erreichbar (Grund und Auflösen stehen dort).
    const frisch = frischVerlaengertGrund(gameState, data.playerId);
    wege.push({
      id: "verkaufen",
      knopf: "Verkaufen",
      gesperrt: !aktionen.darfHandeln,
      marke: frisch ? { art: "zu", text: frischVerlaengertKurz(frisch) } : { art: "gold", text: verkaufWann },
      gross: vkRund ?? "–",
      grossText: "bringt ein Verkauf heute",
      fakten: [
        ["Gegen Kaufpreis", abloese && data.purchasePrice != null ? vzC(abloese.richtpreis - data.purchasePrice) : "–"],
        ["Kader", `${kaderNamen.length} auf ${kaderNamen.length - 1}`],
        ["Marktwert", c(data.marketValue)],
      ],
      tip: {
        titel: "Verkaufen",
        zeilen: [["Verkaufswert heute", vkText ?? "–"], ...(vkWinter != null ? ([["Warten bis zum Winter", c(vkWinter)]] as Array<[string, string]>) : [])],
        hinweis: frisch ? `${frischVerlaengertText(frisch)}.` : aktionen.grundGesperrt ?? "Öffnet das Verkaufsfenster: selbst verkaufen oder den Spielervermittler schicken.",
      },
      onKlick: aktionen.onVerkaufen,
      testId: "spielerprofil-verkaufen",
    });
    if (liste && aktionen.onTransferliste) {
      wege.push({
        id: "liste",
        knopf: liste.gelistet ? "Liste ändern" : "Transferliste",
        gesperrt: !aktionen.darfHandeln || Boolean(frisch),
        marke: frisch ? { art: "zu", text: frischVerlaengertKurz(frisch) } : liste.gelistet ? { art: "gold", text: "steht drauf" } : { art: "gut", text: "geht jetzt" },
        gross: liste.wunschpreis != null ? c(liste.wunschpreis) : "Wunschpreis",
        grossText: liste.wunschpreis != null ? "dein Wunschpreis" : "legst du fest",
        fakten: [["Angebote", "ins Postfach"], ["Sichtbar", "für alle Klubs"], ["Wechsel", "im Fenster"]],
        tip: { titel: "Transferliste", hinweis: frisch ? `${frischVerlaengertText(frisch)}.` : "Zeigt allen Klubs: zu haben. Du entscheidest über jedes Angebot selbst." },
        onKlick: aktionen.onTransferliste,
        testId: "spielerprofil-transferliste",
      });
    }
    if (verlaengerungPlanAktivFuer(gameState) && !ausland) {
      const darf = Boolean(aktionen.angebotWeg?.freigabe) && aktionen.darfHandeln && (frei || darfFreigegebenWerden(gameState, eintrag));
      let punkte: number | null = null;
      if (spieler) {
        const probe = frei ? { ok: true as const, gameState } : gibSpielerFrei(gameState, { teamId, playerId: data.playerId, von: "mensch", spieltag: null });
        const neu = probe.ok ? probe.gameState.rosters.find((r) => r.playerId === data.playerId) : null;
        if (probe.ok && neu) punkte = freigabeMoralPunkte(probe.gameState, neu, spieler);
      }
      wege.push({
        id: "freigeben",
        knopf: frei ? "Zurücknehmen" : "Freigeben",
        gesperrt: !darf,
        marke: frei ? { art: "warn", text: "freigegeben" } : darf ? { art: "gut", text: "geht jetzt" } : { art: "zu", text: zeit.letztesJahr ? "geht nicht" : `ab Saison ${zeit.endSaison ?? "–"}` },
        gross: punkte != null && punkte !== 0 ? <span className="is-minus">{punkte}</span> : "–",
        grossText: frei ? "Moral durch die Freigabe" : "Moral, wenn du freigibst",
        fakten: [["Bedeutet", "keine Verlängerung"], ["Bringt", "0 C"], ["Zurück", "möglich"]],
        tip: { titel: "Freigeben", zeilen: [["Wissen", `alle Klubs und ${pr.er} selbst`], ["Ablöse", "keine"], ["Zurücknehmen", "ja, die halbe Strafe bleibt"]], hinweis: "Sinnvoll, wenn du sicher nicht verlängerst." },
        onKlick: () => setFreigabeFrage(true),
        testId: "spielerprofil-freigeben",
      });
    }
    if (aufloesen) {
      wege.push({
        id: "aufloesen",
        knopf: "Auflösen",
        art: "gefahr",
        gesperrt: !aktionen.darfHandeln,
        marke: { art: "gut", text: "geht immer" },
        gross: c(aufloesen.heute),
        grossText: "kostet es heute",
        fakten: [["Marktwert weg", <span key="m" className="is-minus">−{c(data.marketValue)}</span>], ["Danach", "sofort frei"], ["Kader", `${kaderNamen.length} auf ${kaderNamen.length - 1}`]],
        tip: { titel: "Vertrag auflösen", zeilen: aufloesenZeilen, hinweis: `Der Knopf öffnet das Verkaufsfenster, dort steht „Vertrag auflösen“. Jeder andere Weg bringt mehr.${verzichtHinweis}` },
        onKlick: aktionen.onVerkaufen,
        testId: "spielerprofil-aufloesen",
      });
    }
    // LEIHE INS AUSLAND (28.12.): das Fenster sucht den Klub, bei dem er spielen würde.
    if (auslandLeiheMoeglich(gameState) && leiheFenster(gameState)) {
      const sperre = leihbarSperre(gameState, teamId, data.playerId) ?? (auslandKlubsMitPlatz(gameState, teamId, data.playerId, LEIHE_ZAHLEN.brauchtIhn).length === 0 ? keinAuslandsziel(gameState, data.playerId) : null);
      wege.push({
        id: "leihe",
        knopf: "Ins Ausland verleihen",
        gesperrt: !aktionen.darfHandeln || Boolean(sperre),
        marke: sperre ? { art: "zu", text: "nicht möglich" } : { art: "gut", text: "geht jetzt" },
        gross: "Leihe",
        grossText: "bis Saisonende, der Vertrag bleibt bei dir",
        fakten: [["Danach", `kommt ${pr.er} zurück`], ["Kaufoption", "nur wenn du willst"]],
        tip: { titel: "Ins Ausland verleihen", hinweis: sperre ?? `Du wählst im Leihfenster den Klub. ${pr.Er} spielt dort, entwickelt sich dort und kommt zum Saisonende zurück.` },
        onKlick: () => oeffneLeihe("ausland", { playerId: data.playerId, richtung: "verleihen" }),
        testId: "spielerprofil-leihe-ausland",
      });
    }
  } else {
    const weg = aktionen.angebotWeg;
    const handelt = Boolean(weg && weg.meinTeamId && weg.meinTeamId !== teamId && !aktionen.steuerbar);
    if (handelt && weg && angebotVorgangFuer(gameState, gameState.matchdayState?.matchdayId ?? null) === "neu") {
      const gebot = meineGebote.find(angebotLebt) ?? null;
      const frisch = gebot?.status === "angenommen" ? null : frischVerlaengertGrund(gameState, data.playerId);
      const gesperrt = istUnverkaeuflich(gameState, data.playerId) || Boolean(frisch);
      wege.push({
        id: "angebot",
        knopf: "Angebot machen",
        art: "haupt",
        gesperrt,
        marke: frisch ? { art: "zu", text: frischVerlaengertKurz(frisch) } : gebot ? { art: "gold", text: ANGEBOT_STATUS_TEXT[gebot.status] } : { art: "gold", text: kaufWann },
        gross: gebot ? gebotText(gebot, (w) => zahl1(w)) : vkRund ?? "–",
        grossText: gebot ? "dein Gebot" : "Ablöse an den Klub",
        fakten: [
          ["Frei für Ablösen", geldFrei != null ? c(geldFrei) : "–"],
          ["Gehalt frei", gehaltFrei != null ? c(gehaltFrei) : "–"],
          ["Kader", `${kaderNamen.length} auf ${kaderNamen.length + 1}`],
        ],
        tip: { titel: "Angebot an den Klub", hinweis: frisch ? `${frischVerlaengertText(frisch)}.` : gesperrt ? unverkaeuflichText(gameState, data.playerId) : "Ablöse, Zahlweise und Paket in einem Fenster." },
        onKlick: () => setVerhandlungOffen(true),
        testId: "spielerprofil-verhandlung-oeffnen",
        rahmenTestId: "spielerprofil-verhandlung-start",
      });
    } else if (handelt && angebotAbSpieltag != null) {
      wege.push({
        id: "angebot",
        knopf: "Angebot machen",
        art: "haupt",
        gesperrt: true,
        marke: { art: "zu", text: `ab Spieltag ${angebotAbSpieltag}` },
        gross: vkRund ?? "–",
        grossText: "Ablöse an den Klub",
        fakten: [["Frei für Ablösen", geldFrei != null ? c(geldFrei) : "–"], ["Gehalt frei", gehaltFrei != null ? c(gehaltFrei) : "–"], ["Kader", `${kaderNamen.length} auf ${kaderNamen.length + 1}`]],
        tip: { titel: "Angebot an den Klub", hinweis: `In diesem Spielstand gibt es Angebote direkt aus dem Profil ab Spieltag ${angebotAbSpieltag}.` },
      });
    }
    if (handelt && weg?.vorvertrag && vorvertrag && eintrag.contractLength === 1) {
      const offen = vorvertragFensterOffen(gameState);
      const ab = vorvertragAbSpieltag(gameState);
      const meins = werber.find((v) => v.zielTeamId === meinTeamId) ?? null;
      wege.push({
        id: "vorvertrag",
        knopf: "Vorvertrag",
        gesperrt: !offen && !zugesagt,
        marke: pendelnd ? { art: "warn", text: "bestätigen" } : zugesagt ? { art: "zu", text: "zugesagt" } : meins ? { art: "gold", text: "Angebot liegt" } : offen ? { art: "gut", text: "geht jetzt" } : { art: "zu", text: ab != null ? `ab Spieltag ${ab}` : "nicht möglich" },
        gross: "0 C",
        grossText: `Ablöse · Wechsel zum Saisonende`,
        fakten: [["Gehalt", "im Gespräch"], ["Laufzeit", "1 bis 5 Saisons"], ["Offen bei uns", `${vorvertraegeDerSaison(gameState).filter((v) => v.zielTeamId === meinTeamId && v.status === "offen").length} von 3`]],
        tip: { titel: "Vorvertrag", hinweis: offen ? `Du sprichst direkt mit ${pr.ihm}, ohne Ablöse und ohne ${pr.sein("en")} Klub.` : ab != null ? `Ab Spieltag ${ab} kannst du direkt mit ${pr.ihm} sprechen, ohne Ablöse.` : "Gerade nicht möglich." },
        onKlick: () => setVorvertragOffen(true),
        testId: "spielerprofil-vorvertrag-oeffnen",
      });
    }
    // LEIHE AUS DEM AUSLAND (28.12.).
    if (ausland && handelt && meinTeamId && auslandLeiheMoeglich(gameState) && leiheFenster(gameState)) {
      const sperre = eintrag.leihe ? `${pr.Er} ist selbst nur geliehen.` : (leiheWegSperre(gameState, teamId, meinTeamId) ?? leihbarSperre(gameState, teamId, data.playerId));
      wege.push({
        id: "leihe",
        knopf: "Leihen",
        gesperrt: Boolean(sperre),
        marke: sperre ? { art: "zu", text: "nicht möglich" } : { art: "gut", text: "geht jetzt" },
        gross: "Leihe",
        grossText: "bis Saisonende",
        fakten: [["Gebühr und Gehalt", "im Leihfenster"], ["Kaufoption", "möglich"]],
        tip: { titel: "Spieler leihen", hinweis: sperre ?? `${pr.Er} spielt bis Saisonende bei dir und geht dann zurück.` },
        onKlick: () => oeffneLeihe(teamId, { playerId: data.playerId, richtung: "leihen" }),
        testId: "spielerprofil-leihe",
      });
    }
    if (merken?.verfuegbar) {
      wege.push({
        id: "merken",
        knopf: merken.gemerkt ? "Gemerkt" : "Merken",
        marke: merken.gemerkt ? { art: "gold", text: "auf der Liste" } : { art: "gut", text: "geht jetzt" },
        gross: "Merkliste",
        grossText: "nur für dich sichtbar",
        fakten: [["Zu finden", "Scouting · Merkliste"]],
        tip: { titel: "Merkliste", hinweis: "Ein Lesezeichen: es kostet nichts und deckt nichts auf. Nur du siehst, wen du dir merkst." },
        onKlick: merken.umschalten,
      });
    }
    if (onTab) {
      wege.push({
        id: "vergleichen",
        knopf: "Vergleichen",
        marke: { art: "gut", text: "geht jetzt" },
        gross: "Vergleich",
        grossText: "gegen deinen Kader",
        fakten: [["Reiter", "Vergleich"]],
        tip: { titel: "Vergleichen", hinweis: "Öffnet den Reiter Vergleich." },
        onKlick: () => onTab("compare"),
      });
    }
  }

  /* ---------- Gehalt ---------- */
  const luecke = eigen ? modell.gehaltsLage?.luecke ?? null : null;
  const abstand = gehalt != null && marktueblich != null && marktueblich > 0 ? ((gehalt - marktueblich) / marktueblich) * 100 : null;
  const urteil = luecke ? GEHALTS_LUECKE_WORT[luecke.stufe] : abstand != null ? (Math.abs(abstand) < 0.5 ? "marktüblich" : `${vz(abstand)} % zum Markt`) : null;
  const marktTip = eigen ? marktTippEigen(modell, data, marktueblich, grenze) : { titel: "Marktüblich", hinweis: `Was ${pr.er} bei uns fordern würde, zeigt sich erst im Gespräch.` };

  /* ---------- Wert ---------- */
  const saeulen: Saeule[] = [];
  if (eigen && data.purchasePrice != null) saeulen.push({ label: "Kaufpreis", text: zahl1(data.purchasePrice), wert: data.purchasePrice, art: "kauf", tip: { titel: "Kaufpreis", zeilen: [["Gekauft für", c(data.purchasePrice)]] } });
  saeulen.push(...marktwertSaeulen(data, modell));
  if (abloese) {
    const titel = eigen ? "Verkaufswert" : "Ablöse heute";
    saeulen.push(
      spanne
        ? { label: titel, text: `${zahl(spanne.von, 0)}–${zahl(spanne.bis, 0)}`, wert: spanne.bis, von: spanne.von, art: "nebel", tip: { titel, zeilen: [["Spanne", vkText ?? "–"]], hinweis: abloese.hover } }
        : { label: titel, text: zahl1(abloese.richtpreis), wert: abloese.richtpreis, art: "vk", tip: { titel, zeilen: [["Marktwert", c(data.marketValue)], ["Vertragslage", `× ${zahl(abloese.faktoren.vertrag, 2)}`], [titel, c(abloese.richtpreis)]], hinweis: abloese.hover } },
    );
    if (spanne && zeit.mitte != null && zeit.gespielt < zeit.mitte) {
      const winter = (basis: number) => verkaufswertAm(gameState, basis, abloese.restSaisons, zeit.vollRest, zeit.spieltage, zeit.mitte! + 1);
      const von = winter(spanne.von);
      const bis = winter(spanne.bis);
      const wTitel = eigen ? "Verkaufswert im Winterfenster" : "Ablöse im Winterfenster";
      if (von != null && bis != null) saeulen.push({ label: "Winterfenster", text: `${zahl(von, 0)}–${zahl(bis, 0)}`, wert: bis, von, art: "nebel", tip: { titel: wTitel, zeilen: [["Spanne", `${zahl(von, 0)} bis ${zahl(bis, 0)} C`]], hinweis: "Gerechnet mit dem Marktwert von heute." } });
    }
    if (vkWinter != null && !spanne) saeulen.push({ label: "Winterfenster", text: zahl1(vkWinter), wert: vkWinter, art: "vk blass", tip: { titel: "Verkaufswert im Winterfenster", zeilen: [["Heute", c(abloese.richtpreis)], ["Im Winterfenster", c(vkWinter)]], hinweis: "Gerechnet mit dem Marktwert von heute." } });
    if (vorvertrag && zeit.letztesJahr && zeit.mitte != null) saeulen.push({ label: `ab Spieltag ${zeit.mitte + 1}`, text: "0", wert: 0, art: "zu", tip: { titel: "Nach dem Winterfenster", zeilen: [["Ablöse", "0 C"]], hinweis: "Im letzten Vertragsjahr zahlt nach dem Winterfenster niemand mehr Ablöse." } });
  }

  const vkZahl = abloese && !spanne ? abloese.richtpreis : null;
  const gegen = (w: number) => (data.purchasePrice != null ? vzC(w - data.purchasePrice) : "–");
  // Karriereende durch Verletzung: kein Weg ist mehr offen, der Vertrag läuft aus.
  const wegeZeilen: Array<{ z: ReactNode[]; tip: TippDaten }> = [];
  if (eigen && vkZahl != null) {
    wegeZeilen.push({ z: ["Direkt an einen Klub", <b key="b">{c(vkZahl)}</b>, gegen(vkZahl), zeit.mitte != null && zeit.gespielt < zeit.mitte ? "Winterfenster" : "Saisonwechsel"], tip: { titel: "Direkt an einen Klub verkaufen", zeilen: [["Verkaufswert heute", c(vkZahl)]], hinweis: "Du einigst dich verbindlich zum Preis von heute, der Wechsel kommt im nächsten Fenster." } });
    if (liste) wegeZeilen.push({ z: ["Transferliste", <b key="b">{liste.wunschpreis != null ? c(liste.wunschpreis) : "Wunschpreis"}</b>, liste.wunschpreis != null ? gegen(liste.wunschpreis) : "–", "Angebot im Postfach"], tip: { titel: "Transferliste", hinweis: "Alle Klubs sehen: zu haben. Du legst einen Wunschpreis fest, Angebote kommen ins Postfach." } });
    if (vermittlerAktiv(gameState, gameState.matchdayState?.matchdayId ?? null)) {
      const von = vkZahl * VERMITTLER_VERKAUFSWERT_MIN;
      const bis = vkZahl * VERMITTLER_VERKAUFSWERT_MAX;
      wegeZeilen.push({ z: ["Spielervermittler", <b key="b">{zahl1(von)} bis {c(bis)}</b>, data.purchasePrice != null ? <span key="g" className="is-minus">{vz(von - data.purchasePrice)} bis {vz(bis - data.purchasePrice)}</span> : "–", "er sucht den Käufer"], tip: { titel: "Spielervermittler", zeilen: [["Er bringt", `${Math.round(VERMITTLER_VERKAUFSWERT_MIN * 100)} bis ${Math.round(VERMITTLER_VERKAUFSWERT_MAX * 100)} % vom Verkaufswert`]], hinweis: "Der bequeme Weg, immer unter dem Verkaufswert." } });
    }
    if (ausstiegGilt(gameState, eintrag) && eintrag.ausstiegsKlausel) wegeZeilen.push({ z: ["Ausstiegsklausel", <b key="b">{c(eintrag.ausstiegsKlausel.betrag)}</b>, gegen(eintrag.ausstiegsKlausel.betrag), "ein Klub zieht sie"], tip: { titel: "Ausstiegsklausel", zeilen: [["Betrag", c(eintrag.ausstiegsKlausel.betrag)], ["Gilt bis einschließlich", `Saison ${eintrag.ausstiegsKlausel.bisSaisonNr}`]], hinweis: `Bietet ein Klub so viel, wechselt ${pr.er} ohne Verhandlung mit dir.` } });
    wegeZeilen.push({ z: ["Vertrag auslaufen lassen", <b key="b">0 C</b>, data.purchasePrice != null ? gegen(0) : "–", zeit.letztesJahr ? `nach Spieltag ${zeit.spieltage}` : `nach Saison ${zeit.endSaison ?? "–"}`], tip: { titel: "Vertrag auslaufen lassen", zeilen: [["Ablöse", "0 C"]], hinweis: "Vertragsende ist ablösefrei." } });
  }
  const gezahltHeuer = gehalt != null ? (gehalt / zeit.spieltage) * zeit.bezahlt : null;
  const bilanz = eigen && vkZahl != null && data.purchasePrice != null && gezahltHeuer != null ? vkZahl - data.purchasePrice - gezahltHeuer : null;

  /* ---------- Zusagen ---------- */
  const zusagen: ListenZeile[] = [];
  if (eigen) {
    for (const v of einsatzVersprechenFuer(gameState, teamId).get(data.playerId) ?? []) {
      if (v.satz) {
        zusagen.push({ punkt: "gut", titel: v.satz, klein: v.herkunft, rechts: "", tip: { titel: "Zusage aus der Kabine", zeilen: [["Bis Spieltag", v.bisSpieltag]], hinweis: "Ein gebrochenes Wort kostet Moral." } });
        continue;
      }
      zusagen.push({
        punkt: v.erreichbar ? "gut" : "warn",
        titel: `${v.ziel} Einsätze bis Spieltag ${v.bisSpieltag}`,
        klein: v.herkunft,
        rechts: `${v.geschafft} von ${v.ziel}`,
        rechtsKlein: v.erreichbar ? "auf Kurs" : "nicht mehr ganz zu schaffen",
        tip: { titel: "Zusage: Einsätze", zeilen: [["Versprochen", `${v.ziel} Einsätze`], ["Bisher", v.geschafft], ["Bis Spieltag", v.bisSpieltag]], hinweis: `Welche Disziplin ${pr.er} spielt, entscheidest du. Jeder Einsatz zählt.` },
      });
    }
    const klauseln = (gameState.seasonState.klauselVertraege ?? []).filter((k) => k.playerId === data.playerId && !k.erledigt);
    const teile: Array<[string, string]> = [
      ["Ausstiegsklausel", ausstiegGilt(gameState, eintrag) && eintrag.ausstiegsKlausel ? c(eintrag.ausstiegsKlausel.betrag) : "keine"],
      ["Handgeld", eintrag.handgeld ? c(eintrag.handgeld.betrag) : "keines"],
      ...klauseln.map((k): [string, string] => [
        k.art === "weiterverkauf" ? "Weiterverkaufsanteil" : k.art === "einsatz_bonus" ? "Einsatz-Bonus" : k.art === "spieltag_bonus" ? "Bonus je Spieltag" : k.art === "gehalt_zuschuss" ? "Gehaltszuschuss je Spieltag" : "Einsatzprämie",
        k.art === "weiterverkauf" ? `${k.prozent} %` : k.art === "einsatz_praemie" ? `${c(k.betrag)} ${k.einmalig ? `ab ${k.einsaetze} Einsätzen` : "je Einsatz"}` : c(k.betrag),
      ]),
    ];
    const hat = teile.some(([, w]) => w !== "keine" && w !== "keines");
    zusagen.push({ punkt: hat ? "gut" : "leer", titel: "Klauseln und Boni", klein: hat ? teile.filter(([, w]) => w !== "keine" && w !== "keines").map(([n]) => n).join(", ") : "keine in diesem Vertrag", rechts: hat ? "" : "–", tip: { titel: "Klauseln und Boni", zeilen: teile, hinweis: "Klauseln entstehen erst in einer Verhandlung, zum Beispiel bei der Verlängerung." } });
  }
  const offeneWuensche = offeneForderungenVon(wuensche);
  const sonstWuensche = wuensche.filter((f) => !istOffeneForderung(f));

  const interessen: ListenZeile[] = [];
  for (const a of angebote) {
    interessen.push({ symbol: <TeamLink id={a.kaeuferTeamId} als="span" className="durch-link">{wappen(a.kaeuferTeamId)}</TeamLink>, titel: <TeamLink id={a.kaeuferTeamId} als="span">{teamName(a.kaeuferTeamId)}</TeamLink>, klein: ANGEBOT_STATUS_TEXT[a.status], rechts: gebotText(a, zahl1), tip: { titel: `Angebot von ${teamName(a.kaeuferTeamId)}`, zeilen: [["Ablöse", `${gebotText(a, zahl1)}`], ["Stand", ANGEBOT_STATUS_TEXT[a.status]], ["Verkaufswert heute", vkText ?? "–"]], hinweis: "Annehmen, ablehnen oder nachverhandeln im Postfach." } });
  }
  if (eigen) {
    const beste = vorvertragBestes(gameState, data.playerId);
    for (const v of werber) {
      const name = v.ausland?.name ?? teamName(v.zielTeamId);
      interessen.push({ symbol: <TeamLink id={v.zielTeamId} als="span" className="durch-link">{wappen(v.zielTeamId)}</TeamLink>, titel: <TeamLink id={v.zielTeamId} als="span">{name}</TeamLink>, klein: v.status === "zugesagt" ? (v.bestaetigungOffen ? "noch nicht fest" : "unterschrieben") : v === beste ? "Vorvertrag, liegt vorn" : "Vorvertrag angeboten", rechts: c(v.gehalt), rechtsKlein: "je Saison", tip: { titel: `Vorvertrag von ${name}`, zeilen: [["Gehalt je Saison", c(v.gehalt)]], hinweis: v.status === "zugesagt" ? `${pr.Er} geht zum Saisonende ablösefrei.` : `${pr.Er} entscheidet nach Spieltag ${vorvertragEntscheidetNach(gameState, data.playerId)}. Verlängere vorher mit genug Gehalt.` }, testId: "spielerprofil-vorvertrag-eigen" });
    }
  }
  const konkurrenz = !eigen && meinTeamId ? konkurrenzAngebot(gameState, meinTeamId, data.playerId, teamId) : null;
  for (const g of meineGebote) interessen.push({ punkt: angebotLebt(g) ? "gut" : "leer", titel: "Unser Gebot", klein: ANGEBOT_STATUS_TEXT[g.status], rechts: gebotText(g, zahl1), tip: null });

  const zusagenKlein = `${erfuellt} erfüllt`;
  const abSpieltag = vorvertragAbSpieltag(gameState);
  const interessenFuss = liste?.gelistet ? "Steht auf der Transferliste." : eigen ? (vorvertrag && zeit.letztesJahr && abSpieltag != null ? `Ab Spieltag ${abSpieltag} dürfen Klubs direkt mit ${pr.ihm} sprechen.` : "Nicht auf der Transferliste.") : "Nicht auf der Transferliste.";

  return (
    <div className="spr-tab vtg-seite" data-testid="spielerprofil-tab-vertrag">
      <Kacheln kacheln={kacheln} />
      <div className="vtg-raster">
        <Tafel titel="Fahrplan" klein={eigen ? "was geht wann" : `wann wir an ${pr.ihn} herankommen`} rechts={<Legende />} className="vtg-fahrplan">
          <Fahrplan daten={fahrplan} />
        </Tafel>

        <Tafel titel="Was tun?" klein={eigen ? `${wege.length} Wege` : "unsere Wege"} className="vtg-tun" testId="spielerprofil-entscheidungen">
          {wege.length > 0 ? <WasTun aktionen={wege} /> : <div className="spr-leer">{aktionen.grundGesperrt ?? "Dieses Team steuerst du nicht."}</div>}
          {frei ? (
            <span className="vtg-mk is-warn" data-testid="spielerprofil-freigabe-marke">
              Wird nicht verlängert
            </span>
          ) : null}
          {eigen ? (
            <Tipp
              daten={{
                titel: "Vorstand-Freigabe",
                zeilen: vorstandVertrauen != null ? [["Vertrauen ins Team", `${zahl1(vorstandVertrauen)} von 10`]] : [],
                hinweis: "Gilt für Verlängerung, Gehaltserhöhung und Verkauf. Der Vorstand nimmt nichts weg: nur ein Teil des Kontos darf für Ablösen und Gehälter ausgegeben werden, Verkaufserlöse eingeschlossen. Die Sperre ist hart.",
              }}
            >
              {(p) => (
                <div {...p} className="vtg-vst" data-testid="spielerprofil-freigabe">
                  Vorstand-Freigabe{vorstandVertrauen != null ? <> · Vertrauen ins Team <b>{zahl1(vorstandVertrauen)}</b> von 10</> : null}
                </div>
              )}
            </Tipp>
          ) : null}
          {!aktionen.darfHandeln && eigen ? <div className="vtg-fuss">{aktionen.grundGesperrt ?? "Dieses Team steuerst du nicht."}</div> : null}
        </Tafel>

        <Tafel
          titel={eigen ? "Gehalt im Vergleich" : `Was ${pr.er} bei uns kostet`}
          klein={eigen ? "Kader, Liga, Markt" : "gegen unseren Kader"}
          testId="spielerprofil-gehalt"
          rechts={urteil ? <Schild text={urteil} gut={!luecke || luecke.stufe === "gutBezahlt" || luecke.stufe === "zufrieden"} tip={{ titel: `Urteil: ${urteil}`, zeilen: [["Gehalt", c(gehalt)], ["Marktüblich", c(marktueblich)]] }} /> : null}
        >
          <GehaltsBahnen
            feld={feld}
            kaderNamen={kaderNamen}
            ich={gehalt}
            meinTeamId={eigen ? teamId : meinTeamId}
            markt={marktueblich}
            grenze={grenze}
            marktTip={marktTip}
            rangText={rang != null ? `Nr. ${rang} von ${kaderNamen.length}` : null}
          />
          {eigen ? (
            <>
              {leistung ? <LeistungsTabelle name={data.name} l={leistung} saison={`Saison ${zeit.saisonNr ?? "–"} bis heute`} /> : null}
              <GehaltStaffel data={data} zeit={zeit} grenze={grenze} forderung={forderung?.gehalt ?? null} />
              {klauselSatz ? <div className="vtg-fuss" data-testid="spielerprofil-abstiegsklausel">{klauselSatz}</div> : null}
            </>
          ) : (
            <>
              <Absatz titel="Zwei Wege im Vergleich" klein="Ablöse oder Vorvertrag" />
              <Tabelle
                spalten="minmax(0,1fr) auto auto"
                kopf={["Was es kosten würde", "Kauf", "Vorvertrag"]}
                zeilen={[
                  { z: [`Ablöse an ${klubName}`, vkText ?? "–", vorvertrag && zeit.letztesJahr ? <b key="b" className="is-plus">0 C</b> : "–"], tip: { titel: "Ablöse", hinweis: "Gegen Ablöse kaufen oder warten und ohne Ablöse ansprechen." } },
                  { z: [`Gehalt je Saison`, <span key="a" className="vtg-vd">im Gespräch</span>, <span key="b" className="vtg-vd">im Gespräch</span>], tip: { titel: "Gehalt", hinweis: "Die Forderung zeigt sich erst im Gespräch." } },
                  { z: ["Bei uns ab", zeit.mitte != null && zeit.gespielt < zeit.mitte ? `Spieltag ${zeit.mitte + 1}` : "Saisonwechsel", vorvertrag && zeit.letztesJahr ? `Saison ${(zeit.saisonNr ?? 0) + 1}` : "–"], tip: { titel: "Ankunft", hinweis: "Wechsel nur im Winterfenster und im Saisonwechsel." } },
                ]}
              />
              <Absatz titel="Folgen für uns" />
              <Tabelle
                spalten="minmax(0,1fr) auto auto"
                kopf={["Für unseren Kader", "heute", `mit ${pr.ihm}`]}
                zeilen={[
                  { z: ["Spieler im Kader", kaderNamen.length, kaderNamen.length + 1], tip: { titel: "Kader", hinweis: "Ein Spieler mehr im Kader." } },
                  { z: ["Gehälter je Saison", c(kaderNamen.reduce((a, k) => a + k.gehalt, 0)), <span key="a" className="vtg-vd">im Gespräch</span>], tip: { titel: "Gehälter", hinweis: "Summe deiner Verträge heute." } },
                  { z: ["Frei im Gehaltstopf", gehaltFrei != null ? c(gehaltFrei) : "–", "–"], tip: { titel: "Gehaltstopf", hinweis: "Der Vorstand gibt nur einen Teil der Kasse frei." } },
                ]}
              />
            </>
          )}
        </Tafel>

        <Tafel titel={eigen ? "Wert und Verkauf" : "Wert und Preis"} klein={eigen ? "Marktwert, Verkauf" : data.marktwertSpanne && !data.marktwertSpanne.exakt ? "Marktwert als Spanne" : "Marktwert, Ablöse"} testId="spielerprofil-marktwert">
          <Saeulen punkte={saeulen} />
          {eigen ? (
            <>
              <Absatz titel="Was ein Verkauf bringt" klein={data.purchasePrice != null ? `Kaufpreis ${c(data.purchasePrice)}` : null} />
              {wegeZeilen.length ? <Tabelle spalten="minmax(0,1fr) auto auto auto" kopf={["Weg", "bringt etwa", "gegen Kauf", "wann"]} zeilen={wegeZeilen} /> : <div className="spr-leer">Ohne Verkaufswert gibt es keine Wege zu zeigen.</div>}
              {bilanz != null ? (
                <>
                  <Absatz titel="Abrechnung" klein="diese Saison" />
                  <Tabelle
                    spalten="minmax(0,1fr) auto"
                    kopf={[`Wenn ${pr.er} heute ginge`, ""]}
                    zeilen={[
                      { z: ["Kaufpreis", <span key="a" className="is-minus">{abzug(data.purchasePrice)}</span>], tip: { titel: "Kaufpreis", zeilen: [["Gekauft für", c(data.purchasePrice)]] } },
                      { z: ["Gehalt diese Saison", <span key="a" className="is-minus">{abzug(gezahltHeuer)}</span>], tip: { titel: "Gehalt", hinweis: ["Nur diese Saison. Frühere Saisons sind nicht mitgeschrieben.", abrechnung?.satz].filter(Boolean).join(" ") } },
                      { z: ["Verkauf zum Verkaufswert heute", <span key="a" className="is-plus">+{c(vkZahl)}</span>], tip: { titel: "Verkaufswert heute", zeilen: [["Wert", c(vkZahl)]] } },
                      { z: ["Bilanz", vzC(bilanz)], summe: true, tip: { titel: "Bilanz", hinweis: "Verkaufswert heute minus Kaufpreis minus Gehalt dieser Saison." } },
                    ]}
                  />
                </>
              ) : null}
            </>
          ) : (
            <>
              <Absatz titel="Was wir sicher wissen" />
              <div className="vtg-liste">
                <Zeile z={{ punkt: "gut", titel: zeit.endSaison != null ? `Vertrag bis einschl. Saison ${zeit.endSaison}` : "Vertragsende offen", klein: "kennt jeder", rechts: "sicher" }} />
                {modell.charakter?.begriff ? <Zeile z={{ punkt: "gut", titel: modell.charakter.begriff, klein: "gesichtet", rechts: "sicher" }} /> : null}
                <Zeile z={{ punkt: data.marktwertSpanne && !data.marktwertSpanne.exakt ? "warn" : "gut", titel: `Marktwert ${marktwertGeld(data.marketValue, data.marktwertSpanne)}`, klein: data.marktwertSpanne && !data.marktwertSpanne.exakt ? "wird mit mehr Scout-Wissen enger" : "bekannt", rechts: data.marktwertSpanne && !data.marktwertSpanne.exakt ? "Spanne" : "sicher" }} />
                <Zeile z={{ punkt: "leer", titel: "Gehalt, Kaufpreis, Vertragsform", klein: "erfährst du bei fremden Spielern nie", rechts: <span className="vtg-vd">verdeckt</span> }} />
              </div>
            </>
          )}
        </Tafel>

        <div className="vtg-c3">
          <Tafel titel="Zusagen und Wünsche" rechts={eigen ? <Schild text={zusagenKlein} gut tip={{ titel: "Zusagen und Wünsche", zeilen: [["Unsere Zusagen", "was wir versprochen haben"], ["Wünsche", `was ${pr.er} von uns will`]], hinweis: "Gehaltene Zusagen und erfüllte Wünsche heben die Moral, gebrochene senken sie." }} /> : <Schild text="verdeckt" tip={{ titel: "Verdeckt", hinweis: "Zusagen und Wünsche kennt nur der eigene Klub." }} />}>
            {eigen ? (
              <div className="vtg-liste">
                <span className="spr-gk">Unsere Zusagen</span>
                {zusagen.map((z, i) => (
                  <Zeile key={i} z={z} />
                ))}
                <span className="spr-gk vtg-gk2">{pr.Sein("e")} Wünsche</span>
                <div data-testid="spielerprofil-forderungen">
                  {offeneWuensche.length > 0 ? (
                    <ForderungsKnoepfe
                      forderungen={offeneWuensche}
                      darfHandeln={Boolean(aktionen.forderungen?.darfHandeln)}
                      onAnnehmen={aktionen.forderungen?.onAnnehmen}
                      onAblehnen={aktionen.forderungen?.onAblehnen}
                    />
                  ) : null}
                  {sonstWuensche.map((f) => (
                    <Zeile
                      key={f.demandId}
                      z={{
                        punkt: f.status === "fulfilled" ? "gut" : f.status === "failed" ? "schlecht" : "warn",
                        titel: f.label,
                        klein: FORDERUNG_STATUS[f.status] ?? f.status,
                        rechts: f.status === "fulfilled" ? <span className="is-plus">+{f.moraleReward}</span> : f.status === "failed" ? <span className="is-minus">−{f.moralePenalty}</span> : "",
                        rechtsKlein: "Moral",
                        tip: { titel: `Wunsch: ${f.label}`, zeilen: [["Wenn erfüllt", `+${f.moraleReward} Moral`], ["Wenn verfehlt", `−${f.moralePenalty} Moral`]], hinweis: f.detail },
                      }}
                    />
                  ))}
                  {wuensche.length === 0 ? <div className="spr-leer">Keine offenen Wünsche.</div> : null}
                </div>
              </div>
            ) : (
              <div className="vtg-liste">
                <Zeile z={{ punkt: "leer", titel: "Rolle, Einsätze, Klauseln", klein: "kennt nur der eigene Klub", rechts: <span className="vtg-vd">verdeckt</span> }} />
                <Zeile z={{ punkt: "leer", titel: "Wünsche und Stimmung", klein: "kennt nur der eigene Klub", rechts: <span className="vtg-vd">verdeckt</span> }} />
                <Zeile z={{ punkt: "warn", titel: `Was ${pr.er} von uns will`, klein: "zeigt sich in der Verhandlung", rechts: "offen" }} />
              </div>
            )}
          </Tafel>
          <Tafel titel={eigen ? "Interessenten" : "Mitbieter"} rechts={<Schild text="nur Beobachtetes" tip={{ titel: "Nur Beobachtetes", zeilen: [["Angebote", "ja"], ["Vorverträge", "ja, mit Namen"], ["Wer nur beobachtet", "nein"]], hinweis: "Wer heimlich scoutet oder vormerkt, erfährst du nicht." }} />}>
            <div className="vtg-liste">
              {konkurrenz ? <KonkurrenzKasten konkurrenz={konkurrenz} pr={pr} testid="konkurrenz-profil" /> : null}
              {interessen.map((z, i) => (
                <Zeile key={i} z={z} />
              ))}
              {interessen.length === 0 && !konkurrenz ? <div className="spr-leer">{eigen ? "Bisher hat sich niemand gemeldet." : "Kein bekannter Mitbieter."}</div> : null}
            </div>
            <div className="vtg-fuss">{interessenFuss}</div>
          </Tafel>
        </div>
      </div>

      {freigabeFrage ? (
        <Rueckfrage
          titel={frei ? "Freigabe zurücknehmen?" : "Freigeben?"}
          text={frei ? "Ein Teil der schlechten Stimmung bleibt, die Forderung steigt." : "Alle sehen dann „Wird nicht verlängert“ und die Stimmung sinkt."}
          jaText={frei ? "Zurücknehmen" : "Freigeben"}
          onJa={() => {
            setFreigabeFrage(false);
            void aktionen.angebotWeg?.freigabe?.(teamId, data.playerId, frei ? "zuruecknehmen" : "freigeben");
          }}
          onNein={() => setFreigabeFrage(false)}
        />
      ) : null}
      {verhandlungOffen && aktionen.angebotWeg ? <VerhandlungsFenster data={data} gameState={gameState} modell={modell} weg={aktionen.angebotWeg} onZu={() => setVerhandlungOffen(false)} /> : null}
      {vorvertragOffen && aktionen.angebotWeg ? (
        <VorvertragFenster name={data.name} onZu={() => setVorvertragOffen(false)}>
          <VorvertragKasten data={data} gameState={gameState} weg={aktionen.angebotWeg} />
        </VorvertragFenster>
      ) : null}
    </div>
  );
}

function VorvertragFenster({ name, onZu, children }: { name: string; onZu: () => void; children: ReactNode }) {
  return createPortal(
    <div className="bc spr vtg-modal" role="dialog" aria-modal="true" aria-label={`Vorvertrag mit ${name}`}>
      <div className="vtg-modal__karte spr-ent">
        <button type="button" className="spr-kn vtg-modal__zu" onClick={onZu} data-testid="vorvertrag-fenster-zu">
          Schließen
        </button>
        {children}
      </div>
    </div>,
    document.body,
  );
}
