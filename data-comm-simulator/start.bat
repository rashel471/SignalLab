@echo off
title SignalLab — Data Communication Simulator
cd /d "%~dp0"
node server.js --open
if errorlevel 1 (
  start "" "index.html"
)
