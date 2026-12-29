#!/bin/zsh
# mac/make.sh   builds the game file and then build/Ebbwall.app
set -e; cd "$(dirname "$0")/.."; [ -f build.mjs ] && node build.mjs
A=build/Ebbwall.app; rm -rf $A; mkdir -p $A/Contents/MacOS $A/Contents/Resources
xcrun swiftc -O -target arm64-apple-macos13.3 mac/main.swift -o $A/Contents/MacOS/Ebbwall
cp ebbwall4.html THIRD-PARTY.md $A/Contents/Resources/; [ -f mac/icon.icns ] && cp mac/icon.icns $A/Contents/Resources/
cat > $A/Contents/Info.plist <<P
<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>Ebbwall</string><key>CFBundleIdentifier</key><string>local.ebbwall</string><key>CFBundleName</key><string>Ebbwall</string><key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>5.0</string><key>CFBundleVersion</key><string>5</string><key>CFBundleIconFile</key><string>icon</string><key>LSMinimumSystemVersion</key><string>13.3</string><key>NSHighResolutionCapable</key><true/><key>LSApplicationCategoryType</key><string>public.app-category.strategy-games</string></dict></plist>
P
codesign -s - --force $A 2>/dev/null; echo built $A
