// ============================================================================
// minimap.js – Minikarte: zeigt eigene Truppen (gemeldete Stände) und Feind
// nur als MELDUNGEN (veraltet, ausblendend). Klick = Zielpunkt für Befehle.
// ============================================================================

export class Minimap {
  constructor(canvas, sim, terrain, terrainImg) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sim = sim;
    this.terrain = terrain;
    this.terrainImg = terrainImg;
    this.sx = canvas.width / terrain.W;
    this.sy = canvas.height / terrain.H;
    this.onClickWorld = null; // Callback(worldPos)
    canvas.addEventListener('click', (e) => {
      const rect = canvas.getBoundingClientRect();
      const wx = (e.clientX - rect.left) / this.sx;
      const wy = (e.clientY - rect.top) / this.sy;
      if (this.onClickWorld) this.onClickWorld({ x: wx, y: wy });
    });
  }

  toMap(x, y) { return { x: x * this.sx, y: y * this.sy }; }

  draw() {
    const ctx = this.ctx;
    const { W, H } = this.terrain;
    ctx.drawImage(this.terrainImg, 0, 0, W * this.sx, H * this.sy);

    // Bedrohungslinie (Ohain-Straße)
    ctx.strokeStyle = 'rgba(180,40,30,0.6)';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(0, this.sim.scenario.victory.breakthroughY * this.sy);
    ctx.lineTo(this.canvas.width, this.sim.scenario.victory.breakthroughY * this.sy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Eigene Truppen (immer: Armee meldet Stände)
    for (const u of this.sim.units) {
      if (u.side !== 'allied') continue;
      const p = this.toMap(u.pos.x, u.pos.y);
      ctx.fillStyle = u.state === 'routed' ? 'rgba(150,90,80,0.7)' :
        u.state === 'shaken' ? 'rgba(220,150,60,0.9)' : 'rgba(158,43,37,0.95)';
      if (u.type === 'art') { ctx.fillRect(p.x - 1, p.y - 1, 3, 3); }
      else ctx.fillRect(p.x - 1.5, p.y - 1.5, 4, 4);
    }
    // Feindliche Truppen: nur gemeldete Stände, veralten sichtbar
    for (const [id, k] of this.sim.known.allied) {
      const age = this.sim.time - k.t;
      if (age > 480) continue;
      const p = this.toMap(k.x, k.y);
      ctx.globalAlpha = Math.max(0.12, 0.85 - age / 560);
      ctx.fillStyle = '#2e4a6b';
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    // Reiter
    for (const r of this.sim.riders) {
      const p = this.toMap(r.pos.x, r.pos.y);
      ctx.fillStyle = r.side === 'allied' ? '#f0d488' : '#8ba7c9';
      ctx.fillRect(p.x - 0.5, p.y - 0.5, 1.6, 1.6);
    }
    // Eigene Position + Sichtweite
    const g = this.toMap(this.sim.general.x, this.sim.general.y);
    ctx.strokeStyle = 'rgba(255,215,122,0.8)';
    ctx.beginPath(); ctx.arc(g.x, g.y, 1500 * this.sx, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffd77a';
    ctx.beginPath(); ctx.moveTo(g.x, g.y - 5); ctx.lineTo(g.x + 4, g.y + 3); ctx.lineTo(g.x - 4, g.y + 3); ctx.closePath(); ctx.fill();

    // Uhrzeit einbrennen
    ctx.fillStyle = 'rgba(29,26,21,0.85)';
    ctx.fillRect(2, 2, 46, 14);
    ctx.fillStyle = '#efe7d6';
    ctx.font = '10px Georgia';
    ctx.fillText(this.sim.clock(), 6, 12);
  }
}
