Unicode true
!include "FileFunc.nsh"
Var updatePid
Name "APG Desktop Preview"
OutFile "${OUTPUT}"
InstallDir "$LOCALAPPDATA\Programs\APG Desktop Preview"
RequestExecutionLevel user
SilentInstall silent

Function .onInit
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/UPDATEPID=" $updatePid
  IfErrors done
  System::Call 'kernel32::OpenProcess(i 0x100000, i 0, i $updatePid) p .r1'
  StrCmp $1 0 done
  System::Call 'kernel32::WaitForSingleObject(p r1, i 60000) i .r2'
  System::Call 'kernel32::CloseHandle(p r1)'
  StrCmp $2 0 done
  MessageBox MB_OK|MB_ICONSTOP "Close APG and run the installer again."
  Abort
  done:
FunctionEnd

Section
  SetOutPath "$INSTDIR"
  SetOverwrite on
  File /r "${PAYLOAD}/*"
  CreateShortcut "$DESKTOP\APG Desktop Preview.lnk" "$INSTDIR\electron.exe"
  CreateShortcut "$SMPROGRAMS\APG Desktop Preview.lnk" "$INSTDIR\electron.exe"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\APGDesktopPreview" "DisplayName" "APG Desktop Preview"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\APGDesktopPreview" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  StrCmp $updatePid "" done
  Exec '"$INSTDIR\electron.exe"'
  done:
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\APG Desktop Preview.lnk"
  Delete "$SMPROGRAMS\APG Desktop Preview.lnk"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\APGDesktopPreview"
  SetOutPath "$TEMP"
  RMDir /r "$INSTDIR"
SectionEnd
