// ============================================================================
// renderer.js – Hauptansicht: „Du siehst nur, was du vom Standpunkt des
// Generals aus siehst (Sichtlinie + Fernrohr). Gemeldete Feinde erscheinen
// als veraltete Stellungen mit ?-Markierung.
// ============================================================================

const SIDE_COLOR = { allied: '#9e2b25', french: '#2e4a6b' };
const STATE_ALPHA = { ready: 1.0, shaken: 0.8, routed: 0.45 };

export class Renderer {
  constructor(canvas, sim, terrain, terrainImg) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sim = sim;
    this.terrain = terrain;
    this.terrainImg = terrainImg;
    this.zoom = 0.5;            // Pixel pro Meter
    this.frame = 0;
    this.selected = null;        // { kind: 'unit'|'node', id }
    this.hover = null;
    this.orderMarker = null;    // {x,y} aktueller Befehlspunkt-Klick
    // Sichtbarkeits-Grid (Nebel) in Cell-Auflösung
    this.visCanvas = document.createElement('canvas');
    this.visCanvas.width = terrain.cols;
    this.visCanvas.height = terrain.rows;
    this.visCtx = this.visCanvas.getContext('2d');
    this.visDirty = true;
    this.resize();
  }

  resize() {
    this.canvas.width = this.canvas.clientWidth;
    this.canvas.height = this.canvas.clientHeight;
  }

  toScreen(x, y) {
    const cx = this.sim.general.x, cy = this.sim.general.y;
    return {
      x: (x - cx) * this.zoom + this.canvas.width / 2,
      y: (y - cy) * this.zoom + this.canvas.height / 2
    };
  }
  toWorld(sx, sy) {
    const cx = this.sim.general.x, cy = this.sim.general.y;
    return {
      x: (sx - this.canvas.width / 2) / this.zoom + cx,
      y: (sy - this.canvas.height / 2) / this.zoom + cy
    };
  }

  // --- Nebel des Krieges: Sichtlinien vom Generalstandpunkt ------------------
  computeVisibility() {
    const t = this.terrain;
    const gx = this.sim.general.x, gy = this.sim.general.y;
    const eye = t.heightAt(gx, gy) + 5;
    // halbe Auflösung (2 Zellen) – reicht für den Nebel
    const cw = Math.ceil(t.cols / 2), chh = Math.ceil(t.rows / 2);
    if (this.visCanvas.width !== cw || this.visCanvas.height !== chh) {
      this.visCanvas.width = cw; this.visCanvas.height = chh;
    }
    const img = this.visCtx.createImageData(cw, chh);
    const range = 1500;
    for (let j = 0; j < chh; j++) {
      for (let i = 0; i < cw; i++) {
        const wx = i * t.cell * 2 + t.cell, wy = j * t.cell * 2 + t.cell;
        const d = Math.hypot(wx - gx, wy - gy);
        let alpha = 165;
        if (d < range) {
          const clear = t.losClear(gx, gy, eye, wx, wy, t.heightAt(wx, wy) + 2.5);
          if (clear) alpha = Math.max(0, Math.min(120, (d - range * 0.75) * 2));
        }
        const idx = (j * cw + i) * 4 + 3;
        img.data[idx] = alpha;
      }
    }
    this.visCtx.putImageData(img, 0, 0);
    this.visDirty = false;
  }

  unitVisibleDirect(u) {
    const t = this.terrain;
    const gx = this.sim.general.x, gy = this.sim.general.y;
    if (Math.hypot(u.pos.x - gx, u.pos.y - gy) > 1500) return false;
    return t.losClear(gx, gy, t.heightAt(gx, gy) + 5, u.pos.x, u.pos.y, t.heightAt(u.pos.x, u.pos.y) + 2.5);
  }

  pick(sx, sy) {
    const w = this.toWorld(sx, sy);
    let best = null, bd = 26 / this.zoom;
    for (const u of this.sim.units) {
      if (u.side === 'french') {
        const k = this.sim.known.allied.get(u.id);
        const direct = this.unitVisibleDirect(u);
        if (!k && !direct) continue;
      }
      const d = Math.hypot(u.pos.x - w.x, u.pos.y - w.y);
      if (d < bd) { bd = d; best = { kind: 'unit', id: u.id }; }
    }
    return best;
  }

  drawFormationRect(ctx, u, s) {
    const z = this.zoom;
    let w = 60, h = 18;
    if (u.type === 'inf') {
      if (u.formation === 'line') { w = 70; h = 12; }
      else if (u.formation === 'column') { w = 22; h = 55; }
      else if (u.formation === 'square') { w = 26; h = 26; }
      else { w = 46; h = 16; }
    } else if (u.type === 'cav') { w = 55; h = 20; }
    else { w = 34; h = 14; }
    const pw = Math.max(4, w * z), ph = Math.max(3, h * z);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(u.facing + Math.PI / 2); // Formation zeigt in Blickrichtung
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(-pw / 2 + 1.5, -ph / 2 + 1.5, pw, ph);
    ctx.fillStyle = SIDE_COLOR[u.side];
    ctx.globalAlpha *= STATE_ALPHA[u.state] || 1;
    ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
    if (u.state === 'shaken') { ctx.fillStyle = 'rgba(255,200,0,0.7)'; ctx.fillRect(-pw / 2, -ph / 2, pw, ph / 3); }
    if (u.state === 'routed') { ctx.fillStyle = 'rgba(20,20,20,0.5)'; ctx.fillRect(-pw / 2, -ph / 2, pw, ph); }
    ctx.strokeStyle = 'rgba(20,15,10,0.9)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-pw / 2, -ph / 2, pw, ph);
    // Bajonett-/Frontmarke
    ctx.beginPath();
    ctx.moveTo(0, -ph / 2);
    ctx.lineTo(0, -ph / 2 - Math.max(3, 8 * z));
    ctx.stroke();
    ctx.restore();
  }

  draw() {
    const ctx = this.ctx;
    const cw = this.canvas.width, ch = this.canvas.height;
    const t = this.terrain;
    this.frame++;
    if (this.frame % 45 === 1) this.computeVisibility();

    // --- Hintergrund ---
    ctx.fillStyle = '#0e0c09';
    ctx.fillRect(0, 0, cw, ch);
    const s00 = this.toScreen(0, 0);
    const s11 = this.toScreen(t.W, t.H);
    ctx.drawImage(this.terrainImg, s00.x, s00.y, s11.x - s00.x, s11.y - s00.y);

    // --- Siegpunkt-Linie (Ohain-Straße) für Orientierung ---
    const b1 = this.toScreen(0, this.sim.scenario.victory.breakthroughY);
    const b2 = this.toScreen(t.W, this.sim.scenario.victory.breakthroughY);
    ctx.strokeStyle = 'rgba(180,40,30,0.35)';
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(b1.x, b1.y); ctx.lineTo(b2.x, b2.y); ctx.stroke();
    ctx.setLineDash([]);

    // --- Aufklärte Zone frei lassen, Rest abdunkeln (Nebel) ---
    const f00 = this.toScreen(0, 0);
    const f11 = this.toScreen(t.W, t.H);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = 0.92;
    ctx.drawImage(this.visCanvas, f00.x, f00.y, f11.x - f00.x, f11.y - f00.y);
    ctx.restore();

    // --- Verbände ---
    for (const u of this.sim.units) {
      const s = this.toScreen(u.pos.x, u.pos.y);
      if (s.x < -60 || s.y < -60 || s.x > cw + 60 || s.y > ch + 60) continue;
      if (u.side === 'allied') {
        this.drawFormationRect(ctx, u, s);
        if (u.garrison) {
          ctx.strokeStyle = 'rgba(255,235,180,0.9)';
          ctx.strokeRect(s.x - 5, s.y - 5, 10, 10);
        }
      } else {
        // Feind: nur direkte Sicht oder Meldung
        const k = this.sim.known.allied.get(u.id);
        const direct = this.unitVisibleDirect(u);
        if (direct) {
          this.drawFormationRect(ctx, u, s);
        } else if (k) {
          const age = this.sim.time - k.t;
          const sk = this.toScreen(k.x, k.y);
          ctx.save();
          ctx.globalAlpha = Math.max(0.15, 0.55 - age / 600);
          ctx.strokeStyle = SIDE_COLOR.french;
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(sk.x - 6, sk.y - 4, 12, 8);
          ctx.fillStyle = SIDE_COLOR.french;
          ctx.font = '10px Georgia';
          ctx.fillText('?', sk.x + 8, sk.y + 3);
          ctx.restore();
        }
      }
      // Auswahl
      if (this.selected && this.selected.kind === 'unit' && this.selected.id === u.id) {
        ctx.strokeStyle = '#ffd77a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(s.x, s.y, Math.max(10, 40 * this.zoom), 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // --- HQ-Punkte der eigenen Brigade/Divisionen (nur wenn sichtbar) ---
    for (const node of this.sim.oob.nodes) {
      if (node.side !== 'allied' || node.type === 'army') continue;
      const hq = this.sim.nodeHQ(node.id);
      if (!hq) continue;
      const s = this.toScreen(hq.x, hq.y);
      if (s.x < 0 || s.y < 0 || s.x > cw || s.y > ch) continue;
      ctx.fillStyle = 'rgba(240,230,190,0.85)';
      ctx.beginPath(); ctx.moveTo(s.x, s.y - 6); ctx.lineTo(s.x + 5, s.y + 3); ctx.lineTo(s.x - 5, s.y + 3); ctx.closePath(); ctx.fill();
      if (this.selected && this.selected.kind === 'node' && this.selected.id === node.id) {
        ctx.strokeStyle = '#ffd77a';
        ctx.beginPath(); ctx.arc(s.x, s.y, 14, 0, Math.PI * 2); ctx.stroke();
      }
    }

    // --- Reiter (Adjutanten & Meldereiter) ---
    for (const r of this.sim.riders) {
      const s = this.toScreen(r.pos.x, r.pos.y);
      ctx.fillStyle = r.side === 'allied' ? '#f0d488' : '#8ba7c9';
      ctx.beginPath(); ctx.arc(s.x, s.y, 2.5, 0, Math.PI * 2); ctx.fill();
    }

    // --- Befehlspunkt-Markierung ---
    if (this.orderMarker) {
      const s = this.toScreen(this.orderMarker.x, this.orderMarker.y);
      ctx.strokeStyle = '#ffd77a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.x - 8, s.y); ctx.lineTo(s.x + 8, s.y);
      ctx.moveTo(s.x, s.y - 8); ctx.lineTo(s.x, s.y + 8);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(s.x, s.y, 6, 0, Math.PI * 2); ctx.stroke();
    }

    // --- Der General (du) ---
    const gs = this.toScreen(this.sim.general.x, this.sim.general.y);
    ctx.fillStyle = '#ffd77a';
    ctx.beginPath();
    ctx.moveTo(gs.x, gs.y - 9);
    ctx.lineTo(gs.x + 7, gs.y + 5);
    ctx.lineTo(gs.x - 7, gs.y + 5);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#1d1a15';
    ctx.stroke();
    ctx.fillStyle = 'rgba(29,26,21,0.85)';
    ctx.beginPath(); ctx.arc(gs.x, gs.y, 1500 * this.zoom, 0, Math.PI * 2); ctx.stroke();

    // --- Sichtkegel-Andeutung / Maßstab ---
    ctx.fillStyle = 'rgba(240,230,200,0.75)';
    ctx.font = '12px Georgia';
    ctx.fillText('100 m', 14, ch - 14);
    ctx.strokeStyle = 'rgba(240,230,200,0.75)';
    ctx.beginPath(); ctx.moveTo(14, ch - 10); ctx.lineTo(14 + 100 * this.zoom, ch - 10); ctx.stroke();
  }
}
