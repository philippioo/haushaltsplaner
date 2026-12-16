# Datenbank-Schema

IndexedDB-Datenbank `haushaltsplaner`, verwaltet mit Dexie (`src/db/schema.ts`). Version 1.

## transactions (Buchungen)
| Feld | Typ | Beschreibung |
|---|---|---|
| `id` 🔑 | string | eindeutig (`t-…`, Wiederholung: `rec-<id>-<JJJJ-MM>`) |
| `date` 🔎 | string | `JJJJ-MM-TT` |
| `type` 🔎 | `in` \| `out` \| `save` | Einnahme, Ausgabe, Sparen |
| `amount` | number | **Cent**, immer positiv |
| `category` 🔎 | string | Name der Kategorie |
| `description` | string | Text |
| `note` | string? | Notiz, erscheint im PDF |
| `recurringId` 🔎 | string? | aus welcher Wiederholung |
| `recurringMonth` | string? | `JJJJ-MM` |
| `source` | `manual` \| `import` \| `recurring` \| `migration` | Herkunft |
| `fingerprint` 🔎 | string | `datum|art|cent|text-normalisiert`, für die Duplikaterkennung |
| `createdAt`, `updatedAt` | number | Zeitstempel (ms) |

## recurring (regelmäßige Buchungen)
`id` 🔑, `type`, `description`, `amount` (Cent), `category`, `day` (1–31, wird auf Monatsende gekürzt), `every` (1, 3, 6, 12), `start` (`JJJJ-MM`), `end?` (`JJJJ-MM`, einschließlich), `skip[]` (ausgelassene Monate, z. B. nach Löschen einer Buchung), `createdAt`.

## categories
`id` 🔑, `type` 🔎, `name`, `keywords` (kommagetrennt), `order` 🔎, `archived?`

## monthNotes
`month` 🔑 (`JJJJ-MM`), `text`, `updatedAt`

## imports (Import-Protokoll)
`id` 🔑, `hash` 🔎 (SHA-256 der Datei), `fileName`, `kind` (`report-pdf` \| `backup-json` \| `legacy-csv`), `importedAt`, `added`, `skipped`

## settings
`key` 🔑, `value`. Bekannte Schlüssel: `folderHandle` (gewählter PC-Ordner), `lastBackup`.

🔑 = Primärschlüssel, 🔎 = Index

## Rechenregeln
- **Frei verfügbar** = Einnahmen − Ausgaben − Sparen
- **Sparquote** = Sparen ÷ Einnahmen
- **Fixkosten** = Ausgaben aus regelmäßigen Buchungen

## Schema ändern
Nie `version(1)` ändern, sondern `this.version(2).stores({...}).upgrade(tx => …)` anhängen.
