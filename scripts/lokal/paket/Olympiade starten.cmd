@echo off
title Olympiade - Oly Online
rem Doppelklick. Startet nur das mitgelieferte node.exe, laedt und startet keine Skripte.
"%~dp0werkzeug\node\node.exe" "%~dp0einrichten.mjs"
if not defined OLY_LOKAL_AUTO pause
