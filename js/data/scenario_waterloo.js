// ============================================================================
// Szenario: Waterloo, 18. Juni 1815 – Der Angriff des I. Korps (11:30 Uhr)
// ----------------------------------------------------------------------------
// Historische Truppengliederung (OB) nach:
//   - "Waterloo campaign order of battle" (en.wikipedia.org, Stand der
//     Regiments- und Bataillonsstärken aus den französischen Archiven)
//   - "Brigade van Bylandt" (en.wikipedia.org) – Bataillonsstärken 27. Jäger,
//     7. Linie, 5./7./8. Landwehr
//   - Britische Bataillonsstärken: beste Schätzung (≈), üblicherweise nach
//     Adkin, "The Waterloo Companion".
// Koordinaten: 1 Einheit = 1 Meter. y=0 ist NORDEN (alliierte Seite),
// y wächst nach Süden (französische Seite).
// ============================================================================

export const WATERLOO = {
  id: 'waterloo-1815',
  name: 'Waterloo – Angriff des I. Korps',
  date: '18. Juni 1815',
  startHour: 11.5,               // 11:30 Uhr
  endHour: 14.0,                 // alliierter Sieg, wenn bis 14:00 kein Durchbruch
  playerSide: 'allied',
  victory: {
    breakthroughY: 720,          // Franzosen nördlich dieser Linie = Durchbruch
    holdMinutes: 3               // ... wenn sie sich 3 Minuten dort halten
  },
  map: {
    width: 3200, height: 2400, cell: 25,
    heightBase: { north: 9, valley: 3, south: 6, yNorth: 700, yValley: 1400, ySouth: 2000 },
    ridges: [
      { x1: 0, y1: 780, x2: 3200, y2: 780, amp: 14, sigma: 110 },   // Höhenrücken Mont-Saint-Jean
      { x1: 0, y1: 1750, x2: 3200, y2: 1750, amp: 13, sigma: 130 }   // Rückhang La Belle Alliance
    ],
    bumps: [
      { x: 700, y: 1050, amp: 4, sigma: 70 },    // Hügelsporn bei Hougoumont
      { x: 1600, y: 1045, amp: 2.5, sigma: 45 }, // leichter Sockel bei La Haye Sainte
      { x: 1600, y: 330, amp: 6, sigma: 420 },   // Plateau von Mont-Saint-Jean (Dorf)
      { x: 2650, y: 930, amp: 2, sigma: 55 }     // Papelotte-Sporn
    ],
    woods: [
      { x: 480, y: 1650, r: 260, label: 'Bois de Bossu' },
      { x: 3120, y: 1450, r: 300, label: 'Bois de Paris' },
      { x: 700, y: 1090, r: 60, label: 'Hougoumont-Garten' },
      { x: 1620, y: 1140, r: 40, label: 'LHS-Garten' }
    ],
    roads: [
      { name: 'Chaussee Charleroi–Brüssel', pts: [[1600, 0], [1600, 2400]], w: 10 },
      { name: 'Ohain-Straße', pts: [[0, 800], [1100, 805], [1600, 800], [2400, 802], [3200, 800]], w: 7 }
    ],
    farms: [
      { id: 'hougomont', label: 'Hougoumont', x: 700, y: 1050, r: 55 },
      { id: 'lhs', label: 'La Haye Sainte', x: 1600, y: 1045, r: 40 },
      { id: 'papelotte', label: 'Papelotte', x: 2650, y: 930, r: 40 },
      { id: 'smohain', label: 'Smohain', x: 2870, y: 975, r: 35 },
      { id: 'belle-alliance', label: 'La Belle Alliance', x: 1600, y: 1850, r: 40 },
      { id: 'mont-st-jean', label: 'Mont-Saint-Jean', x: 1520, y: 300, r: 45 }
    ],
    hedges: [
      { x1: 850, y1: 858, x2: 1500, y2: 858 },
      { x1: 1700, y1: 858, x2: 2450, y2: 858 }
    ]
  },
  deployZones: {
    allied: { x1: 350, y1: 500, x2: 2950, y2: 900 },
    french: { x1: 400, y1: 1250, x2: 3100, y2: 2100 }
  },
  generalStart: { x: 1600, y: 760 }, // Wellington am Wegkreuz (Ulmenbaum)

  // ==========================================================================
  // ALLIIERTE GLIEDERUNG (Spieler = Wellington)
  // ==========================================================================
  oob: {
    allied: {
      id: 'a-army', name: 'Alliierte Armee', type: 'army',
      officer: { name: 'Arthur Wellington, Herzog von Wellington', rank: 'General', aggression: 0.4, competence: 0.95, initiative: 0.85 },
      children: [
        {
          id: 'a-div-perponcher', name: '2. Niederländische Division', type: 'division',
          officer: { name: 'Henri Perponcher-Sedlnitzky', rank: 'Generalleutnant', aggression: 0.5, competence: 0.7, initiative: 0.8 },
          children: [
            {
              id: 'a-bde-bylandt', name: '1. Brigade (Bylandt)', type: 'brigade',
              officer: { name: 'Davy van Bylandt', rank: 'Generalmajor', aggression: 0.35, competence: 0.5, initiative: 0.4 },
              units: [
                { id: 'u-nl-27j', name: '27. Bataillon Jäger', type: 'inf', sub: 'light', strength: 550, cmdr: 'Oberst Grunebosch', pos: { x: 1620, y: 870 }, facing: Math.PI / 2, note: '≈' },
                { id: 'u-nl-7l', name: '7. Bataillon Linie', type: 'inf', sub: 'line', strength: 701, cmdr: 'Oberst van den Sande', pos: { x: 1750, y: 880 }, facing: Math.PI / 2 },
                { id: 'u-nl-5m', name: '5. Bataillon Landwehr', type: 'inf', sub: 'militia', strength: 220, cmdr: 'Oberst Westenberg', pos: { x: 1590, y: 890 }, facing: Math.PI / 2, note: 'durch Quatre Bras schwer mitgenommen' },
                { id: 'u-nl-7m', name: '7. Bataillon Landwehr', type: 'inf', sub: 'militia', strength: 675, cmdr: 'Oberst Singendonck', pos: { x: 1830, y: 880 }, facing: Math.PI / 2 },
                { id: 'u-nl-8m', name: '8. Bataillon Landwehr', type: 'inf', sub: 'militia', strength: 566, cmdr: 'Oberst de Jongh', pos: { x: 1900, y: 890 }, facing: Math.PI / 2 }
              ]
            },
            {
              id: 'a-bde-weimar', name: 'Detachement Sachsen-Weimar (Ostflügel)', type: 'brigade',
              officer: { name: 'Prinz Bernhard von Sachsen-Weimar', rank: 'Generalmajor', aggression: 0.45, competence: 0.6, initiative: 0.7 },
              units: [
                { id: 'u-or-28', name: '28. Orange-Regiment', type: 'inf', sub: 'line', strength: 620, cmdr: 'Oberst d’Aubigny', pos: { x: 2650, y: 930 }, facing: Math.PI / 2, garrison: 'papelotte', note: '≈' },
                { id: 'u-nas-1', name: '1. Bataillon, 2. Nassau-IR', type: 'inf', sub: 'line', strength: 690, cmdr: 'Maj. Winkelmann', pos: { x: 2530, y: 950 }, facing: Math.PI / 2, note: '≈' },
                { id: 'u-nas-3', name: '3. Bataillon, 2. Nassau-IR', type: 'inf', sub: 'line', strength: 680, cmdr: 'Maj. Röder', pos: { x: 2860, y: 970 }, facing: Math.PI / 2, garrison: 'smohain', note: '≈' }
              ]
            }
          ]
        },
        {
          id: 'a-div-5th', name: '5. (Britische) Division', type: 'division',
          officer: { name: 'Thomas Picton', rank: 'Generalleutnant', aggression: 0.8, competence: 0.9, initiative: 0.7 },
          children: [
            {
              id: 'a-bde-kempt', name: '8. Brigade (Kempt)', type: 'brigade',
              officer: { name: 'James Kempt', rank: 'Generalmajor', aggression: 0.6, competence: 0.75, initiative: 0.5 },
              units: [
                { id: 'u-en-28', name: '1/28th (North Gloucesters) Foot', type: 'inf', sub: 'veteran', strength: 400, cmdr: 'Maj. Whylock', pos: { x: 1300, y: 720 }, facing: Math.PI / 2, note: '≈' },
                { id: 'u-en-32', name: '1/32nd (Cornwall) Foot', type: 'inf', sub: 'line', strength: 550, cmdr: 'Maj. Hare', pos: { x: 1420, y: 715 }, facing: Math.PI / 2, note: '≈' },
                { id: 'u-en-79', name: '79th (Cameron Highlanders)', type: 'inf', sub: 'veteran', strength: 600, cmdr: 'LtCol. Neil Douglas', pos: { x: 1520, y: 730 }, facing: Math.PI / 2, note: '≈' },
                { id: 'u-en-95', name: '1/95th Rifles (Teile, Sandgrube)', type: 'inf', sub: 'light', strength: 300, cmdr: 'Maj. William Stuart', pos: { x: 1560, y: 905 }, facing: Math.PI / 2, note: '≈' }
              ]
            },
            {
              id: 'a-bde-pack', name: '9. Brigade (Pack)', type: 'brigade',
              officer: { name: 'Dennis Pack', rank: 'Generalmajor', aggression: 0.5, competence: 0.7, initiative: 0.5 },
              units: [
                { id: 'u-en-1st', name: '3/1st (Royal Scots) Foot', type: 'inf', sub: 'line', strength: 400, cmdr: 'LtCol. Stirling', pos: { x: 1980, y: 725 }, facing: Math.PI / 2, note: '≈' },
                { id: 'u-en-42', name: '42nd (Black Watch)', type: 'inf', sub: 'veteran', strength: 575, cmdr: 'Maj. Campbell', pos: { x: 2090, y: 720 }, facing: Math.PI / 2, note: '≈' },
                { id: 'u-en-44', name: '2/44th (East Essex) Foot', type: 'inf', sub: 'line', strength: 400, cmdr: 'LtCol. Maberly', pos: { x: 2190, y: 730 }, facing: Math.PI / 2, note: '≈' },
                { id: 'u-en-92', name: '92nd (Gordon Highlanders)', type: 'inf', sub: 'veteran', strength: 525, cmdr: 'LtCol. John Cameron', pos: { x: 2280, y: 720 }, facing: Math.PI / 2, note: '≈' }
              ]
            }
          ]
        },
        {
          id: 'a-div-3rd', name: '3. Division (nur linke Flügelbrigade anwesend)', type: 'division',
          officer: { name: 'Charles Alten', rank: 'Generalleutnant', aggression: 0.4, competence: 0.7, initiative: 0.4 },
          children: [
            {
              id: 'a-bde-halkett', name: '5. Brigade (Halkett) + Garnison La Haye Sainte', type: 'brigade',
              officer: { name: 'Colin Halkett', rank: 'Generalmajor', aggression: 0.5, competence: 0.65, initiative: 0.5 },
              units: [
                { id: 'u-kgll-2', name: '2. Leichtes Bataillon KGL', type: 'inf', sub: 'veteran', strength: 400, cmdr: 'Maj. Georg Baring', pos: { x: 1600, y: 1045 }, facing: Math.PI / 2, garrison: 'lhs' },
                { id: 'u-en-30', name: '2/30th (Cambridgeshire) Foot', type: 'inf', sub: 'line', strength: 550, cmdr: 'Maj. Mauleverer', pos: { x: 1400, y: 700 }, facing: Math.PI / 2, note: '≈' },
                { id: 'u-en-73', name: '2/73rd (Perthshire) Foot', type: 'inf', sub: 'line', strength: 420, cmdr: 'Maj. Cope Hammersley', pos: { x: 1500, y: 690 }, facing: Math.PI / 2, note: '≈' }
              ]
            }
          ]
        },
        {
          id: 'a-cavcorps', name: 'Kavallerie-Korps (Uxbridge)', type: 'division',
          officer: { name: 'William Uxbridge, Earl of Uxbridge', rank: 'Generalleutnant', aggression: 0.55, competence: 0.75, initiative: 0.6 },
          children: [
            {
              id: 'a-bde-somerset', name: '1. (Leib-)Kavalleriebrigade', type: 'brigade',
              officer: { name: 'Lord Edward Somerset', rank: 'Generalmajor', aggression: 0.5, competence: 0.7, initiative: 0.4 },
              units: [
                { id: 'u-lg-1', name: '1st Life Guards', type: 'cav', sub: 'guard', strength: 230, cmdr: 'LtCol. Fane', pos: { x: 1450, y: 620 }, facing: Math.PI / 2 },
                { id: 'u-lg-2', name: '2nd Life Guards', type: 'cav', sub: 'guard', strength: 230, cmdr: 'LtCol. Wood', pos: { x: 1520, y: 640 }, facing: Math.PI / 2 },
                { id: 'u-rhg', name: 'Royal Horse Guards', type: 'cav', sub: 'guard', strength: 240, cmdr: 'LtCol. Fuller', pos: { x: 1390, y: 640 }, facing: Math.PI / 2 },
                { id: 'u-kgld-1', name: '1st Dragoner-Regt. KGL', type: 'cav', sub: 'line', strength: 450, cmdr: 'Maj. von Hüser', pos: { x: 1330, y: 620 }, facing: Math.PI / 2 }
              ]
            },
            {
              id: 'a-bde-ponsonby', name: '2. Union Brigade', type: 'brigade',
              officer: { name: 'William Ponsonby', rank: 'Generalmajor', aggression: 0.7, competence: 0.6, initiative: 0.6 },
              units: [
                { id: 'u-en-1rd', name: '1st (Royal) Dragoons', type: 'cav', sub: 'line', strength: 400, cmdr: 'LtCol. Hodge', pos: { x: 1850, y: 600 }, facing: Math.PI / 2 },
                { id: 'u-en-greys', name: '2nd (Scots Greys) Dragoons', type: 'cav', sub: 'line', strength: 390, cmdr: 'Maj. Hamilton', pos: { x: 1950, y: 610 }, facing: Math.PI / 2 },
                { id: 'u-en-6id', name: '6th (Inniskilling) Dragoons', type: 'cav', sub: 'line', strength: 400, cmdr: 'LtCol. Muter', pos: { x: 2030, y: 600 }, facing: Math.PI / 2 }
              ]
            },
            {
              id: 'a-bde-vandeleur', name: '4. Leichte Kavalleriebrigade (Vandeleur)', type: 'brigade',
              officer: { name: 'John Ormsby Vandeleur', rank: 'Generalmajor', aggression: 0.5, competence: 0.65, initiative: 0.5 },
              units: [
                { id: 'u-en-11ld', name: '11th Light Dragoons', type: 'cav', sub: 'line', strength: 350, cmdr: 'LtCol. Hodge', pos: { x: 2350, y: 640 }, facing: Math.PI / 2, note: '≈' },
                { id: 'u-en-12ld', name: '12th Light Dragoons', type: 'cav', sub: 'line', strength: 330, cmdr: 'LtCol. Hill', pos: { x: 2430, y: 650 }, facing: Math.PI / 2, note: '≈' },
                { id: 'u-en-16ld', name: '16th Light Dragoons', type: 'cav', sub: 'line', strength: 330, cmdr: 'Maj. Hay', pos: { x: 2510, y: 640 }, facing: Math.PI / 2, note: '≈' },
                { id: 'u-kglh-1', name: '1st Husaren-Regt. KGL', type: 'cav', sub: 'line', strength: 350, cmdr: 'Maj. von dem Borne', pos: { x: 2590, y: 650 }, facing: Math.PI / 2, note: '≈' }
              ]
            }
          ]
        },
        {
          id: 'a-art-reserve', name: 'Artillerie (Verbände des linken Flügels)', type: 'division',
          officer: { name: 'Augustus Frazer', rank: 'Oberst (RHA)', aggression: 0.4, competence: 0.7, initiative: 0.6 },
          children: [
            {
              id: 'a-bde-rha', name: 'Batterien am linken Flügel', type: 'brigade',
              officer: { name: 'Cavalié Mercer (Provost)', rank: 'Hauptmann', aggression: 0.3, competence: 0.7, initiative: 0.5 },
              units: [
                { id: 'u-rha-rogers', name: 'Rogers’ Troop, Royal Horse Artillery', type: 'art', sub: 'line', strength: 6, guns: 6, cmdr: 'Hptm. G. Rogers', pos: { x: 1740, y: 800 }, facing: Math.PI / 2, note: '6 × 9-pfündige, Stärke ≈' }
              ]
            }
          ]
        }
      ]
    },

    // ========================================================================
    // FRANZÖSISCHE GLIEDERUNG (Gegner, I. Korps d'Erlon + Grande Batterie)
    // ========================================================================
    french: {
      id: 'f-army', name: 'Armée du Nord (linker Flügel)', type: 'army',
      officer: { name: 'Napoléon Bonaparte (bei Rossomme) / Michel Ney (vorn)', rank: 'Kaiser / Marschall', aggression: 1.0, competence: 0.6, initiative: 0.9 },
      children: [
        {
          id: 'f-corps-1', name: 'I. Korps (d’Erlon)', type: 'division',
          officer: { name: 'Jean-Baptiste Drouet d’Erlon', rank: 'General der Division', aggression: 0.5, competence: 0.6, initiative: 0.5 },
          children: [
            {
              id: 'f-div-quiot', name: '1. Division (Quiot)', type: 'brigade',
              officer: { name: 'Joachim-Jérôme Quiot du Passage', rank: 'General der Division', aggression: 0.7, competence: 0.7, initiative: 0.6 },
              units: [
                { id: 'u-fr-54', name: 'I./II. 54e RI', type: 'inf', sub: 'line', strength: 921, cmdr: 'Col. Charlet', pos: { x: 1540, y: 1965 }, facing: -Math.PI / 2, formation: 'column' },
                { id: 'u-fr-55', name: 'I./II. 55e RI', type: 'inf', sub: 'line', strength: 1103, cmdr: 'Col. Monneret', pos: { x: 1620, y: 1975 }, facing: -Math.PI / 2, formation: 'column' },
                { id: 'u-fr-28', name: 'I./II. 28e RI', type: 'inf', sub: 'line', strength: 856, cmdr: 'Col. de Saint-Michel', pos: { x: 1300, y: 1985 }, facing: -Math.PI / 2, formation: 'column' },
                { id: 'u-fr-105', name: 'I./II. 105e RI', type: 'inf', sub: 'line', strength: 941, cmdr: 'Col. Genty', pos: { x: 1380, y: 1995 }, facing: -Math.PI / 2, formation: 'column' },
                { id: 'u-fr-bat-quiot', name: '20e Kp., 6e Art. à pied (6×6pdr, 2 Haubitzen)', type: 'art', sub: 'line', strength: 8, guns: 8, cmdr: 'Cpt. Hamelin', pos: { x: 1500, y: 2060 }, facing: -Math.PI / 2 }
              ]
            },
            {
              id: 'f-div-donzelot', name: '2. Division (Donzelot)', type: 'brigade',
              officer: { name: 'François-Xavier Donzelot', rank: 'General der Division', aggression: 0.6, competence: 0.7, initiative: 0.5 },
              units: [
                { id: 'u-fr-13', name: 'I.–III. 13e Légère', type: 'inf', sub: 'light', strength: 1814, cmdr: 'Col. Gougeon', pos: { x: 800, y: 1995 }, facing: -Math.PI / 2, formation: 'column' },
                { id: 'u-fr-17', name: 'I./II. 17e RI', type: 'inf', sub: 'line', strength: 1012, cmdr: 'Col. Gueurel', pos: { x: 950, y: 1975 }, facing: -Math.PI / 2, formation: 'column' },
                { id: 'u-fr-19', name: 'I./II. 19e RI', type: 'inf', sub: 'line', strength: 989, cmdr: 'Col. Trupel', pos: { x: 1050, y: 1985 }, facing: -Math.PI / 2, formation: 'column' },
                { id: 'u-fr-51', name: 'I./II. 51e RI', type: 'inf', sub: 'line', strength: 1126, cmdr: 'Col. Rignon', pos: { x: 1150, y: 1995 }, facing: -Math.PI / 2, formation: 'column' },
                { id: 'u-fr-bat-donz', name: '10e Kp., 6e Art. à pied (6×6pdr, 2 Haubitzen)', type: 'art', sub: 'line', strength: 8, guns: 8, cmdr: 'Cpt. Cantin', pos: { x: 1000, y: 2075 }, facing: -Math.PI / 2 }
              ]
            },
            {
              id: 'f-div-marcognet', name: '3. Division (Marcognet)', type: 'brigade',
              officer: { name: 'Pierre-Louis Binet de Marcognet', rank: 'General der Division', aggression: 0.6, competence: 0.6, initiative: 0.5 },
              units: [
                { id: 'u-fr-21', name: 'I./II. 21e RI', type: 'inf', sub: 'line', strength: 996, cmdr: 'Col. Carré', pos: { x: 1950, y: 1985 }, facing: -Math.PI / 2, formation: 'column' },
                { id: 'u-fr-46', name: 'I./II. 46e RI', type: 'inf', sub: 'line', strength: 845, cmdr: 'Col. Dupré', pos: { x: 2050, y: 1995 }, facing: -Math.PI / 2, formation: 'column' },
                { id: 'u-fr-25', name: 'I./II. 25e RI', type: 'inf', sub: 'line', strength: 934, cmdr: 'Col. Gromety', pos: { x: 2150, y: 1985 }, facing: -Math.PI / 2, formation: 'column' },
                { id: 'u-fr-45', name: 'I./II. 45e RI', type: 'inf', sub: 'veteran', strength: 960, cmdr: 'Col. Chapuzet', pos: { x: 2250, y: 1995 }, facing: -Math.PI / 2, formation: 'column' },
                { id: 'u-fr-bat-marc', name: '19e Kp., 6e Art. à pied (6×6pdr, 2 Haubitzen)', type: 'art', sub: 'line', strength: 8, guns: 8, cmdr: 'Cpt. Emon', pos: { x: 2100, y: 2070 }, facing: -Math.PI / 2 }
              ]
            },
            {
              id: 'f-div-durutte', name: '4. Division (Durutte)', type: 'brigade',
              officer: { name: 'Pierre François Joseph Durutte', rank: 'General der Division', aggression: 0.5, competence: 0.7, initiative: 0.6 },
              units: [
                { id: 'u-fr-8', name: 'I./II. 8e RI', type: 'inf', sub: 'line', strength: 943, cmdr: 'Col. Ruelle', pos: { x: 2480, y: 1965 }, facing: -Math.PI / 2, formation: 'column' },
                { id: 'u-fr-29', name: 'I./II. 29e RI', type: 'inf', sub: 'line', strength: 1106, cmdr: 'Col. Rousselot', pos: { x: 2580, y: 1975 }, facing: -Math.PI / 2, formation: 'column' },
                { id: 'u-fr-85', name: 'I./II. 85e RI', type: 'inf', sub: 'line', strength: 591, cmdr: 'Col. Masson', pos: { x: 2700, y: 1985 }, facing: -Math.PI / 2, formation: 'column' },
                { id: 'u-fr-95', name: 'I./II. 95e RI', type: 'inf', sub: 'line', strength: 1060, cmdr: 'Col. Garnier', pos: { x: 2800, y: 1995 }, facing: -Math.PI / 2, formation: 'column' },
                { id: 'u-fr-bat-dur', name: '9e Kp., 6e Art. à pied (4×6pdr, 2 Haubitzen)', type: 'art', sub: 'line', strength: 6, guns: 6, cmdr: 'Cpt. Bourgeois', pos: { x: 2650, y: 2060 }, facing: -Math.PI / 2 }
              ]
            }
          ]
        },
        {
          id: 'f-cav-jacquinot', name: '1. Kavallerie-Division (Jacquinot)', type: 'division',
          officer: { name: 'Charles Claude Jacquinot', rank: 'General der Division', aggression: 0.5, competence: 0.7, initiative: 0.7 },
          children: [
            {
              id: 'f-bde-bruno', name: '1. Brigade (Bruno)', type: 'brigade',
              officer: { name: 'Adrien-François de Bruno', rank: 'General de Brigade', aggression: 0.55, competence: 0.65, initiative: 0.6 },
              units: [
                { id: 'u-fr-7h', name: '7e Régiment de Hussards', type: 'cav', sub: 'line', strength: 411, cmdr: 'Col. Marbot', pos: { x: 2950, y: 1650 }, facing: -Math.PI / 2 },
                { id: 'u-fr-3ch', name: '3e Chasseurs-à-Cheval', type: 'cav', sub: 'line', strength: 336, cmdr: 'Col. de la Woestine', pos: { x: 3050, y: 1680 }, facing: -Math.PI / 2 }
              ]
            },
            {
              id: 'f-bde-gobrecht', name: '2. Brigade (Gobrecht)', type: 'brigade',
              officer: { name: 'Martin Gobrecht', rank: 'General de Brigade', aggression: 0.55, competence: 0.65, initiative: 0.6 },
              units: [
                { id: 'u-fr-3l', name: '3e Chevaux-légers (Lanzenreiter)', type: 'cav', sub: 'line', strength: 379, cmdr: 'Col. Martique', pos: { x: 3120, y: 1600 }, facing: -Math.PI / 2 },
                { id: 'u-fr-4l', name: '4e Chevaux-légers (Lanzenreiter)', type: 'cav', sub: 'line', strength: 274, cmdr: 'Col. Bro', pos: { x: 3160, y: 1700 }, facing: -Math.PI / 2 }
              ]
            }
          ]
        },
        {
          id: 'f-grand-battery', name: 'Grande Batterie (Ruty)', type: 'division',
          officer: { name: 'Charles-Étienne Ruty', rank: 'General der Division (Artillerie)', aggression: 0.4, competence: 0.75, initiative: 0.5 },
          children: [
            {
              id: 'f-bde-battery', name: 'Schwere Batterien (abstrahiert: 24 Geschütze)', type: 'brigade',
              officer: { name: 'Stab der Grande Batterie', rank: '–', aggression: 0.4, competence: 0.7, initiative: 0.4 },
              units: [
                { id: 'u-fr-gb1', name: 'Batterie A (8 × 12-pfündig)', type: 'art', sub: 'guard', strength: 8, guns: 8, cmdr: '–', pos: { x: 1250, y: 1300 }, facing: -Math.PI / 2 },
                { id: 'u-fr-gb2', name: 'Batterie B (8 × 12-pfündig)', type: 'art', sub: 'guard', strength: 8, guns: 8, cmdr: '–', pos: { x: 1600, y: 1320 }, facing: -Math.PI / 2 },
                { id: 'u-fr-gb3', name: 'Batterie C (8 × 12-pfündig)', type: 'art', sub: 'guard', strength: 8, guns: 8, cmdr: '–', pos: { x: 1950, y: 1310 }, facing: -Math.PI / 2 }
              ]
            }
          ]
        }
      ]
    }
  },

  // ==========================================================================
  // Französischer Operationsplan (wird über dieselbe Befehlskette abgewickelt:
  // Befehle reiten von der Armee über Divisionen zu den Bataillonen)
  // t = Minuten nach 11:30
  // ==========================================================================
  frenchPlan: [
    { t: 20, node: 'f-grand-battery', order: { type: 'fireAtWill' }, label: 'Eröffnung des Batteriefeuers' },
    { t: 34, node: 'f-div-durutte', order: { type: 'attack', point: { x: 2680, y: 940 } }, label: 'Angriff auf Papelotte' },
    { t: 40, node: 'f-div-quiot', order: { type: 'attack', point: { x: 1600, y: 1050 } }, label: 'Angriff auf La Haye Sainte' },
    { t: 48, node: 'f-div-donzelot', order: { type: 'attack', point: { x: 1200, y: 850 } }, label: 'Angriff auf den Rücken (links)' },
    { t: 50, node: 'f-div-marcognet', order: { type: 'attack', point: { x: 2150, y: 850 } }, label: 'Angriff auf den Rücken (rechts)' },
    { t: 55, node: 'f-cav-jacquinot', order: { type: 'advance', point: { x: 2750, y: 1350 } }, label: 'Vorpressen gegen den Ostflügel' }
  ],

  // Historische Ereignisse
  events: [
    {
      id: 'picton-death',
      desc: 'General Picton fällt durch eine Musketenkugel, während er den Gegenangriff anführt ("Charge! Charge! Hurrah!").',
      moralePenalty: 15,
      appliesTo: 'a-div-5th'
    }
  ]
};
