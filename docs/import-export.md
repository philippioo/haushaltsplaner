# Dateiformate

## Backup (`haushalt-backup-JJJJ-MM-TT.json`)
```json
{
  "app": "haushaltsplaner",
  "format": "backup",
  "version": 1,
  "exportedAt": "2027-01-31T18:45:00.000Z",
  "transactions": [ { "id": "t-…", "date": "2027-01-01", "type": "in", "amount": 218100, "category": "Gehalt", "description": "Gehalt", "source": "recurring", "...": "…" } ],
  "recurring": [ … ],
  "categories": [ … ],
  "monthNotes": [ { "month": "2027-01", "text": "…" } ]
}
```

## PDF-Bericht
Normales PDF zum Ablegen und Drucken. Als **Dateianhang** `haushalt-daten.json` enthält es:
```json
{ "app": "haushaltsplaner", "format": "report", "version": 1,
  "period": { "from": "2027-01-01", "to": "2027-01-31", "label": "Januar 2027" },
  "transactions": [ … ], "monthNotes": [ … ], "categories": [ … ] }
```
In Adobe Reader oder Chrome unter „Anhänge“ sichtbar. Metadaten: Schlüsselwörter `haushaltsplaner`, `report-v1`.

## CSV aus dem alten Haushaltsplan
```
Datum;Art;Beschreibung;Kategorie;Betrag
2027-01-01;Einnahme;"Gehalt Ricoh";"Gehalt";2181
2027-01-02;Ausgabe;"MacBook Rate";"Schulden & Raten";-170
```

## Was beim Import passiert
1. Datei erkennen (PDF / JSON / CSV), SHA-256 berechnen
2. Buchungen lesen (PDF: Anhang, sonst Text-Fallback)
3. Mit der Datenbank vergleichen: neu / doppelt / ähnlich
4. Vorschau, du wählst aus
5. Speichern, fehlende Kategorien anlegen, Notizen ergänzen, Import protokollieren
