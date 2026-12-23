import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";

import { writeFoundationUrlState } from "@/lib/foundation/foundation-navigation-history";
import { schreibeUnterzustand } from "@/lib/foundation/history-unterzustand";
import { leseSeitenWert, meldeSeitenWert } from "@/lib/foundation/seiten-stand";

/** Chris 22.12.: „transfermarkt -> profilbild -> transfermarkt wenn ich zurück drücke, ich lande dann aber immer auf ner anderen seite“. */

type Eintrag = { state: unknown; url: string };

/** Kleine Nachbildung der Browser-History samt Adresse, genug für push/replace/zurück. */
function browser(start: string) {
  const stapel: Eintrag[] = [{ state: null, url: `http://x${start}` }];
  let i = 0;
  const location = {
    get href() {
      return stapel[i].url;
    },
  };
  const history = {
    get state() {
      return stapel[i].state;
    },
    pushState(state: unknown, _t: string, url: string) {
      stapel.splice(i + 1);
      stapel.push({ state: structuredClone(state), url: new URL(url, location.href).href });
      i += 1;
    },
    replaceState(state: unknown, _t: string, url: string) {
      stapel[i] = { state: structuredClone(state), url: new URL(url, location.href).href };
    },
  };
  (globalThis as { window?: unknown }).window = { history, location, scrollX: 0, scrollY: 0, localStorage: { getItem: () => null } };
  return {
    zurueck() {
      i -= 1;
    },
    view: () => new URL(location.href).searchParams.get("view"),
    anzahl: () => stapel.length,
  };
}

const ansicht = (view: "marketV2" | "playerProfile" | "trainingCompact", playerId?: string) => ({ view, playerId: playerId ?? null });

describe("Zurück aus dem Spielerprofil", () => {
  afterEach(() => {
    delete (globalThis as { window?: unknown }).window;
  });

  it("Profilseite: Blättern und Reiter sind kein eigener Schritt, einmal Zurück führt zur Seite samt Reiter und Blatt", () => {
    const b = browser("/foundation?view=trainingCompact");
    writeFoundationUrlState(ansicht("trainingCompact"), "replace");
    const abmelden = [meldeSeitenWert(() => ["training:ansicht", "spieler"]), meldeSeitenWert(() => ["training:blatt", 2])];

    writeFoundationUrlState(ansicht("playerProfile", "p1"), "push");
    abmelden.forEach((ab) => ab()); // die Seite wird abgebaut
    writeFoundationUrlState(ansicht("playerProfile", "p2"), "replace"); // nächster Spieler
    expect(leseSeitenWert("training:ansicht")).toBeUndefined(); // das Profil erbt nichts

    b.zurueck();
    expect(b.view()).toBe("trainingCompact");
    expect(leseSeitenWert("training:ansicht")).toBe("spieler");
    expect(leseSeitenWert("training:blatt")).toBe(2);
  });

  it("Profil-Blatt im Transfermarkt ist ein eigener Eintrag: Zurück schließt es und bleibt im Markt", () => {
    const b = browser("/foundation?view=marketV2");
    writeFoundationUrlState(ansicht("marketV2"), "replace");
    const ab = meldeSeitenWert(() => ["tm:ansicht", "verkauf"]);
    schreibeUnterzustand("tmProfil", "p1", "push");
    expect(b.anzahl()).toBe(2);
    b.zurueck();
    ab();
    expect(b.view()).toBe("marketV2");
    expect(leseSeitenWert("tmProfil")).toBeUndefined();
    expect(leseSeitenWert("tm:ansicht")).toBe("verkauf");
  });

  it("ein frischer Weg über die Navigation beginnt ohne alten Stand; Ersetzen desselben Eintrags behält ihn", () => {
    browser("/foundation?view=marketV2");
    const ab = meldeSeitenWert(() => ["tm:blatt", 3]);
    writeFoundationUrlState(ansicht("trainingCompact"), "push");
    expect(leseSeitenWert("tm:blatt")).toBeUndefined();
    ab();
    meldeSeitenWert(() => ["training:blatt", 1])();
    writeFoundationUrlState(ansicht("trainingCompact"), "replace");
  });

  it("Transfermarkt nutzt den Eintrag für das Blatt, die Shell holt nach Zurück die Scrollstellen", () => {
    const tm = readFileSync("app/foundation/transfermarkt-modern/TransfermarktModern.tsx", "utf8");
    expect(tm).toContain('useHistorienUnterzustand("tmProfil", profilId, setProfilId, { leer: null })');
    expect(tm).toContain('useSeitenStand<Ansicht>("tm:ansicht"');
    const shell = readFileSync("lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx", "utf8");
    expect(shell).toContain("stelleSeitenScrollWiederHer();");
  });
});
