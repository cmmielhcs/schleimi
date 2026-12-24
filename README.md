# Schleimi

**[Webseite mit Download](https://cmmielhcs.github.io/schleimi/)**

![Schleimi in verschiedenen Farben und mit Hüten](docs/schleimi.png)

Ein süßer Schleim, der auf deinem Windows-Desktop lebt: echter Weichkörper, hüpft über Fenster und Bildschirme und hört auf deine Stimme. Die Spracherkennung läuft komplett auf deinem PC (Whisper über die Grafikkarte).

- **Musik:** Songs und eigene Playlists auf Spotify, Warteschlange, Shuffle, Wiederholen, YouTube
- **PC:** Spiele und Apps starten, Browser bedienen, Lautstärke, Timer, Notizen, Wetter
- **Discord:** anrufen und Nachrichten schreiben, mit Rückfrage und ohne Token
- **Freunde:** Party per Einladungscode, dann sitzen eure Schleime auf beiden Bildschirmen nebeneinander. Fangen, Tanzen, Geschenke, Sprechblasen, zusammen schauen, Minispiele
- **Twitch und YouTube:** in den Chat schreiben, neuestes Video eines Kanals, Bescheid bei Livestreams, Vorspulen, Qualität
- **Eigene Befehle:** einmal im Browser vormachen, danach auf Zuruf wiederholen
- **Außerdem:** Level mit Belohnungen, Jahreszeiten, Zocker-Modus
- **Sprachen:** Deutsch und Englisch
- **Freiwillig:** KI-Gehirn mit eigenem Claude-API-Schlüssel, ab Werk aus

*English: a cute soft-body slime desktop pet for Windows with offline voice control in German and English. Setup steps below work the same; it starts in English on non-German systems.*

## Installieren

[Schleimi-Setup.exe herunterladen](https://github.com/cmmielhcs/schleimi/releases/latest/download/Schleimi-Setup.exe) (etwa 760 MB) und doppelklicken. Adminrechte braucht er nicht, entfernen kannst du ihn über Windows-Einstellungen > Apps.

Die Datei ist nicht signiert, deshalb warnt Windows beim ersten Start („Der Computer wurde durch Windows geschützt“). Weiter geht es mit „Weitere Informationen“ > „Trotzdem ausführen“.

*English: download, double-click, then “More info” > “Run anyway”, because the file is not code-signed.*

## Selbst bauen

Voraussetzungen: Windows 10/11 (64 Bit), [Node.js](https://nodejs.org) 22 oder neuer, eine Grafikkarte mit Vulkan empfohlen.

```powershell
git clone https://github.com/cmmielhcs/schleimi.git
cd schleimi
npm install
npm run setup
npm start
```

`npm run setup` lädt das Sprachmodell (574 MB) und baut den kleinen Windows-Helfer. Die fertige App baust du mit `npm run dist`, sie liegt danach in `dist/Schleimi-win32-x64`. Vorher Schleimi beenden. Den Installer baut `npm run setup-exe` nach `dist-setup/` (Quelle: `installer/Setup.cs`).

Einstellungen: Rechtsklick auf den Schleim. Alle Befehle: Einstellungen > Befehlsliste. Daten: `%USERPROFILE%\.schleimi`.

## Party und Datenschutz

Die Nachrichten einer Party laufen über öffentliche MQTT-Server (EMQX, als Reserve HiveMQ) und sind mit AES-256-GCM verschlüsselt. Der Schlüssel entsteht aus dem Einladungscode und verlässt die beteiligten PCs nicht. Übertragen werden Name, Aussehen, Lage, Aktionen und auf Wunsch der Status (Spiel und Song), nie der Bildschirm. Freunde können keine Befehle auf deinem PC auslösen. Die Suche nach Intros fragt SponsorBlock mit den ersten vier Zeichen eines Hashwerts.

## Entwickeln

- Tests: `npm test`. Testinstanz mit eigenem Datenordner (Git Bash): `test/t.sh start | "js" | stop`. Vor Tests mit Discord `call` und `send` durch Attrappen ersetzen.
- Neue Texte: deutscher Satz im Code, englische Fassung in `src/i18n/en.js`. `node test/i18n-check.js` findet fehlende.

## Webseite

Liegt in `docs/` und wird über GitHub Pages veröffentlicht. `node tools/site.js` kopiert Physik und Zeichencode des Schleims aus `src/overlay` hinein.

## Updates

Gebaute Apps holen signierte Updates von [schleimi-updates](https://github.com/cmmielhcs/schleimi-updates); abschaltbar unter Einstellungen > System. Lässt sich eine Version nicht starten, holt `boot.js` die vorige zurück.

Für eine eigene Fassung: `updateFeeds` in `package.json` ändern, `src/main/update-key.json` löschen und mit `node tools/release.js --key` einen eigenen Schlüssel erzeugen. `release-key/` niemals veröffentlichen. Neue Version: `version` und `notes` in `package.json` anpassen, dann `npm run release` (Ziel in `tools/publish.js`). Neue Electron-Version oder neue Pakete brauchen eine neue Installation.

## Lizenz

[MIT](LICENSE). Fremde Bestandteile: [THIRD-PARTY.md](THIRD-PARTY.md).
