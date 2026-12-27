// ============================================================================
// setup.js – Vor der Schlacht: Karte ansehen, eigene Position wählen,
// Truppen dem Generalstab zuordnen (historische Gliederung vorausgesetzt).
// ============================================================================

import { paintTerrain } from '../render/painter.js';

export class SetupUI {
  constructor(scenario, terrain, oob) {
    this.scenario = scenario;
    this.terrain = terrain;
    this.oob = oob;
    this.generalPos = { ...scenario.generalStart };
    this.reassignments = {};
    this.terrainImg = paintTerrain(terrain, 8);
    this.canvas = document.getElementById('setup-map');
    this.ctx = this.canvas.getContext('2d');
    this.posEl = document.getElementById('setup-pos');
    this.canvas.addEventListener('click', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const wx = (e.clientX - rect.left) / rect.width * terrain.W;
      const wy = (e.clientY - rect.top) / rect.height * terrain.H;
      const z = scenario.deployZones.allied;
      if (wx < z.x1 || wx > z.x2 || wy < z.y1 || wy > z.y2) return;
      this.generalPos = { x: wx, y: wy };
      this.posEl.innerHTML = `Aktuelle Position: <em>${this.describePos(wx, wy)}</em>`;
      this.draw();
    });
    this.buildOOBEditor();
  }

  describePos(x, y) {
    const near = this.terrain.farms.map(f => ({ f, d: Math.hypot(f.x - x, f.y - y) }))
      .sort((a, b) => a.d - b.d)[0];
    const sector = y < 800 ? 'am Höhenrücken' : y < 1100 ? 'am vorderen Abhang' : 'zu weit vorne?!';
    if (near && near.d < 400) return `nahe ${near.f.label}, ${sector}`;
    return sector;
  }

  buildOOBEditor() {
    const host = document.getElementById('setup-oob');
    host.innerHTML = '';
    const tree = this.oob.alliedArmy;

    const addNode = (node, depth) => {
      if (node.type === 'army') {
        const d = document.createElement('div');
        d.innerHTML = `<strong>${node.name}</strong><br><span class="cmd-name">${node.officer.name}</span><hr>`;
        host.appendChild(d);
      } else if (node.type !== 'army') {
        const det = document.createElement('details');
        det.open = depth <= 1;
        const total = this.oob.descendantsUnits(node).reduce((s, u) => s + u.strength, 0);
        det.innerHTML = `<summary>${node.name} <span class="cmd-name">– ${node.officer.name}</span> (${total})</summary>`;
        host.appendChild(det);
        var container = det;
      }
      const parent = container || host;
      for (const u of this.oob.unitsOf(node)) {
        const row = document.createElement('div');
        row.className = 'unit-row';
        const sel = document.createElement('select');
        const current = node.id;
        const allowed = this.oob.allowedParents(u);
        for (const pid of allowed) {
          const pnode = this.oob.nodeById.get(pid);
          const opt = document.createElement('option');
          opt.value = pid;
          opt.textContent = pnode.name.replace(/ \(.*\)/, '');
          if (pid === current) opt.selected = true;
          sel.appendChild(opt);
        }
        sel.addEventListener('change', () => {
          if (sel.value !== current) this.reassignments[u.id] = sel.value;
          else delete this.reassignments[u.id];
        });
        row.innerHTML = `<span class="uname">${u.name} <span class="muted">(~${u.strength}${u.type === 'art' ? ' Geschütze' : ' Mann'}${u.garrison ? ', in Stellung' : ''})</span></span>`;
        row.appendChild(sel);
        parent.appendChild(row);
      }
      for (const c of node.children) addNode(c, depth + 1);
    };
    addNode(tree, 0);
  }

  draw() {
    const ctx = this.ctx;
    const t = this.terrain;
    const sx = this.canvas.width / t.W, sy = this.canvas.height / t.H;
    ctx.drawImage(this.terrainImg, 0, 0, this.canvas.width, this.canvas.height);
    // Aufstellungszonen
    const zA = this.scenario.deployZones.allied;
    ctx.strokeStyle = 'rgba(158,43,37,0.9)';
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(zA.x1 * sx, zA.y1 * sy, (zA.x2 - zA.x1) * sx, (zA.y2 - zA.y1) * sy);
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(158,43,37,0.12)';
    ctx.fillRect(zA.x1 * sx, zA.y1 * sy, (zA.x2 - zA.x1) * sx, (zA.y2 - zA.y1) * sy);
    // Eigene Truppen
    for (const u of this.oob.units.filter(u => u.side === 'allied')) {
      ctx.fillStyle = 'rgba(158,43,37,0.9)';
      ctx.fillRect(u.pos.x * sx - 1.5, u.pos.y * sy - 1.5, 3.5, 3.5);
    }
    // Feindliche Truppen (im Aufstellungsbildschirm als „letzte Aufklärung“ sichtbar)
    for (const u of this.oob.units.filter(u => u.side === 'french')) {
      ctx.fillStyle = 'rgba(46,74,107,0.65)';
      ctx.fillRect(u.pos.x * sx - 1.5, u.pos.y * sy - 1.5, 3.5, 3.5);
    }
    // Generalposition
    ctx.fillStyle = '#ffd77a';
    ctx.beginPath();
    ctx.arc(this.generalPos.x * sx, this.generalPos.y * sy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1d1a15';
    ctx.stroke();
    // Legende
    ctx.fillStyle = 'rgba(29,26,21,0.8)';
    ctx.fillRect(4, 4, 178, 34);
    ctx.fillStyle = '#efe7d6';
    ctx.font = '10px Georgia';
    ctx.fillText('△ deine Position (klicken zum Wählen)', 8, 16);
    ctx.fillText('rot: eigene Truppen · blau: Feind (zuletzt gemeldet)', 8, 30);
  }

  getConfig() {
    return { generalPos: { ...this.generalPos }, reassignments: { ...this.reassignments } };
  }
}
