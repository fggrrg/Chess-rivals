# Chess Rivals

Offline-Schach-App für Android: Spiele gegen Bots mit eigenem Charakter, stelle ihre Stärke per Elo-Slider ein und analysiere deine Partien danach Zug für Zug.

Alles läuft auf dem Handy, ohne Internet. Die Engine ist Stockfish 19 (Lite, WebAssembly).

## Features

- **13 Bot-Persönlichkeiten** plus ein **Custom-Bot**, jede mit eigenem Stil, Eröffnungsrepertoire und Sprüchen:

  | Bot | Stil |
  | --- | --- |
  | Alex – *The Balanced* | normal, menschlich, solide |
  | Bastion – *The Wall* | defensiv, tauscht ab, Königssicherheit |
  | Blaze – *The Attacker* | aggressiv, Königsangriff, Opfer, tauscht nie Damen |
  | Vex – *The Tactician* | taktisch, forcierende Züge, Komplikationen |
  | Professor Hale – *The Strategist* | positionell: Vorposten, Bauernstruktur, Läuferpaar |
  | Nova – *The Dynamo* | dynamisch: Initiative, Aktivität, Ungleichgewichte |
  | Gambit Gus – *The Romantic* | spielt nur Gambits |
  | Endgame Edna – *The Simplifier* | will so früh wie möglich ins Endspiel |
  | Hedgehog Hugo – *The Counterpuncher* | igelt sich ein und kontert |
  | Chaos Charlie – *The Wildcard* | unberechenbar und schräg |
  | Coach Mila – *The Mentor* | spielt sauber, warnt dich nach einem Patzer und bietet Zurücknehmen an |
  | Mimic Mo – *The Copycat* | spiegelt deine Züge, solange das nicht zu viel kostet |
  | Unit-7 – *The Engine* | reine Engine ohne Stil |

- **Elo-Slider von 400 bis 3000** pro Bot (die Einstellung wird gespeichert).
- **Custom-Bot**: Name, Emoji und Farbe frei wählbar, dazu Regler für Stärke, Aggression, Königssicherheit, Taktik, Positionsspiel, Abtausch, Opfer, Chaos und den Eröffnungsstil.
- **Besiegt-Anzeige**: Jede Bot-Karte zeigt, ob du den Bot schon geschlagen hast und bei welcher Elo zuletzt dein Rekord lag (auch als 🏆-Markierung am Slider).
- **Rivals Tower (Story-Modus)**: 20 Etagen in 5 Kapiteln, von Coach Mila (400) bis Unit-7 (2800), mit kleiner Story und bis zu 3 Sternen pro Etage.
- **Gauntlet (Roguelike)**: zufällige Gegner, die nach jedem Sieg 100 Elo stärker werden. Du hast 3 Leben, und nach jedem Sieg wählst du einen von 3 Boni (Extraleben, Hinweise, Zurücknahme, Weiß, schwächerer Gegner, Gegner selbst wählen). Hinweise und Zurücknahmen kosten Tokens. Pro Schwierigkeitsgrad wird ein Rekord gespeichert.
- **Taktikaufgaben**: 300 Puzzles (Rating 400 bis 2300), offline in der App. Im Modus **Rated** passt sich die Schwierigkeit an dein Puzzle-Rating an (Start bei 800): Wer löst, bekommt schwerere Aufgaben. Im Modus **Puzzle Climb** wird jede Aufgabe etwas schwerer als die vorige, und ein Fehler beendet den Lauf. Es gibt Hinweis, Lösung und „Analyze“ für jede Aufgabe.
- **Brilliant-Animation**: Ein brillantes Opfer wird schon während der Partie erkannt und gefeiert, ebenso im Review.
- **Export als .txt**: „Copy for chess.com“ kopiert die Partie als PGN, inklusive Anleitung zum Einfügen auf chess.com/analysis. „Save game as .txt“ speichert sie unter Documents/ChessRivals. Alle Partien lassen sich auf einmal exportieren (Settings).
- **Partien werden automatisch gespeichert.** Du kannst sie nachspielen, als PGN exportieren und teilen. Eine unfertige Partie lässt sich fortsetzen.
- **Game Review**: Jeder Zug bekommt eine Einstufung (Brilliant, Great, Best, Excellent, Good, Book, Inaccuracy, Mistake, Miss, Blunder). Dazu gibt es die Genauigkeit in Prozent, einen Bewertungsbalken, eine Bewertungskurve und den besten Zug als Pfeil mit Hauptvariante.
- **Analysebrett mit Live-Engine** (Top 3 Varianten). Während des Reviews kannst du eigene Varianten ausprobieren.
- **PGN- und FEN-Import**, um beliebige Partien analysieren zu lassen, auch aus anderen Apps.
- Während der Partie: Hinweis, Zurücknehmen und Remis anbieten (die Bots entscheiden je nach Charakter). Außerdem Aufgeben, Brett drehen, Bretthemen, Sounds und Vibration.

## Wie die Bots funktionieren

1. **Eröffnungsbuch**: Jeder Bot wählt aus rund 100 benannten Eröffnungslinien diejenigen, die zu seinem Stil passen (Gus: Gambits, Bastion: London/Caro-Kann/Berlin …).
2. **Stockfish** liefert danach für jede Stellung die 5 bis 12 besten Kandidatenzüge mit Bewertung.
3. **Persönlichkeitsschicht** (`src/bots/features.ts`, `src/bots/brain.ts`): Jeder Kandidat wird nach Merkmalen bewertet, zum Beispiel Opfer, Schach, Königsangriff, Abtausch, Damentausch, Vorposten, Bauernsturm, Mobilität oder Struktur. Die Gewichte der Persönlichkeit verschieben dann die Auswahl.
4. **Elo-Kalibrierung**: Die Elo-Einstellung bestimmt Suchtiefe, Zufälligkeit, die maximal erlaubte „Verschlechterung“ und die Fehlerrate. Schwache Bots stellen Figuren ein. Starke Bots machen nur subtile Ungenauigkeiten.

Die Elo ist an menschliche Online-Ratings angelehnt, aber nur grob geeicht. In Bot-gegen-Bot-Tests gewinnt ein 600 Punkte stärkerer Bot 90 bis 100 % der Partien.

## Wie die Taktikaufgaben entstehen

Die Puzzles sind selbst erzeugt (`scripts/gen_puzzles.py`, mit Stockfish und python-chess). Eine fremde Datenbank wird nicht verwendet.

1. Stockfish spielt Partien gegen sich selbst. Dabei werden gezielt **Fallen-Züge** eingebaut: Züge, die bei geringer Suchtiefe gut aussehen, bei Tiefe 10 aber verlieren.
2. Nach so einem Fehler wird geprüft, ob es **genau einen gewinnenden Zug** gibt. Die Lösung wird verlängert, solange die Antwort eindeutig bleibt, und endet, sobald das Material eingesammelt oder Matt gesetzt ist.
3. Die **Schwierigkeit** ergibt sich daraus, ab welcher Suchtiefe Stockfish die Lösung findet, wie lang sie ist und ob sie einen ruhigen Zug oder ein Opfer verlangt.
4. `scripts/build_puzzles.py` entfernt Duplikate, prüft jede Zugfolge auf Legalität und schreibt `public/puzzles.json`.

```bash
python3 scripts/gen_puzzles.py out.jsonl 60 4     # 60 Minuten, 4 Prozesse
python3 scripts/build_puzzles.py public/puzzles.json out.jsonl
```

## Zugbewertung

Grundlage ist der Verlust an Gewinnwahrscheinlichkeit gegenüber dem besten Engine-Zug:

| Einstufung | Bedingung |
| --- | --- |
| Best | Engine-Zug |
| Excellent | höchstens 2 % verloren |
| Good | höchstens 5 % |
| Inaccuracy | höchstens 10 % |
| Mistake | höchstens 20 % |
| Blunder | mehr als 20 % |
| Great | einziger guter Zug (die Alternative ist mindestens 15 % schlechter) |
| Brilliant | korrektes Figurenopfer, das die Stellung hält |
| Miss | eine große Gewinnchance verpasst |
| Book | Zug aus dem Eröffnungsbuch |

Die Genauigkeit wird nach der offenen Lichess-Formel berechnet. chess.com nutzt ein eigenes, nicht öffentliches Modell, deshalb weichen die Werte leicht ab.

## APK bauen

Bei jedem Push baut GitHub Actions automatisch eine signierte APK (`.github/workflows/android.yml`). Sie erscheint unter **Releases → latest** als `ChessRivals.apk` und zusätzlich als Workflow-Artefakt.

Installation auf dem Handy:

1. Die Release-Seite auf dem Handy öffnen und `ChessRivals.apk` herunterladen.
2. Installation aus unbekannten Quellen für den Browser bzw. Dateimanager erlauben.
3. Installieren. Spätere Builds lassen sich einfach drüber installieren, die Partien bleiben erhalten.

Lokal bauen (dafür brauchst du Node 24, JDK 21 und das Android SDK):

```bash
npm install
npm run build
npx cap sync android
cd android && ./gradlew assembleRelease
```

Im Browser entwickeln:

```bash
npm install
npm run dev
```

Tests:

```bash
npm test                                                  # Unit-Tests
SIM=elo SIM_LO=800 SIM_HI=1600 npx vitest run tests/simulate.test.ts      # Bot gegen Bot, Elo
SIM=style SIM_BOT=blaze npx vitest run tests/simulate.test.ts             # Stil-Statistik
```

Die Simulationen schreiben ihre Ergebnisse nach `sim.log`.

## Hinweise

- Der Signierschlüssel `android/app/chessrivals.keystore` liegt absichtlich im Repo, mit festem Passwort. So hat jede CI-APK dieselbe Signatur und lässt sich als Update installieren. Er ist nur für privates Sideloading gedacht, nicht für den Play Store.
- Lizenz: GPL-3.0. Grund dafür sind Stockfish und chessground; die Figuren sind das cburnett-Set.
