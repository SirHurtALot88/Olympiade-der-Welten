"use client";

/**
 * Zwei kleine Bausteine des Panels „Mein Draft“ (Chris 19.12.):
 *  - `KartenfarbenLeiste`: welche Kartenfarben (Klassenfarbe = Formkartenfarbe: rot POW, grün SPE, blau MEN, gelb SOC) der eigene
 *    Kader schon hat; ein ausgewählter Spieler zählt als „+1“ in seiner Farbe. Dieselbe Farbquelle wie `KlassenFarbTag`.
 *  - `GehaltsBudgetBlock`: das Gehaltsbudget neben der Kasse (Gehälter der Picks je Saison, „Gehalt noch frei“ aus dem Gehaltstopf des
 *    Vorstands, auch in Saison 1). Reine Anzeige, die Zahlen kommen aus `/api/draft` (`mein.gehaltTopf`, `teams[].gehaltSumme`).
 */
import { FARBE, klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import { betragC, de } from "./draft-format";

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

export function GehaltsBudgetBlock({
  gehaltPicks,
  topf,
  gehaltKandidat,
}: {
  gehaltPicks: number;
  topf: { gesamt: number; ausgegeben: number; frei: number; gedeckelt: boolean };
  /** Jahresgehalt des ausgewählten Spielers (`null`: nichts ausgewählt oder schon im Kader). */
  gehaltKandidat?: number | null;
}) {
  const nach = gehaltKandidat != null ? topf.frei - gehaltKandidat : null;
  const hinweis = topf.gedeckelt
    ? "Der Vorstand gibt dir dieses Jahresgehalt frei; was darüber liegt, sperrt er (Kaderpflicht ausgenommen)."
    : "In Saison 1 sperrt der Vorstand noch nicht; die Zahl zeigt, wie viel Gehalt der Rahmen für dich vorsieht (Finanzseite · Budgets).";
  return (
    <div className="kasse-block gehalt-block" data-testid="draft-gehaltsbudget" title={`Gehaltsbudget je Saison: Summe der Gehälter deiner Picks und was im Gehaltstopf noch frei ist. ${hinweis}`}>
      <h4>Gehaltsbudget <span>je Saison</span></h4>
      <div className="gz2"><span>Gehälter deiner Picks</span><b className="t">{betragC(gehaltPicks)}<span className="stumm"> · {de(gehaltPicks / 20, 2)} je Spieltag</span></b></div>
      <div className="gz2" data-testid="draft-gehalt-frei"><span>Gehalt noch frei</span><b className={`t ${topf.frei > 0 ? "plus" : "minus"}`}>{betragC(topf.frei)}<span className="stumm"> von {betragC(topf.gesamt)}</span></b></div>
      {nach != null ? (
        <div className="gz2" data-testid="draft-gehalt-nach"><span>frei nach Pick</span><b className={`t ${nach >= 0 ? "plus" : "minus"}`}>{nach >= 0 ? betragC(nach) : `reicht nicht · es fehlen ${betragC(-nach)}`}</b></div>
      ) : null}
    </div>
  );
}
