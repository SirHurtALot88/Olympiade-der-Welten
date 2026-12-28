// Laedt den echten Dirty-Sport-Baustein (arena-engine/20-07 bis 20-09) samt den Modulen, die er liest, fuer Tests und die Uebungsszene.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ENGINE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "arena-engine");
const lies = (datei) => readFileSync(path.join(ENGINE, datei), "utf8");

function ausschnitt(datei, von, bis) {
  const text = lies(datei);
  const a = text.indexOf(von);
  const b = text.indexOf(bis, a + von.length);
  if (a < 0 || b < 0) throw new Error(`Ausschnitt nicht gefunden: ${datei} (${von})`);
  return text.slice(a, b);
}

export const NAMEN = [
  "DS", "DS_BILD", "SOZ", "dsNeu", "dsFigur", "dsVon", "dsTakt", "dsGelegenheit", "dsNah", "dsSpannung", "dsReiz", "dsWille", "dsWunsch", "dsPose", "dsTyp",
  "dsStreitlust", "dsLust", "dsSzeneVon", "dsGebunden", "dsBenommen", "dsRaus", "dsBilanz", "dsZielWahl", "dsAngeschlagen", "dsChance",
  "DSF", "dsZoff", "dsErwartet", "dsAufgegeben", "dsAlleingang", "dsFrustFaktor", "dsLage", "dsPatzer", "dsFrustTakt",
  "dsSchiri", "dsAnstoss", "dsNaheBuehne", "dsKamera", "dsBuehnenbild", "dsZeichne", "dsAn", "chaSetzen", "kontaktProfil", "dsKarte", "dsZiel", "dsFrustMelde", "dsEignung", "dsTrick", "dsUrteil",
];

export function kernQuelle() {
  return [
    "let echterKader = null;",
    ausschnitt("50-01-ui-werte-aufstellung-ki-spaehen.js", "  const PW={", "  const persOf={}"),
    ausschnitt("20-01-kern-skill-schema-kader-archetypen.js", "  const PERSDEF={", "\n  };") + "\n  };",
    ausschnitt("51-01-kern-leinwand-zustand-zufall-build.js", "  function normalisiereSaat(saat){", "\n  }\n") + "\n  }\n",
    lies("20-02-kern-kontakt-regler.js"),
    lies("20-05-kern-sozial-baustein.js"),
    lies("20-06-kern-charakter.js"),
    lies("20-07-kern-dirty-sport.js"),
    lies("20-08-kern-dirty-sport-szene.js"),
    lies("20-09-kern-dirty-sport-frust.js"),
  ].join("\n");
}

export function ladeKern() {
  return new Function(`${kernQuelle()}\nreturn {${NAMEN.join(",")}};`)();
}
