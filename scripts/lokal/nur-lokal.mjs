/**
 * Vorab geladen (`node --import`): der Spielserver lauscht sonst auf allen Netzwerkkarten. Lokal gibt es keine
 * Anmeldung, also nur der eigene PC (127.0.0.1) und keine Firewall-Frage von Windows.
 */
import http from "node:http";

const original = http.Server.prototype.listen;
http.Server.prototype.listen = function listen(...args) {
  if (args[1] === "0.0.0.0") args[1] = "127.0.0.1";
  return original.apply(this, args);
};
