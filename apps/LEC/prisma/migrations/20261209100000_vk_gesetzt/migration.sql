-- VK von LEC direkt bei eBay gesetzt (09.12.2026): bis Billbee den Preis aus eBay neu importiert hat, gilt in LEC der gesetzte VK. Rein additiv.
ALTER TABLE "Article" ADD COLUMN "vkGesetztAt" DATETIME;
