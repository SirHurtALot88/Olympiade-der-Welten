/**
 * DER AUSBLICK, Seite 2 des Arenaboten (Chris, 28.12.): Prognosetabelle, Favoriten des naechsten Spieltags, erwartete
 * Punkte der naechsten drei Spieltage und wer noch ueberraschen kann. Reine Anzeige, gleich fuer alle Leser.
 *
 * GERECHNET mit dem Modell und der Prognose des Spielplans (`baueSpielplanModell`, `prognoseEnde`, `erwartungTag`), also
 * dieselben Zahlen wie dessen Spalte „Ende“. Das Modell wird ohne Blick-Team gebaut: die Raenge haengen nicht vom Leser ab.
 * Die Reserven sind die noch offenen Plus-Punkte, die der Saisonstand fuer jeden Klub zeigt; der Text nennt sie nie Karten.
 *
 * Er sieht NUR nach vorn: gebaut wird er fuer die juengste Ausgabe und beim Spieltagswechsel eingefroren
 * (`seasonState.zeitungsAusblicke`). Eine alte Ausgabe bekommt ihn nie aus dem heutigen Kader.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildSeasonFormCardBonusByTeamId } from "@/lib/foundation/season-form-card-bonus";
import { baueSpielplanModell, type SpielplanModell } from "@/lib/foundation/spielplan-modell";
import { erwartungDuell, erwartungTag, prognoseEnde } from "@/lib/foundation/spielplan-prognose";
import { aufstiegPlayoffFuer } from "@/lib/resolve/aufstieg-playoff";
import { ligaZone } from "@/lib/season/saisonstand-liga-modell";
import { ladeSaison, tabelle, zeitungsLigen, type Klub, type LigaNummer, type Saison } from "@/lib/zeitung/lage";
import { reihe, satz, streu } from "@/lib/zeitung/sprache";
import type { Ausblick, AusblickDisziplin, AusblickLiga, AusblickMeldung, AusblickZeile, Text } from "@/lib/zeitung/typen";

/** Nach diesen Spieltagen hat die Zeitung eine zweite Seite (Chris, 28.12.). */
export const AUSBLICK_TAGE: readonly number[] = [5, 10, 15, 17, 19];
/** So viele Spieltage fasst die kurze Vorschau. */
const NAHE_TAGE = 3;
/** So viele Klubs stehen in der kurzen Vorschau bzw. in der Gruppe einer grossen Staffel. */
const SPITZE = 5;

export function hatAusblick(gameState: GameState, nr: number): boolean {
  return AUSBLICK_TAGE.includes(nr) && nr < gameState.season.matchdayIds.length;
}

/** Die Disziplinen des naechsten Spieltags: Duelle paarweise mit Favorit, Gruppen mit ihrem Besten. */
function naechsterSpieltag(saison: Saison, modell: SpielplanModell, nr: number, platz: Map<string, number>): AusblickDisziplin[] {
  const tag = modell.tage[nr - 1];
  if (!tag) return [];
  const klub = (id: string) => saison.klubs.get(id)!;
  const bester = (ids: string[]) => Math.min(...ids.map((id) => platz.get(id) ?? 999));
  return tag.slots.flatMap((slot): AusblickDisziplin[] => {
    const raenge = modell.rangStaerke[slot.disziplinId] ?? {};
    const rang = (id: string) => raenge[id] ?? 999;
    const zeilen: AusblickDisziplin["zeilen"] = [];
    if (slot.pod) {
      const gruppen = tag.pods
        .filter((p) => p.slot === slot.slot)
        .map((p) => p.mitglieder.map((m) => m.teamId).filter((id) => saison.klubs.has(id)))
        .filter((ids) => ids.length > 1)
        .sort((a, b) => bester(a) - bester(b));
      for (const ids of gruppen) {
        const sortiert = [...ids].sort((a, b) => rang(a) - rang(b));
        // Eine Gruppe mit allen (grosse Staffel): die Besten der Reihe nach; sonst je Gruppe eine Zeile.
        if (sortiert.length > 8) {
          sortiert.slice(0, SPITZE).forEach((id, i) => zeilen.push({ paarung: satz`${i + 1}. ${klub(id).n}`, urteil: i === 0 ? "vorn" : "" }));
        } else {
          zeilen.push({ paarung: satz`${klub(sortiert[0]!).n} vor ${reihe(sortiert.slice(1).map((id) => klub(id).n))}`, urteil: "" });
        }
      }
    } else {
      const paarungen = tag.paarungen
        .filter((p) => saison.klubs.has(p.heim) && saison.klubs.has(p.gast))
        .sort((a, b) => bester([a.heim, a.gast]) - bester([b.heim, b.gast]));
      for (const p of paarungen) {
        const [a, b] = bester([p.heim]) <= bester([p.gast]) ? [p.heim, p.gast] : [p.gast, p.heim];
        const u = erwartungDuell(raenge[a], raenge[b], slot.siegPunkte).urteil;
        const [erster, zweiter] = u === "nieder" ? [b, a] : [a, b];
        zeilen.push({
          paarung: satz`${klub(erster).n} – ${klub(zweiter).n}`,
          urteil: u === "knapp" ? "offen" : "Favorit",
          ...(u === "knapp" ? {} : { favorit: erster }),
        });
      }
    }
    return zeilen.length ? [{ name: slot.pod ? `${slot.name} in Gruppen` : slot.name, gruppen: slot.pod, zeilen }] : [];
  });
}

function kopfzeile(w: <T>(z: string, f: readonly T[]) => T, saison: Saison, zeilen: AusblickZeile[], liga: number | null, mitPlayoff: boolean): AusblickMeldung {
  const klub = (id: string) => saison.klubs.get(id)!;
  const erster = klub(zeilen[0]!.klubId);
  const heute = klub([...zeilen].sort((a, b) => a.platz + a.bewegung - (b.platz + b.bewegung))[0]!.klubId);
  const titel =
    heute.id === erster.id
      ? w("spitze", [
          satz`${erster.Nom} ${erster.v("gibt", "geben")} die Spitze nach dem Papier nicht mehr her.`,
          satz`Geht es nach dem Papier, bleiben die Dinge oben, wie sie sind: ${erster.n} vorn.`,
        ])
      : w("wechsel", [
          satz`Nach dem Papier ${erster.v("zieht", "ziehen")} ${erster.nom} noch vorbei.`,
          satz`Die Rechnung sieht am Ende ${erster.akk} vorn, nicht ${heute.akk}.`,
        ]);
  const text: Text[] = [];
  const steigt = zeilen.slice(1).sort((a, b) => b.bewegung - a.bewegung)[0]!;
  const faellt = [...zeilen].sort((a, b) => a.bewegung - b.bewegung)[0]!;
  if (steigt && steigt.bewegung >= 2) {
    const k = klub(steigt.klubId);
    text.push(satz`Am meisten Boden ${k.v("macht", "machen")} ${k.nom} gut.`);
  }
  if (faellt.bewegung <= -3) {
    const k = klub(faellt.klubId);
    text.push(satz`Zurückfallen ${k.v("dürfte", "dürften")} vor allem ${k.nom}.`);
  }
  const zone = liga === 2 ? "auf" : liga === 1 ? "ab" : null;
  const betroffen = zone ? zeilen.filter((z) => z.zone === zone).map((z) => klub(z.klubId).n) : [];
  if (betroffen.length) {
    text.push(
      zone === "auf"
        ? satz`Direkt nach oben ginge es ${mitPlayoff ? "dann" : "so"} für ${reihe(betroffen)}.`
        : satz`Direkt nach unten ginge es ${mitPlayoff ? "dann" : "so"} für ${reihe(betroffen)}.`,
    );
  }
  return { titel, text };
}

/**
 * Wer noch ueberraschen kann. Verglichen wird nur innerhalb der Liga; ohne deutlichen Unterschied bleibt die Spalte leer.
 * Gelesen wird dieselbe Zahl, die der Saisonstand fuer jeden Klub zeigt (offene Plus-Punkte).
 */
function ueberraschungen(w: <T>(z: string, f: readonly T[]) => T, saison: Saison, stand: ReturnType<typeof tabelle>): AusblickMeldung[] {
  const bonus = buildSeasonFormCardBonusByTeamId(saison.gameState, saison.gameState.season.id);
  const rest = (id: string) => bonus.get(id)?.remainingPositive ?? 0;
  const werte = stand.map((z) => rest(z.klub.id)).sort((a, b) => a - b);
  const median = werte[Math.floor(werte.length / 2)] ?? 0;
  if (median <= 0 && (werte[werte.length - 1] ?? 0) <= 0) return [];
  const haelfte = Math.ceil(stand.length / 2);
  const oben = stand.slice(0, haelfte);
  const unten = stand.slice(haelfte);
  const voll = (liste: typeof stand) =>
    [...liste].sort((a, b) => rest(b.klub.id) - rest(a.klub.id) || a.rang - b.rang).find((z) => rest(z.klub.id) > 0 && rest(z.klub.id) >= median * 1.2);
  const leer = [...oben].sort((a, b) => rest(a.klub.id) - rest(b.klub.id) || a.rang - b.rang).find((z) => rest(z.klub.id) <= median * 0.8);
  const aus: AusblickMeldung[] = [];
  const jaeger = voll(oben);
  if (jaeger) {
    const k: Klub = jaeger.klub;
    const abstand = stand[0]!.punkte - jaeger.punkte;
    aus.push({
      titel: w("pulver", [
        satz`${k.Nom} ${k.v("hat", "haben")} noch Pulver trocken.`,
        satz`Bei ${k.bei.slice(1)} ist der Tank noch gut gefüllt.`,
      ]),
      text: [
        abstand > 0
          ? satz`Zur Spitze ${abstand === 1 ? "fehlt" : "fehlen"} ${abstand.toLocaleString("de-DE")} ${abstand === 1 ? "Punkt" : "Punkte"}. Wer so viel Reserve hat, ist noch lange nicht fertig.`
          : satz`Vorn und dazu noch mit Reserve: Von hier aus jagt man nicht, man wird gejagt.`,
      ],
    });
  }
  if (leer) {
    const k = leer.klub;
    aus.push({
      titel: w("leer", [
        satz`${k.Nom} ${k.v("pfeift", "pfeifen")} aus dem letzten Loch.`,
        satz`${k.Nom} ${k.v("hat", "haben")} das Pulver fast verschossen.`,
      ]),
      text: [satz`Viel ist nicht mehr in der Hinterhand. Von jetzt an muss die Mannschaft es allein richten.`],
    });
  }
  const aussen = voll(unten);
  if (aussen) {
    const k = aussen.klub;
    aus.push({
      titel: satz`Außenseiter mit Hintergedanken`,
      text: [satz`${k.Nom} ${k.v("hat", "haben")} wenig zu verlieren und noch einiges in der Hinterhand. Wer ${k.akk} abschreibt, ist selber schuld.`],
    });
  }
  return aus;
}

function ligaAusblick(saison: Saison, modell: SpielplanModell, nr: number): AusblickLiga | null {
  const { gameState, saveId, liga } = saison;
  const stand = tabelle(saison, saison.klubs, nr);
  const modellLiga: 1 | 2 = liga === 2 ? 2 : 1;
  if (!stand.length) return null;
  const { ende, platz } = prognoseEnde(modell, modellLiga);
  const offen = modell.tage.filter((t) => !t.gewertet).map((t) => t.nr);
  const nahe = offen.slice(0, NAHE_TAGE);
  const heutePlatz = new Map(stand.map((z) => [z.klub.id, z.rang]));
  const prognose = stand.filter((z) => ende.has(z.klub.id)).sort((a, b) => platz.get(a.klub.id)! - platz.get(b.klub.id)!);
  if (!prognose.length || !offen.length) return null;
  const mitPlayoff = aufstiegPlayoffFuer(gameState) === "neu";
  const tier = liga === 1 ? "liga1" : liga === 2 ? "liga2" : undefined;
  const zeilen: AusblickZeile[] = prognose.map((z, i) => ({
    klubId: z.klub.id,
    name: z.klub.name,
    platz: i + 1,
    heute: z.punkte,
    ende: ende.get(z.klub.id)!,
    bewegung: z.rang - (i + 1),
    zone: tier ? ligaZone(tier, i + 1, prognose.length, mitPlayoff) : null,
  }));
  const bald = prognose
    .map((z) => ({ klubId: z.klub.id, name: z.klub.name, punkte: nahe.reduce((s, tag) => s + (erwartungTag(modell, z.klub.id, tag)?.punkte ?? 0), 0) }))
    .sort((a, b) => b.punkte - a.punkte || heutePlatz.get(a.klubId)! - heutePlatz.get(b.klubId)!)
    .slice(0, SPITZE);
  const start = streu(`${saveId}:${saison.nummer}:ausblick:${liga}`);
  const w = <T,>(z: string, fassungen: readonly T[]): T => fassungen[(start + streu(z) + nr) % fassungen.length]!;
  return {
    liga,
    kopf: kopfzeile(w, saison, zeilen, liga, mitPlayoff),
    zeilen,
    naechster: { spieltag: offen[0]!, disziplinen: naechsterSpieltag(saison, modell, offen[0]!, heutePlatz) },
    bald: { spieltage: nahe.length, zeilen: bald },
    ueberraschung: ueberraschungen(w, saison, stand),
  };
}

/** Der Ausblick nach Spieltag `nr` fuer die gespielte Liga (bzw. beide). `null`, wenn es nichts vorherzusagen gibt. */
export function baueAusblick(gameState: GameState, saveId: string, nr: number): Ausblick | null {
  if (!hatAusblick(gameState, nr)) return null;
  const { haupt, beide } = zeitungsLigen(gameState);
  const modell = baueSpielplanModell({ gameState, saveId, ownTeamId: null });
  if (!modell.hatPaarungen) return null;
  const nummern: Array<LigaNummer | null> = beide && haupt ? [haupt, haupt === 1 ? 2 : 1] : [haupt];
  const ligen = nummern
    .map((liga) => ligaAusblick(ladeSaison(gameState, { saveId, liga }), modell, nr))
    .filter((l): l is AusblickLiga => l !== null);
  return ligen.length ? { nr, ligen } : null;
}
