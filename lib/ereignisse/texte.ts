/** Anzeige-Texte zu den Folgen. Liest dieselben Folgen, die gebucht werden. */
import type { EreignisFolge } from "@/lib/ereignisse/typen";

export type FolgeMarke = { text: string; ton: "p" | "m" | "n" };

const zahl = (x: number) => Math.abs(x).toLocaleString("de-DE", { maximumFractionDigits: 1 });
const vz = (x: number) => `${x > 0 ? "+" : x < 0 ? "−" : "±"}${zahl(x)}`;

export function folgeMarke(f: EreignisFolge): FolgeMarke {
  switch (f.art) {
    case "schicksal":
      return { text: f.text, ton: f.ton };
    case "karte": {
      const betrag = `${((f.klubstrafe ? 2 : 1) * f.cent / 100).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: f.cent < 5 ? 2 : 1 })} C`;
      const text = f.klubstrafe ? `${f.wer} zahlt doppelt: ${betrag}` : f.zahler === "spieler" ? `${f.wer} zahlt selbst: ${betrag}` : `der Klub zahlt ${betrag}`;
      return { text, ton: f.zahler === "spieler" ? "p" : "m" };
    }
    case "bestechung": {
      if (f.strafeCent) return { text: `${f.wer} zahlt ${(f.strafeCent / 100).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 2 })} C Strafe in den Liga-Topf`, ton: "n" };
      return { text: f.antwort === 1 ? `${f.wer} fühlt sich bestärkt` : f.antwort === 2 ? `${f.wer} hat das Verbot gehört` : `${f.wer} bleibt auf den Kosten sitzen`, ton: "n" };
    }
    case "wechselwunsch":
      return { text: `${f.wer} will wechseln`, ton: "m" };
    case "kasse":
      return { text: `${f.betrag > 0 ? "−" : "+"}${Math.abs(f.betrag).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 2 })} C ${f.an}`, ton: f.betrag > 0 ? "m" : "p" };
    case "moral":
      return { text: `${f.wer} Moral ${vz(f.punkte)}${f.grund ? `: ${f.grund}` : ""}`, ton: f.punkte > 0 ? "p" : f.punkte < 0 ? "m" : "n" };
    case "vertrauen":
      return { text: `Vorstand Vertrauen ${vz(f.punkte)}`, ton: f.punkte >= 0 ? "p" : "m" };
    case "fans":
      return { text: `Fans ${vz(f.prozent)} %${f.grund ? `: ${f.grund}` : ""}`, ton: f.prozent >= 0 ? "p" : "m" };
    case "beziehung": {
      const punkte = f.paare[0]?.punkte ?? 0;
      return { text: `${f.wer} Beziehung ${vz(punkte)}`, ton: punkte > 0 ? "p" : "m" };
    }
    case "kapitaen":
      return { text: `${f.wer} wird ${f.rolle === "vize" ? "Vize-Kapitän" : "Kapitän"}`, ton: "n" };
    case "scoutWissen":
      return { text: `${f.wer}: Scouting-Wissen ${f.ziel} %`, ton: "n" };
    case "merken":
      return { text: `${f.wer} auf die Merkliste`, ton: "n" };
    case "suchauftrag":
      return { text: `Scouts suchen Nachfolger für ${f.wer} (neues Suchprofil ${f.className})`, ton: "n" };
    case "rate":
      return { text: `später −${f.betrag.toLocaleString("de-DE", { minimumFractionDigits: 2 })} C ${f.an}`, ton: "m" };
    case "backstage":
      return { text: f.satz, ton: "n" };
    case "duellwette": {
      const fans = (x: number | undefined) => (x ? `, Fans ${vz(x)} %` : "");
      const sieg = f.moralSieg ? `Sieg gegen ${f.gegner}: Kader Moral ${vz(f.moralSieg)}${fans(f.fansSieg)}. Niederlage: ` : `Niederlage gegen ${f.gegner}: Kader `;
      return { text: `${sieg}Moral ${vz(f.moralNiederlage)}${fans(f.fansNiederlage)}`, ton: f.moralSieg ? "n" : "m" };
    }
    case "vormerken":
      return { text: `${f.wer} auf die Transferliste`, ton: "n" };
    case "listeRunter":
      return { text: `${f.wer} von der Transferliste`, ton: "n" };
    case "regel":
      return { text: `${f.wer} Moral ${vz(f.punkte)} (${f.dauer})`, ton: f.punkte >= 0 ? "p" : "m" };
    case "vorschuss":
      return { text: `kommt in ${f.raten} Raten je Spieltag zurück`, ton: "n" };
    case "training":
      return { text: `${f.wer} trainieren ${f.modus}`, ton: "n" };
    case "zustand":
      return f.sperren ? { text: `${f.wer}: abgesperrt, ohne Wirkung`, ton: "m" } : { text: `${f.wer}: Zustand ${vz(f.punkte)}`, ton: f.punkte > 0 ? "p" : "m" };
    case "wette":
    case "rolle":
    case "gehalt":
    case "versprechen":
      return { text: f.satz, ton: "n" };
    case "zusage":
      if (f.kabine?.art === "getrennt") return { text: `Zusage: ${f.spieltage} Spieltage nicht mit ${f.kabine.partner} in derselben Disziplin (gebrochen Moral ${vz(f.gebrochen)})`, ton: "n" };
      if (f.kabine?.art === "zusammen") return { text: `Dein Wort: ${f.einsaetze}× mit ${f.kabine.partner} in derselben Disziplin in ${f.spieltage} Spieltagen (gebrochen Moral beider ${vz(f.gebrochen)})`, ton: "n" };
      if (f.kabine?.art === "holen") {
        return f.kabine.ziel === "kader"
          ? { text: `Dein Wort: ${f.kabine.freund} kommt ${f.kabine.frist} (gehalten Moral ${vz(f.gehalten)}, gebrochen ${vz(f.gebrochen)})`, ton: "n" }
          : { text: `${f.wer} wartet ${f.kabine.frist} auf ein Angebot für ${f.kabine.freund} (ohne Angebot Moral ${vz(f.gebrochen)})`, ton: "n" };
      }
      if (f.bedingung === "pause") return { text: `Zusage: am Spieltag ${f.nurSpieltag} nicht aufgestellt (gehalten Moral ${vz(f.gehalten)}, gebrochen ${vz(f.gebrochen)})`, ton: "n" };
      if (f.bedingung === "sieg") return { text: `Zusage: Einsatz am Spieltag ${f.nurSpieltag} (Disziplin gewonnen Moral ${vz(f.gehalten)}, sonst ${vz(f.verloren ?? 0)}, nicht aufgestellt ${vz(f.gebrochen)})`, ton: "n" };
      return {
        text: `Zusage: ${f.einsaetze === 1 ? "1 Einsatz" : `${f.einsaetze} Einsätze`}${f.disziplinName ? ` in ${f.disziplinName}` : ""} ${f.nurSpieltag ? `am Spieltag ${f.nurSpieltag}` : `in ${f.spieltage === 1 ? "1 Spieltag" : `${f.spieltage} Spieltagen`}`} (gehalten Moral ${vz(f.gehalten)}, gebrochen ${vz(f.gebrochen)})`,
        ton: "n",
      };
    case "presse":
      return { text: f.satz, ton: f.wirkung === "heisser" ? "m" : f.wirkung === "schweigen" || f.wirkung === "ruhiger" ? "n" : "p" };
    case "bleibt":
      return { text: `Versprechen: ${f.wer} bleibt nächste Saison (gebrochen Moral ${vz(f.gebrochen)}, Fans ${vz(f.fans)} %)`, ton: "n" };
  }
}

export function folgenMarkenVon(folgen: EreignisFolge[]): FolgeMarke[] {
  return folgen.length ? folgen.map(folgeMarke) : [{ text: "keine Folgen", ton: "n" }];
}
