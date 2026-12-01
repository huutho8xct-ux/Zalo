; Bộ cài Windows cho Bot Zalo OA - Thư viện TP. Cần Thơ
; Biên dịch bằng scripts/build-release.sh (cần makensis >= 3).
; Các define truyền vào: VERSION, STAGE (thư mục ứng dụng đã đóng gói), OUTFILE

Unicode True
!include "MUI2.nsh"

!define APPNAME "Bot Zalo OA Thư viện TP. Cần Thơ"
!define APPKEY "ThuVienZaloOA"
!define EXE "thuvien-zalo-bot.exe"
!define UNINST_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPKEY}"

Name "${APPNAME}"
OutFile "${OUTFILE}"
; Cài theo người dùng (không cần quyền quản trị) để ứng dụng ghi được .env, data/ và storage/.
InstallDir "$LOCALAPPDATA\${APPKEY}"
InstallDirRegKey HKCU "Software\${APPKEY}" "InstallDir"
RequestExecutionLevel user
SetCompressor /SOLID lzma
BrandingText "${APPNAME} ${VERSION}"

VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=0 "ProductName" "${APPNAME}"
VIAddVersionKey /LANG=0 "FileDescription" "Bộ cài ${APPNAME}"
VIAddVersionKey /LANG=0 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=0 "ProductVersion" "${VERSION}"
VIAddVersionKey /LANG=0 "LegalCopyright" "MIT"

!define MUI_ABORTWARNING
!define MUI_ICON "${NSISDIR}\Contrib\Graphics\Icons\modern-install.ico"
!define MUI_UNICON "${NSISDIR}\Contrib\Graphics\Icons\modern-uninstall.ico"
!define MUI_WELCOMEPAGE_TEXT "Trình cài đặt sẽ cài ${APPNAME} phiên bản ${VERSION}.$\r$\n$\r$\nBot tự động trả lời tin nhắn bạn đọc gửi tới Zalo Official Account của thư viện, kèm trang quản trị để thủ thư trả lời trực tiếp.$\r$\n$\r$\nKhi cài lại/nâng cấp, cấu hình (.env), dữ liệu FAQ (data) và hội thoại (storage) được giữ nguyên."
!define MUI_FINISHPAGE_RUN "$INSTDIR\start.bat"
!define MUI_FINISHPAGE_RUN_TEXT "Khởi động bot ngay"
!define MUI_FINISHPAGE_SHOWREADME "$INSTDIR\README.md"
!define MUI_FINISHPAGE_SHOWREADME_TEXT "Xem hướng dẫn kết nối Zalo"
!define MUI_FINISHPAGE_SHOWREADME_NOTCHECKED

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Vietnamese"

Function StopBot
  ; Chỉ dừng tiến trình của bot (runtime Node được đổi tên riêng), không đụng tới Node khác.
  nsExec::Exec 'taskkill /F /T /IM ${EXE}'
  Pop $0
  Sleep 500
FunctionEnd

Function un.StopBot
  nsExec::Exec 'taskkill /F /T /IM ${EXE}'
  Pop $0
  Sleep 500
FunctionEnd

Section "Bot Zalo OA (bắt buộc)" SecMain
  SectionIn RO
  Call StopBot
  SetOutPath "$INSTDIR"
  ; Mã chương trình: luôn ghi đè bằng bản mới.
  RMDir /r "$INSTDIR\src"
  RMDir /r "$INSTDIR\node_modules"
  RMDir /r "$INSTDIR\runtime"
  SetOverwrite on
  File /r "${STAGE}\src"
  File /r "${STAGE}\node_modules"
  File /r "${STAGE}\runtime"
  File /r "${STAGE}\scripts"
  File "${STAGE}\package.json"
  File "${STAGE}\README.md"
  File "${STAGE}\CHANGELOG.md"
  File "${STAGE}\.env.example"
  File "${STAGE}\start.bat"
  File "${STAGE}\sua-cau-hinh.bat"
  ; Dữ liệu thư viện: chỉ chép khi chưa có, để không mất nội dung thủ thư đã sửa.
  SetOverwrite off
  File /r "${STAGE}\data"
  File /r "${STAGE}\public"
  SetOverwrite on
  CreateDirectory "$INSTDIR\storage"

  CreateDirectory "$SMPROGRAMS\${APPNAME}"
  CreateShortcut "$SMPROGRAMS\${APPNAME}\Khởi động Bot Zalo.lnk" "$INSTDIR\start.bat" "" "$SYSDIR\shell32.dll" 137
  CreateShortcut "$SMPROGRAMS\${APPNAME}\Sửa cấu hình (.env).lnk" "$INSTDIR\sua-cau-hinh.bat" "" "$SYSDIR\shell32.dll" 70
  CreateShortcut "$SMPROGRAMS\${APPNAME}\Thư mục dữ liệu FAQ - sách.lnk" "$INSTDIR\data"
  WriteINIStr "$SMPROGRAMS\${APPNAME}\Trang quản trị.url" "InternetShortcut" "URL" "http://localhost:3000/admin/"
  CreateShortcut "$SMPROGRAMS\${APPNAME}\Gỡ cài đặt.lnk" "$INSTDIR\uninstall.exe"

  WriteRegStr HKCU "Software\${APPKEY}" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayName" "${APPNAME}"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINST_KEY}" "Publisher" "Thư viện TP. Cần Thơ"
  WriteRegStr HKCU "${UNINST_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINST_KEY}" "UninstallString" '"$INSTDIR\uninstall.exe"'
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoRepair" 1
  WriteUninstaller "$INSTDIR\uninstall.exe"
SectionEnd

Section "Biểu tượng trên màn hình Desktop" SecDesktop
  CreateShortcut "$DESKTOP\Bot Zalo Thư viện.lnk" "$INSTDIR\start.bat" "" "$SYSDIR\shell32.dll" 137
SectionEnd

Section /o "Tự khởi động bot khi mở máy" SecStartup
  CreateShortcut "$SMSTARTUP\Bot Zalo Thư viện.lnk" "$INSTDIR\start.bat" "" "$SYSDIR\shell32.dll" 137 SW_SHOWMINIMIZED
SectionEnd

!insertmacro MUI_FUNCTION_DESCRIPTION_BEGIN
  !insertmacro MUI_DESCRIPTION_TEXT ${SecMain} "Chương trình bot, trang quản trị và Node.js đi kèm (không cần cài thêm gì)."
  !insertmacro MUI_DESCRIPTION_TEXT ${SecDesktop} "Tạo biểu tượng khởi động bot trên Desktop."
  !insertmacro MUI_DESCRIPTION_TEXT ${SecStartup} "Bot tự chạy mỗi khi đăng nhập Windows (nên bật nếu máy này chạy bot thường xuyên)."
!insertmacro MUI_FUNCTION_DESCRIPTION_END

Section "Uninstall"
  Call un.StopBot
  RMDir /r "$INSTDIR\src"
  RMDir /r "$INSTDIR\node_modules"
  RMDir /r "$INSTDIR\runtime"
  RMDir /r "$INSTDIR\scripts"
  Delete "$INSTDIR\package.json"
  Delete "$INSTDIR\README.md"
  Delete "$INSTDIR\CHANGELOG.md"
  Delete "$INSTDIR\.env.example"
  Delete "$INSTDIR\start.bat"
  Delete "$INSTDIR\sua-cau-hinh.bat"
  Delete "$INSTDIR\uninstall.exe"
  RMDir /r "$SMPROGRAMS\${APPNAME}"
  Delete "$DESKTOP\Bot Zalo Thư viện.lnk"
  Delete "$SMSTARTUP\Bot Zalo Thư viện.lnk"
  DeleteRegKey HKCU "${UNINST_KEY}"
  DeleteRegKey HKCU "Software\${APPKEY}"
  ; Giữ lại .env, data, public, storage để không mất cấu hình và hội thoại.
  MessageBox MB_YESNO|MB_ICONQUESTION "Xoá luôn cấu hình (.env), dữ liệu FAQ/sách và lịch sử hội thoại trong$\r$\n$INSTDIR ?$\r$\n$\r$\nChọn Không để giữ lại (dùng khi cài lại sau này)." /SD IDNO IDNO keep
    RMDir /r "$INSTDIR"
  keep:
SectionEnd
