# Le Général – Napoleonische Schlachten aus der Ich-Perspektive des Generals

> *„Es ist nicht genug, dass man befiehlt. Man muss wissen, ob der Befehl angekommen ist –
> und ob er so ausgeführt wird, wie man ihn meinte.“*

**Le Général** ist ein historisches Kommandospiel: Du bist **General Wellington** bei
**Waterloo, 18. Juni 1815, 11:30 Uhr**. Du befiehlst keine Einheiten direkt – du schickst
**Adjutanten**, die über das Schlachtfeld reiten, den nächstunteren Befehlshaber erreichen,
der den Befehl **liest, auslegt und nach unten weitergibt**, bis er beim Bataillon ankommt.
Meldungen reisen denselben Weg zurück: Feindkontakt, Zustandsberichte, Bitten um
Nachschub. **Du weißt nur, was du selbst siehst oder gemeldet bekommst.**

![Genre](https://img.shields.io/badge/Genre-Historisches%20Kommandospiel-8c2f1d)
![Engine](https://img.shields.io/badge/Tech-Vanilla%20JS%20%2B%20Canvas-2e4a6b)
![Status](https://img.shields.io/badge/Status-Prototyp%20v0.1-b08d3e)

---

## Das Konzept

Die eigentliche Innovation ist die **historische Befehlskette als Kernmechanik**:

```mermaid
flowchart LR
    A[Du: General<br>+ Generalstab] -->|Adjutant reitet| B[Divisionsgeneral<br>liest & legt aus]
    B -->|Unterbefehl| C[Brigadier]
    C -->|Befehlsausführung| D[Bataillon / Batterie / Eskadron]
    D -->|Meldung reitet zurück| B
    B -->|Meldung| A
```

- **Befehlsverzögerung ist Echtzeit:** Ein Adjutant galoppiert 300 m/min. Willst du ein
  Bataillon 800 m entfernt umgruppieren lassen, vergehen Minuten, in denen alles passieren kann.
- **Offiziere haben Persönlichkeiten** (Initiative, Einsatzfreude, Befähigung): Ein aggressiver
  Divisionsgeneral übersteigert „Vorrücken" zum Angriff, ein schwacher verzögert und
  verliert den Zielpunkt aus den Augen.
- **Krieg im Nebel:** Sichtlinie von deinem Standpunkt, Verdeckung durch Hügel (Reverse Slope!),
  Wald und Gebäude. Gemeldete Feinde erscheinen als **veraltete Meldemarken**, die verblassen.
- **Natürliches Truppenverhalten:** Artillerie sucht sich selbst gute Feuerstellungen
  (Höhe + Sichtlinie), Infanterie bildet bei Kavallerienähe **selbstständig Carré**,
  Batterien ohne Munition senden Nachschubbitten, Truppen brechen bei Verlusten,
  Umgehung und Kavalleriedruck und fliehen – und können wiederappelliert werden.
- **Historische Truppengliederung:** Echte OOB (Order of Battle) mit echten Stärken,
  Kommandeuren und Regimentsnamen.

## Szenario v0.1: „Der Angriff des I. Korps"

18. Juni 1815, 11:30–14:00 Uhr. Napoleons *Grande Batterie* eröffnet das Feuer gegen
Wellingtons linken Flügel; d'Erlons I. Korps greift in massiven Kolonnen die Höhe an:
La Haye Sainte, der Sockel bei der Chaussee, die via Quatre Bras geschwächte Brigade
**Bylandt**, Pictons Veteranen hinter dem Rückhang, Uxbridges schwere Reiterei als
versteckte Reserve. **Halte die Linie bis 14:00 Uhr.**

Enthaltene historische Verbände (Auswahl): 2. NL Division (Bylandt, Sachsen-Weimar),
5. Division (Kempt, Pack), 5. Brigade (Halkett) mit der Garnison La Haye Sainte
(2. Leichtes Bataillon KGL, Major Baring), Haushalts- und Union-Brigade, Vandeleurs
Leichte Brigade, Rogers' RHA-Batterie – gegen die Divisionen **Quiot, Donzelot,
Marcognet und Durutte**, die Lanzenreiter **Jacquinots** und die *Grande Batterie*.

## Spielen

**Online (GitHub Pages):** Repo → *Settings → Pages → Deploy from a branch: `main` / `(root)*
– fertig, das Spiel braucht keinen Build-Schritt.

**Lokal** (ES-Module funktionieren nicht über `file://`):

```bash
git clone https://github.com/<dein-name>/Napoleon.git
cd Napoleon
python3 -m http.server 8000
# → http://localhost:8000
```

### Steuerung

| Eingabe | Wirkung |
| --- | --- |
| **Klick auf Verband / Karte** | Verband auswählen (eigene: Befehle, gemeldete Feinde: Erkundungsstand) |
| **Befehlspanel** | Halten · Vorrücken (100 m / 200 m / Zielpunkt) · Angriff · Rückzug · Formation · Kavallerie-Attacke · Artillerie-Stellung/Feuer · **„Meldung anfordern"** |
| **Minikarte / Karte klicken** | Zielpunkt für den laufenden Befehl setzen |
| **W A S D / Pfeile** | General reitet (Sicht!) – *Shift* = Galopp |
| **Mausrad** | Fernrohr (Zoom) |
| **Leertaste** | Pause |
| **I / II / III** | Zeitraffer (3×, 8×, 20×) |

**Tipp für den Einstieg:** Verbrate nicht die ersten Adjutanten. Reite zuerst ein Stück
die Linie ab und schau, was du siehst – und was du nur *glaubst*, zu wissen.

## Projektstruktur

```
Napoleon/
├── index.html              Screens (Aufstellung → Schlacht)
├── css/style.css           Papier-&-Tinte-Optik
└── js/
    ├── main.js             Bootstrap, Spielschleife, Eingabe
    ├── data/scenario_waterloo.js   Historische OOB, Karte, französischer Operationsplan
    ├── engine/
    │   ├── terrain.js      Höhenmodell, Sichtlinien (Reverse-Slope-Verdeckung!), Gelände
    │   ├── oob.js          Kommandobaum, Offizierspersönlichkeiten, Truppenzuordnung
    │   ├── units.js        Formationen, Bewegung, Feuer, Nahkampf, Moral, Flucht & Wiederappell
    │   └── sim.js          Adjutanten, Befehlsauslegung, Meldungswesen, Aufklärung, Feind-KI, Sieg
    ├── render/             painter (Terrain), renderer (Sicht + Nebel + Verbände), minimap
    └── ui/                 setup (Truppenzuordnung vor der Schlacht), hud (Befehlsgebung, Meldungen)
```

## Roadmap

- **v0.2 – Munition & Nachschub:** Batterie-Munition begrenzt, Nachschubzüge, Meldungen
  haben echte Konsequenzen (Bitten → Zuweisung).
- **v0.3 – Zweite Szenarien:** Austerlitz 1805 (Nebel, Pratzen), Wagram 1809 (als Österreicher),
  Einstieg in die Kommandobaum-Tiefe (Korps → Division → Brigade → Bataillon in voller Tiefe).
- **v0.4 – Mensch gegen Mensch:** Hotseat/EA-KI auch als französischer Spieler (Ney).
- **v0.5 – Adjutanten im Gefecht:** Reiter können abgefangen werden, Befehle kommen nie an;
  Signal­trupetten (Optische Telegraphie) als Alternative mit anderen Einschränkungen.
- **Irgendwann:** Modding-API für eigene Schlachten (alles Datengetrieben in `js/data/`).

## Historische Quellen

- Truppengliederung und Stärken: [*Waterloo campaign order of battle*](https://en.wikipedia.org/wiki/Waterloo_campaign_order_of_battle)
  (französische Regimenter exakt nach Archivlage), [*Brigade van Bylandt*](https://en.wikipedia.org/wiki/Brigade_van_Bylandt)
  (Bataillonsstärken), [*4th Cavalry Brigade*](https://en.wikipedia.org/wiki/4th_Cavalry_Brigade_(United_Kingdom)).
- Britische Bataillonsstärken sind Schätzungen (≈) nach Gelübde/Ausmusterungslisten
  (üblicherweise nach G. Adkin, *The Waterloo Companion*).
- Der Verlauf folgt den Ereignissen zwischen 11:30 und ca. 14:00: Eröffnung des
  Batteriefeuers, Kolonnenangriff, Gegenstoß der Brigade, **Tod Pictons** (als Ereignis
  im Spiel), Vorhalten der Linie.  Französische Reaktionsbefehle nutzten Lücken.
- Detailverfeinerungen willkommen – Issues mit Quellenangabe sind Gold wert.

## Lizenz

MIT – siehe [LICENSE](LICENSE). Historische Daten sind gemeinfrei.
