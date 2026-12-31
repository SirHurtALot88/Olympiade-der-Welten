/**
 * K17 „Gerüchte“ und K17k „Richtigstellung“ (Presse P2). Die Wortwahl ist fest: „sagt“ = wahr (Angebot auf dem Tisch),
 * „heißt es“ = aufgebauscht (der Klub will ihn), „gemunkelt wird“ = vielleicht Ente. Nie Summe, Gehalt, Merkliste oder Plan.
 * Nur aus `seasonState.presseGeruechte`, die Zeitung ist für alle gleich.
 */
import type { GeruechtKern, PresseGeruecht } from "@/lib/morale/presse-geruechte";
import { presseGeruechte } from "@/lib/morale/presse-geruechte";
import { klub, type Kandidat, type Lage } from "@/lib/zeitung/baustein";
import type { Klub, Spieler } from "@/lib/zeitung/lage";
import { satz, spieltagen, zahlwort } from "@/lib/zeitung/sprache";
import type { Text } from "@/lib/zeitung/typen";

type Teile = { P: Spieler; Z: Klub; B: Klub };

/** Die wahre Tatsache zum Spieler. */
function kernSatz(kern: GeruechtKern | undefined, { P, B }: Teile, w: <T>(liste: readonly T[]) => T): Text | null {
  if (!kern) return null;
  if (kern.k === "punkte")
    return w([
      satz`${B.Bei} gehört ${P.n} zu den drei besten Punktesammlern.`,
      satz`Kaum jemand holt ${B.bei} mehr Punkte als ${P.n}.`,
      satz`In der Punkteliste von ${B.dat} steht ${P.n} ganz vorne.`,
    ]);
  if (kern.k === "vertrag")
    return w([
      satz`Der Vertrag von ${P.n} ${B.bei} läuft zum Saisonende aus.`,
      satz`${B.Bei} ist für ${P.n} am Saisonende Schluss, wenn niemand verlängert.`,
      satz`Am Saisonende endet für ${P.n} der Vertrag ${B.bei}.`,
    ]);
  const mal = kern.e === 0 ? "noch gar nicht" : kern.e === 1 ? "erst einmal" : `erst ${zahlwort(kern.e)}mal`;
  return w([
    satz`Nach ${spieltagen(kern.nach)} kam ${P.n} ${B.bei} ${mal} zum Einsatz.`,
    satz`${B.Bei} stand ${P.n} in ${spieltagen(kern.nach)} ${mal} auf dem Feld.`,
    satz`${P.n} durfte ${B.bei} ${mal} ran, und das nach ${spieltagen(kern.nach)}.`,
  ]);
}

function saetze(g: PresseGeruecht, t: Teile, w: <T>(liste: readonly T[]) => T): { titel: Text; text: Text[] } {
  const { P, Z, B } = t;
  const kern = kernSatz(g.kern, t, w);
  const mit = (a: Text) => (kern ? [a, kern] : [a]);
  if (g.art === "angebot")
    return {
      titel: w([satz`${Z.Nom} ${Z.v("bietet", "bieten")} für ${P.n}.`, satz`Angebot für ${P.n}: ${Z.Nom} ${Z.v("macht", "machen")} ernst.`, satz`${P.n} im Angebot: ${Z.Nom} ${Z.v("legt", "legen")} vor.`]),
      text: mit(
        w([
          satz`${Z.Nom} ${Z.v("hat", "haben")} ${B.dat} ein Angebot für ${P.n} vorgelegt, sagt ein Beteiligter.`,
          satz`${B.Bei} liegt ein Angebot für ${P.n} auf dem Tisch. Es kommt von ${Z.dat}, sagt jemand, der es gesehen hat.`,
          satz`„Ja, da liegt etwas“, sagt man ${B.bei}. Gemeint ist ${P.n}, und geboten ${Z.v("hat", "haben")} ${Z.nom}.`,
        ]),
      ),
    };
  if (g.art === "wunsch")
    return {
      titel: w([satz`${Z.Nom} ${Z.v("soll", "sollen")} ${P.n} unbedingt wollen.`, satz`${P.n} zu ${Z.dat}? Dort heißt es: unbedingt.`, satz`${Z.Nom} ${Z.v("ist", "sind")} angeblich ganz wild auf ${P.n}.`]),
      text: mit(
        w([
          satz`${P.n} stehe ${Z.bei} ganz oben, heißt es. Am liebsten ginge es schon morgen.`,
          satz`${Z.Bei} soll man schon über ${P.n} reden, als wäre die Sache fast durch, heißt es.`,
          satz`Es heißt, ${Z.nom} ${Z.v("lasse", "ließen")} bei ${P.n} nicht locker.`,
        ]),
      ),
    };
  return {
    titel: w([satz`Wechselt ${P.n} zu ${Z.dat}?`, satz`Ist ${P.n} ein Thema ${Z.bei}?`, satz`${Z.Nom} und ${P.n}: Es wird gemunkelt.`]),
    text: mit(
      w([
        satz`Gemunkelt wird, ${Z.nom} ${Z.v("habe", "hätten")} ein Auge auf ${P.n} geworfen.`,
        satz`In der Kabine wird gemunkelt, ${P.n} könne bald ${Z.bei} auftauchen.`,
        satz`Gemunkelt wird von Gesprächen zwischen ${P.n} und ${Z.dat}.`,
      ]),
    ),
  };
}

function richtigstellung(g: PresseGeruecht, { P, Z }: Teile, vorHer: number, w: <T>(liste: readonly T[]) => T): { titel: Text; text: Text[] } {
  const wann = vorHer === 1 ? "In der letzten Ausgabe" : `Vor ${zahlwort(vorHer)} Ausgaben`;
  return {
    titel: w([satz`Doch nichts dran: ${Z.Nom} ${Z.v("will", "wollen")} ${P.n} nicht.`, satz`${P.n} und ${Z.nom}: Daraus wird nichts.`, satz`Richtigstellung: Kein Interesse an ${P.n}.`]),
    text: [
      w([
        satz`${wann} wurde hier über ${P.n} und ${Z.akk} gemunkelt. Nachgefragt: Es war nichts dran.`,
        satz`${wann} stand hier, ${Z.nom} ${Z.v("sei", "seien")} an ${P.n} interessiert. Das stimmt nicht.`,
        satz`${wann} hat die Redaktion über einen Wechsel von ${P.n} spekuliert. ${Z.Bei} weiß davon niemand etwas.`,
      ]),
      w([satz`Die Redaktion bittet um Nachsicht.`, satz`Manche Gerüchte sind eben nur Gerüchte.`, satz`Die Quelle ist seither nicht zu erreichen.`]),
    ],
  };
}

export function geruechtKandidaten(lage: Lage): Kandidat[] {
  const gs = lage.saison.gameState;
  const bekannt = (id: string) => lage.saison.klubs.has(id) || lage.saison.andere.has(id);
  return presseGeruechte(gs)
    .filter((g) => g.spieltag === lage.nr || g.korrigiert === lage.nr)
    // Je Ausgabe aus der eigenen Liga: wer in dieser Lage weder Besitzer noch Interessent ist, fehlt hier.
    .filter((g) => bekannt(g.besitzerTeamId) && bekannt(g.zielTeamId) && (lage.saison.klubs.has(g.besitzerTeamId) || lage.saison.klubs.has(g.zielTeamId)))
    .flatMap((g, i): Kandidat[] => {
      const P = lage.saison.spieler(g.playerId);
      if (!P) return [];
      const t: Teile = { P, Z: klub(lage, g.zielTeamId), B: klub(lage, g.besitzerTeamId) };
      const korrektur = g.korrigiert === lage.nr;
      /** Feste Fassung je Gerücht, damit zwei am selben Tag nie gleich klingen. */
      const w = <T,>(liste: readonly T[]) => liste[(g.spieltag + i) % liste.length]!;
      return [
        {
          z: korrektur ? "K17k" : "K17",
          rubrik: korrektur ? "Richtigstellung" : "Gerüchteküche",
          plaetze: ["D", "C", "E", "G"],
          punkte: korrektur ? 38 : g.art === "angebot" ? 58 : g.art === "wunsch" ? 48 : 42,
          ereignis: true,
          pflicht: true,
          klubs: [t.Z.id, t.B.id],
          spieler: [P.id],
          baue: () => ({ ...(korrektur ? richtigstellung(g, t, lage.nr - g.spieltag, w) : saetze(g, t, w)), bild: P.bild }),
        },
      ];
    });
}
