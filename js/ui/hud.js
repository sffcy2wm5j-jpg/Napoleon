// ============================================================================
// hud.js – Gefechtsstand: Befehlsgebung, Generalstab, Meldungsfunk,
// Minikarte, Zeitraffer, Adjutantenpool.
// ============================================================================

const ORDER_SETS = {
  inf: [
    { label: 'Stellung halten', order: { type: 'hold' } },
    { label: 'Vorrücken 100 m', order: { type: 'advance', dist: 100 } },
    { label: 'Vorrücken 200 m', order: { type: 'advance', dist: 200 } },
    { label: 'Vorrücken dorthin', order: { type: 'advance' }, point: true },
    { label: 'Angriff!', order: { type: 'attack' }, point: true },
    { label: 'Rückzug dorthin', order: { type: 'withdraw' }, point: true },
    { label: 'Linie formieren', order: { type: 'form', form: 'line' } },
    { label: 'Kolonne formieren', order: { type: 'form', form: 'column' } },
    { label: 'Carré formieren', order: { type: 'form', form: 'square' } }
  ],
  cav: [
    { label: 'Stellung halten', order: { type: 'hold' } },
    { label: 'Vorrücken dorthin', order: { type: 'advance' }, point: true },
    { label: 'Attacke!', order: { type: 'charge' }, point: true },
    { label: 'Rückzug dorthin', order: { type: 'withdraw' }, point: true }
  ],
  art: [
    { label: 'Stellung halten', order: { type: 'hold' } },
    { label: 'Feuer frei', order: { type: 'fireAtWill' } },
    { label: 'Feuer einstellen', order: { type: 'ceaseFire' } },
    { label: 'Stellung beziehen', order: { type: 'advance' }, point: true },
    { label: 'Rückzug dorthin', order: { type: 'withdraw' }, point: true }
  ],
  node: [
    { label: 'Stellung halten', order: { type: 'hold' } },
    { label: 'Vorrücken dorthin', order: { type: 'advance' }, point: true },
    { label: 'Angriff!', order: { type: 'attack' }, point: true },
    { label: 'Rückzug dorthin', order: { type: 'withdraw' }, point: true }
  ]
};

export class HUD {
  constructor(sim, renderer, minimap) {
    this.sim = sim;
    this.renderer = renderer;
    this.minimap = minimap;
    this.speed = 1;
    this.pointMode = null; // { targetKind, targetId, order, label }
    this.oobSeq = 0;
    this.lastMsgId = 0;
    this.el = {
      clock: document.getElementById('clock'),
      pool: document.getElementById('adjutant-pool'),
      objective: document.getElementById('objective-status'),
      oob: document.getElementById('battle-oob'),
      feed: document.getElementById('report-feed'),
      info: document.getElementById('selected-info'),
      panel: document.getElementById('order-panel'),
      panelTarget: document.getElementById('order-target'),
      panelBtns: document.getElementById('order-buttons'),
      banner: document.getElementById('mode-banner'),
      minimap: document.getElementById('minimap')
    };
    document.querySelectorAll('.speed-btn').forEach(btn => {
      btn.addEventListener('click', () => this.setSpeed(Number(btn.dataset.speed)));
    });
    document.getElementById('order-close').addEventListener('click', () => this.clearSelection());
    minimap.onClickWorld = (p) => this.receivePoint(p);
  }

  setSpeed(s) {
    this.speed = s;
    document.querySelectorAll('.speed-btn').forEach(b => b.classList.toggle('active', Number(b.dataset.speed) === s));
  }

  get selection() { return this.renderer.selected; }

  clearSelection() {
    this.renderer.selected = null;
    this.pointMode = null;
    this.el.panel.classList.add('hidden');
    this.el.banner.classList.add('hidden');
  }

  select(kind, id) {
    this.renderer.selected = { kind, id };
    this.renderer.orderMarker = null;
    this.renderOrderPanel();
    this.updateSelectedInfo();
  }

  selectionUnits() {
    const sel = this.selection;
    if (!sel) return [];
    if (sel.kind === 'unit') return [this.sim.unitById(sel.id)].filter(Boolean);
    const node = this.sim.nodeById(sel.id);
    return node ? this.sim.oob.descendantsUnits(node) : [];
  }

  // ---------- Befehlspanel ------------------------------------------------------
  renderOrderPanel() {
    const sel = this.selection;
    const panel = this.el.panel;
    if (!sel) { panel.classList.add('hidden'); return; }
    panel.classList.remove('hidden');
    let target, setName, name;
    if (sel.kind === 'unit') {
      const u = this.sim.unitById(sel.id);
      if (!u || u.side !== 'allied') { panel.classList.add('hidden'); return; }
      target = u.id;
      name = `${u.name}`;
      setName = u.type;
    } else {
      const n = this.sim.nodeById(sel.id);
      if (!n || n.side !== 'allied') { panel.classList.add('hidden'); return; }
      target = n.id;
      name = n.name;
      setName = 'node';
    }
    this.el.panelTarget.textContent = `Befehl an: ${name}`;
    const btns = this.el.panelBtns;
    btns.innerHTML = '';
    for (const spec of ORDER_SETS[setName] || ORDER_SETS.node) {
      const b = document.createElement('button');
      b.className = 'order-btn' + (spec.point ? ' needs-point' : '');
      b.textContent = spec.label;
      b.addEventListener('click', () => {
        if (spec.point) {
          this.pointMode = { targetKind: sel.kind, targetId: target, order: { ...spec.order }, label: spec.label };
          this.el.banner.textContent = `„${spec.label}“ – Zielort auf Karte oder Minikarte anklicken (Esc bricht ab)`;
          this.el.banner.classList.remove('hidden');
        } else {
          this.dispatch({ targetKind: sel.kind, targetId: target, order: spec.order, label: spec.label });
        }
      });
      btns.appendChild(b);
    }
    // Statusabfrage-Knopf
    if (sel.kind === 'unit') {
      const b = document.createElement('button');
      b.className = 'order-btn';
      b.textContent = '↩ Meldung anfordern';
      b.addEventListener('click', () => {
        const err = this.sim.requestStatus(sel.id);
        if (err) this.el.banner.textContent = err; else {
          this.el.banner.textContent = 'Meldungsreiter unterwegs …';
          this.el.banner.classList.remove('hidden');
          setTimeout(() => this.el.banner.classList.add('hidden'), 3000);
        }
      });
      btns.appendChild(b);
    }
  }

  dispatch(req) {
    const err = this.sim.giveOrder(req.targetKind, req.targetId, req.order, req.label);
    this.el.banner.classList.remove('hidden');
    this.el.banner.textContent = err || `Adjutant reitet los mit Befehl „${req.label}“ …`;
    setTimeout(() => { if (!this.pointMode) this.el.banner.classList.add('hidden'); }, 3500);
  }

  receivePoint(p) {
    if (!this.pointMode) return;
    const pm = this.pointMode;
    this.pointMode = null;
    this.el.banner.classList.add('hidden');
    this.renderer.orderMarker = { ...p };
    this.dispatch({ targetKind: pm.targetKind, targetId: pm.targetId, order: { ...pm.order, point: { x: p.x, y: p.y } }, label: pm.label });
    setTimeout(() => { this.renderer.orderMarker = null; }, 8000);
  }

  // ---------- Panels aktualisieren -------------------------------------------------
  update() {
    this.el.clock.textContent = this.sim.clock();
    // Adjutanten
    this.el.pool.innerHTML = 'Adjutanten: ' + this.sim.adc.map(a =>
      `<span class="adc-dot${a.busy ? ' busy' : ''}" title="${a.name}${a.busy ? ' (unterwegs)' : ''}"></span>`
    ).join('');
    // Siegzustand
    if (this.sim.breakthroughTimer > 0) {
      this.el.objective.textContent = `⚠ FEIND NÖRDLICH DER STRAßE – noch ${Math.max(0, Math.ceil(180 - this.sim.breakthroughTimer))} Sekunden zum Gegenstoß!`;
      this.el.objective.style.color = '#ff9c7a';
    } else {
      const left = Math.max(0, (this.sim.scenario.endHour - this.sim.scenario.startHour) * 3600 - this.sim.time);
      this.el.objective.textContent = `Linie halten bis ${String(Math.floor(this.sim.scenario.endHour)).padStart(2, '0')}:00 Uhr – noch ${Math.floor(left / 60)} Minuten`;
    }
    this.updateOOB();
    this.updateFeed();
    this.updateSelectedInfo();
  }

  updateOOB() {
    // Generalstabsbaum (alle 2 Sekunden neu, sonst zu teuer)
    const seq = Math.floor(this.sim.time / 2);
    if (seq === this.oobSeq) return;
    this.oobSeq = seq;
    const host = this.el.oob;
    host.innerHTML = '';
    const moraleColor = (m) => m > 60 ? '#7fb069' : m > 40 ? '#d9a441' : m > 25 ? '#c96a2f' : '#a03030';
    const addUnits = (parent, units) => {
      for (const u of units) {
        const div = document.createElement('div');
        div.className = 'unit-line' + (u.state === 'routed' ? ' routed' : '');
        if (this.selection && this.selection.kind === 'unit' && this.selection.id === u.id) div.classList.add('selected');
        div.innerHTML = `<span class="morale-dot" style="background:${moraleColor(u.morale)}"></span>${u.name}` +
          ` <span style="color:#8a8069">(${u.type === 'art' ? u.strength + ' Gesch.' : Math.round(u.strength)})</span>`;
        div.addEventListener('click', () => this.select('unit', u.id));
        parent.appendChild(div);
      }
    };
    const walk = (node, parentEl) => {
      let container = parentEl;
      if (node.type !== 'army') {
        const det = document.createElement('details');
        det.open = node.type === 'division' || node.type === 'army';
        const cls = node.type;
        const hq = this.sim.nodeHQ(node.id);
        const hqTxt = hq ? ` – bei (${Math.round(hq.x)}·${Math.round(hq.y)})` : '';
        det.innerHTML = `<summary class="${cls}">${node.name}<span style="color:#8a8069"> – ${node.officer.name}${hqTxt}</span></summary>`;
        parentEl.appendChild(det);
        container = det;
        const selB = document.createElement('div');
        selB.className = 'hq-line';
        selB.innerHTML = `↳ Befehl an diesen Verband`;
        selB.addEventListener('click', () => this.select('node', node.id));
        container.appendChild(selB);
      } else {
        const h = document.createElement('div');
        h.className = 'army';
        h.textContent = node.name + ' – ' + node.officer.name;
        parentEl.appendChild(h);
      }
      addUnits(container, this.sim.oob.unitsOf(node));
      for (const c of node.children) walk(c, container);
    };
    walk(this.sim.oob.alliedArmy, host);
  }

  updateFeed() {
    const feed = this.el.feed;
    const msgs = this.sim.messages;
    let stale = this.lastMsgId;
    for (const m of msgs) {
      if (m.id > this.lastMsgId) {
        const div = document.createElement('div');
        div.className = 'report-msg ' + (m.kind === 'contact' ? 'contact' : m.kind === 'request' ? 'request' : '');
        div.innerHTML = `<div class="rtime">${m.clock} Uhr · ${m.kind === 'order' ? 'Befehl' : m.kind === 'contact' ? 'Feindkontakt' : m.kind === 'request' ? 'Bitte' : m.kind === 'status' ? 'Meldung' : 'Ereignis'}</div>` +
          `<div class="rfrom">${m.from}</div><div>${m.text}</div>`;
        feed.prepend(div);
      }
      stale = Math.max(stale, m.id);
    }
    this.lastMsgId = stale;
    while (feed.children.length > 80) feed.removeChild(feed.lastChild);
  }

  updateSelectedInfo() {
    const info = this.el.info;
    const sel = this.selection;
    if (!sel) {
      info.innerHTML = '<h4>Kein Verband gewählt</h4><p>Verbände auf der Karte oder im Generalstab anklicken. Eigene Truppen können Befehle erhalten, gemeldete Feinde nur eingesehen werden.</p>';
      return;
    }
    if (sel.kind === 'unit') {
      const u = this.sim.unitById(sel.id);
      if (!u) { this.clearSelection(); return; }
      if (u.side === 'allied') {
        info.innerHTML = `<h4>${u.name}</h4>
          <table>
          <tr><td class="label">Kommandant</td><td>${u.cmdr || '—'}</td></tr>
          <tr><td class="label">Stärke</td><td>${u.type === 'art' ? u.strength + ' Geschütze' : Math.round(u.strength) + ' von ' + u.startStrength + ' Mann'} (${Math.round(u.strength / u.startStrength * 100)}%)</td></tr>
          <tr><td class="label">Moral</td><td>${Math.round(u.morale)} / 100</td></tr>
          <tr><td class="label">Zustand</td><td>${u.state === 'ready' ? 'gefechtsbereit' : u.state === 'shaken' ? 'erschüttert' : 'aufgebrochen (flieht)'}</td></tr>
          <tr><td class="label">Formation</td><td>${u.formation === 'line' ? 'Linie' : u.formation === 'column' ? 'Kolonne' : u.formation === 'square' ? 'Carré' : u.formation === 'skirmish' ? 'Plänklerkette' : 'aufgesessen'}${u.garrison ? ', in Stellung (Gebäude)' : ''}</td></tr>
          <tr><td class="label">Befehl</td><td>${u.order.type} ${u.order.point ? `→ (${Math.round(u.order.point.x)}·${Math.round(u.order.point.y)})` : ''}${this.sim.time < u.execAt ? ' <em>(noch unterwegs/ausführend…)</em>' : ''}</td></tr>
          <tr><td class="label">Munition</td><td>${u.type === 'art' ? `${u.ammoBall} Kugeln · ${u.ammoCannister} Kartätschen` : '—'}</td></tr>
          </table>`;
      } else {
        const k = this.sim.known.allied.get(u.id);
        const direct = this.renderer.unitVisibleDirect(u);
        info.innerHTML = `<h4>Feindlicher Verband</h4>`;
        if (direct) {
          info.innerHTML += `<table>
            <tr><td class="label">Verband</td><td>${u.name}</td></tr>
            <tr><td class="label">Stärke (Fernrohr)</td><td>${u.type === 'art' ? u.strength + ' Geschütze' : 'geschätzt ' + Math.round(u.strength / 100) * 100 + ' Mann'}</td></tr>
            <tr><td class="label">Formation</td><td>${u.formation === 'column' ? 'Angriffskolonne' : u.formation === 'line' ? 'Linie' : u.formation === 'square' ? 'Carré' : '—'}</td></tr>
            </table><p class="hint">Du siehst ihn direkt vom Standpunkt.</p>`;
        } else if (k) {
          const ageMin = Math.round((this.sim.time - k.t) / 60);
          info.innerHTML += `<table>
            <tr><td class="label">Letzte Meldung</td><td>vor ${ageMin} Minuten</td></tr>
            <tr><td class="label">Gemeldete Stellung</td><td>(${Math.round(k.x)}·${Math.round(k.y)})</td></tr>
            <tr><td class="label">Gemeldete Stärke</td><td>~${k.n}</td></tr>
            </table><p class="hint">Angaben sind veraltet – der Verband kann woanders stehen.</p>`;
        } else {
          info.innerHTML += `<p class="hint">Keine aktuellen Meldungen über diesen Verband.</p>`;
        }
      }
    } else {
      const n = this.sim.nodeById(sel.id);
      if (!n) { this.clearSelection(); return; }
      const units = this.sim.oob.descendantsUnits(n);
      const total = units.reduce((s, u) => s + u.strength, 0);
      const start = units.reduce((s, u) => s + u.startStrength, 0);
      const routed = units.filter(u => u.state === 'routed').length;
      info.innerHTML = `<h4>${n.name}</h4>
        <table>
        <tr><td class="label">Kommandeur</td><td>${n.officer.name}</td></tr>
        <tr><td class="label">Verbandsstärke</td><td>${Math.round(total)} von ${start}</td></tr>
        <tr><td class="label">Verbände</td><td>${units.length} (${routed} geflohen)</td></tr>
        <tr><td class="label">Persönlichkeit</td><td>Initiative ${Math.round(n.officer.initiative * 100)}% · Einsatzfreude ${Math.round(n.officer.aggression * 100)}% · Befähigung ${Math.round(n.officer.competence * 100)}%</td></tr>
        </table>
        <p class="hint">Befehle an diesen Kommandeur werden von ihm ausgelegt und an seine Verbände weitergegeben – in seinem Sinn.</p>`;
    }
  }
}
