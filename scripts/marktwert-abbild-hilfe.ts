import { gunzipSync } from "node:zlib";

/** gzip-Bytes des Abbilds als Text (die `season_states` liegen im Abbild gepackt). */
export const zlibGunzip = (bytes: Buffer): string => gunzipSync(bytes).toString("utf8");
