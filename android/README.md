# Davos 2026 für Google Play

[Geprüftes Android App Bundle in GitHub Actions](https://github.com/bibersteint/Davos-Webseite/actions/workflows/build-aab.yml) · [Geschützte Reisegruppe](https://biberstein-it.com/davos/)

Der [Workflow](../.github/workflows/build-aab.yml) startet bei jedem Push auf `main` und über «Run workflow». Er prüft die Routen, erstellt das Android App Bundle mit Gradle und kontrolliert Paket, Manifest und Berechtigungen mit Googles bundletool. Das Artefakt enthält ausschliesslich die **unsignierte** AAB, die SHA-256-Prüfsumme und das Manifest. Vor dem Upload ist die Signatur mit dem dauerhaft gesicherten Upload-Schlüssel erforderlich. Die Signatur erfolgt getrennt vom öffentlichen Repository. Kein automatischer Rollout.

## Android-App

Der Startbildschirm bietet sieben Direkteinstiege in die geschützte Reisegruppe. Für die Live-Funktionen ist eine Internetverbindung erforderlich. Der verwendete Browser verwaltet die Anmeldung und die Freigaben für Web-Push und Standort. Ein langer Druck auf das App-Symbol öffnet nach dem ersten Start je nach Launcher bis zu vier Schnellzugriffe. Der Build übernimmt nur ausgewählte öffentliche Ressourcen. Passwörter, Gruppenbeiträge, Medien der Gruppe und das Betriebshandbuch bleiben ausserhalb des Bundles.

## Lokaler Build

Öffne den Ordner `android/` des vollständigen Repositorys in Android Studio. Verwende JDK 17, Android SDK 36, Build Tools 35.0.0 und Gradle 8.13. Im Ordner `android/` funktioniert auch der folgende Aufruf.

```sh
./gradlew :app:testReleaseUnitTest :app:bundleRelease
bash ci/bundletool.sh
bash ci/check-bundle.sh
```

Unter Windows lässt sich der erste Befehl mit `gradlew.bat` ausführen. Das Ergebnis liegt in `app/build/outputs/bundle/release/app-release.aab`. Die GitHub-Version verwendet 10000 plus Laufnummer als Versionscode. Vor dem nächsten Upload immer die bisherige Play-Version prüfen.

## Store und Datenschutz

Packliste, öffentliche Adressen und der Kostenrechner funktionieren ohne Gruppenpasswort. Die Gruppenansicht läuft im Browserprofil. Eine Trusted Web Activity prüft die Domain. Solange die Zuordnung zum App-Signaturzertifikat von Google Play fehlt, bleibt die Adressleiste sichtbar. Auch ein normaler Custom Tab oder ein externer Browser kann die Reisegruppe öffnen.

Informationen zum Datenschutz sind in der App ohne Anmeldung lesbar. Der Android-Test verwendet nur lokale Beispieldaten. Der Workflow prüft die Speicherung nach einem Neustart und erstellt vier unbearbeitete Smartphone-Aufnahmen.
