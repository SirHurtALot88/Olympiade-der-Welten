// @ts-check
/**
 * Einstieg des Kindprozesses fuer den Rang am Saisonende ohne gebautes Buendel (Entwicklung): meldet `tsx` an und startet
 * `rang-saisonende-lauf.ts`.
 */
import { register as cjs } from "tsx/cjs/api";
import { register as esm } from "tsx/esm/api";

cjs();
esm();

await import("./rang-saisonende-lauf.ts");
