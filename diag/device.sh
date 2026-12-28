#!/usr/bin/env bash
adb logcat -G 16M
node scripts/android-journeys.ts "$CLASSES"; journeys=$?
echo "==== CRASH BUFFER"; adb logcat -d -b crash | cut -c1-260 | head -40
echo "==== TALL CARD"; adb logcat -d -s TallCard:I | tail -60
echo "==== DRAWN"; adb logcat -d | grep "drawn at" | cut -c1-200 | tail -40
echo "==== DEATHS"; adb logcat -d | grep -i "getinfinitary" | grep -i "died\|ANR\|has crashed\|Fatal" | cut -c1-240 | tail -20
node scripts/android-emulator-stop.ts
exit $journeys
