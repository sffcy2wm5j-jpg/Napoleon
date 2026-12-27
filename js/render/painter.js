// ============================================================================
// painter.js – malt das Gelände einmalig auf ein Offscreen-Canvas
// (Höhenrelief mit Schattierung, Wälder, Straßen, Höfe, Hecken).
// ============================================================================

export function paintTerrain(terrain, pxPerCell = 8) {
  const { cols, rows, cell, hGrid, fGrid } = terrain;
  const cv = document.createElement('canvas');
  cv.width = cols * pxPerCell;
  cv.height = rows * pxPerCell;
  const ctx = cv.getContext('2d');

  const hash = (i, j) => {
    let h = (i * 374761393 + j * 668265263) | 0;
    h = (h ^ (h >> 13)) * 1274126177 | 0;
    return ((h ^ (h >> 16)) >>> 0) / 4294967295;
  };

  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const idx = j * cols + i;
      const h = hGrid[idx];
      const f = fGrid[idx];
      // Hügelschattierung: Licht aus Nordwest
      const hx = (i > 0 ? hGrid[idx - 1] : h) - (i < cols - 1 ? hGrid[idx + 1] : h);
      const hy = (j > 0 ? hGrid[idx - cols] : h) - (j < rows - 1 ? hGrid[idx + cols] : h);
      const shade = Math.max(0.72, Math.min(1.22, 1 + (hx + hy) * 0.06));
      // Felder innuancieren (historisches Ackerland im Juni)
      const v = hash(i, j);
      let r, g, b;
      if (v < 0.25) { r = 148; g = 154; b = 92; }       // juniges Getreide
      else if (v < 0.5) { r = 158; g = 148; b = 96; }   // Stoppelfeld
      else if (v < 0.75) { r = 132; g = 150; b = 84; }   // Gras
      else { r = 150; g = 140; b = 88; }                 // Brache
      const hi = Math.min(1.0, 0.82 + h / 40);
      r = Math.min(255, r * shade * hi); g = Math.min(255, g * shade * hi); b = Math.min(255, b * shade * hi);

      if (f === 1 || f === 5) { // Wald / Obstgarten
        const t = hash(j, i);
        r = 66 + t * 20; g = 92 + t * 24; b = 48 + t * 14;
        if (f === 5) { r += 30; g += 25; b += 15; }
      } else if (f === 2) { // Straße/Chaussee
        r = 186; g = 170; b = 132;
      } else if (f === 3) { // Hof
        r = 148; g = 92; b = 70;
      } else if (f === 4) { // Hecke
        r = 70; g = 98; b = 52;
      }
      ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
      ctx.fillRect(i * pxPerCell, j * pxPerCell, pxPerCell, pxPerCell);
    }
  }

  // Höfe als kleine Gebäude andeuten
  const s = pxPerCell / cell;
  for (const farm of terrain.farms) {
    const x = farm.x * s, y = farm.y * s;
    ctx.fillStyle = 'rgba(60,40,30,0.85)';
    ctx.fillRect(x - 3, y - 3, 6, 6);
    ctx.fillStyle = 'rgba(90,70,50,0.7)';
    ctx.fillRect(x - 8, y + 2, 16, 5);
    ctx.strokeStyle = 'rgba(30,25,20,0.9)';
    ctx.strokeRect(x - 3, y - 3, 6, 6);
  }
  return cv;
}
