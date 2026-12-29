export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { eintragRouten } from "@/lib/kartenschmiede/routen";

/** Ändern und Löschen eines Eintrags (Volume). Das Anlegen ist dasselbe PUT mit neuer Id. Löschen geht in den Papierkorb. */
const routen = eintragRouten("sammlung");
export const GET = routen.GET;
export const PUT = routen.PUT;
export const DELETE = routen.DELETE;
