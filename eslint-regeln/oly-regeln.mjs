/**
 * Lokale ESLint-Regeln für maschinell prüfbare Projektregeln aus der CLAUDE.md.
 * Doku: docs/regeln/lint-regeln.md. Altlasten: eslint-altlasten.mjs (darf nur schrumpfen).
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const hier = dirname(fileURLToPath(import.meta.url));

/** Variablen in lib/resolve, die Infrastruktur bzw. Messung sind, keine Spielregel. */
const KEINE_SPIELREGEL = new Set([
  "OLY_ARENA_TIER_PARALLEL",
  "OLY_ARENA_TIER_PARALLEL_MIN_FREE_MB",
  "OLY_ARENA_NODE_TIER_PARALLEL",
  "OLY_ARENA_NODE_TIER_PARALLEL_MIN_FREE_MB",
  "OLY_MESS_KADER_AUFFUELLEN",
  "OLY_MESS_KADER_PLUS",
]);

/** Spielregel-Schalter, die (noch) nicht in lib/resolve/** gelesen werden, laut CLAUDE.md aber Stempel-Regeln sind. */
const WEITERE_SPIELREGELN = [
  "OLY_ARENA",
  "OLY_MEDAILLEN",
  "OLY_MARKETING",
  "OLY_FORM_MORAL",
  "OLY_FORM_MORAL_DOSIS",
  "OLY_FORMKARTEN_FARBREGEL",
  "OLY_MUTATOR_ALS_FORM",
];

export function spielregelVariablen() {
  const dir = join(hier, "..", "lib", "resolve");
  const namen = new Set(WEITERE_SPIELREGELN);
  for (const f of readdirSync(dir)) {
    if (!/\.(ts|tsx|mjs|js)$/.test(f)) continue;
    const text = readFileSync(join(dir, f), "utf8");
    for (const m of text.matchAll(/\bOLY_[A-Z0-9_]+/g)) namen.add(m[0]);
  }
  for (const n of KEINE_SPIELREGEL) namen.delete(n);
  return namen;
}

const SPIELREGELN = spielregelVariablen();

const istProcessEnv = (n) =>
  n &&
  n.type === "MemberExpression" &&
  n.object?.type === "Identifier" &&
  n.object.name === "process" &&
  ((!n.computed && n.property.name === "env") || (n.computed && n.property.value === "env"));

function envName(node) {
  if (!istProcessEnv(node.object)) return null;
  if (!node.computed && node.property.type === "Identifier") return node.property.name;
  if (node.computed && node.property.type === "Literal") return String(node.property.value);
  return null;
}

const regel = (meldung, erzeuge) => ({
  meta: { type: "problem", schema: [], messages: { m: meldung } },
  create: erzeuge,
});

const istStr = (n, wert) => n?.type === "Literal" && n.value === wert;

export default {
  meta: { name: "oly" },
  rules: {
    "spielregel-env": regel(
      "Spielregel „{{name}}“ nicht aus process.env lesen: Spielregeln stehen im Spielstand-Stempel, jeder Rechenweg fragt die …Fuer(gameState)-Funktion aus lib/resolve/ (CLAUDE.md, Regel-Stempel-Muster). Doku: docs/regeln/lint-regeln.md",
      (ctx) => ({
        MemberExpression(node) {
          const name = envName(node);
          if (name && SPIELREGELN.has(name)) ctx.report({ node, messageId: "m", data: { name } });
        },
      }),
    ),
    "kein-teams-null": regel(
      "Kein teams[0]: Es spielen bis zu drei Menschen, das aktive Team kommt aus activeManagerTeamId, der Besitz aus ownerId (CLAUDE.md, Mehrspieler ist Pflicht). Doku: docs/regeln/lint-regeln.md",
      (ctx) => ({
        MemberExpression(node) {
          if (
            node.computed &&
            node.property.type === "Literal" &&
            node.property.value === 0 &&
            ((node.object.type === "Identifier" && node.object.name === "teams") ||
              (node.object.type === "MemberExpression" && !node.object.computed && node.object.property.name === "teams"))
          )
            ctx.report({ node, messageId: "m" });
        },
      }),
    ),
    "kein-user-local": regel(
      "Kein hartes „user_local“: Besitz kommt aus ownerId bzw. DEFAULT_ACTIVE_OWNER_ID (lib/foundation/team-control-settings.ts), Mehrspieler ist Pflicht (CLAUDE.md). Doku: docs/regeln/lint-regeln.md",
      (ctx) => ({
        Literal(node) {
          if (node.value === "user_local") ctx.report({ node, messageId: "m" });
        },
        TemplateElement(node) {
          if (node.value.cooked === "user_local") ctx.report({ node, messageId: "m" });
        },
      }),
    ),
    "kein-online-4v4-vergleich": regel(
      "Kein Vergleich mit „online_4v4“: isOnlineSaveMode() aus lib/persistence/foundation-save-mode.ts nutzen (CLAUDE.md, Mehrspieler ist Pflicht). Doku: docs/regeln/lint-regeln.md",
      (ctx) => ({
        BinaryExpression(node) {
          if (!["===", "==", "!==", "!="].includes(node.operator)) return;
          if (istStr(node.left, "online_4v4") || istStr(node.right, "online_4v4")) ctx.report({ node, messageId: "m" });
        },
      }),
    ),
    "kein-browser-dialog": regel(
      "Kein Browser-Dialog ({{name}}): Rückfragen laufen im neuen Stil über die App-eigenen Dialoge, nicht über window.confirm/alert/prompt (CLAUDE.md, Neuer Stil überall). Doku: docs/regeln/lint-regeln.md",
      (ctx) => {
        const dialoge = new Set(["confirm", "alert", "prompt"]);
        return {
          CallExpression(node) {
            const c = node.callee;
            if (c.type === "Identifier" && dialoge.has(c.name)) {
              const v = ctx.sourceCode.getScope(node).references.find((r) => r.identifier === c)?.resolved;
              if (!v || v.defs.length === 0) ctx.report({ node, messageId: "m", data: { name: `${c.name}()` } });
            } else if (
              c.type === "MemberExpression" &&
              !c.computed &&
              c.object.type === "Identifier" &&
              (c.object.name === "window" || c.object.name === "globalThis") &&
              dialoge.has(c.property.name)
            )
              ctx.report({ node, messageId: "m", data: { name: `window.${c.property.name}()` } });
          },
        };
      },
    ),
    determinismus: regel(
      "{{was}} in lib/resolve/** macht die Wertung nicht reproduzierbar: Zeit und Zufall von außen (Saat, übergebener Zeitpunkt) hereinreichen (CLAUDE.md, Wertungs-Fingerabdruck). Doku: docs/regeln/lint-regeln.md",
      (ctx) => ({
        NewExpression(node) {
          if (node.callee.type === "Identifier" && node.callee.name === "Date" && node.arguments.length === 0)
            ctx.report({ node, messageId: "m", data: { was: "new Date()" } });
        },
        CallExpression(node) {
          const c = node.callee;
          if (c.type === "MemberExpression" && c.object.name === "Math" && c.property.name === "random")
            ctx.report({ node, messageId: "m", data: { was: "Math.random()" } });
        },
      }),
    ),
  },
};
