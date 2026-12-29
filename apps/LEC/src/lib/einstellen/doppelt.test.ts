import { describe, expect, it } from "vitest";
import type { EbayListing } from "../ebay/trading";
import { findeAktiveDoppelte } from "./doppelt";

const l = (itemId: string, title: string): EbayListing => ({ itemId, title, price: 4.99, quantity: 1, watchCount: 0 });
const e = { code: "RA05-DE025", name: "Kashtira Einhorn", seltenheit: "Collectors Rare", pack: 1 };

describe("findeAktiveDoppelte", () => {
  it("sperrt bei gleichem Code und gleicher Seltenheit", () => {
    expect(findeAktiveDoppelte([l("1", "Yu-Gi-Oh! RA05-DE025 Kashtira Einhorn Collectors Rare 1st NM")], e)).toHaveLength(1);
  });
  it("sperrt nicht bei anderer Seltenheit oder anderer Packgröße", () => {
    expect(findeAktiveDoppelte([l("1", "Yu-Gi-Oh! RA05-DE025 Kashtira Einhorn Ultra Rare 1st NM")], e)).toHaveLength(0);
    expect(findeAktiveDoppelte([l("1", "3x Yu-Gi-Oh! RA05-DE025 Kashtira Einhorn Collectors Rare 1st NM")], e)).toHaveLength(0);
  });
  it("sperrt bei unbekannter Seltenheit im Titel (lieber sperren) und bei Titel ohne Code über den Namen", () => {
    expect(findeAktiveDoppelte([l("1", "Yu-Gi-Oh! RA05-DE025 Kashtira Einhorn NM")], e)).toHaveLength(1);
    expect(findeAktiveDoppelte([l("2", "Yugioh Kashtira Einhorn Collectors Rare deutsch")], e)).toEqual([{ itemId: "2", titel: "Yugioh Kashtira Einhorn Collectors Rare deutsch", grund: "name" }]);
  });
  it("lässt andere Karten in Ruhe", () => {
    expect(findeAktiveDoppelte([l("1", "Yu-Gi-Oh! RA05-DE026 Anderes Collectors Rare NM")], e)).toHaveLength(0);
  });
  it("anderer Druck mit anderem Set-Code sperrt nie (Fälle RA05-DE128, DE129, DE084)", () => {
    const f = (code: string, name: string) => ({ code, name, seltenheit: "Ultra Rare", pack: 1 });
    expect(findeAktiveDoppelte([l("1", "Yu-Gi-Oh! MVP1-DESV6 Slifer der Himmelsdrache Ultra Rare NM 1st Ed"), l("2", "Yu-Gi-Oh! LDK2-DES01 Slifer der Himmelsdrache Ultra Rare NM")], f("RA05-DE128", "Slifer der Himmelsdrache"))).toHaveLength(0);
    expect(findeAktiveDoppelte([l("3", "Yu-Gi-Oh! LDK2-DES02 Obelisk der Peiniger Ultra Rare NM")], f("RA05-DE129", "Obelisk der Peiniger"))).toHaveLength(0);
    expect(findeAktiveDoppelte([l("4", "Yu-Gi-Oh! YGLD-DEB03 Dunkles Magier Mädchen Ultra Rare NM")], f("RA05-DE084", "Dunkles Magier Mädchen"))).toHaveLength(0);
  });
});
