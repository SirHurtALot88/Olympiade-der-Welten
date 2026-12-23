/**
 * Wer da fehlt bzw. zurueck ist (Chris, 23.12.), in je zwei bis drei Fassungen nach Rolle. Nur die Saetze fuer die
 * Verletzungs-Meldungen; die Zahlen kommen aus `einordneSpieler`.
 */
import type { Lage } from "@/lib/zeitung/baustein";
import type { SpielerEinordnung } from "@/lib/zeitung/einordnung";
import type { Klub, Spieler } from "@/lib/zeitung/lage";
import { satz, zahl, zahlwort, Zahlwort } from "@/lib/zeitung/sprache";
import type { Text } from "@/lib/zeitung/typen";

/** Nur Raenge, die etwas sagen. */
const ligaRang = (e: SpielerEinordnung) => (e.rangInLiga != null && e.rangInLiga <= 20 ? ` und Platz ${e.rangInLiga} in der Liga` : "");
const einsaetzeWort = (n: number) => (n === 1 ? "ein Einsatz" : `${zahlwort(n)} Einsätze`);

/** Wer ist das: ein Satz zur Rolle, mit Zahlen aus den Ergebnissen. */
function rollenSatz(lage: Lage, P: Spieler, K: Klub, e: SpielerEinordnung): Text {
  const pp = zahl(e.pp);
  if (!e.einsaetze) return satz`In dieser Saison war ${P.erOderName} noch nicht im Einsatz.`;
  // Nach ein oder zwei Spieltagen ist noch niemand eine feste Groesse.
  if (e.klubSpieltage < 3)
    return lage.w("Z23früh", [
      satz`Bisher stehen ${pp} PP zu Buche, Platz ${e.rangImTeam!} im Team.`,
      satz`${P.ErOderName} kam zum Saisonstart auf ${pp} PP, Platz ${e.rangImTeam!} im Team.`,
    ]);
  if (e.rolle === "leistungstraeger") {
    const dz = e.staerksteDisziplin ? lage.saison.disziplinName(e.staerksteDisziplin.id) : null;
    return lage.w("Z23träger", [
      satz`${P.ErOderName} gehört ${K.bei} zu den Leistungsträgern: ${pp} PP, Platz ${e.rangImTeam!} im Team${ligaRang(e)}.`,
      satz`Damit fehlt ${K.dat} jemand aus der ersten Reihe, mit ${pp} PP auf Platz ${e.rangImTeam!} im Team${ligaRang(e)}.`,
      satz`Für ${K.akk} wiegt das: Platz ${e.rangImTeam!} im Team nach PP${ligaRang(e)}${dz ? `, am stärksten ${dz.im}` : ""}.`,
    ]);
  }
  if (e.rolle === "stammkraft")
    return lage.w("Z23stamm", [
      satz`${P.ErOderName} ist ${K.bei} gesetzt: ${einsaetzeWort(e.einsaetze)} an ${zahlwort(e.klubSpieltage)} Spieltagen, ${pp} PP.`,
      satz`Bisher stand ${P.n} regelmäßig im Aufgebot, an ${zahlwort(e.einsaetze)} von ${zahlwort(e.klubSpieltage)} Spieltagen.`,
      satz`${K.Nom} ${K.v("verliert", "verlieren")} eine feste Größe mit ${pp} PP in dieser Saison.`,
    ]);
  return lage.w("Z23ergänzung", [
    satz`Bisher war ${P.erOderName} eher Ergänzung: ${einsaetzeWort(e.einsaetze)} an ${zahlwort(e.klubSpieltage)} Spieltagen.`,
    satz`Zum festen Aufgebot gehörte ${P.erOderName} bisher nicht, ${pp} PP stehen zu Buche.`,
    satz`${Zahlwort(e.einsaetze)} Mal stand ${P.n} in dieser Saison im Aufgebot, mit ${pp} PP.`,
  ]);
}

/** Die ganze Einordnung zu einem Ausfall: Rolle, Form, Ersatz. */
export function ausfallSaetze(lage: Lage, P: Spieler, K: Klub, e: SpielerEinordnung): Text {
  let text = rollenSatz(lage, P, K, e);
  if (e.form === "stark")
    text = satz`${text} ${lage.w("Z23form", ["Dabei zeigte die Form gerade nach oben.", "Zuletzt lief es besonders gut.", "Ausgerechnet jetzt, nach starken Auftritten."])}`;
  const ersatz = e.ersatzId && e.rolle !== "ergaenzung" ? lage.saison.spieler(e.ersatzId) : null;
  if (ersatz) {
    const dz = e.staerksteDisziplin ? lage.saison.disziplinName(e.staerksteDisziplin.id) : null;
    text = satz`${text} ${lage.w("Z23ersatz", [
      satz`Am ehesten rückt ${ersatz.n} nach.`,
      dz ? satz`${dz.im.replace(/^i/, "I")} dürfte jetzt ${ersatz.n} gefragt sein.` : satz`Jetzt dürfte ${ersatz.n} gefragt sein.`,
      satz`Die Lücke könnte ${ersatz.n} füllen.`,
    ])}`;
  }
  return text;
}

/** Comeback: wer da zurueck ist, mit dem Stand vor der Pause. */
export function rueckkehrSatz(lage: Lage, P: Spieler, K: Klub, e: SpielerEinordnung): Text {
  if (!e.einsaetze) return [];
  if (e.rolle === "leistungstraeger")
    return lage.w("Z22träger", [
      satz`Vor der Pause gehörte ${P.erOderName} ${K.bei} zu den Leistungsträgern.`,
      satz`${K.Nom} ${K.v("bekommt", "bekommen")} damit jemanden aus der ersten Reihe zurück.`,
      satz`Vor der Pause stand ${P.erOderName} nach PP auf Platz ${e.rangImTeam!} im Team.`,
    ]);
  if (e.rolle === "stammkraft")
    return lage.w("Z22stamm", [satz`Vor der Pause war ${P.erOderName} dort gesetzt.`, satz`Der Platz im Aufgebot war vor der Pause fast sicher.`]);
  return lage.w("Z22ergänzung", [satz`Vor der Pause kam ${P.erOderName} auf ${einsaetzeWort(e.einsaetze)}.`, satz`Jetzt geht es wieder um einen Platz im Aufgebot.`]);
}
