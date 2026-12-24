@echo off
title Clipfetch Desktop
cd /d "%~dp0"
if not exist "dist\index.html" (
  echo Building Clipfetch UI for first launch...
  call npm run build
)
start "" ".\node_modules\.bin\electron.cmd" .
