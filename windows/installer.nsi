; windows/installer.nsi - Plaz-Proxy-Setup.exe. Built by scripts/build-exe.mjs.
Unicode true
SetCompressor /SOLID lzma
!include "MUI2.nsh"
!include "x64.nsh"
!include "WinVer.nsh"
!include "LogicLib.nsh"
!include "FileFunc.nsh"

!define APP "Plaz Proxy"
!define UNINSTALL_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\PlazProxy"
!define RUN_KEY "Software\Microsoft\Windows\CurrentVersion\Run"

Name "${APP}"
OutFile "${OUTFILE}"
RequestExecutionLevel user
InstallDir "$PROFILE\.codex\plaz-proxy"
InstallDirRegKey HKCU "Software\PlazProxy" "InstallDir"
BrandingText "${APP} ${VERSION}"
ShowInstDetails nevershow
ShowUninstDetails nevershow

VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${APP}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "FileDescription" "${APP} Setup"
VIAddVersionKey "LegalCopyright" "MIT License, Abdelrhman"

Var Upgrade
Var StartWithWindows

!define MUI_ICON "${STAGE}\plaz.ico"
!define MUI_UNICON "${STAGE}\plaz.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "installer-side.bmp"
!define MUI_WELCOMEFINISHPAGE_BITMAP_STRETCH FitControl
!define MUI_WELCOMEPAGE_TITLE "Install ${APP}"
!define MUI_WELCOMEPAGE_TEXT "Click Install. When it finishes, ${APP} opens and asks for your provider address and API key.$\r$\n$\r$\nAlready have Abdo Proxy or an older version? This updates it and keeps your providers, keys and settings. Requests in progress will be interrupted.$\r$\n$\r$\nNothing else needs to be installed."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TITLE "${APP} is ready"
!define MUI_FINISHPAGE_TEXT "You can open it any time from the Start menu or your desktop. While it runs, its icon is near the clock."
!define MUI_FINISHPAGE_RUN "$INSTDIR\PlazProxy.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Open ${APP} now"
!define MUI_FINISHPAGE_SHOWREADME ""
!define MUI_FINISHPAGE_SHOWREADME_TEXT "Start ${APP} when I sign in to Windows"
!define MUI_FINISHPAGE_SHOWREADME_FUNCTION EnableStartup
!define MUI_FINISHPAGE_SHOWREADME_NOTCHECKED
!define MUI_PAGE_CUSTOMFUNCTION_SHOW FinishShow
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE FinishLeave
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Function .onInit
  ${IfNot} ${RunningX64}
  ${OrIfNot} ${AtLeastWin10}
    MessageBox MB_ICONSTOP "${APP} needs 64-bit Windows 10 or later." /SD IDOK
    Abort
  ${EndIf}

  StrCpy $StartWithWindows 0
  ReadRegStr $0 HKCU "${RUN_KEY}" "AbdoProxyServer"
  ReadRegStr $1 HKCU "${RUN_KEY}" "AbdoProxyDashboard"
  ReadRegStr $2 HKCU "${RUN_KEY}" "PlazProxyServer"
  ${If} "$0$1$2" != ""
    StrCpy $StartWithWindows 1
  ${EndIf}

  ${If} $INSTDIR == "$PROFILE\.codex\plaz-proxy"
  ${AndIfNot} ${FileExists} "$INSTDIR\config.json"
    StrCpy $5 "$PROFILE\.codex\abdo-proxy"
    ReadRegStr $2 HKCU "Software\AbdoProxy" "InstallDir"
    StrCpy $3 $0 13
    StrCpy $4 $0 "" -18
    ${If} $2 != ""
      StrCpy $5 $2
    ${ElseIf} $3 == 'wscript.exe "'
    ${AndIf} $4 == '\start-hidden.vbs"'
      StrCpy $5 $0 -18 13
    ${EndIf}
    ${If} ${FileExists} "$5\config.json"
      StrCpy $INSTDIR $5
    ${EndIf}
  ${EndIf}

  StrCpy $Upgrade 0
  ${If} ${FileExists} "$INSTDIR\config.json"
    StrCpy $Upgrade 1
  ${EndIf}
FunctionEnd

Function .onInstSuccess
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/UPDATE" $R1
  ${IfNot} ${Errors}
    Exec '"$INSTDIR\PlazProxy.exe" --updated'
  ${EndIf}
FunctionEnd

Function .onInstFailed
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/UPDATE" $R1
  ${IfNot} ${Errors}
  ${AndIf} ${FileExists} "$INSTDIR\PlazProxy.exe"
    Exec '"$INSTDIR\PlazProxy.exe"'
  ${EndIf}
FunctionEnd

Function EnableStartup
  StrCpy $StartWithWindows 1
  WriteRegStr HKCU "${RUN_KEY}" "PlazProxyServer" '"$INSTDIR\PlazProxy.exe" --background'
FunctionEnd

Function FinishShow
  ${If} $Upgrade == 0
  ${OrIf} $StartWithWindows == 1
    SendMessage $mui.FinishPage.ShowReadme ${BM_SETCHECK} ${BST_CHECKED} 0
  ${EndIf}
FunctionEnd

Function FinishLeave
  SendMessage $mui.FinishPage.ShowReadme ${BM_GETCHECK} 0 0 $0
  ${If} $0 != ${BST_CHECKED}
    DeleteRegValue HKCU "${RUN_KEY}" "PlazProxyServer"
  ${EndIf}
FunctionEnd

Section "Install"
  ${If} ${FileExists} "$INSTDIR\PlazProxy.exe"
    DetailPrint "Closing ${APP}..."
    ExecWait '"$INSTDIR\PlazProxy.exe" --stop'
  ${EndIf}

  ${If} ${FileExists} "$INSTDIR\AbdoProxy.exe"
    DetailPrint "Closing Abdo Proxy..."
    ExecWait '"$INSTDIR\AbdoProxy.exe" --stop'
  ${EndIf}

  SetOutPath "$INSTDIR\runtime"
  File "/oname=node.new.exe" "${STAGE}\node.exe"
  File "/oname=NODE-LICENSE.txt" "${STAGE}\NODE-LICENSE.txt"
  SetOutPath "$INSTDIR"
  File "${STAGE}\launcher.mjs"

  stop_old:
  nsExec::ExecToStack '"$INSTDIR\runtime\node.new.exe" "$INSTDIR\launcher.mjs" --stop'
  Pop $0
  Pop $1
  ${If} $0 != 0
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "${APP} is still running and could not be closed.$\r$\n$\r$\n$1" /SD IDCANCEL IDRETRY stop_old
    Delete "$INSTDIR\runtime\node.new.exe"
    Abort "Setup was cancelled. Your settings were not changed."
  ${EndIf}

  StrCpy $2 0
  replace_runtime:
  ClearErrors
  ${If} ${FileExists} "$INSTDIR\runtime\node.exe"
    Delete "$INSTDIR\runtime\node.exe"
  ${EndIf}
  ${If} ${Errors}
    IntOp $2 $2 + 1
    ${If} $2 < 20
      Sleep 250
      Goto replace_runtime
    ${EndIf}
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "A file is still in use. Close ${APP} from the icon near the clock, then click Retry." /SD IDCANCEL IDRETRY replace_runtime
    Delete "$INSTDIR\runtime\node.new.exe"
    Abort "Setup was cancelled. Your settings were not changed."
  ${EndIf}
  Rename "$INSTDIR\runtime\node.new.exe" "$INSTDIR\runtime\node.exe"

  ${If} $Upgrade == 1
    ${GetTime} "" "L" $3 $4 $5 $6 $7 $8 $9
    CreateDirectory "$INSTDIR\backups"
    CopyFiles /SILENT "$INSTDIR\config.json" "$INSTDIR\backups\config-$5$4$3-$7$8$9.json"
  ${EndIf}

  File "${STAGE}\PlazProxy.exe"
  File "${STAGE}\server.mjs"
  File "${STAGE}\dashboard.mjs"
  File "${STAGE}\routing.mjs"
  File "${STAGE}\usage.mjs"
  File "${STAGE}\history.mjs"
  File "${STAGE}\scores.mjs"
  File "${STAGE}\turns.mjs"
  File "${STAGE}\alerts.mjs"
  File "${STAGE}\apps.mjs"
  File "${STAGE}\doctor.mjs"
  File "${STAGE}\balance.mjs"
  File "${STAGE}\undo.mjs"
  File "${STAGE}\spending.mjs"
  File "${STAGE}\bridge.mjs"
  File "${STAGE}\codexmodels.mjs"
  File "${STAGE}\codex-catalog.json"
  File "${STAGE}\CODEX-LICENSE.txt"
  File "${STAGE}\CHANGELOG.md"
  File "${STAGE}\traffic.mjs"
  File "${STAGE}\secrets.mjs"
  File "${STAGE}\environment.mjs"
  File "${STAGE}\modelnews.mjs"
  File "${STAGE}\pastuse.mjs"
  File "${STAGE}\fingerprint.mjs"
  File "${STAGE}\fingerprint-worker.mjs"
  File "${STAGE}\fingerprint-engine.mjs"
  File "${STAGE}\prompt-font.otf"
  File "${STAGE}\FINGERPRINT-LICENSES.txt"
  File "${STAGE}\running.mjs"
  File "${STAGE}\discover.mjs"
  File "${STAGE}\transfer.mjs"
  File "${STAGE}\translate.mjs"
  File "${STAGE}\endings.mjs"
  File "${STAGE}\keeper.mjs"
  File "${STAGE}\updater.mjs"
  Delete "$INSTDIR\update-channel.json"
!ifdef HAS_CHANNEL
  File "${STAGE}\update-channel.json"
!endif
  File "${STAGE}\dashboard.html"
  File "${STAGE}\plaz.ico"
  File "${STAGE}\plaz-ok.ico"
  File "${STAGE}\plaz-warn.ico"
  File "${STAGE}\plaz-bad.ico"
  File "${STAGE}\plaz-off.ico"
  File "${STAGE}\LICENSE.txt"
  nsExec::ExecToStack '"$INSTDIR\runtime\node.exe" "$INSTDIR\launcher.mjs" --migrate'
  Pop $0
  Pop $1

  Delete "$INSTDIR\AbdoProxy.exe"
  Delete "$INSTDIR\abdo.ico"
  Delete "$SMPROGRAMS\Abdo Proxy.lnk"
  Delete "$DESKTOP\Abdo Proxy.lnk"
  DeleteRegValue HKCU "${RUN_KEY}" "AbdoProxyServer"
  DeleteRegValue HKCU "${RUN_KEY}" "AbdoProxyDashboard"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AbdoProxy"
  DeleteRegKey HKCU "Software\AbdoProxy"
  RMDir /r "$LOCALAPPDATA\AbdoProxy\window"
  RMDir "$LOCALAPPDATA\AbdoProxy"

  DeleteRegValue HKCU "${RUN_KEY}" "PlazProxyDashboard"
  ${If} $StartWithWindows == 1
    WriteRegStr HKCU "${RUN_KEY}" "PlazProxyServer" '"$INSTDIR\PlazProxy.exe" --background'
  ${EndIf}

  CreateShortCut "$SMPROGRAMS\${APP}.lnk" "$INSTDIR\PlazProxy.exe" "" "$INSTDIR\plaz.ico"
  CreateShortCut "$DESKTOP\${APP}.lnk" "$INSTDIR\PlazProxy.exe" "" "$INSTDIR\plaz.ico"

  WriteUninstaller "$INSTDIR\uninstall.exe"
  WriteRegStr HKCU "Software\PlazProxy" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayName" "${APP}"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "Publisher" "Abdelrhman"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayIcon" "$INSTDIR\plaz.ico"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "UninstallString" '"$INSTDIR\uninstall.exe"'
  WriteRegStr HKCU "${UNINSTALL_KEY}" "QuietUninstallString" '"$INSTDIR\uninstall.exe" /S'
  WriteRegDWORD HKCU "${UNINSTALL_KEY}" "EstimatedSize" ${SIZE_KB}
  WriteRegDWORD HKCU "${UNINSTALL_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINSTALL_KEY}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  nsExec::ExecToStack '"$INSTDIR\runtime\node.exe" "$INSTDIR\launcher.mjs" --disconnect-apps'
  Pop $0
  Pop $1
  ExecWait '"$INSTDIR\PlazProxy.exe" --stop'
  Sleep 500

  DeleteRegValue HKCU "${RUN_KEY}" "PlazProxyServer"
  DeleteRegValue HKCU "${RUN_KEY}" "PlazProxyDashboard"
  DeleteRegKey HKCU "${UNINSTALL_KEY}"
  DeleteRegKey HKCU "Software\PlazProxy"
  Delete "$SMPROGRAMS\${APP}.lnk"
  Delete "$DESKTOP\${APP}.lnk"

  Delete "$INSTDIR\runtime\node.exe"
  Delete "$INSTDIR\runtime\NODE-LICENSE.txt"
  RMDir "$INSTDIR\runtime"
  Delete "$INSTDIR\PlazProxy.exe"
  Delete "$INSTDIR\launcher.mjs"
  Delete "$INSTDIR\server.mjs"
  Delete "$INSTDIR\dashboard.mjs"
  Delete "$INSTDIR\routing.mjs"
  Delete "$INSTDIR\usage.mjs"
  Delete "$INSTDIR\history.mjs"
  Delete "$INSTDIR\scores.mjs"
  Delete "$INSTDIR\turns.mjs"
  Delete "$INSTDIR\alerts.mjs"
  Delete "$INSTDIR\apps.mjs"
  Delete "$INSTDIR\doctor.mjs"
  Delete "$INSTDIR\balance.mjs"
  Delete "$INSTDIR\undo.mjs"
  Delete "$INSTDIR\spending.mjs"
  Delete "$INSTDIR\bridge.mjs"
  Delete "$INSTDIR\codexmodels.mjs"
  Delete "$INSTDIR\codex-catalog.json"
  Delete "$INSTDIR\CODEX-LICENSE.txt"
  Delete "$INSTDIR\CHANGELOG.md"
  Delete "$INSTDIR\traffic.mjs"
  Delete "$INSTDIR\secrets.mjs"
  Delete "$INSTDIR\environment.mjs"
  Delete "$INSTDIR\modelnews.mjs"
  Delete "$INSTDIR\pastuse.mjs"
  Delete "$INSTDIR\fingerprint.mjs"
  Delete "$INSTDIR\fingerprint-worker.mjs"
  Delete "$INSTDIR\fingerprint-engine.mjs"
  Delete "$INSTDIR\prompt-font.otf"
  Delete "$INSTDIR\FINGERPRINT-LICENSES.txt"
  Delete "$INSTDIR\running.mjs"
  Delete "$INSTDIR\discover.mjs"
  Delete "$INSTDIR\transfer.mjs"
  Delete "$INSTDIR\translate.mjs"
  Delete "$INSTDIR\endings.mjs"
  Delete "$INSTDIR\keeper.mjs"
  Delete "$INSTDIR\updater.mjs"
  Delete "$INSTDIR\update-channel.json"
  Delete "$INSTDIR\dashboard.html"
  Delete "$INSTDIR\plaz.ico"
  Delete "$INSTDIR\plaz-ok.ico"
  Delete "$INSTDIR\plaz-warn.ico"
  Delete "$INSTDIR\plaz-bad.ico"
  Delete "$INSTDIR\plaz-off.ico"
  Delete "$INSTDIR\LICENSE.txt"
  Delete "$INSTDIR\startup-error.log"
  RMDir /r "$LOCALAPPDATA\PlazProxy\window"
  RMDir "$LOCALAPPDATA\PlazProxy"

  MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "Also delete your saved providers, API keys, backups and logs?$\r$\n$\r$\nChoose No to keep them for a later install." /SD IDNO IDNO keep_data
  Delete "$INSTDIR\config.json"
  Delete "$INSTDIR\config.json.bak-*"
  Delete "$INSTDIR\proxy.log"
  Delete "$INSTDIR\proxy.log.1"
  Delete "$INSTDIR\proxy.log.2"
  Delete "$INSTDIR\proxy.log.3"
  Delete "$INSTDIR\proxy.log.4"
  Delete "$INSTDIR\proxy-scores.json"
  Delete "$INSTDIR\proxy-alerts.jsonl"
  Delete "$INSTDIR\proxy-usage.json"
  Delete "$INSTDIR\proxy-usage.json.unreadable"
  RMDir /r "$INSTDIR\backups"
  RMDir /r "$INSTDIR\fingerprint"
  keep_data:
  Delete "$INSTDIR\uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd
