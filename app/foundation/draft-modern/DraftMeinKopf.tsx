"use client";

/**
 * Zwei kleine Bausteine des Panels „Mein Draft“ (Chris 19.12.):
 *  - `KartenfarbenLeiste`: welche Kartenfarben (Klassenfarbe = Formkartenfarbe: rot POW, grün SPE, blau MEN, gelb SOC) der eigene
 *    Kader schon hat; ein ausgewählter Spieler zählt als „+1“ in seiner Farbe. Dieselbe Farbquelle wie `KlassenFarbTag`.
 *  - `GehaltsBudgetBlock`: das Gehaltsbudget neben der Kasse (Gehälter der Picks je Saison, „Gehalt noch frei“ aus dem Gehaltstopf des
 *    Vorstands, auch in Saison 1). Reine Anzeige, die Zahlen kommen aus `/api/draft` (`mein.gehaltTopf`, `teams[].gehaltSumme`).
 */
import { gehaltSpanneRaender } from "@/app/foundation/transfermarkt-modern/tm-format";
import { nachDraftSatz } from "@/lib/finance/draft-gehalt-boden-ansicht";
import { draftKasseHover, draftKasseMehr, draftKasseSatz, draftRuecklageSatz, draftRuecklageWarnung, type DraftKasse } from "@/lib/finance/draft-kassen-anzeige";
import { useState } from "react";

import { FARBE, klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import type { LigaDraftBudgetAnsicht } from "@/lib/draft/liga-draft-budget";
import { betragC, de } from "./draft-format";

const c1 = (v: number) => `${de(v, 1)} C`;

const FARBEN = ["red", "green", "blue", "yellow"] as const;
type Farbe = (typeof FARBEN)[number];

export function zaehleKartenfarben(klassen: ReadonlyArray<string | null | undefined>): Record<Farbe, number> {
  const n: Record<Farbe, number> = { red: 0, green: 0, blue: 0, yellow: 0 };
  for (const c of klassen) {
    const f = klassenKartenfarbe(c);
    if (f) n[f.token as Farbe] += 1;
  }
  return n;
}

export type KartenfarbenLage = {
  /** Ø Spieler je Team in dieser Farbe über alle Teams der Liga (Kader inkl. Draft-Picks). */
  liga: Record<Farbe, number>;
  /** Wie viele der noch freien Spieler dieser Farbe zur Spitzenstufe (blau, beste 10 % nach OVR, Nebel-treu) gehören. */
  frei: Record<Farbe, number>;
};

/**
 * Lage am Markt (Chris 19.12., „was noch da ist“ und „was die anderen schon haben“): Liga-Ø je Kartenfarbe und freie gute Spieler.
 * `freieObereStufe` = Klassen der freien Spieler, deren sichtbarer OVR in der Spitzenstufe (blau) liegt (der Aufrufer entscheidet nach Nebel).
 */
export function baueKartenfarbenLage(input: {
  kader: ReadonlyArray<{ teamId: string; className: string | null | undefined }>;
  teamIds: readonly string[];
  freieObereStufe: ReadonlyArray<string | null | undefined>;
}): KartenfarbenLage {
  const summe = zaehleKartenfarben(input.kader.map((k) => k.className));
  const teams = Math.max(1, input.teamIds.length);
  const liga = { red: 0, green: 0, blue: 0, yellow: 0 } as Record<Farbe, number>;
  for (const f of FARBEN) liga[f] = summe[f] / teams;
  return { liga, frei: zaehleKartenfarben(input.freieObereStufe) };
}

export function KartenfarbenLeiste({ klassen, kandidatKlasse, lage }: { klassen: ReadonlyArray<string | null | undefined>; kandidatKlasse?: string | null; lage?: KartenfarbenLage | null }) {
  const n = zaehleKartenfarben(klassen);
  const plus = kandidatKlasse ? (klassenKartenfarbe(kandidatKlasse)?.token as Farbe | undefined) : undefined;
  return (
    <div className="kfl" data-testid="draft-kartenfarben" title="Kartenfarben deines Kaders: die Klasse eines Spielers bestimmt die Farbe der Formkarte, die er mitbringt (Farbbonus bei gleicher Farbe). „+1“ = mit dem ausgewählten Spieler. Darunter: „Ø“ = so viele Spieler dieser Farbe hat ein Team der Liga im Schnitt, „frei“ = so viele Spitzenspieler (blau, beste 10 % nach OVR) dieser Farbe sind noch zu haben.">
      <span className="kfl-t">Kartenfarben</span>
      <div className="kfl-z">
        {FARBEN.map((f) => {
          const info = FARBE[f];
          return (
            <span key={f} className="kfl-w">
              <span className={`kfl-c${n[f] === 0 ? " leer" : ""}`} style={{ borderColor: info.farbe, background: info.grund, color: info.farbe }} data-farbe={f} data-testid={`draft-kartenfarbe-${f}`}>
                <b>{info.achse}</b>
                <strong className="t">{n[f]}</strong>
                {plus === f ? <em>+1</em> : null}
              </span>
              {lage ? (
                <small className="kfl-s t" data-testid={`draft-kartenfarbe-lage-${f}`}>Ø {de(lage.liga[f], 1)} · {lage.frei[f]} frei</small>
              ) : null}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/**
 * „Gehalt frei nach diesem Pick“: eine Rechnung für den Budget-Block und die Zeile über dem Pick-Knopf. Mit Gehaltsspanne ein Bereich aus den
 * gezeigten Rändern (der genaue Wert bleibt verdeckt).
 */
export function gehaltNachPick(input: {
  topf: { ausgegeben: number; frei: number };
  budget: LigaDraftBudgetAnsicht | null | undefined;
  gehaltKandidat: number | null | undefined;
  kandidatSpanne: { von: number; bis: number } | null;
  gemeinsameKasse: DraftKasse | null;
  preisKandidat: number | null;
  pflichtPick: boolean;
  /** Startdraft mit weicher Grenze: gerechnet wird bis zum Wunsch des Vorstands, nie bis zur (nie bindenden) Obergrenze. */
  wunsch?: number | null;
  /** Gehalt, gegen das der Wunsch gerechnet wird (Schnitt über die Laufzeit, wie die Geld-Zeile oben). */
  wunschGehalt?: number | null;
}): { text: string; gut: boolean } | null {
  const { topf, budget, gehaltKandidat, kandidatSpanne, gemeinsameKasse, preisKandidat, pflichtPick } = input;
  if (gehaltKandidat == null) return null;
  const ausgegeben = budget ? budget.gehalt.ausgegeben : topf.ausgegeben;
  const wunsch = input.wunsch ?? null;
  const frei = wunsch != null ? wunsch - (input.wunschGehalt ?? ausgegeben) : budget ? budget.gehalt.frei : topf.frei;
  // Gemeinsame Kasse: erst wenn Ablöse plus Gehalt über dem Sockel nicht mehr hineinpassen, reicht es nicht.
  const kasseReicht = gemeinsameKasse
    ? (preisKandidat ?? 0) + draftKasseMehr(gemeinsameKasse, budget ? budget.gehalt.ausgegeben : topf.ausgegeben, gehaltKandidat) <= gemeinsameKasse.frei + 0.005
    : false;
  const nach = frei - gehaltKandidat;
  const rand = kandidatSpanne ? gehaltSpanneRaender(kandidatSpanne) : null;
  const gut = nach >= 0 || Boolean(gemeinsameKasse && (kasseReicht || pflichtPick));
  if (nach >= 0) return { gut, text: rand ? `${de(frei - rand.bis, 1)} bis ${de(frei - rand.von, 1)} C` : betragC(nach) };
  if (wunsch != null) {
    if (!kasseReicht && !pflichtPick) return { gut: false, text: "Kasse reicht nicht" };
    return { gut: false, text: rand ? "⚠ über dem Wunsch" : `⚠ ${betragC(-nach)} über dem Wunsch` };
  }
  const fehlt = rand ? "" : `${betragC(-nach)} `;
  if (gemeinsameKasse && kasseReicht) return { gut, text: `${fehlt}drüber · zahlt die Kasse` };
  if (pflichtPick) return { gut, text: `${fehlt}drüber · Pflichtplatz, wählbar` };
  if (gemeinsameKasse) return { gut, text: "Kasse reicht nicht" };
  return { gut, text: rand ? "reicht nicht" : `reicht nicht · es fehlen ${betragC(-nach)}` };
}

/**
 * Die Zeile direkt über dem Pick-Knopf (PM 23.12.): was nach diesem Pick frei ist, mit der gewählten Vertragslänge. Gehalt wie im Budget-Block
 * (`gehaltNachPick`); Transfer aus dem Transfertopf, ohne Deckel aus der Kasse. Verschleierte Ablöse bleibt ein Bereich aus den gezeigten Rändern.
 */
export function NachPickZeile({
  gehalt,
  transferFrei,
  kasse,
  preis,
  preisSpanne,
  ruecklage = 0,
}: {
  ruecklage?: number;
  gehalt: Parameters<typeof gehaltNachPick>[0];
  transferFrei: number | null;
  kasse: number;
  preis: number;
  preisSpanne: { von: number; bis: number } | null;
}) {
  const g = gehaltNachPick(gehalt);
  if (!g) return null;
  const frei = transferFrei ?? kasse;
  const rest = frei - preis;
  const transfer = preisSpanne
    ? { gut: frei - preisSpanne.bis >= 0, text: `${de(Math.floor(frei - preisSpanne.bis), 0)} bis ${de(Math.ceil(frei - preisSpanne.von), 0)} C` }
    : { gut: rest >= 0, text: betragC(rest) };
  const warnung = draftRuecklageWarnung(ruecklage, kasse, preisSpanne ?? { von: preis, bis: preis });
  return (
    <div className="vtr-frei" data-testid="draft-nach-pick-zeile">
      <span>Nach dem Pick frei:</span>
      <span>Gehalt <b className={`t ${g.gut ? "plus" : "minus"}`}>{g.text}</b></span>
      <span>{transferFrei == null ? "Kasse" : "Transfer"} <b className={`t ${transfer.gut ? "plus" : "minus"}`}>{transfer.text}</b></span>
      {warnung ? <span className="vtr-warn" data-testid="draft-ruecklage-warnung">{draftRuecklageSatz(warnung, ruecklage, betragC)} Kaufen geht trotzdem.</span> : null}
    </div>
  );
}

export type BudgetUmschichtFn = (betrag: number) => Promise<{ ok: boolean; meldung: string }>;

/**
 * Das Gehaltsbudget neben der Kasse und der Regler „Transfer ↔ Gehalt“ (Chris 19.12.). Mit Vorstandsdeckel (`budget`): beide Töpfe mit
 * dem, was noch frei ist, und der Regler, der Geld zwischen ihnen verschiebt (1 C Transfer = 1 C Jahresgehalt, mit Stempel `vorstandRegler` 2 C Transfer = 1 C Gehalt, mit Bestätigungsknopf). Ohne
 * Deckel (Saison 1 ohne Stempel): nur Picks und Hinweis, es gibt nichts zu verschieben. Reine Anzeige; geschrieben wird über `onUmschichten`
 * (`POST /api/finance/vorstand`), Grenzen und Rechnung kommen vom Server (`mein.budget`).
 */
export function GehaltsBudgetBlock({
  gehaltPicks,
  topf,
  gehaltKandidat,
  kandidatSpanne = null,
  budget,
  onUmschichten,
  darfVerwalten = true,
  pflichtPick = false,
  nachDraft = null,
  gemeinsameKasse = null,
  preisKandidat = null,
  gebundenBisSaison,
  wunsch = null,
  wunschGehalt = null,
}: {
  wunschGehalt?: number | null;
  gehaltPicks: number;
  /** Wunsch des Vorstands (`gehaltsWunschFuer`): ersetzt die Obergrenze in der Anzeige. */
  wunsch?: number | null;
  topf: { gesamt: number; ausgegeben: number; frei: number; gedeckelt: boolean };
  /** Jahresgehalt des ausgewählten Spielers (`null`: nichts ausgewählt oder schon im Kader). */
  gehaltKandidat?: number | null;
  /** Nur im Startdraft mit Gehaltsspanne: dann zeigt „frei nach Pick“ einen Bereich; `gehaltKandidat` dient nur der Frage, ob es reicht. */
  kandidatSpanne?: { von: number; bis: number } | null;
  budget?: LigaDraftBudgetAnsicht | null;
  onUmschichten?: BudgetUmschichtFn | null;
  darfVerwalten?: boolean;
  /** Gehaltsbudget nach dem Draft, mindestens (Stempel `draftGehaltBoden`): die Gehälter der Draft-Spieler bisher; `null`, wenn die Regel nicht gilt. */
  nachDraft?: number | null;
  /** Noch unter dem Pflichtkader: der Vorstand sperrt diesen Pick nicht, auch wenn das Gehalt nicht mehr in den Topf passt. */
  pflichtPick?: boolean;
  /** Startdraft mit einer Kasse: mehr Gehalt als im Topf sperrt dann nicht, es zahlt die Kasse. */
  gemeinsameKasse?: DraftKasse | null;
  /** Abloese des ausgewaehlten Spielers. */
  preisKandidat?: number | null;
  /** Vertragslänge gewählt (Regel `draftLaufzeit`): bis zu welcher Saison das Gehalt des Kandidaten gebunden ist. */
  gebundenBisSaison?: number | null;
}) {
  const [entwurf, setEntwurf] = useState<number | null>(null);
  const [bitte, setBitte] = useState(false);
  const [meldung, setMeldung] = useState<{ ok: boolean; text: string } | null>(null);
  // DRAFT_GEHALT_BODEN (22.12.): die Zahl, die nach dem Draft auch in den Finanzen steht.
  const nachDraftZeile =
    nachDraft != null ? (
      <div className="gz2" data-testid="draft-gehalt-nach-draft" title={`${nachDraftSatz(nachDraft, betragC)} Was du verkaufst, kannst du neu vergeben.`}><span>Nach dem Draft mindestens</span><b className="t">{nachDraft > 0 ? <>{betragC(nachDraft)}<span className="stumm"> je Saison</span></> : "deine Draft-Gehälter"}</b></div>
    ) : null;
  const nachLabel = gebundenBisSaison != null ? `frei nach Pick · gebunden bis Saison ${gebundenBisSaison}` : "frei nach Pick";
  const nachStand = gehaltNachPick({ topf, budget, gehaltKandidat, kandidatSpanne, gemeinsameKasse, preisKandidat, pflichtPick, wunsch, wunschGehalt });
  const wunschFrei = wunsch != null ? wunsch - (wunschGehalt ?? (budget ? budget.gehalt.ausgegeben : topf.ausgegeben)) : null;
  const wunschZeile = wunschFrei != null ? (
    <div className="gz2" data-testid="draft-gehalt-frei" title={`Der Vorstand wünscht sich höchstens ${c1(wunsch!)} Gehalt je Saison. In Saison 1 ist das keine harte Grenze.`}>
      <span>{wunschFrei >= 0 ? "Frei bis zum Wunsch" : "⚠ Über dem Wunsch"} <span className="stumm">je Saison</span></span>
      <b className={`t ${wunschFrei >= 0 ? "plus" : "minus"}`}>{betragC(Math.abs(wunschFrei))}<span className="stumm"> von {de(wunsch!, 1)}</span></b>
    </div>
  ) : null;
  const nachZeile = nachStand ? (
    <div className="gz2" data-testid="draft-gehalt-nach"><span>{nachLabel}</span><b className={`t ${nachStand.gut ? "plus" : "minus"}`}>{nachStand.text}</b></div>
  ) : null;
  const kassenZeile = gemeinsameKasse ? (
    <div className="bdg-kasse" data-testid="draft-gemeinsame-kasse" title={draftKasseHover(gemeinsameKasse, c1)}>{draftKasseSatz(gemeinsameKasse, c1)}</div>
  ) : null;
  if (!budget) {
    const hinweis = topf.gedeckelt
      ? "Der Vorstand gibt dir dieses Jahresgehalt frei; was darüber liegt, sperrt er (Kaderpflicht ausgenommen)."
      : "In Saison 1 sperrt der Vorstand noch nicht; die Zahl zeigt, wie viel Gehalt der Rahmen für dich vorsieht (Finanzseite · Budgets).";
    return (
      <div className="kasse-block gehalt-block" data-testid="draft-gehaltsbudget" title={`Gehaltsbudget je Saison: Summe der Gehälter deiner Picks und was im Gehaltstopf noch frei ist. ${hinweis}`}>
        <h4>Gehaltsbudget <span>je Saison</span></h4>
        <div className="gz2"><span>Gehälter deines Kaders</span><b className="t">{betragC(gehaltPicks)}<span className="stumm"> · {de(gehaltPicks / 20, 2)} je Spieltag</span></b></div>
        {wunschZeile ?? <div className="gz2" data-testid="draft-gehalt-frei"><span>Gehalt noch frei</span><b className={`t ${topf.frei > 0 ? "plus" : "minus"}`}>{betragC(topf.frei)}<span className="stumm"> von {betragC(topf.gesamt)}</span></b></div>}
        {nachZeile}
        {nachDraftZeile}
        {kassenZeile}
      </div>
    );
  }
  const um = budget.umschichtung;
  const rmax = Math.max(0.5, Math.floor(um.bis * 2) / 2);
  const rmin = Math.min(-0.5, Math.ceil(um.von * 2) / 2);
  const spielraum = um.bis - um.von > 0.01;
  const kannRegeln = Boolean(onUmschichten) && darfVerwalten && spielraum && !bitte;
  const wert = entwurf ?? um.aktuell;
  const klemme = (v: number) => Math.max(um.von, Math.min(um.bis, v));
  const ver = um.verhaeltnis;
  // VORSTAND_REGLER (Chris 21.12.): 2 C Transfer = 1 C Gehalt je Saison; der Regler allein bucht nichts, erst „Budget angleichen“.
  const knopf = ver > 1;
  const verschiebText =
    Math.abs(um.aktuell) < 0.04
      ? "Aufteilung wie vom Vorstand vorgegeben"
      : knopf
        ? um.aktuell > 0
          ? `${de(Math.abs(um.aktuell) * ver, 1)} C Transfer in ${de(Math.abs(um.aktuell), 1)} C Gehalt je Saison getauscht`
          : `${de(Math.abs(um.aktuell), 1)} C Gehalt je Saison in ${de(Math.abs(um.aktuell) * ver, 1)} C Transfer getauscht`
        : `${de(Math.abs(um.aktuell), 1)} C ${um.aktuell > 0 ? "vom Transfer ins Gehalt" : "vom Gehalt in den Transfer"} verschoben`;
  async function schreibe(betrag: number) {
    if (!onUmschichten) return;
    setBitte(true);
    try {
      const r = await onUmschichten(betrag);
      setMeldung({ ok: r.ok, text: r.meldung || (r.ok ? "Budget verschoben." : "Das hat nicht geklappt.") });
    } finally {
      setBitte(false);
      setEntwurf(null);
    }
  }
  const fertig = () => {
    if (entwurf != null && !knopf) void schreibe(klemme(entwurf));
  };
  return (
    <div className="kasse-block gehalt-block" data-testid="draft-gehaltsbudget" title="Die zwei Töpfe des Vorstands: Transfer (Ablöse) und Gehalt (Jahresgehälter). Der Regler verschiebt Geld zwischen ihnen, die Summe bleibt gleich.">
      <h4>Budget <span>Transfer ↔ Gehalt</span></h4>
      <div className="gz2" data-testid="draft-transfer-frei"><span>Transfer noch frei</span><b className={`t ${budget.transfer.frei > 0 ? "plus" : "minus"}`}>{betragC(budget.transfer.frei)}<span className="stumm"> von {de(budget.transfer.gesamt, 1)}</span></b></div>
      {wunschZeile ?? <div className="gz2" data-testid="draft-gehalt-frei" title={gemeinsameKasse ? draftKasseHover(gemeinsameKasse, c1) : `Gehaltstopf ${de(budget.gehalt.gesamt, 1)} C − belegt ${de(budget.gehalt.ausgegeben, 1)} C = ${de(budget.gehalt.frei, 1)} C frei`}><span>{gemeinsameKasse ? "Gehalt höchstens frei" : "Gehalt noch frei"} <span className="stumm">je Saison</span></span><b className={`t ${budget.gehalt.frei > 0 ? "plus" : "minus"}`}>{betragC(budget.gehalt.frei)}<span className="stumm"> von {de(budget.gehalt.gesamt, 1)} · {de(budget.gehalt.frei / 20, 2)} je Spieltag</span></b></div>}
      <div className="gz2"><span>Gehälter deines Kaders</span><b className="t">{betragC(gehaltPicks)}<span className="stumm"> · {de(gehaltPicks / 20, 2)} je Spieltag</span></b></div>
      {wunschGehalt != null && Math.abs(wunschGehalt - gehaltPicks) >= 0.05 ? (
        <div className="gz2" data-testid="draft-gehalt-schnitt" title="Steigende und fallende Verträge zählen beim Wunsch des Vorstands und beim Apron mit ihrem Schnitt je Saison."><span>Im Schnitt über die Laufzeit</span><b className="t">{betragC(wunschGehalt)}<span className="stumm"> je Saison</span></b></div>
      ) : null}
      {nachZeile}
      {nachDraftZeile}
      {kassenZeile}
      <div className="bdg-regl" data-testid="draft-umschichten">
        <div className="gz2"><span title={verschiebText}>Verschieben</span><b className="t">{wert > 0.04 ? "+" : ""}{de(wert, 1)} C{knopf ? " Gehalt" : ""}</b></div>
        <input
          type="range"
          className="bdg-regler"
          min={rmin}
          max={rmax}
          step={0.5}
          value={Math.max(rmin, Math.min(rmax, wert))}
          disabled={!kannRegeln}
          aria-label="Budget zwischen Transfertopf und Gehaltstopf verschieben"
          data-testid="draft-regler"
          onChange={(e) => setEntwurf(Number(e.target.value))}
          onPointerUp={fertig}
          onKeyUp={fertig}
        />
        <div className="bdg-skl"><span>← mehr Transfer</span><span>mehr Gehalt →</span></div>
        {knopf ? (
          <button
            type="button"
            className="bdg-btn"
            data-testid="draft-budget-angleichen"
            disabled={!kannRegeln || entwurf == null || Math.abs(klemme(entwurf) - um.aktuell) < 0.005}
            onClick={() => entwurf != null && void schreibe(klemme(entwurf))}
            title={`${ver} C Transfer = 1 C Gehalt je Saison`}
          >
            {entwurf != null && Math.abs(klemme(entwurf) - um.aktuell) >= 0.005 ? `Budget angleichen (${de(Math.abs(klemme(entwurf) - um.aktuell) * ver, 1)} C Transfer ↔ ${de(Math.abs(klemme(entwurf) - um.aktuell), 1)} C Gehalt)` : "Budget angleichen"}
          </button>
        ) : null}
        <small className="hin" data-testid="draft-regler-hinweis">
          {spielraum ? `${verschiebText}. Erlaubt: ${knopf ? `bis ${de(Math.abs(Math.min(um.von, 0)), 1)} C Gehalt in den Transfer (${de(Math.abs(Math.min(um.von, 0)) * ver, 1)} C Transfer), bis ${de(Math.max(um.bis, 0), 1)} C Gehalt aus dem Transfer (${de(Math.max(um.bis, 0) * ver, 1)} C Transfer)` : `${de(Math.abs(Math.min(um.von, 0)), 1)} C Richtung Transfer, ${de(Math.max(um.bis, 0), 1)} C Richtung Gehalt`}.` : um.sperrGrund ?? "Der Vorstand erlaubt gerade kein Verschieben."}
          {!darfVerwalten ? " Dieses Team ist nur zum Ansehen freigegeben." : ""}
        </small>
        {meldung ? <small className={`hin ${meldung.ok ? "g" : "a"}`} role="status" data-testid="draft-regler-meldung">{meldung.text}</small> : null}
      </div>
    </div>
  );
}
