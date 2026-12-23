# Davos 2026 für Android

[APK und Prüfsumme auf GitHub](https://github.com/bibersteint/Davos-Webseite/actions/workflows/build-apk.yml) · [Davos im Browser](https://biberstein-it.com/davos/)

## Auf dem Handy

1. Öffne den letzten erfolgreichen **Davos 2026 · Android APK**-Lauf mit deinem GitHub-Konto. Wähle unter «Artifacts» die einzelne Datei **Davos2026.apk**. Die zweite Datei enthält die gleiche APK als ZIP mit der SHA-256-Prüfsumme.
2. Öffne die APK auf einem Gerät ab Android 8 und bestätige die Installation. Die bestehende Web-App darf installiert bleiben.
3. Tippe auf der Android-Startseite auf «Reiseübersicht öffnen» oder wähle direkt ein Thema. Falls du noch keine gültige Sitzung im verwendeten Browser hast, erscheint die normale Gruppenanmeldung. Nach der ersten Anmeldung kannst du das gewünschte Ziel erneut auswählen.
4. Halte nach dem ersten Start das App-Symbol gedrückt. Je nach Launcher erscheinen bis zu vier Schnellzugriffe für Wetter, Gruppenkarte, Pinnwand und Hilfe.

**Die Android-App braucht Internet für die Reiseinfos.** Die Übersicht und die sechs Direkteinstiege öffnen die geschützte Seite in einem Android Custom Tab. Der Browser kann seine bestehende Anmeldung nutzen. Ohne passenden Anbieter öffnet Android den Link im Browser. Änderungen an der Live-Seite erscheinen unabhängig vom APK-Build.

Web-Push, Fotoauswahl und Standortfreigabe laufen weiterhin über die Website im verwendeten Browser. Falls du die Benachrichtigungen dort noch nicht eingerichtet hast, öffne die Davos-Seite in Chrome und nutze die Glocke. Die APK selbst verfolgt keine Standorte und verschickt keine eigenen Push-Nachrichten. Bei gesperrtem Bildschirm kann die Web-Ortung pausieren.

## Automatischer Build

Der [Workflow](../.github/workflows/build-apk.yml) startet bei jedem Push auf `main` und über «Run workflow». Er lädt den Gradle Wrapper mit Prüfsumme, testet die Routen gegen den Web-Export und erzeugt eine nicht debuggable Release-APK. Vor der Bereitstellung prüft er Signatur, Ausrichtung, Paketname, Start-Activity, SDK-Versionen, sensible Berechtigungen und Dateiliste. Der Workflow hat nur Lesezugriff auf den Quellcode und verteilt keine APK im Play Store.

**Signatur für Testinstallationen.** Sind keine Signaturdaten eingerichtet, erzeugt jeder Lauf einen eigenen temporären Testschlüssel. Android kann eine ältere APK mit abweichender Signatur nicht direkt aktualisieren. Entferne für einen solchen Wechsel nur die frühere Android-App. Die Daten der Reise liegen auf der Website.

**Fortlaufende Updates.** Für Builds mit gleicher Signatur braucht es in GitHub Actions die vier Repository-Secrets `DAVOS_KEYSTORE_BASE64` (Base64 einer PKCS12-Datei), `DAVOS_STORE_PASSWORD`, `DAVOS_KEY_ALIAS` und `DAVOS_KEY_PASSWORD`. Bei unvollständiger Konfiguration bricht der Build ab. Schlüssel und Passwörter gehören nie in ein Git-Repository. Der Versionscode steigt mit der Nummer des Workflows. Bei Wechsel von einem Testschlüssel auf einen festen Schlüssel ist einmalig eine Neuinstallation nötig.

## Lokal entwickeln

Öffne den Ordner `android/` des vollständigen Repositorys in Android Studio. Der Build verwendet JDK 17, Android SDK 36, Build Tools 35.0.0 und Gradle 8.13. Aus dem Verzeichnis `android/` funktioniert auch der folgende Aufruf.

```sh
./gradlew :app:testDebugUnitTest :app:assembleDebug
```

Unter Windows verwendest du `gradlew.bat`. Die lokale Debug-App mit der Endung `.dev` lässt sich unabhängig von der signierten APK testen. Der Build übernimmt aus dem Web-Export nur die Gondel, das Panorama und die [Lucide-Lizenz](../davos/LICENSE-lucide) für die angepassten Symbole. Zugangsdaten, Nutzerdaten, Filme, Betriebshandbuch und Servercode werden nicht in die APK kopiert.
