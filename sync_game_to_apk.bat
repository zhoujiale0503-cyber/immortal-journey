@echo off
chcp 65001 >nul
echo 正在同步最新《不朽之旅》游戏资源到 Android APK 工程...
set "SRC=%~dp0.."
set "DST=%~dp0app\src\main\assets\www"
if not exist "%DST%" mkdir "%DST%"
copy /Y "%SRC%\index.html" "%DST%\index.html" >nul
copy /Y "%SRC%\styles.css" "%DST%\styles.css" >nul
copy /Y "%SRC%\manifest.json" "%DST%\manifest.json" >nul
xcopy /E /I /Y "%SRC%\src" "%DST%\src" >nul
xcopy /E /I /Y "%SRC%\assets" "%DST%\assets" >nul
if not exist "%~dp0app\src\main\res\mipmap-xxxhdpi" mkdir "%~dp0app\src\main\res\mipmap-xxxhdpi"
copy /Y "%SRC%\assets\icon-192.png" "%~dp0app\src\main\res\mipmap-xxxhdpi\ic_launcher.png" >nul
echo 同步完成！现在可直接用 Android Studio 打开此目录或上传 GitHub 一键编译 APK。
pause
