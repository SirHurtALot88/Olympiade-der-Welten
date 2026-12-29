/**
 * EIN VERHANDLUNGSFENSTER UEBERALL (Chris 28.11.: „bitte darauf achten dass ÜBERALL dann auch die gleichen vertragsverlängerung +
 * vertragsangebot fenster genutzt werden -> das verlängern ist noch alt“). Waechter:
 *  1. der alte Verlaengerungsdialog ist geloescht und nirgends mehr referenziert (Code und CSS);
 *  2. jeder Verlaengerungs-Einstieg laeuft ueber `openContractRenewalNegotiation`, und die Shell legt dafuer den Verhandlungstisch
 *     (`VerlaengerungsTischHost` → `VerhandlungsTisch modus="verl"`) — derselbe Tisch wie Kauf und Transfermarkt-Vertraege;
 *  3. ausser dem Tisch schreibt kein Client eine Verlaengerung (`action: "renew"`) an `/api/contracts/renewal`;
 *  4. kein Hinweis-Code des Verlaengerungswegs landet als „noch ohne Übersetzung“ im Fenster.
 * Doku: docs/design/verhandlungsfenster-laufzeit-28-11.md.
 */
import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { formatNegotiationSignalLabel } from "@/lib/foundation/tabs/foundation-format-render-helpers";

const wurzel = process.cwd();
const lies = (datei: string) => fs.readFileSync(path.join(wurzel, datei), "utf8");

function alleDateien(ordner: string, endungen: string[]): string[] {
  const aus: string[] = [];
  const gehe = (rel: string) => {
    for (const eintrag of fs.readdirSync(path.join(wurzel, rel), { withFileTypes: true })) {
      const kind = path.join(rel, eintrag.name);
      if (eintrag.isDirectory()) gehe(kind);
      else if (endungen.some((e) => eintrag.name.endsWith(e))) aus.push(kind);
    }
  };
  gehe(ordner);
  return aus;
}

const QUELLEN = [...alleDateien("app", [".ts", ".tsx", ".css"]), ...alleDateien("components", [".ts", ".tsx", ".css"]), ...alleDateien("lib", [".ts", ".tsx"])];

describe("der alte Verlaengerungsdialog ist weg", () => {
  it("die Datei existiert nicht mehr", () => {
    expect(fs.existsSync(path.join(wurzel, "app/foundation/teams-v2/ContractRenewalNegotiationModal.tsx"))).toBe(false);
  });
  it("kein Code und kein CSS verweist noch darauf", () => {
    const treffer = QUELLEN.filter((datei) => /ContractRenewalNegotiationModal|nl-negotiation-/.test(lies(datei)));
    expect(treffer).toEqual([]);
  });
});

describe("jeder Einstieg oeffnet denselben Verhandlungstisch", () => {
  const body = lies("app/foundation/FoundationShellRouterBody.tsx");
  it("die Shell legt fuer `contractRenewalNegotiation` den VerlaengerungsTischHost", () => {
    expect(body).toMatch(/\{contractRenewalNegotiation \? \(\s*<VerlaengerungsTischHost/);
    expect(lies("app/foundation/transfermarkt-modern/VerlaengerungsTischHost.tsx")).toMatch(/<VerhandlungsTisch\s+modus="verl"/);
  });
  it("Saisonfinale und Nachhol-Karte, Spielerseite und Drawer gehen ueber openContractRenewalNegotiation", () => {
    expect(body).toMatch(/const vertragVerlaengern = [\s\S]*?props\.openContractRenewalNegotiation\(/);
    expect(body).toMatch(/openRenewal: props\.openContractRenewalNegotiation/);
    expect(lies("app/foundation/spielerprofil/SpielerKurzprofilHost.tsx")).toMatch(/openRenewal: openContractRenewalNegotiation/);
  });
  it("Kader- und Teams-Ansicht rufen openContractRenewalNegotiation (kein eigener Dialog)", () => {
    for (const datei of ["app/foundation/teams-v2/FoundationTeamsNewLook.tsx", "app/foundation/teams-v2/FoundationTeamsDetailPanel.tsx"]) {
      expect(lies(datei)).toMatch(/void openContractRenewalNegotiation\(\{/);
    }
  });
  it("der Transfermarkt (Reiter Verträge) nutzt denselben Tisch", () => {
    expect(lies("app/foundation/transfermarkt-modern/TransfermarktModern.tsx")).toMatch(/dialog\?\.art === "verl"[\s\S]*?<VerhandlungsTisch\s+modus="verl"/);
  });
  // Abschiedswoche (Chris 26.12., Skizze 5 „so einbauen“): „x C zusagen“ nimmt die angezeigte Forderung mit einem Klick an.
  // Das ist kein zweites Fenster: ohne eigenes Angebot, und „Verhandeln“ oeffnet denselben Tisch.
  const ABSCHIEDSWOCHE = "app/foundation/saison-woche/postseason/AbschiedsWoche.tsx";
  it("ausser dem Tisch (und dem Zusagen der Abschiedswoche) schreibt kein Client eine Verlaengerung an /api/contracts/renewal", () => {
    const client = [...alleDateien("app", [".tsx", ".ts"]), ...alleDateien("components", [".tsx", ".ts"]), ...alleDateien("lib/foundation", [".tsx", ".ts"])].filter(
      (datei) => !datei.startsWith(path.join("app", "api")),
    );
    const schreiber = client.filter((datei) => {
      const text = lies(datei);
      return text.includes("/api/contracts/renewal") && /action: "renew"/.test(text);
    });
    // Der Vertrag-Reiter liest nur die Forderung vor (`dryRun: true`, nie ein Bestaetigungs-Token).
    const nurLesend = "app/foundation/spielerprofil/vertrag/useVerlaengerungsForderung.ts";
    expect(lies(nurLesend)).toMatch(/action: "renew"[^}]*dryRun: true/);
    expect(lies(nurLesend)).not.toMatch(/dryRun: false|confirmToken/);
    expect(schreiber.filter((datei) => datei !== nurLesend)).toEqual([ABSCHIEDSWOCHE, "app/foundation/transfermarkt-modern/VerhandlungsTisch.tsx"]);
  });
  it("die Abschiedswoche verhandelt nicht selbst: kein eigenes Angebot, „Verhandeln“ ist derselbe Tisch", () => {
    const woche = lies(ABSCHIEDSWOCHE);
    expect(woche).toMatch(/<VerlaengerungsTischHost/);
    expect(woche).not.toMatch(/offeredSalary|contractShape/);
  });
  it("die Shell kennt keine eigene Verlaengerungs-Vorschau mehr", () => {
    const scope = lies("lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx");
    expect(scope).not.toMatch(/requestContractRenewalPreview|confirmContractRenewalNegotiation/);
  });
});

describe("kein Rohtext im Fenster", () => {
  const codes = new Set<string>();
  for (const datei of ["lib/contracts/contract-renewal-service.ts", "lib/market/contract-negotiation-preview.ts", "lib/morale/player-morale-service.ts"]) {
    const text = lies(datei);
    for (const m of text.matchAll(/(?:warnings|blockingReasons|Reasons)\.push\("([a-z_0-9]+)"\)/g)) codes.add(m[1]!);
    for (const m of text.matchAll(/\? "([a-z][a-z_0-9]+)" : null/g)) codes.add(m[1]!);
  }
  for (const m of lies("lib/contracts/verlaengerung-in-saison.ts").matchAll(/"(in_season_renewal_[a-z_0-9]+)"/g)) codes.add(m[1]!);
  it.each([...codes].sort())("%s ist uebersetzt", (code) => {
    expect(formatNegotiationSignalLabel(code)).not.toContain("noch ohne Übersetzung");
  });
  it("deutsche Saetze (Wunschprofil) gehen unveraendert durch", () => {
    expect(formatNegotiationSignalLabel("Er will lange Sicherheit — ein kurzer Vertrag kostet Vertrauen und Gehalt.")).toBe(
      "Er will lange Sicherheit — ein kurzer Vertrag kostet Vertrauen und Gehalt.",
    );
  });
  it("Phasen-Sperre wird ein Satz", () => {
    expect(formatNegotiationSignalLabel("phase_blocked:renew_contract:season_active")).toMatch(/Verlängern ist gerade nicht freigegeben/);
  });
});
