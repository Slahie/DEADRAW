; Added to DEADRAW-Setup.exe. Uninstalling the launcher also removes the game it downloaded
; (%LOCALAPPDATA%\DEADRAW Launcher). Saves are kept: the game keeps them in %APPDATA%\DEADRAW.
; Reinstalling the launcher runs the old uninstaller too, so it's skipped then.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    RMDir /r "$LOCALAPPDATA\DEADRAW Launcher"
  ${endIf}
!macroend
