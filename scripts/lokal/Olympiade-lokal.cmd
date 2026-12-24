@echo off
setlocal
title Olympiade auf dem PC
rem Doppelklick: holt alles Noetige nach %LOCALAPPDATA%\OlyLokal und startet das Spiel mit einer Kopie des Spielstands.
if defined OLY_LOKAL_ORDNER (set "OLY_ORDNER=%OLY_LOKAL_ORDNER%") else (set "OLY_ORDNER=%LOCALAPPDATA%\OlyLokal")
if not exist "%OLY_ORDNER%" mkdir "%OLY_ORDNER%"
set "RAW=https://raw.githubusercontent.com/SirHurtALot88/Olympiade-der-Welten"
set "ZWEIG=main"
if defined OLY_LOKAL_ZWEIG set "ZWEIG=%OLY_LOKAL_ZWEIG%"
"%SystemRoot%\System32\curl.exe" -sfL -o "%OLY_ORDNER%\lokal.ps1" "%RAW%/%ZWEIG%/scripts/lokal/lokal.ps1"
if errorlevel 1 "%SystemRoot%\System32\curl.exe" -sSfL -o "%OLY_ORDNER%\lokal.ps1" "%RAW%/claude/project-thread-rhlfzb/scripts/lokal/lokal.ps1"
if errorlevel 1 (
  echo Kein Internet oder GitHub nicht erreichbar.
  if not defined OLY_LOKAL_AUTO pause
  exit /b 1
)
rem Aus PowerShell 7 gestartet erbt Windows PowerShell dessen Modulpfad und findet dann Get-FileHash nicht.
set "PSModulePath="
powershell -NoProfile -ExecutionPolicy Bypass -File "%OLY_ORDNER%\lokal.ps1"
set "CODE=%errorlevel%"
if not defined OLY_LOKAL_AUTO pause
exit /b %CODE%
