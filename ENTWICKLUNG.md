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

Mit **Strg+C** beendest du die Vorschau. Dabei gehen die lokalen Einträge und hochgeladenen Bilder verloren. Bei belegtem Port hilft `npm run dev -- --port 5174`. Die App ruft Wetter und Karten online ab. Private WhatsApp-Links sind in der Vorschau deaktiviert. Initialen ersetzen die Porträts und ein Hinweis ersetzt den Film.

## Aufbau

| Pfad | Inhalt |
| --- | --- |
| [reise/reise.json](reise/reise.json) | Wiederverwendbare Reisedaten, Programm, Hotel, Links und alle 13 Packgegenstände |
| [reise/orte.geojson](reise/orte.geojson) | Sieben Ziele als GeoJSON mit Fusswegen und Routenlinks |
| [davos](davos/) | Anmeldeseite, App, Symbole, Hotelbild, Panorama, Manifest und Service Worker |
| [davos/ski-weather.js](davos/ski-weather.js) | Prognose für Berg und Tal und Berechnung der Skiwetterbewertung |
| [davos/wish](davos/wish/) | Fiktive Wetteransicht mit Sonnenaufgang |
| [davos/map](davos/map/) | Karte mit Leaflet, swisstopo und Ortsauswahl |
| [davos/admin](davos/admin/) | Verwaltung, ZIP- und Excel-Export, Offline-Album |
| [worker](worker/) | Anmeldungen, Sitzungen, Gruppen- und Verwaltungsfunktionen |
| [drizzle](drizzle/) | Drei SQL-Dateien mit der Tabellenstruktur für eine leere Datenbank |
| [scripts](scripts/) | Build, lokale Testumgebung und automatische Prüfungen |

Die Dateien im Ordner `reise` dokumentieren den Exportstand. Änderungen daran wirken sich weder auf den App-Code noch auf die Live-Seite aus.

## Betrieb und Datenschutz

`npm run build` erzeugt den Worker in `dist/server/index.js`. Lokal verwendet er eine SQLite-Datenbank im Arbeitsspeicher und einen temporären Objektspeicher. Der lokale Testserver lauscht ausschliesslich auf 127.0.0.1.

Die produktive App arbeitet mit einem Cloudflare Worker. Für einen separaten Server wären folgende Bindungen erforderlich.

| Name | Verwendung |
| --- | --- |
| `DB` | D1-Datenbank mit [Grundtabellen](drizzle/0000_davos.sql), [Löschrechten](drizzle/0001_davos_rights.sql) und [Gruppen-Push](drizzle/0003_davos_push.sql) |
| `DAVOS_VAPID_PUBLIC` | Öffentlicher Anwendungsschlüssel für Web Push, P-256 unkomprimiert im Base64url-Format |
| `DAVOS_VAPID_PRIVATE` | Privater VAPID-Schlüssel, nur als Servergeheimnis, im Base64url-Format |
| `BUCKET` | R2-Speicher für Albumfotos |
| `DAVOS_PASSWORD` | Gruppenpasswort |
| `PRIVATE_PAGE_PASSWORD` | Eigenständiges Passwort für die Verwaltung |
| `DAVOS_MEDIA_KEY` | Privater Schlüssel für die geschützten Medien, auch für den Anmeldeschutz erforderlich |
| `DAVOS_MOBILES` | JSON-Liste der vier Kontakte oder `[]` zur Deaktivierung der WhatsApp-Links |

Für neue Datenbanken darf anfangs nur die Verwaltung löschen. Zugangsdaten gehören in die Serverkonfiguration. Die Dateien mit privaten Medien, lokale Builds und Sicherungen stehen in [.gitignore](.gitignore). Für eine aktuelle Sicherung der Gruppendaten gibt es in der [geschützten Verwaltung](https://biberstein-it.com/privat/davos/) die Funktion **Gesamtsicherung**. Bewahre die ZIP-Datei separat und geschützt auf.

## Gruppen-Push in Version 15

Die Vorschau verwendet ein temporäres Schlüsselpaar und blockiert den Versand an externe Push-Dienste. Die Tests unter `npm test` prüfen vier simulierte Geräte ohne Versand an echte Personen. Für die Live-Funktion braucht es HTTPS, die oben genannten Bindungen und die Zustimmung der Empfänger. Die Nummer 0002 gehört zu einem separaten Website-Bereich und entfällt im Davos-Export.

Die App merkt sich die Namensauswahl je Gerät für 30 Tage. Die Auswahl ist eine Selbstangabe innerhalb der Gruppe. Die App verschickt nur an andere Namen mit aktivem Empfang. Nach Abmeldung oder Entfernung kann sich ein Gerät neu anmelden. Die Lesebestätigung entsteht beim Öffnen einer Nachricht.

Die Web-Push-Bibliothek in [worker/lib](worker/lib/) enthält `@block65/webcrypto-web-push` 2.0.0 und `uint8array-extras` 1.6.0 unter MIT-Lizenz. Push-Ziele sind auf unterstützte Browserdienste beschränkt. Wenn der Dienst ein abgelaufenes Abonnement meldet, entfernt die App es. Bei einem eigenen Betrieb muss die Kontaktadresse im Worker zur verantwortlichen Person passen.

## Herkunft

Erster Export am 22. Dezember 2026 aus [Davos 2026](https://biberstein-it.com/davos/) mit Website-Version 14. Am 23. Dezember folgte Version 15 einschliesslich Gruppen-Push. Die gemeinsame Anmeldung und die Build-Skripte wurden auf Davos beschränkt. Alle übrigen Bereiche der Website, die produktive Konfiguration und die ursprüngliche Git-Historie sind getrennt geblieben. Es gibt keine automatische Veröffentlichung aus diesem Repository.

- Hotelbild © Davos Klosters Mountains
- [Leaflet-Lizenz](davos/map/leaflet/LICENSE) und [Lucide-Lizenz](davos/LICENSE-lucide)
- Karten von [swisstopo](https://www.swisstopo.admin.ch/), Ortsdaten aus den Adress- und Haltestellenregistern von [geo.admin.ch](https://www.geo.admin.ch/)
- Wetterdaten von [Open-Meteo](https://open-meteo.com/)
