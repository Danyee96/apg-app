Unicode true
Name "APG Desktop Preview"
OutFile "${OUTPUT}"
InstallDir "$LOCALAPPDATA\Programs\APG Desktop Preview"
RequestExecutionLevel user
SilentInstall silent

Section
  SetOutPath "$INSTDIR"
  File /r "${PAYLOAD}/*"
  CreateShortcut "$DESKTOP\APG Desktop Preview.lnk" "$INSTDIR\electron.exe"
  CreateShortcut "$SMPROGRAMS\APG Desktop Preview.lnk" "$INSTDIR\electron.exe"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\APGDesktopPreview" "DisplayName" "APG Desktop Preview"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\APGDesktopPreview" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\APG Desktop Preview.lnk"
  Delete "$SMPROGRAMS\APG Desktop Preview.lnk"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\APGDesktopPreview"
  SetOutPath "$TEMP"
  RMDir /r "$INSTDIR"
SectionEnd
