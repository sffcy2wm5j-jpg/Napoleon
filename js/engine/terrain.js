// ============================================================================
// terrain.js – Höhenmodell, Sichtlinien, Geländemodifikatoren
// Welt in Metern, Grid mit Zellgröße map.cell (Standard 25 m).
// ============================================================================

export function createTerrain(map) {
  const cell = map.cell;
  const W = map.width, H = map.height;
  const cols = Math.ceil(W / cell), rows = Math.ceil(H / cell);

  // --- Höhenfunktion (analytisch, einmalig ins Grid gerastert) -------------
  const hb = map.heightBase;
  const smooth = (a, b, y) => Math.max(0, Math.min(1, (y - a) / (b - a)));
  const segDist = (px, py, x1, y1, x2, y2) => {
    const dx = x2 - x1, dy = y2 - y1;
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy || 1)));
    const qx = x1 + t * dx, qy = y1 + t * dy;
    return Math.hypot(px - qx, py - qy);
  };
  const heightAt = (x, y) => {
    let h;
    if (y <= hb.yNorth) h = hb.north;
    else if (y <= hb.yValley) h = hb.north + (hb.valley - hb.north) * smooth(hb.yNorth, hb.yValley, y);
    else if (y <= hb.ySouth) h = hb.valley;
    else h = hb.valley + (hb.south - hb.valley) * smooth(hb.ySouth, H, y);
    for (const r of map.ridges) {
      const d = segDist(x, y, r.x1, r.y1, r.x2, r.y2);
      h += r.amp * Math.exp(-(d * d) / (2 * r.sigma * r.sigma));
    }
    for (const b of map.bumps) {
      const d = Math.hypot(x - b.x, y - b.y);
      h += b.amp * Math.exp(-(d * d) / (2 * b.sigma * b.sigma));
    }
    return h;
  };

  // --- Höhen-Grid -----------------------------------------------------------
  const hGrid = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++)
      hGrid[j * cols + i] = heightAt(Math.min(W - 1, i * cell + cell / 2), Math.min(H - 1, j * cell + cell / 2));
  const gridHeight = (gx, gy) => hGrid[Math.min(rows - 1, Math.max(0, gy)) * cols + Math.min(cols - 1, Math.max(0, gx))];

  // --- Feature-Grid: 0 frei, 1 Wald, 2 Straße, 3 Hof/Gebäude, 4 Hecke, 5 Obstgarten
  const fGrid = new Uint8Array(cols * rows);
  const setCircle = (cx, cy, r, v, overwrite) => {
    const i0 = Math.max(0, Math.floor((cx - r) / cell)), i1 = Math.min(cols - 1, Math.ceil((cx + r) / cell));
    const j0 = Math.max(0, Math.floor((cy - r) / cell)), j1 = Math.min(rows - 1, Math.ceil((cy + r) / cell));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const x = i * cell + cell / 2, y = j * cell + cell / 2;
        if (Math.hypot(x - cx, y - cy) <= r) {
          const idx = j * cols + i;
          if (overwrite || fGrid[idx] === 0) fGrid[idx] = v;
        }
      }
  };
  const setLine = (pts, w, v) => {
    for (let s = 0; s < pts.length - 1; s++) {
      const [x1, y1] = pts[s], [x2, y2] = pts[s + 1];
      const len = Math.hypot(x2 - x1, y2 - y1);
      const n = Math.ceil(len / (cell / 2));
      for (let k = 0; k <= n; k++) {
        const x = x1 + (x2 - x1) * (k / n), y = y1 + (y2 - y1) * (k / n);
        setCircle(x, y, w / 2, v, true);
      }
    }
  };
  for (const wd of map.woods) setCircle(wd.x, wd.y, wd.r, 5);
  for (const f of map.farms) setCircle(f.x, f.y, f.r * 0.55, 3, true);
  for (const r of map.roads) setLine(r.pts, r.w, 2);
  for (const h of map.hedges) setLine([[h.x1, h.y1], [h.x2, h.y2]], 6, 4);

  const featureAt = (x, y) => {
    const i = Math.min(cols - 1, Math.max(0, Math.floor(x / cell)));
    const j = Math.min(rows - 1, Math.max(0, Math.floor(y / cell)));
    return fGrid[j * cols + i];
  };

  // --- Sichtlinie: blockiert, wenn Gelände zwischen Beobachter und Ziel
  //     über die Sichtlinie ragt. Reverse Slope = natürliche Deckung.
  const losClear = (x1, y1, h1, x2, y2, h2) => {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(2, Math.ceil(dist / 40));
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
      const ray = h1 + (h2 - h1) * t;
      const gx = Math.floor(x / cell), gy = Math.floor(y / cell);
      if (gridHeight(gx, gy) > ray + 0.4) return false;
      // Wald blockiert Sicht zusätzlich
      if (featureAt(x, y) === 1 || featureAt(x, y) === 5) {
        // dichte Deckung nur wenn beide mehr als 150 m entfernt liegen
        if (Math.hypot(x - x1, y - y1) > 150 && Math.hypot(x - x2, y - y2) > 150) return false;
      }
    }
    return true;
  };

  // Bewegungsmodifikator (Wald 0.4, Hecke 0.6, Straße 1.25, Hang 0.85)
  const moveMod = (x, y, uphill) => {
    const f = featureAt(x, y);
    let m = 1;
    if (f === 1) m = 0.4; else if (f === 4) m = 0.6; else if (f === 2) m = 1.25; else if (f === 5) m = 0.6;
    if (uphill) m *= 0.85;
    return m;
  };

  return {
    map, W, H, cell, cols, rows, hGrid, fGrid,
    heightAt: (x, y) => heightAt(Math.max(0, Math.min(W - 1, x)), Math.max(0, Math.min(H - 1, y))),
    featureAt, losClear, moveMod,
    farms: map.farms,
    farmAt: (x, y) => map.farms.find(f => Math.hypot(x - f.x, y - f.y) < f.r) || null
  };
}
