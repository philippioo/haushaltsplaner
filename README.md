# Haushaltsplaner

Einnahmen, Ausgaben und Sparen pro Monat erfassen, als PDF ablegen und wieder einlesen.
Läuft als **Progressive Web App (PWA)**: im Browser öffnen, auf dem Handy als App installieren, funktioniert offline.

**Deine Daten bleiben auf deinem Gerät.** Es gibt keinen Server und kein Konto. Dieses Repository enthält nur den Code, nie Finanzdaten.

---

## Funktionen

| Bereich | Was es kann |
|---|---|
| **Monat** | Kennzahlen (Einnahmen, Ausgaben, Sparen, frei verfügbar, Sparquote, Fixkosten), „Wohin das Geld geht“, alle Buchungen nach Tagen, Notizen zum Monat |
| **Buchungen** | Anlegen, ändern, löschen. Art: Einnahme, Ausgabe, Sparen. Kategorie wird aus der Beschreibung vorgeschlagen. Optional mit Notiz. |
| **Fix** | Regelmäßige Buchungen (monatlich, alle 3/6/12 Monate, mit Enddatum), automatisch gebucht |
| **Jahr** | Monatsvergleich, Diagramm, Kategorien mit Monatsdurchschnitt |
| **Ablage** | PDF-Bericht (Monat, Zeitraum, Jahr), Import (PDF-Bericht, Backup, alte CSV), Backup, PC-Ordner |
| **Kategorien** | Eigene Kategorien, Stichwörter für die automatische Zuordnung, Umbenennen ändert alle Buchungen mit |

---

## Datenhaltung

- **Datenbank:** IndexedDB im Browser über [Dexie](https://dexie.org). Das ist eine echte Datenbank mit Tabellen und Indizes (Schema: [`docs/datenbank.md`](docs/datenbank.md)).
- **Beträge** werden in Cent als ganze Zahl gespeichert, deshalb gibt es keine Rundungsfehler.
- Die App bittet den Browser, die Daten **dauerhaft** zu speichern (`navigator.storage.persist`). Trotzdem gilt: **Löschst du die Browser-Daten oder deinstallierst die App, sind die Daten weg.** Mach regelmäßig ein Backup. Die App erinnert dich nach 7 Tagen.
- **Handy und PC** haben jeweils eigene Daten. Übertragen werden sie per Backup-Datei, siehe unten.

---

## Starten (lokal)

Voraussetzung: [Node.js](https://nodejs.org) 20 oder neuer.

```bash
npm install
npm run dev        # Entwicklung: http://localhost:5173/haushaltsplaner/
npm test           # Tests (Beträge, Duplikate, Wiederholungen, PDF hin und zurück)
npm run build      # fertige App in dist/
npm run preview    # gebaute App testen: http://localhost:4173/haushaltsplaner/
```

---

## Kostenlos veröffentlichen (GitHub Pages)

1. Auf GitHub ein **öffentliches** Repository `haushaltsplaner` anlegen.
2. Alle Dateien dieses Ordners hochladen, **ohne** `node_modules/` und `dist/`.
   - Per Browser: Auf der Repo-Seite „uploading an existing file“ öffnen und den Ordnerinhalt aus dem Finder hineinziehen. Vorher im Finder **⌘ + ⇧ + .** drücken, damit auch die versteckten Dateien `.github/` und `.gitignore` sichtbar sind und mitkommen.
   - Oder per Git: `git init && git add . && git commit -m "Start" && git remote add origin … && git push -u origin main`
3. Im Repo: **Settings → Pages → Build and deployment → Source: „GitHub Actions“**.
4. Der Workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) testet, baut und veröffentlicht automatisch bei jedem Push auf `main`.
5. Nach 1–2 Minuten läuft die App unter `https://<dein-name>.github.io/haushaltsplaner/`.

> Heißt dein Repo anders, ändere `base` in `vite.config.ts` und die Pfade in `index.html`.

### Auf dem Handy installieren (Android / Pixel)

1. Die Adresse in **Chrome** öffnen, nicht im Browser einer anderen App.
2. Menü **⋮ → „App installieren“** (oder „Zum Startbildschirm hinzufügen“).
3. Die App startet danach wie eine normale App, ohne Adressleiste, auch offline.

Auf dem iPhone: in Safari **Teilen → „Zum Home-Bildschirm“**.

---

## PC-Ordner-Workflow

Ein Browser darf aus Sicherheitsgründen nicht einfach auf deine Festplatte zugreifen. Die sauberste Lösung ohne Zusatzprogramm ist die **File System Access API**: Du wählst *einmal* einen Ordner aus, und nur auf diesen bekommt die App Zugriff.

**Geht in:** Chrome und Edge am Mac oder Windows-PC. **Nicht in:** Safari, Firefox, Handy. Dort nutzt du Herunterladen und „Datei auswählen“.

```
Haushalt/                     ← diesen Ordner in „Ablage → PC-Ordner“ wählen
├─ Inbox/                     PDFs/Backups hier hineinlegen → beim Öffnen erkannt
│  └─ Importiert/             erledigte Dateien wandern hierher
├─ Berichte/
│  └─ 2027/                   Haushalt_2027-01.pdf, Haushalt_2027.pdf …
└─ Backups/
   ├─ haushalt-aktuell.json   immer der neueste Stand
   └─ haushalt-backup-2027-01-31.json   ein Backup pro Tag
```

- **Berichte** werden direkt in `Berichte/<Jahr>/` gespeichert.
- **Backups** schreibt die App automatisch: beim Öffnen und ein paar Sekunden nach jeder Änderung.
- **Inbox:** Liegen neue Dateien darin, zeigt die App beim Start einen Hinweis. Nach dem Import wandern sie nach `Inbox/Importiert/`.
- Nach einem Browser-Neustart fragt Chrome evtl. einmal nach der Erlaubnis („Zugriff erlauben“).

**Warum kein Hintergrund-Watcher?** Ein Skript (Node/Python), das den Ordner überwacht, während die App *geschlossen* ist, kann nicht in die Browser-Datenbank schreiben. Das ginge nur mit einem eigenen Server und einer gemeinsamen Datenbank (z. B. später auf einem NAS). Ohne Server ist „beim Öffnen der App einlesen“ die sauberste Lösung.

---

## PDF-Export im Detail

Datei: [`src/export/pdfReport.ts`](src/export/pdfReport.ts), erzeugt mit [pdf-lib](https://pdf-lib.js.org) direkt im Browser.

Inhalt:
1. Kopf mit Zeitraum und Erstellungsdatum
2. Kennzahlen: Einnahmen, Ausgaben, Sparen, frei verfügbar, Sparquote, Fixkosten
3. Bei mehreren Monaten: Tabelle Monat für Monat
4. Ausgaben und Sparen nach Kategorie mit Anteil, dazu Einnahmen nach Kategorie
5. Alle Buchungen mit Datum, Beschreibung, Kategorie, Art, Betrag und Notiz
6. Notizen zu den Monaten
7. **Eingebettete Datei `haushalt-daten.json`** mit allen Buchungen des Zeitraums (PDF-Dateianhang)

Punkt 7 sorgt dafür, dass ein Bericht später **exakt** wieder eingelesen werden kann, ohne Texterkennung.

## PDF-Import im Detail

Datei: [`src/import/readFile.ts`](src/import/readFile.ts), gelesen mit [pdf.js](https://mozilla.github.io/pdf.js/).

1. **Eingebettete Daten vorhanden?** Dann werden sie 1:1 übernommen (Normalfall bei Berichten aus dieser App).
2. **Sonst Text-Fallback:** Die Buchungstabelle wird anhand der Spaltenpositionen gelesen (z. B. wenn das PDF neu gespeichert wurde und der Anhang verloren ging). Lange Beschreibungen können abgeschnitten sein, Notizen fehlen.
3. **Vorschau:** Jede Buchung wird markiert als
   - **Neu**: vorausgewählt
   - **Doppelt**: gleiche ID oder gleiches Datum, Art, Betrag und Text, abgewählt
   - **Ähnlich**: gleicher Betrag und Art, Datum ±3 Tage, ähnlicher Text, abgewählt (z. B. dieselbe Buchung auf zwei Geräten getrennt eingetragen)
4. Erst nach **Bestätigen** wird gespeichert. Die Datei wird per SHA-256 gemerkt, ein zweiter Import derselben Datei wird angezeigt.

**Grenzen (ehrlich):**
- Importiert werden **Berichte aus dieser App**, Backups und die CSV des alten Haushaltsplans. **Kontoauszüge oder Rechnungen fremder Firmen werden nicht erkannt.**
- **Gescannte PDFs** (Fotos von Papier) enthalten keinen Text. Die App meldet das. Dafür bräuchte es Texterkennung (OCR, z. B. tesseract.js). Die ist langsam und bei Beträgen fehleranfällig und deshalb bewusst nicht eingebaut.
- Für Bankdaten wäre ein **CSV-Export der Bank** viel zuverlässiger als PDF. Eine Erweiterung ist in `src/import/` vorbereitet.

---

## Backup und Gerätewechsel (Handy ↔ PC)

- **Backup sichern:** Am Handy öffnet sich das Teilen-Menü (z. B. an Google Drive oder per Mail an dich), am PC mit Ordner landet es in `Backups/`.
- **Backup einspielen** bietet zwei Wege:
  - **Zusammenführen:** fügt fehlende Buchungen hinzu, nichts wird überschrieben.
  - **Alles ersetzen:** dieses Gerät bekommt exakt den Stand des Backups. Gelöschte Buchungen verschwinden dann auch hier.
- Empfehlung: **Ein Hauptgerät (Handy)**, der PC holt sich bei Bedarf per „Alles ersetzen“ den aktuellen Stand.

## Umzug aus dem alten Haushaltsplan (Claude-Artifact)

Im alten Haushaltsplan unter „Buchungen“ auf **„CSV exportieren“** tippen. Die Datei hier unter **Ablage → Datei auswählen** importieren. Regelmäßige Buchungen stehen nicht in der CSV, die legst du unter **Fix** neu an.

---

## Projektstruktur

```
haushaltsplaner/
├─ README.md
├─ index.html                 Einstieg
├─ vite.config.ts             Build + PWA (Manifest, Offline-Cache)
├─ package.json / tsconfig.json
├─ .github/workflows/deploy.yml   Test, Build und Deploy auf GitHub Pages
├─ public/icons/              App-Icons
├─ docs/
│  ├─ datenbank.md            Tabellen und Felder
│  └─ import-export.md        Dateiformate (Backup, Bericht, CSV)
├─ src/
│  ├─ main.tsx · App.tsx · styles.css
│  ├─ db/          schema.ts (Dexie-Tabellen), repo.ts (alle Schreibzugriffe)
│  ├─ domain/      Typen, Beträge, Datum, Kategorien, Wiederholungen, Summen, Duplikate
│  ├─ export/      pdfReport.ts, backup.ts, formats.ts, download.ts
│  ├─ import/      readFile.ts (PDF/JSON/CSV), textReport.ts (Fallback), plan.ts (Vorschau), apply.ts
│  ├─ folder/      folder.ts (File System Access: Inbox, Berichte, Backups)
│  └─ ui/          Monat, Jahr, Fix, Ablage, Kategorien, Buchung, Import-Vorschau
└─ tests/          domain.test.ts, pdf.test.ts
```

## Technik

TypeScript · React 18 · Vite 6 · vite-plugin-pwa · Dexie 4 · pdf-lib · pdf.js · Vitest

## Datenschutz

Keine Analyse, kein Tracking, keine Server-Aufrufe. Schriften sind eingebaut, es wird nichts von Google & Co. nachgeladen. Die Seite selbst kommt von GitHub Pages, deine Daten verlassen das Gerät nur, wenn du ein Backup oder PDF teilst.
