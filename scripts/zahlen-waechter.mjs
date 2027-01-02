// Zahlen-Waechter (Chris, 02.01.: dieselbe Zahl muss auf jeder Seite gleich sein). Oeffnet alle Ansichten am selben Spielstand, liest
// beschriftete Zahlen ab (Tabellen, Kacheln, Kopfzeile, Profile) und vergleicht sie ueber lib/kennzahlen/verzeichnis.json.
// Reine Rechenteile: scripts/lib/zahlen-ablesen.mjs. Nur ansehen: geklickt werden ausschliesslich Schienenpunkte, Reiter und das
// Schliessen von Briefings.
//
// IMMER gegen einen Server auf der KOPIE eines Abbilds (nie auf dem echten Store): die App speichert beim Ansehen selbst. Dann:
//   OLY_APP_SQLITE_PATH=<kopie> node scripts/zahlen-waechter.mjs [--url http://localhost:3377] [--db <kopie>] [--save <id>] [--team <id>]
//        [--out <dir>] [--nur home,teams] [--ohne-reiter] [--ohne-profile] [--warte 1500] [--budget <ms>] [--timeout <ms>] [--bilder]
//        [--verzeichnis <datei.json>] [--altlasten scripts/kennzahlen-altlasten.json] [--altlasten-schreiben]
// Exit: 0 gut, 2 App/Lauf kaputt, 3 neue Abweichungen gegen die Altlasten, 4 unvollstaendig (Zeitbudget, Ansicht nicht pruefbar,
// zu wenig abgelesen). Schluessel: kennzahl|art|seiteA>reiterA|seiteB>reiterB.
import { chromium } from "playwright";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { ausnahmeSelektor, baueAbbildung, gruppiereUndVergleiche, leseZahl, normReiter, zusatzSchluessel } from "./lib/zahlen-ablesen.mjs";

const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && i + 1 < process.argv.length && !process.argv[i + 1].startsWith("--") ? process.argv[i + 1] : def;
};
const flag = (name) => process.argv.includes(`--${name}`);

const URL_BASIS = arg("url", process.env.SW_URL || "http://localhost:3377").replace(/\/$/, "");
const OUT = path.resolve(arg("out", "outputs/zahlen-waechter"));
const NUR = arg("nur", "") ? arg("nur", "").split(",") : null;
const WARTE = Number(arg("warte", "800"));
const TIMEOUT = Number(arg("timeout", "120000"));
const BUDGET = Number(arg("budget", "0"));
const MIT_REITER = !flag("ohne-reiter");
const MIT_PROFILE = !flag("ohne-profile");
const T0 = Date.now();
const sek = (ms) => `${(ms / 1000).toFixed(0)}s`;

// ---- Spielstand lesen (nur lesend): Namen, aktives Team, Profile ----------------------------------------------------------------
async function leseSpielstand() {
  const datei = arg("db", process.env.OLY_APP_SQLITE_PATH || "");
  if (!datei || !existsSync(datei)) throw new Error("Spielstand fehlt: --db <kopie> oder OLY_APP_SQLITE_PATH");
  // better-sqlite3 wie die App: die CI faehrt Node 20, dort gibt es node:sqlite nicht.
  const { default: Database } = await import("better-sqlite3");
  const db = new Database(datei, { readonly: true });
  const json = (v) => JSON.parse(typeof v === "string" ? v : (v[0] === 0x1f && v[1] === 0x8b ? gunzipSync(v) : Buffer.from(v)).toString("utf8"));
  const saveId = arg("save", "") || db.prepare("select save_id from active_saves order by updated_at desc limit 1").get()?.save_id;
  if (!saveId) throw new Error("Kein aktiver Spielstand in active_saves (--save angeben)");
  const alle = (tabelle) => db.prepare(`select payload_json from ${tabelle} where save_id = ?`).all(saveId).map((r) => json(r.payload_json));
  const teams = alle("teams");
  const spieler = alle("players").map((x) => x.player ?? x);
  const kader = alle("rosters");
  const disziplinen = alle("disciplines").map((d) => d.name ?? d.label).filter(Boolean);
  const stand = alle("season_states")[0] ?? {};
  db.close();
  // Der CI-Smoke-Stand hat kein menschliches Team: dann das alphabetisch erste (die App folgt dem team=-Parameter).
  const team = arg("team", "") || teams.find((t) => t.humanControlled)?.teamId || teams.map((t) => t.teamId).sort()[0];
  const aktiv = teams.find((t) => t.teamId === team);
  if (!aktiv) throw new Error(`Team ${team} nicht im Spielstand`);
  const saisonNummer = Number(/\d+/.exec(stand.seasonId ?? "")?.[0] ?? NaN);

  // Profile: 3 eigene (zuletzt verletzt, hoechste Erschoepfung, ein weiterer) und 1 fremder; dazu 1 fremdes Team derselben Liga.
  const nachId = new Map(spieler.map((p) => [p.id, p]));
  const eigene = kader.filter((r) => r.teamId === team).map((r) => nachId.get(r.playerId)).filter(Boolean);
  const verletzt = [...(stand.injuryEvents ?? [])].reverse().find((e) => e.teamId === team && e.result !== "healthy");
  const wahl = [nachId.get(verletzt?.playerId), [...eigene].sort((a, b) => (b.fatigue ?? 0) - (a.fatigue ?? 0))[0], ...eigene];
  const profile = [...new Set(wahl.filter(Boolean))].slice(0, 3);
  const liga = stand.leagueByTeamId?.[team];
  const fremdTeam = teams.filter((t) => t.teamId !== team && (!liga || stand.leagueByTeamId?.[t.teamId] === liga)).sort((a, b) => a.teamId.localeCompare(b.teamId))[0];
  const fremdSpieler = kader.filter((r) => r.teamId === fremdTeam?.teamId).map((r) => nachId.get(r.playerId)).filter(Boolean)
    .sort((a, b) => (b.marketValue ?? 0) - (a.marketValue ?? 0))[0];
  return {
    saveId, team, teamName: aktiv.name, saisonNummer: Number.isFinite(saisonNummer) ? saisonNummer : null, disziplinen,
    // Ein Spieler, der wie eine Disziplin oder Klasse heisst ("Takeshi"), wird nicht als Name gewertet: sonst gehoert ihm jede Disziplin-Kachel.
    spielerNamen: [...new Set(spieler.map((p) => p.name).filter(Boolean))].filter((n) => !new Set([...disziplinen, ...spieler.flatMap((p) => [p.className, p.race])].map((x) => String(x).toLowerCase())).has(n.toLowerCase())),
    teamNamen: teams.flatMap((t) => [[t.name, t.name], [t.shortCode, t.name]]).filter(([k]) => k),
    profile: [...profile, fremdSpieler].filter(Boolean).map((p) => ({ id: p.id, name: p.name })),
    fremdTeam: fremdTeam ? { id: fremdTeam.teamId, name: fremdTeam.name } : null,
    verletzt: nachId.get(verletzt?.playerId)?.name ?? null,
  };
}

// ---- Ansichten (gleiche Herleitung wie scripts/seiten-waechter.mjs) --------------------------------------------------------------
function ansichtenListe(stand) {
  const src = readFileSync(path.join(W, "lib/foundation/foundation-nav-config.ts"), "utf8");
  const typ = /type FoundationNavGroup = \{\s*id:\s*([^;]+);/.exec(src);
  const gruppenIds = new Set(typ ? [...typ[1].matchAll(/"(\w+)"/g)].map((m) => m[1]) : []);
  const entwickler = new Set([...(/NUR_ENTWICKLER_ANSICHTEN[^=]*=\s*new Set\(\[([^\]]*)\]\)/.exec(src)?.[1] ?? "").matchAll(/"(\w+)"/g)].map((m) => m[1]));
  const ohneKredite = /CREDITS_TAB_ENABLED\s*=\s*false/.test(src);
  const schiene = [...src.matchAll(/\{\s*id:\s*"(\w+)",\s*label:\s*"([^"]+)"/g)].map((m) => m[1])
    .filter((id) => !gruppenIds.has(id) && !entwickler.has(id) && !(id === "credits" && ohneKredite));
  if (!schiene.length) throw new Error("Keine Ansichten in der Navigation gefunden");
  const ansichten = schiene.map((id) => ({ id, schiene: true }));
  for (const id of ["historyV2", "allTimeTable", "recordsLegends", "saisonFeier", "nachDemSpieltag"]) ansichten.push({ id });
  if (MIT_PROFILE) {
    for (const p of stand.profile) ansichten.push({ id: "playerProfile", profil: p.name, params: { playerId: p.id }, kontext: { ebene: "spieler", wer: p.name } });
    if (stand.fremdTeam) ansichten.push({ id: "teamProfile", profil: stand.fremdTeam.name, params: { team: stand.fremdTeam.id }, kontext: { ebene: "team", wer: stand.fremdTeam.name } });
  }
  return NUR ? ansichten.filter((a) => NUR.includes(a.id)) : ansichten;
}

// ---- Ablesen im Browser: liefert Rohablesungen (Text), gelesen und verglichen wird in Node ---------------------------------------
function ableseImBrowser({ spielerNamen, teamNamen, kontext, aktivesTeam, ausnahmen }) {
  const spieler = new Set(spielerNamen);
  const teams = new Map(teamNamen);
  const sauber = (t) => (t || "").replace(/[   ]/g, " ").replace(/[ \t]+/g, " ").trim();
  const sichtbar = (e) => {
    const st = getComputedStyle(e);
    if (st.display === "none" || st.visibility === "hidden") return false;
    const b = e.getBoundingClientRect();
    return b.width > 1 && b.height > 1;
  };
  const AUSSEN = "[class*=skip], a[href^='#'], nav, .foundation-sidebar, select, option, script, style, svg, [aria-hidden=true]";
  // Zahl-Vorfilter (das genaue Lesen macht leseZahl in Node)
  const ZAHL = /^(#\s?)?[+\-−–]?\s?\d[\d.]*(,\d+)?\.?\s?((Mrd|Mio|Tsd)\.?|[kM](?![a-z]))?\s?(%|C|€|PP|Pp|MVS|Pkt\.?|Punkte|P|J|Jahre?)?\.?$/;
  const SPANNE = /^[+\-−]?\d[\d.,]*\s?(Mio\.?|k|M)?\s?(bis|–|—|…| - )\s?[+\-−]?\d[\d.,]*\s?(Mio\.?|k|M)?\s?(%|C|J|Jahre?)?$/;
  const istZahl = (t) => t.length <= 30 && (ZAHL.test(t) || SPANNE.test(t));

  function namenIn(el) {
    const s = new Set();
    const t = new Set();
    const teile = (el.innerText || "").split(/[\n\t]| · | \| /);
    el.querySelectorAll("img[alt], [title]").forEach((x) => teile.push(x.getAttribute("alt") || x.getAttribute("title") || ""));
    for (const roh of teile) {
      const z = sauber(roh);
      if (!z) continue;
      const kurz = z.replace(/\s*\(.*\)$/, "");
      if (spieler.has(z)) s.add(z);
      else if (spieler.has(kurz)) s.add(kurz);
      if (teams.has(z)) t.add(teams.get(z));
      else if (teams.has(kurz)) t.add(teams.get(kurz));
    }
    return { s: [...s], t: [...t] };
  }

  const ueberschrift = (el) => {
    const al = el.getAttribute?.("aria-label") || el.querySelector?.("caption")?.innerText;
    const aus = al ? [al] : [];
    for (let x = el, n = 0; x && x !== document.body && n < 6; x = x.parentElement, n++) {
      let v = x.previousElementSibling;
      for (let m = 0; v && m < 4; v = v.previousElementSibling, m++) {
        const h = v.matches("h1,h2,h3,h4,h5,caption,[class*=titel],[class*=title],[class*=kicker],[class*=eyebrow]") ? v : v.querySelector("h1,h2,h3,h4,h5,[class*=titel],[class*=title]");
        if (h && sichtbar(h)) { aus.push(sauber(h.innerText).slice(0, 80)); return aus.join(" · "); }
      }
      const eigen = x.getAttribute("aria-label");
      if (eigen) aus.push(eigen.slice(0, 60));
    }
    return aus.join(" · ");
  };

  const aus = [];
  const erledigt = new Set();
  const ausgenommen = (el) => !!ausnahmen && !!el.closest(ausnahmen);
  const melde = (el, o) => {
    if (ausgenommen(el)) return;
    el.setAttribute("data-zw", String(aus.length));
    aus.push(o);
  };

  // 1. Tabellen und Raster --------------------------------------------------------------------------------------------------------
  const raster = [];
  for (const t of document.querySelectorAll("table")) {
    if (!sichtbar(t)) continue;
    const zeilen = [...t.rows];
    let kopf = zeilen.filter((r) => r.parentElement.tagName === "THEAD");
    if (!kopf.length && zeilen[0] && [...zeilen[0].cells].every((c) => c.tagName === "TH")) kopf = [zeilen[0]];
    if (!kopf.length) continue;
    raster.push({ el: t, kopf: [...kopf[kopf.length - 1].cells], zeilen: zeilen.filter((r) => !kopf.includes(r) && r.parentElement.tagName !== "TFOOT").map((r) => [r, [...r.cells]]) });
  }
  for (const t of document.querySelectorAll("[role=table], [role=grid]")) {
    if (t.tagName === "TABLE" || !sichtbar(t)) continue;
    const rows = [...t.querySelectorAll("[role=row]")];
    const kopfRow = rows.find((r) => r.querySelector("[role=columnheader]"));
    if (!kopfRow) continue;
    raster.push({ el: t, kopf: [...kopfRow.children], zeilen: rows.filter((r) => r !== kopfRow).map((r) => [r, [...r.children]]) });
  }
  // Selbstgebaute Raster: Kopfzeile (class …head/kopf…) mit gleich gebauten Geschwisterzeilen
  for (const k of document.querySelectorAll("div[class*=head], div[class*=kopf], li[class*=head], li[class*=kopf]")) {
    if (k.closest("table, [role=table], [role=grid], nav, header") || k.children.length < 3 || !sichtbar(k)) continue;
    const geschwister = [...k.parentElement.children].filter((x) => x !== k && x.children.length === k.children.length && sichtbar(x));
    if (geschwister.length < 2) continue;
    if ([...k.children].some((c) => istZahl(sauber(c.innerText)))) continue;
    raster.push({ el: k.parentElement, kopf: [...k.children], zeilen: geschwister.map((r) => [r, [...r.children]]) });
  }

  raster.forEach((r, nr) => {
    const spalten = [];
    for (const c of r.kopf) {
      const text = sauber(c.innerText).replace(/\n/g, " ") || sauber(c.getAttribute("title") || c.getAttribute("aria-label") || c.querySelector("[title]")?.getAttribute("title") || c.querySelector("img[alt]")?.alt || "");
      for (let i = 0; i < (c.colSpan || 1); i++) spalten.push({ text, title: c.getAttribute("title") || "" });
    }
    const titel = ueberschrift(r.el);
    erledigt.add(r.el);
    for (const [zeile, zellen] of r.zeilen) {
      if (!sichtbar(zeile)) continue;
      const namen = namenIn(zeile);
      let ebene, wer;
      let verlauf = "";
      if (namen.s.length === 1) { ebene = "spieler"; wer = namen.s[0]; }
      // Im Spielerprofil ist eine Zeile mit Vereinsnamen eine Laufbahn-Zeile DIESES Spielers, keine Vereinszahl.
      else if (namen.s.length === 0 && kontext.ebene === "spieler") { if (!namen.t.length) continue; ebene = "spieler"; wer = kontext.wer; verlauf = " Verlauf"; }
      else if (namen.s.length === 0 && namen.t.length === 1) { ebene = "team"; wer = namen.t[0]; }
      // Tabellen im Profil ohne Namen (Attribut/Disziplin je Zeile) sind keine Spalten-Kennzahlen: nicht raten.
      else continue;
      let i = 0;
      for (const c of zellen) {
        const spalte = spalten[i];
        i += c.colSpan || 1;
        if (!spalte || !spalte.text) continue;
        const erste = sauber((c.innerText || "").split("\n").map(sauber).find(Boolean) || "");
        if (!istZahl(erste)) continue;
        melde(c, { ebene, wer, beschriftung: spalte.text, text: erste, quelle: `tabelle${nr}`, titel: `${titel}${verlauf}` });
      }
    }
  });

  // 2. Kacheln und Kopfzeile ------------------------------------------------------------------------------------------------------
  const inRaster = (e) => raster.some((r) => r.el.contains(e));
  const kandidaten = [];
  for (const e of document.body.querySelectorAll("*")) {
    if (e.closest(AUSSEN) || e.closest("table")) continue;
    const t = sauber(e.textContent);
    if (!t || t.length > 40) continue;
    const v = sauber(e.innerText).replace(/\n/g, " ");
    if (!istZahl(v)) continue;
    if (e.parentElement && istZahl(sauber(e.parentElement.innerText).replace(/\n/g, " "))) continue; // aeusserste Zahlhuelle
    if (!sichtbar(e) || inRaster(e)) continue;
    if (e.getBoundingClientRect().height > 80) continue; // Diagrammfeld mit Achsenzahl, keine Wert-Anzeige
    kandidaten.push([e, v]);
  }
  const istLabel = (t) => t && t.length >= 2 && t.length <= 40 && /\p{L}{2}/u.test(t) && !istZahl(t);
  const vergeben = new Set();
  for (const [e, v] of kandidaten) {
    const eltern = e.parentElement;
    if (!eltern || vergeben.has(eltern) || eltern.children.length > 6) continue;
    const kinder = [...eltern.children].filter((k) => k !== e && sichtbar(k));
    const davor = kinder.filter((k) => k.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING).reverse();
    const danach = kinder.filter((k) => !davor.includes(k));
    // Nachbarn mit eigener Zahl sind eine eigene Kachel, Ueberschriften benennen einen Abschnitt und nicht die Zahl daneben.
    let label = [...davor, ...danach].filter((k) => !k.matches("h1,h2,h3,h4,h5") && !/\d/.test(k.innerText || "")).map((k) => sauber(k.innerText).split("\n")[0]).find(istLabel);
    if (!label) {
      const eigen = sauber([...eltern.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join(" "));
      if (istLabel(eigen)) label = eigen;
    }
    if (!label) continue;
    vergeben.add(eltern); // je Kachel nur die erste (Haupt-)Zahl; Deltas daneben zaehlen nicht
    let ebene = kontext.ebene, wer = kontext.wer;
    // Nur die globale Leiste ganz oben gehoert dem aktiven Team; Seitenkoepfe darunter gehoeren zur Seite.
    const imKopf = !!e.closest("[data-testid=foundation-kopf-kennzahlen]");
    if (imKopf) { ebene = "team"; wer = aktivesTeam; }
    if (!imKopf) {
      for (let x = eltern, n = 0; x && x !== document.body && n < 5; x = x.parentElement, n++) {
        const namen = namenIn(x);
        if (namen.s.length === 1) { ebene = "spieler"; wer = namen.s[0]; break; }
        if (namen.s.length > 1) break; // Liste mehrerer Spieler: die Zahl gehoert zur Seite
        if (namen.t.length === 1) { ebene = "team"; wer = namen.t[0]; break; }
        if (namen.t.length > 1) break;
      }
    }
    melde(e, { ebene, wer, beschriftung: label, text: v, quelle: imKopf ? "kopfzeile" : "kachel", titel: imKopf ? "" : ueberschrift(eltern) });
  }

  // Gewaehlte Filter/Reiter der Seite (Saison, Liga, Disziplin)
  const gewaehlt = [];
  for (const s of document.querySelectorAll("select")) if (sichtbar(s)) gewaehlt.push(s.selectedOptions[0]?.textContent?.trim() || "");
  for (const s of document.querySelectorAll('[aria-selected="true"], [aria-pressed="true"]')) if (sichtbar(s) && !s.closest("nav, .foundation-sidebar")) gewaehlt.push(sauber(s.textContent).slice(0, 30));
  return { funde: aus, gewaehlt: gewaehlt.filter(Boolean), canvas: [...document.querySelectorAll("canvas")].filter(sichtbar).length, titelAttribute: [...document.querySelectorAll("[title]")].filter((x) => /\d/.test(x.getAttribute("title") || "")).length };
}

// ---- Navigation -------------------------------------------------------------------------------------------------------------------
async function schliesseBriefing(page, warteMs = 0) {
  // Ist der Stand an den PC verliehen (Kopie vom Server), liegt ein Schleier ueber allem: "Nur ansehen" aendert nichts am Stand.
  // Tour-Sprechblase nur schliessen (pausiert sie), nie "ueberspringen": das wuerde in den Spielstand schreiben.
  const tour = page.getByRole("button", { name: "Tour schließen" });
  if (await tour.first().isVisible().catch(() => false)) await tour.first().click({ timeout: 3000 }).catch(() => {});
  const nurAnsehen = page.getByRole("button", { name: "Nur ansehen" });
  if (await nurAnsehen.isVisible().catch(() => false)) await nurAnsehen.click({ timeout: 5000 }).catch(() => {});
  const backdrop = page.getByTestId("season-briefing-backdrop");
  if (warteMs) await backdrop.waitFor({ state: "visible", timeout: warteMs }).catch(() => {});
  for (let i = 0; i < 6; i++) {
    if (!(await backdrop.isVisible().catch(() => false))) return;
    const knopf = page.getByRole("button", { name: /^(Erledigt|Später)$/ }).first();
    if (await knopf.isVisible().catch(() => false)) await knopf.click({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(500);
  }
}

// Steht die Ansicht? Kein Ladetext mehr und der sichtbare Text zweimal hintereinander gleich lang.
async function warteAufRuhe(page) {
  await page.waitForFunction(() => !/(wird geladen|lädt\s?(\.\.\.|…)|lädt…|laedt|wird vorbereitet|loading\.\.\.)/i.test(document.body.innerText), null, { timeout: TIMEOUT }).catch(() => {});
  let vorher = -1;
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(WARTE);
    const jetzt = await page.evaluate(() => document.body.innerText.length).catch(() => 0);
    if (jetzt === vorher) return;
    vorher = jetzt;
  }
}

const holeReiter = (page) => page.evaluate(() => {
  const sicht = (e) => { const b = e.getBoundingClientRect(); const st = getComputedStyle(e); return b.width > 4 && b.height > 4 && st.visibility !== "hidden" && st.display !== "none"; };
  const gesehen = new Set();
  const aus = [];
  document.querySelectorAll("[data-zw-reiter]").forEach((e) => e.removeAttribute("data-zw-reiter"));
  [...document.querySelectorAll('[role="tab"], [data-testid*="reiter"], [data-testid*="-tab-"], [data-testid$="-tab"]')]
    .filter((e) => sicht(e) && !e.disabled && e.getAttribute("aria-disabled") !== "true" && !e.closest(".foundation-sidebar, nav.foundation-sidebar, [role=tabpanel]:not(:has([role=tab]))"))
    .forEach((e, i) => {
      const id = e.getAttribute("data-testid") || "";
      const text = (e.textContent || "").trim().replace(/\s+/g, " ").slice(0, 30);
      // Stabiler Name fuer den Altlast-Schluessel: die testid ohne Ziffern, sonst der groesste reine Wort-Text im Reiter (der Titel;
      // Zaehler, Kassenstand und Spielername stehen kleiner daneben oder enthalten Ziffern).
      let titel = "", groesse = 0;
      const tw = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
      for (let n = tw.nextNode(); n; n = tw.nextNode()) {
        const w = (n.nodeValue || "").trim();
        if (/\d/.test(w) || (w.match(/\p{L}/gu) || []).length < 3) continue;
        const g = parseFloat(getComputedStyle(n.parentElement).fontSize) || 0;
        if (g > groesse) { groesse = g; titel = w; }
      }
      const stabil = id && !/\d/.test(id) ? id : titel || text;
      const k = id || text;
      if (!k || gesehen.has(k)) return;
      gesehen.add(k);
      e.setAttribute("data-zw-reiter", String(i));
      aus.push({ nr: i, name: k, text, stabil, aktiv: e.getAttribute("aria-selected") === "true" || /is-active|aktiv|active/.test(String(e.className || "")) });
    });
  return aus;
});

// ---- Lauf -------------------------------------------------------------------------------------------------------------------------
const TEST_ABBILDUNG = [
  ["marktwert", "spieler", ["Marktwert", "MW"]],
  ["teamwert", "team", ["Teamwert", "Marktwert", "MW", "Kaderwert"]],
  ["gehalt", "spieler", ["Gehalt"]],
  ["alter", "spieler", ["Alter"]],
  ["kasse", "team", ["Kasse", "Cash", "Kontostand"]],
  ["kadergroesse", "team", ["Kader", "Kadergröße"]],
].map(([id, ebene, beschriftungen]) => ({ id, ebene, beschriftungen }));

function ladeVerzeichnis() {
  const datei = path.resolve(arg("verzeichnis", path.join(W, "lib/kennzahlen/verzeichnis.json")));
  if (existsSync(datei)) return { quelle: path.relative(W, datei), kennzahlen: JSON.parse(readFileSync(datei, "utf8")).kennzahlen };
  console.warn(`WARNUNG: ${datei} fehlt, es gilt nur die kleine Testabbildung (${TEST_ABBILDUNG.length} Kennzahlen).`);
  return { quelle: "Testabbildung im Waechter", kennzahlen: TEST_ABBILDUNG };
}

const ablesungen = [];
const seiten = [];
const uebersprungen = []; // einzelne Reiter, die sich nicht anklicken liessen (Warnung)
const kaputt = []; // ganze Ansicht nicht pruefbar (Rot)
const budgetAbbruch = []; // Zeitbudget aufgebraucht (Rot: ein halber Lauf darf nie gruen sein)
const schreibanfragen = new Set();

async function liesSeite(page, stand, ansicht, reiter) {
  await warteAufRuhe(page);
  const kontext = ansicht.kontext ?? { ebene: "team", wer: stand.teamName };
  const r = await page.evaluate(ableseImBrowser, { spielerNamen: stand.spielerNamen, teamNamen: stand.teamNamen, kontext, aktivesTeam: stand.teamName, ausnahmen: ausnahmeSelektor(ansicht.id) });
  const name = `${ansicht.id}${ansicht.profil ? `:${ansicht.profil}` : ""}`;
  let anzahl = 0;
  for (const f of r.funde) {
    const z = leseZahl(f.text);
    if (!z) continue;
    const zusatzKey = zusatzSchluessel([f.titel, f.beschriftung, f.quelle === "kopfzeile" ? "" : [...r.gewaehlt, reiter].join(" · ")], stand);
    ablesungen.push({
      // Die Leiste ganz oben steht auf jeder Seite: sie zaehlt als EINE Stelle.
      seite: f.quelle === "kopfzeile" ? "kopfzeile" : ansicht.id, profil: ansicht.profil ?? null, reiter: f.quelle === "kopfzeile" ? "" : reiter ?? "", ebene: f.ebene, wer: f.wer, beschriftung: f.beschriftung, text: f.text,
      ...z, quelle: f.quelle, zusatz: [f.titel, ...r.gewaehlt].filter(Boolean).join(" · ").slice(0, 160), zusatzKey,
    });
    anzahl++;
  }
  let bild = null;
  if (flag("bilder")) {
    bild = `${name}${reiter ? `-${reiter}` : ""}`.replace(/[^a-zA-Z0-9_-]+/g, "_") + ".png";
    await page.screenshot({ path: path.join(OUT, "bilder", bild) }).catch(() => { bild = null; });
  }
  seiten.push({ seite: name, reiter: reiter ?? "", ablesungen: anzahl, canvas: r.canvas, titelMitZahl: r.titelAttribute, url: page.url().replace(URL_BASIS, ""), bild });
  console.log(`  ${name}${reiter ? `#${reiter}` : ""}: ${anzahl} Ablesungen${r.canvas ? `, ${r.canvas} Canvas` : ""}`);
}

async function main() {
  // Haengt ein Schritt ohne eigenes Zeitlimit (Auswerten im Browser), beendet diese Wache den Lauf rot.
  if (BUDGET) setTimeout(() => { console.error(`ZAHLEN-WAECHTER ROT: haengt, harte Grenze nach ${sek(BUDGET * 1.25)}`); process.exit(4); }, BUDGET * 1.25).unref();
  mkdirSync(path.join(OUT, "bilder"), { recursive: true });
  const stand = await leseSpielstand();
  const ansichten = ansichtenListe(stand);
  console.log(`Spielstand ${stand.saveId}, Team ${stand.teamName}, ${ansichten.length} Ansichten; verletzt: ${stand.verletzt ?? "-"}`);
  const health = await fetch(`${URL_BASIS}/api/health`).catch(() => null);
  if (!health?.ok) throw new Error(`App unter ${URL_BASIS} nicht erreichbar`);
  const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
  const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, colorScheme: "dark" });
    // Die App schickt beim Ansehen selbst Vorschau-POSTs und speichert Ansichtszustand. Abweisen verfaelscht die Seiten
    // ("Auto-Save fehlgeschlagen"), darum nur mitschreiben; der Waechter laeuft immer auf einer Wegwerf-Kopie.
    ctx.on("request", (q) => {
      if (q.method() !== "GET" && q.method() !== "HEAD") schreibanfragen.add(`${q.method()} ${new URL(q.url()).pathname}`);
    });
    let page = await ctx.newPage();
    page.setDefaultTimeout(TIMEOUT);
    let geladen = false;
    for (const a of ansichten) {
      const name = `${a.id}${a.profil ? `:${a.profil}` : ""}`;
      if (BUDGET && Date.now() - T0 > BUDGET) { budgetAbbruch.push(name); continue; }
      console.log(`> ${name} (Gesamt ${sek(Date.now() - T0)})`);
      try {
        let geklickt = false;
        if (a.schiene && geladen) {
          await schliesseBriefing(page);
          const knopf = page.getByTestId(`foundation-nav-${a.id}`);
          // Nur sichtbare Menueknoepfe klicken: Eintraege in zugeklappten Gruppen stehen im Baum, und jeder Klickversuch
          // kostete dort 30 s Warten je Ansicht (PR #4063: Zeitbudget nach 15 von 35 Ansichten aufgebraucht).
          if (await knopf.first().isVisible().catch(() => false)) {
            await knopf.first().click({ timeout: 10000 }).catch(() => {});
            geklickt = await page.waitForSelector(`[data-testid="foundation-nav-${a.id}"][aria-current="page"]`, { timeout: 20000 }).then(() => true).catch(() => false);
          }
        }
        if (!geklickt) {
          const q = new URLSearchParams({ view: a.id, saveId: stand.saveId, team: stand.team, ...(a.params ?? {}) });
          await page.goto(`${URL_BASIS}/foundation?${q}`, { waitUntil: "domcontentloaded", timeout: TIMEOUT });
          if (/\/login/.test(page.url())) throw new Error("App verlangt Anmeldung (lokal ohne Login starten)");
          await page.getByTestId("foundation-nav-homeV2").first().waitFor({ state: "attached", timeout: TIMEOUT }).catch(() => {});
          await schliesseBriefing(page, 4000);
          geladen = true;
        }
        await page.mouse.move(1915, 540);
        await schliesseBriefing(page);
        await liesSeite(page, stand, a, "");
        if (MIT_REITER) {
          await schliesseBriefing(page);
          const reiter = await holeReiter(page);
          for (const r of reiter.filter((x) => !x.aktiv && !(a.profil && x.text.startsWith(a.profil))).slice(0, 12)) {
            if (BUDGET && Date.now() - T0 > BUDGET) { budgetAbbruch.push(`${name}#${r.text}`); continue; }
            try {
              const neu = (await holeReiter(page)).find((x) => x.name === r.name);
              if (!neu) { uebersprungen.push(`${name}#${r.text} (Reiter nach Neuaufbau weg)`); continue; }
              await schliesseBriefing(page);
              await page.locator(`[data-zw-reiter="${neu.nr}"]`).first().click({ timeout: 5000 });
              await page.mouse.move(1915, 540);
              await liesSeite(page, stand, a, normReiter(neu.stabil));
            } catch (e) {
              uebersprungen.push(`${name}#${r.text} (${String(e.message).split("\n")[0].slice(0, 80)})`);
            }
          }
        }
        if (!seiten.some((s) => s.seite === name && s.ablesungen > 0)) console.warn(`  WARNUNG: ${name} ohne eine einzige Ablesung`);
      } catch (e) {
        kaputt.push(`${name} (${String(e.message).split("\n")[0].slice(0, 120)})`);
        console.warn(`  FEHLER ${String(e.message).split("\n")[0]}`);
        await page.close().catch(() => {});
        page = await ctx.newPage();
        page.setDefaultTimeout(TIMEOUT);
        geladen = false;
      }
    }
  } finally {
    await browser.close();
  }
  berichte(stand, ansichten);
}

function berichte(stand, ansichten) {
  const verz = ladeVerzeichnis();
  const erg = gruppiereUndVergleiche(ablesungen, baueAbbildung(verz.kennzahlen));
  const jeName = [...new Set(seiten.map((s) => s.seite))];
  const leer = jeName.filter((n) => !seiten.some((s) => s.seite === n && s.ablesungen > 0));
  const laufzeit = Date.now() - T0;
  const kurz = (a) => ({ seite: a.seite, profil: a.profil, reiter: a.reiter, beschriftung: a.beschriftung, text: a.text, quelle: a.quelle, zusatz: a.zusatz });
  const schlank = (l) => l.map((f) => ({ ...f, beispiele: f.beispiele.map((b) => ({ wer: b.wer, zusatzKey: b.zusatzKey, a: kurz(b.a), b: kurz(b.b) })) }));
  const json = {
    erzeugt: new Date().toISOString(), url: URL_BASIS, saveId: stand.saveId, team: stand.team, verzeichnis: verz.quelle, laufzeitMs: laufzeit,
    zahlen: { seiten: jeName.length, ansichtenSoll: ansichten.length, reiter: seiten.length - jeName.length, ablesungen: ablesungen.length, paare: erg.paare, paareOhneDefinition: erg.verdachtPaare },
    uebersprungen, kaputt, budgetAbbruch, ohneAblesung: leer, schreibanfragenDerApp: [...schreibanfragen], seiten, abweichungen: schlank(erg.abweichungen), verdacht: schlank(erg.verdacht), ohneDefinition: erg.ohneDefinition,
  };
  writeFileSync(path.join(OUT, "zahlen-waechter.json"), JSON.stringify(json, null, 2));
  writeFileSync(path.join(OUT, "ablesungen.json"), JSON.stringify(ablesungen));
  const esc = (s) => String(s ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
  const ort = (a) => `${a.seite}${a.profil ? `:${a.profil}` : ""}${a.reiter ? `#${a.reiter}` : ""}`;
  const tabelle = (funde) => {
    const z = ["| Kennzahl | Art | Wer | Seite A | zeigt | Seite B | zeigt |", "|---|---|---|---|---|---|---|"];
    for (const f of funde) for (const b of f.beispiele.slice(0, 4)) z.push(`| ${esc(f.kennzahl)} | ${f.art} | ${esc(b.wer)}${b.zusatzKey ? ` (${b.zusatzKey})` : ""} | ${esc(ort(b.a))} „${esc(b.a.beschriftung)}“ | ${esc(b.a.text)} | ${esc(ort(b.b))} „${esc(b.b.beschriftung)}“ | ${esc(b.b.text)} |`);
    return z;
  };
  const md = ["# Zahlen-Wächter", "",
    `Lauf ${json.erzeugt}, Spielstand ${stand.saveId}, Team ${stand.teamName}, Verzeichnis: ${verz.quelle}.`, "",
    `${json.zahlen.seiten} Seiten (+${json.zahlen.reiter} Reiter), ${ablesungen.length} Ablesungen, ${erg.paare} verglichene Paare, Laufzeit ${sek(laufzeit)}.`, "",
    `## Nicht geprüft (${uebersprungen.length + kaputt.length + budgetAbbruch.length + leer.length})`, "", ...kaputt.map((u) => `- Ansicht nicht prüfbar: ${u}`), ...budgetAbbruch.map((u) => `- Zeitbudget aufgebraucht: ${u}`), ...uebersprungen.map((u) => `- übersprungen: ${u}`), ...leer.map((u) => `- ohne eine einzige Ablesung: ${u}`), "",
    `Nicht-GET-Anfragen, die die App beim Ansehen selbst schickt: ${[...schreibanfragen].join(", ") || "keine"}.`, "",
    `## Abweichungen (${erg.abweichungen.length})`, "", ...tabelle(erg.abweichungen), "",
    `## Ohne Definition, gleiche Beschriftung und trotzdem verschieden (${erg.verdacht.length}, zählt nicht)`, "", ...tabelle(erg.verdacht), "",
    `## Beschriftungen ohne Definition (${erg.ohneDefinition.length})`, "", "| Beschriftung | Ebene | Ablesungen | Seiten |", "|---|---|---|---|",
    ...erg.ohneDefinition.map((o) => `| ${esc(o.beschriftung)} | ${o.ebene} | ${o.anzahl} | ${o.seiten.join(", ")} |`),
  ];
  writeFileSync(path.join(OUT, "zahlen-waechter.md"), md.join("\n") + "\n");
  console.log(`\n${jeName.length} Seiten, ${ablesungen.length} Ablesungen, ${erg.paare} Paare, ${erg.abweichungen.length} Abweichungen, ${erg.verdacht.length} Verdachtsfälle, ${sek(laufzeit)}. Bericht: ${path.join(OUT, "zahlen-waechter.md")}`);
  for (const u of uebersprungen) console.warn(`::warning::Zahlen-Waechter UEBERSPRUNGEN: ${u}`);
  for (const u of kaputt) console.error(`ANSICHT NICHT PRUEFBAR: ${u}`);
  if (budgetAbbruch.length) console.error(`ZEITBUDGET ${sek(BUDGET)} AUFGEBRAUCHT, nicht geprueft: ${budgetAbbruch.join(", ")}`);
  for (const u of leer) console.warn(`NULL ABLESUNGEN: ${u}`);
  pruefeAltlasten(erg, jeName.length, ansichten.length);
}

// CI-Tor: Schluessel kennzahl|art|seiteA>reiterA|seiteB>reiterB (ohne Namen). Nur der Abschnitt "abweichungen" gehoert diesem Waechter.
function pruefeAltlasten(erg, geprueft, soll) {
  // Halber Lauf = rot, auch ohne Altlastenliste und auch beim Neuschreiben (nichts schreiben).
  if (budgetAbbruch.length || kaputt.length) {
    console.error(`\nZAHLEN-WAECHTER ROT: Lauf unvollstaendig (${budgetAbbruch.length} im Zeitbudget abgebrochen, ${kaputt.length} Ansichten nicht pruefbar).`);
    process.exitCode = 4;
    return;
  }
  const datei = arg("altlasten", "");
  if (!datei) return;
  const pfad = path.resolve(datei);
  let inhalt = {};
  if (existsSync(pfad)) inhalt = JSON.parse(readFileSync(pfad, "utf8"));
  const schluessel = erg.abweichungen.map((a) => a.schluessel).sort();
  const zuWenig = !ablesungen.length || !erg.paare || geprueft * 10 < soll * 8;
  if (zuWenig) {
    console.error(`\nZAHLEN-WAECHTER ROT: zu wenig geprueft (${geprueft} von ${soll} Ansichten, ${ablesungen.length} Ablesungen, ${erg.paare} Paare).`);
    process.exitCode = 4;
    return;
  }
  if (flag("altlasten-schreiben")) {
    writeFileSync(pfad, JSON.stringify({ ...inhalt, abweichungen: schluessel }, null, 2) + "\n");
    console.log(`${schluessel.length} Abweichungen in ${datei} geschrieben.`);
    return;
  }
  const bekannt = new Set(inhalt.abweichungen ?? []);
  const neu = schluessel.filter((k) => !bekannt.has(k));
  const behoben = [...bekannt].filter((k) => !schluessel.includes(k));
  if (behoben.length && MIT_REITER && MIT_PROFILE && !NUR) console.log(`${behoben.length} Altlasten an DIESEM Spielstand nicht gefunden (aus ${datei} nur streichen, was behoben ist; der CI-Smoke-Stand zeigt viele Stellen gar nicht):\n  ${behoben.join("\n  ")}`);
  if (neu.length) {
    console.error(`\nZAHLEN-WAECHTER ROT: ${neu.length} neue Abweichungen, nicht in ${datei}:\n  ${neu.join("\n  ")}`);
    process.exitCode = 3;
  } else console.log(`Zahlen-Waechter gruen: keine neuen Abweichungen (${schluessel.length} bekannte).`);
}

main().catch((e) => {
  console.error("Zahlen-Waechter abgebrochen:", e.message);
  process.exit(2);
});
