# Davos lokal ausprobieren

Die [Reiseübersicht](README.md) lässt sich direkt auf GitHub lesen. Diese Anleitung betrifft die interaktive Kopie der Davos-App.

## Schnellstart auf Windows, macOS oder Linux

Mit Node.js 24 und npm lässt sich die App ohne zusätzliche Pakete starten. Öffne im entpackten Projektordner ein Terminal und führe die beiden Befehle aus.

```sh
npm test
npm run dev
```

Der zweite Befehl zeigt zwei frisch erzeugte Testpasswörter im Terminal an. Öffne im Browser auf demselben Computer die passende Adresse.

| Bereich | Lokale Adresse |
| --- | --- |
| Gruppenansicht | [Davos öffnen](http://127.0.0.1:5173/davos/) |
| Verwaltung | [Davos verwalten](http://127.0.0.1:5173/privat/davos/) |

Mit **Strg+C** beendest du die Vorschau. Dabei gehen die lokalen Einträge und hochgeladenen Bilder verloren. Bei belegtem Port hilft `npm run dev -- --port 5174`. Die App ruft Wetter und Karten online ab. Private WhatsApp-Links sind in der Vorschau deaktiviert. Die Kontakte tragen Initialen. Beide Filme sind in der lokalen Vorschau enthalten.

## Aufbau

| Pfad | Inhalt |
| --- | --- |
| [reise/reise.json](reise/reise.json) | Wiederverwendbare Reisedaten, Programm, Hotel, Links und alle 13 Packgegenstände |
| [reise/orte.geojson](reise/orte.geojson) | Sieben Ziele als GeoJSON mit Fusswegen und Routenlinks |
| [davos](davos/) | Anmeldeseite, App, Symbole, Hotelbild, Panorama, Manifest und Service Worker |
| [davos/ski-weather.js](davos/ski-weather.js) | Prognose für Berg und Tal und Berechnung der Skiwetterbewertung |
| [davos/wish](davos/wish/) | Fiktive Wetteransicht mit Sonnenaufgang |
| [davos/map](davos/map/) | Karte mit Leaflet, swisstopo und Ortsauswahl |
| [davos/media](davos/media/) | Gesamtfilm mit Barabend und Titelbild aus dem Film |
| [davos/help](davos/help/) | Hilfedialog, Verweise auf App-Bereiche, Kapitel und neun Beispielbilder |
| [davos/admin](davos/admin/) | Verwaltung, ZIP- und Excel-Export, Offline-Album |
| [worker](worker/) | Anmeldungen, Sitzungen, Gruppen- und Verwaltungsfunktionen |
| [drizzle](drizzle/) | Fünf SQL-Dateien mit der Tabellenstruktur für eine leere Datenbank |
| [scripts](scripts/) | Build, lokale Testumgebung und automatische Prüfungen |

Die Dateien im Ordner `reise` dokumentieren den Exportstand. Änderungen daran wirken sich weder auf den App-Code noch auf die Live-Seite aus.

## Betrieb und Datenschutz

`npm run build` erzeugt den Worker in `dist/server/index.js`. Lokal verwendet er eine SQLite-Datenbank im Arbeitsspeicher und einen temporären Objektspeicher. Der lokale Testserver lauscht ausschliesslich auf 127.0.0.1.

Die produktive App arbeitet mit einem Cloudflare Worker. Für einen separaten Server wären folgende Bindungen erforderlich.

| Name | Verwendung |
| --- | --- |
| `DB` | D1-Datenbank mit [Grundtabellen](drizzle/0000_davos.sql), [Löschrechten](drizzle/0001_davos_rights.sql), [Gruppen-Push](drizzle/0003_davos_push.sql), [Standortfreigaben](drizzle/0004_davos_karte.sql) und [Statusbestätigung](drizzle/0006_davos_private_receipt.sql) |
| `DAVOS_VAPID_PUBLIC` | Öffentlicher Anwendungsschlüssel für Web Push, P-256 unkomprimiert im Base64url-Format |
| `DAVOS_VAPID_PRIVATE` | Privater VAPID-Schlüssel, nur als Servergeheimnis, im Base64url-Format |
| `BUCKET` | R2-Speicher für Albumfotos |
| `DAVOS_PASSWORD` | Gruppenpasswort |
| `PRIVATE_PAGE_PASSWORD` | Eigenständiges Passwort für die Verwaltung |
| `DAVOS_MEDIA_KEY` | Privater Schlüssel für die geschützten Medien, auch für den Anmeldeschutz erforderlich |
| `DAVOS_MOBILES` | JSON-Liste der vier Kontakte oder `[]` zur Deaktivierung der WhatsApp-Links |

Für neue Datenbanken darf anfangs nur die Verwaltung löschen. Zugangsdaten gehören in die Serverkonfiguration. Die Dateien mit privaten Medien, lokale Builds und Sicherungen stehen in [.gitignore](.gitignore). Für eine aktuelle Sicherung der Gruppendaten gibt es in der [geschützten Verwaltung](https://biberstein-it.com/privat/davos/) die Funktion **Gesamtsicherung**. Bewahre die ZIP-Datei separat und geschützt auf.

## Gruppen-Push in Version 16

Die Vorschau verwendet ein temporäres Schlüsselpaar und blockiert den Versand an externe Push-Dienste. Die Tests unter `npm test` prüfen unter anderem zwei Geräte mit demselben Namen ohne Versand an echte Personen. Für die Live-Funktion braucht es HTTPS, die oben genannten Bindungen und die Zustimmung der Empfänger. Die Nummer 0002 gehört zu einem separaten Website-Bereich und entfällt im Davos-Export.

Die App merkt sich die Namensauswahl je Gerät für 30 Tage. Die Auswahl ist eine Selbstangabe innerhalb der Gruppe. Die App überspringt standardmässig nur die sendende Geräte-ID. Mit der Option «Auch an dieses Gerät senden» bezieht sie das sendende Gerät ein. Die individuellen Empfangsrechte bleiben wirksam. Die Anzahl der angenommenen Meldungen bezieht sich auf die Push-Dienste. Nach Abmeldung oder Entfernung kann sich ein Gerät neu anmelden. Die Lesebestätigung entsteht beim Öffnen einer Nachricht.

Die Web-Push-Bibliothek in [worker/lib](worker/lib/) enthält `@block65/webcrypto-web-push` 2.0.0 und `uint8array-extras` 1.6.0 unter MIT-Lizenz. Push-Ziele sind auf unterstützte Browserdienste beschränkt. Wenn der Dienst ein abgelaufenes Abonnement meldet, entfernt die App es. Bei einem eigenen Betrieb muss die Kontaktadresse im Worker zur verantwortlichen Person passen.

## Standort und Treffpunkt in Version 16

[worker/positions.js](worker/positions.js) verarbeitet die geschützten Anfragen an `/davos/api/positions`. Eine aktive Reiseanmeldung genügt zum Anzeigen. Die Freigabe erfordert ausserdem das registrierte Gerät. Die Sitzung speichert die aktuelle Kennung für Updates nur im Arbeitsspeicher. Bei einem Neustart muss man die Live-Ortung erneut starten.

- [davos/map/group.js](davos/map/group.js) fragt die sichtbare Gruppenkarte alle 15 Sekunden ab. Nach ausdrücklicher Freigabe aktualisiert sie die Position etwa alle 20 Sekunden, solange die App sichtbar ist. Bei einer Gerätesperre pausiert die Ortung.
- Die Datenbanktabelle `dv_positions` enthält je Name höchstens eine aktuelle Messung und einen einmaligen Punkt. Die App verwirft Messungen, die älter als zwei Minuten sind. Aktualisieren verlängert die Frist nicht. Ein beendeter oder abgelaufener Eintrag lässt sich mit einer verspäteten Messung nicht reaktivieren.
- Abgelaufene Punkte sind von der Abfrage ausgeschlossen. Die nächste Kartenabfrage oder Anmeldung räumt sie aus der Tabelle. Abmeldung, Geräteentfernung und Widerruf löschen zugehörige Punkte. Das Löschen der Nachricht löscht auch den damit verbundenen Einzelpunkt. Die Nachricht enthält keine automatisch erfassten Koordinaten.
- Ein ausdrücklich gesetzter Gruppentreffpunkt gehört zu `dv_entries` und bleibt bis zur Änderung oder Löschung bestehen. swisstopo liefert die Kartenbilder für den sichtbaren Ausschnitt. Freigaben über Google Maps werden separat verwaltet.
- [scripts/check-map.mjs](scripts/check-map.mjs) prüft mit fiktiven Daten die Geräteauswahl für Push, die Freigabefristen, Zugriffsrechte, das Entfernen von Punkten und die Abmeldung.

## Hilfe in Version 17

Die Reiseanmeldung schützt die Hilfebilder und das Video. Der Worker stellt die Dateien unter `/davos/hilfe/` bereit. Die Dateien werden bei Bedarf geladen. Die App merkt sich die ausgeblendete Einführung pro Browser über `dv26:guide-v17`. Der Link `/davos/#hilfe` funktioniert auch nach der Anmeldung. Ein Sprung aus der Hilfe vergibt keine Berechtigungen und sendet keine Nachricht.

## Website-Version 18 und Medien

Die beiden MP4-Dateien und die bebilderten Anleitungen gehören zum öffentlichen GitHub-Export vom 24. Dezember 2026. Beim lokalen Start sind beide Videos in der App eingebunden. Der Worker liefert sie nach der Reiseanmeldung in Blöcken zu 192 KiB. Mit `npm test` prüfst du die vollständigen Dateien, Sprünge innerhalb der Videos, den Filmspeicherknopf und die Zugriffsrechte.

- [Zimmer 11](davos/media/film.mp4) enthält den vollständigen dreiminütigen Film mit Barabend, für den Export neu komprimiert auf 704 × 396 Pixel mit Stereo-Ton. Das Vorschaubild stammt aus der Sesselliftszene.
- [Davos in 60 Sekunden](davos/help/demo.mp4) entspricht der in der App verwendeten Demo. Die neun Beispielbilder liegen unter [davos/help/images](davos/help/images/).
- Die Anmeldung der Website gilt für die dort eingebundenen Inhalte. Die Dateien in diesem öffentlichen Repository kann jeder herunterladen.

### Private Statusmeldungen

Die zusätzliche Schnittstelle verarbeitet ausschliesslich drei vorgegebene Statuswerte. Sie hat keinen Postfachzugriff und schreibt nichts an die Pinnwand. [Der Test](scripts/check-private-status.mjs) verwendet ein simuliertes Gerät. Die Datenbank enthält höchstens eine Statusbestätigung mit Zeitfenster, Zeitstempel und Ergebnis.

Die Funktion ist im Export deaktiviert. Sie erfordert ein vertrauenswürdiges Gateway, das die Identität prüft, eingehende Identitätsheader entfernt und verifizierte Angaben selbst setzt. Nur in dieser Umgebung darf `DAVOS_TRUSTED_MCP` aktiviert werden. Die Zuordnungen `DAVOS_STATUS_OWNER_HASH`, `DAVOS_STATUS_DEVICE_HASH` und `DAVOS_STATUS_CHAT` bleiben in der privaten Serverkonfiguration. Der öffentliche Export enthält weder diese Werte noch die produktiven Push-Schlüssel, Abonnements oder Chat-Links.

Die einmalige persönliche Abschlussmeldung gehört ausschliesslich zur Veröffentlichung der Originalseite. Beim Bauen oder Testen dieses Exports werden keine Geräte darüber benachrichtigt.

## Herkunft

Erster Export am 22. Dezember 2026 aus [Davos 2026](https://biberstein-it.com/davos/) mit Website-Version 14. Am 23. Dezember folgte Version 15 einschliesslich Gruppen-Push. Version 16 vom selben Tag ergänzt die Gruppenkarte und den Push-Versand zwischen Geräten mit gleichem Namen. Version 17 ergänzt die bebilderten Hilfethemen und den Videoplayer. Version 18 vom 23. Dezember enthält die private Statusfunktion. Der Export vom 24. Dezember ergänzt beide Videos und die öffentliche Handbuchfassung. Die gemeinsame Anmeldung und die Build-Skripte wurden auf Davos beschränkt. Alle übrigen Bereiche der Website, die produktive Konfiguration und die ursprüngliche Git-Historie sind getrennt geblieben. Es gibt keine automatische Veröffentlichung aus diesem Repository.

- Hotelbild © Davos Klosters Mountains
- [Leaflet-Lizenz](davos/map/leaflet/LICENSE) und [Lucide-Lizenz](davos/LICENSE-lucide)
- Karten von [swisstopo](https://www.swisstopo.admin.ch/), Ortsdaten aus den Adress- und Haltestellenregistern von [geo.admin.ch](https://www.geo.admin.ch/)
- Wetterdaten von [Open-Meteo](https://open-meteo.com/)
