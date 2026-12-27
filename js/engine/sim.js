// ============================================================================
// sim.js – Die Kommando-Simulation: das Herz des Spiels.
//
// Befehle reisen: General → Adjutant (reitet physisch über die Karte) →
// nächstunterer Befehlshaber (liest & legt aus) → Unterbefehle → Truppe.
// Meldungen reisen denselben Weg zurück: Feindkontakt, Zustand, Bitten.
// Der Spieler weiß nur, was er selbst sieht oder gemeldet bekommt.
// ============================================================================

import { stepUnit, dist, QUALITY, findBatteryPosition } from './units.js';

const RIDER_SPEED = 300 / 60;      // m pro Spielsekunde (Galopp ~18 km/h)
const ADC_POOL = 6;
const START_MIN = 11 * 60 + 30;

export class Sim {
  constructor(scenario, terrain, oob, generalPos) {
    this.scenario = scenario;
    this.terrain = terrain;
    this.oob = oob;
    this.time = 0;                 // Spielsekunden seit 11:30
    this.units = oob.units;
    this.general = { ...generalPos };
    this.riders = [];
    this.riderSeq = 1;
    this.messages = [];
    this.msgSeq = 1;
    this.known = { allied: new Map(), french: new Map() };
    this.adc = ['A. Gordon', 'F. Somerset', 'G. Canning', 'H. Cooke', 'E. Barnes', 'M. Seymour']
      .map(name => ({ name, busy: false }));
    this.planQueue = scenario.frenchPlan.map(p => ({ ...p })).sort((a, b) => a.t - b.t);
    this.eventFired = new Set();
    this.brigadeReportAt = new Map();
    this.brigadeDigestAt = new Map();
    this.reactAt = new Map();
    this.gameOver = null;
    this.breakthroughTimer = 0;
    this.hqCache = new Map();
    this._bySide = { allied: [], french: [] };
    this.aiThink = 0;
    this.los = (a, b) => terrain.losClear(
      a.pos.x, a.pos.y, terrain.heightAt(a.pos.x, a.pos.y) + (a.type === 'art' ? 3.5 : a.type === 'cav' ? 3 : 2.5),
      b.pos.x, b.pos.y, terrain.heightAt(b.pos.x, b.pos.y) + 2.2
    );
    this.msg('event', 'Hauptquartier', 'Es ist 11:30 Uhr. Die große Batterie des Feindes schweigt noch. Die Front ist ruhig – die Ruhe vor dem Sturm.');
  }

  // ---------- Zeit / Hilfen -------------------------------------------------
  clock() {
    const total = Math.round(START_MIN * 60 + this.time);
    const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  msg(kind, from, text) {
    this.messages.push({ id: this.msgSeq++, t: this.time, clock: this.clock(), kind, from, text });
  }
  sectorName(x, y) {
    const wx = x < 1070 ? 'Westflügel' : x < 2130 ? 'Zentrum' : 'Ostflügel';
    const wy = y < 800 ? 'am Höhenrücken' : y < 1200 ? 'im Vorgelände' : 'im Tal';
    return `${wx} ${wy} (${Math.round(x / 100) * 100}·${Math.round(y / 100) * 100})`;
  }
  enemiesOf(side) { return this._bySide[side === 'allied' ? 'french' : 'allied']; }
  nodeHQ(nodeId) {
    if (nodeId === 'a-army') return { x: this.general.x, y: this.general.y, name: 'Hauptquartier' };
    if (this.hqCache.has(nodeId)) return this.hqCache.get(nodeId);
    const node = this.oob.nodeById.get(nodeId);
    const p = this.oob.hqPosition(node) || (nodeId === 'f-army' ? { x: 1600, y: 1850 } : null);
    if (p) this.hqCache.set(nodeId, p);
    return p;
  }
  unitById(id) { return this.oob.unitById.get(id); }
  nodeById(id) { return this.oob.nodeById.get(id); }
  freeADC() { return this.adc.findIndex(a => !a.busy); }

  // ---------- Befehle erteilen (Spieler) --------------------------------------
  // targetKind: 'unit' | 'node'
  giveOrder(targetKind, targetId, order, label) {
    let node;
    let targetLabel;
    if (targetKind === 'unit') {
      const unit = this.unitById(targetId);
      if (!unit || unit.side !== 'allied') return 'Ungültiges Ziel.';
      node = this.nodeById(unit.parentId);
      targetLabel = `${unit.name} (über ${node.name})`;
    } else {
      node = this.nodeById(targetId);
      if (!node || node.side !== 'allied') return 'Ungültiges Ziel.';
      targetLabel = node.name;
    }
    const idx = this.freeADC();
    if (idx < 0) { this.msg('event', 'Adjutantenchef', 'Kein Adjutant verfügbar! Alle Offiziere sind mit Aufträgen unterwegs.'); return 'Kein Adjutant frei.'; }
    const hq = this.nodeHQ(node.id);
    if (!hq) return 'Stabsposition unbekannt.';
    this.adc[idx].busy = true;
    const d = Math.hypot(hq.x - this.general.x, hq.y - this.general.y);
    this.riders.push({
      id: this.riderSeq++, side: 'allied', kind: 'order', adcIndex: idx,
      pos: { x: this.general.x, y: this.general.y }, from: { x: this.general.x, y: this.general.y },
      destNode: node.id, dest: hq, phase: 'out',
      payload: { targetKind, targetId, order: { ...order }, label: label || order.type }
    });
    this.msg('order', 'Adjutantenchef',
      `Befehl „${label || order.type}“ für ${targetLabel} – ${this.adc[idx].name} reitet los. (Weg ~${Math.round(d)} m, Ankunft in ~${Math.ceil(d / RIDER_SPEED / 60)} Min.)`);
    return null;
  }

  requestStatus(unitId) {
    const unit = this.unitById(unitId);
    if (!unit) return 'Unbekannter Verband.';
    const node = this.nodeById(unit.parentId);
    const idx = this.freeADC();
    if (idx < 0) return 'Kein Adjutant frei.';
    this.adc[idx].busy = true;
    const hq = this.nodeHQ(node.id);
    this.riders.push({
      id: this.riderSeq++, side: 'allied', kind: 'statusRequest', adcIndex: idx,
      pos: { ...this.general }, from: { ...this.general }, destNode: node.id, dest: hq, phase: 'out',
      payload: { unitId }
    });
    this.msg('order', 'Adjutantenchef', `Meldungsreiter zu ${node.name} unterwegs, um Zustand von ${unit.name} einzuholen.`);
    return null;
  }

  // ---------- Befehlsauslegung durch den unterstellten Offizier ----------------
  interpret(node, payload, arrivalTime) {
    const off = node.officer || { aggression: 0.5, competence: 0.5, initiative: 0.5 };
    const order = { ...payload.order };
    // Auslegung: aggressiver Offizier übersteigert, zögerlicher dämpft
    if (order.type === 'advance' && off.aggression > 0.75) order.type = 'attack';
    if (order.type === 'attack' && off.aggression < 0.2) order.type = 'advance';
    if ((off.competence || 0.5) < 0.4 && order.point) {
      order.point = { x: order.point.x + (Math.random() - 0.5) * 160, y: order.point.y + (Math.random() - 0.5) * 160 };
    }
    const thinkDelay = (15 + (1 - (off.competence || 0.5)) * 45) * (0.7 + Math.random() * 0.6);

    const units = payload.targetKind === 'unit'
      ? [this.unitById(payload.targetId)]
      : this.oob.descendantsUnits(node);

    let i = 0;
    for (const unit of units) {
      if (!unit || unit.side !== node.side) continue;
      const uDelay = (QUALITY[unit.sub] || QUALITY.line).delay * (0.6 + Math.random() * 0.8);
      const t0 = arrivalTime + thinkDelay + uDelay + i * 12;
      const adapted = this.adaptOrder(unit, order);
      unit.order = adapted;
      unit.execAt = t0;
      i++;
    }
    return { delay: thinkDelay, order };
  }

  adaptOrder(unit, order) {
    const o = { ...order };
    if (o.type === 'form' && o.form) { unit.pendingFormation = o.form; return o; }
    if (o.type === 'ceaseFire') unit.fireAt = false;
    if (o.type === 'fireAtWill') unit.fireAt = true;
    if (unit.type === 'art') {
      if (o.type === 'attack') o.type = 'fireAtWill';
      if (o.type === 'advance' && o.point) {
        // Artillerie sucht sich selbst eine gute Feuerstellung (historisch!)
        const en = this.enemiesOf(unit.side).filter(e => e.state !== 'routed');
        o.point = findBatteryPosition(this.terrain, o.point, en);
        o.type = 'withdraw'; // als Bewegungsbefehl zur Stellung
        o.form = 'battery';
        unit.fireAt = true;
      }
    } else if (unit.type === 'inf') {
      if (o.type === 'attack' || o.type === 'advance') o.form = unit.garrison ? null : 'column';
      if (o.type === 'hold') o.form = unit.garrison ? null : 'line';
    } else if (unit.type === 'cav') {
      if (o.type === 'attack') o.type = 'charge';
    }
    if (o.form && !unit.garrison) unit.pendingFormation = o.form;
    if ((o.type === 'advance' || o.type === 'withdraw' || o.type === 'attack') && unit.garrison) {
      unit.garrison = null; // Verband verlässt Gebäude/Stellung
    }
    return o;
  }

  // ---------- Reiter ------------------------------------------------------------
  stepRiders(dt) {
    const done = [];
    for (const r of this.riders) {
      const target = r.phase === 'out' ? r.dest : r.to;
      if (!target) { done.push(r); continue; }
      const d = Math.hypot(target.x - r.pos.x, target.y - r.pos.y);
      const step = RIDER_SPEED * dt;
      if (d <= step) {
        r.pos.x = target.x; r.pos.y = target.y;
        if (this.riderArrived(r)) done.push(r);
      } else {
        r.pos.x += (target.x - r.pos.x) / d * step;
        r.pos.y += (target.y - r.pos.y) / d * step;
      }
    }
    this.riders = this.riders.filter(r => !done.includes(r));
  }

  // Rückgabe true = Reiter ist fertig und wird entfernt.
  riderArrived(r) {
    if (r.kind === 'order' || r.kind === 'aiOrder') {
      if (r.phase === 'out') {
        const node = this.nodeById(r.destNode);
        if (node) {
          const res = this.interpret(node, r.payload, this.time);
          if (r.kind === 'order') {
            const offName = node.officer ? node.officer.name : node.name;
            this.msg('order', offName,
              `Befehl erhalten, wird ausgeführt${res.order.type !== r.payload.order.type ? ` – halte „${r.payload.label}“ hier für unzweckmäßig und handle abgeändert` : ''}. – ${offName}`);
          }
        }
        if (r.adcIndex !== undefined && this.adc[r.adcIndex]) this.adc[r.adcIndex].busy = false;
        r.phase = 'back';
        r.to = r.side === 'allied' ? { ...this.general } : { x: 1600, y: 1850 };
        return false; // Rückweg (visuell, ohne Wirkung)
      }
      return true; // am Hauptquartier angekommen → fertig
    }
    if (r.kind === 'report') {
      if (r.side === 'allied') this.msg(r.payload.kind, r.payload.from, r.payload.text);
      if (r.payload.knownId && r.payload.knownSnapshot) {
        this.known[r.side].set(r.payload.knownId, { ...r.payload.knownSnapshot });
      }
      return true;
    }
    if (r.kind === 'statusRequest') {
      if (r.phase === 'out') {
        const unit = this.unitById(r.payload.unitId);
        const node = this.nodeById(r.destNode);
        if (unit && node) {
          const moraleTxt = unit.morale > 65 ? 'gut' : unit.morale > 45 ? 'fest' : unit.morale > 25 ? 'wankend' : 'am Brechen';
          r.payload.report = {
            kind: 'status',
            from: node.officer ? node.officer.name : node.name,
            text: `Meldung über ${unit.name} (${unit.cmdr || 'Kommandant unbekannt'}): ` +
              `Stärke ~${Math.round(unit.strength)} von ${unit.startStrength} (${Math.round(unit.strength / unit.startStrength * 100)}%), ` +
              `Moral ${moraleTxt}, Zustand: ${unit.state === 'ready' ? 'gefechtsbereit' : unit.state === 'shaken' ? 'erschüttert' : 'aufgebrochen!'}. ` +
              `Position: ${this.sectorName(unit.pos.x, unit.pos.y)}.`
          };
        }
        r.phase = 'back';
        r.to = { ...this.general };
        return false;
      }
      if (r.payload.report) this.msg(r.payload.report.kind, r.payload.report.from, r.payload.report.text);
      if (r.adcIndex !== undefined && this.adc[r.adcIndex]) this.adc[r.adcIndex].busy = false;
      return true;
    }
    return true;
  }

  // Meldereiter entsenden (von Brigadestab zum Armee-HQ)
  sendReport(fromNodeId, side, kind, text, knownId, knownSnapshot) {
    const hq = this.nodeHQ(fromNodeId);
    if (!hq) return;
    const dest = side === 'allied' ? { ...this.general } : { x: 1600, y: 1850 };
    this.riders.push({
      id: this.riderSeq++, side, kind: 'report',
      pos: { x: hq.x, y: hq.y }, from: { ...hq }, destNode: fromNodeId, dest, phase: 'out',
      payload: { kind, from: this.nodeById(fromNodeId).officer ? this.nodeById(fromNodeId).officer.name : fromNodeId, text, knownId, knownSnapshot }
    });
  }

  // ---------- Aufklärung (Sicht) ------------------------------------------------
  spot() {
    for (const side of ['allied', 'french']) {
      const foes = this.enemiesOf(side);
      const own = this._bySide[side];
      for (const u of own) {
        if (u.state === 'routed') continue;
        const range = u.type === 'cav' ? 700 : u.type === 'art' ? 900 : (u.sub === 'light' ? 650 : 500);
        for (const e of foes) {
          if (e.state === 'routed') continue;
          const d = dist(u, e);
          if (d > range) continue;
          const ef = this.terrain.featureAt(e.pos.x, e.pos.y);
          if ((ef === 1 || ef === 5) && d > 160) continue;
          if (d > 250 && !this.los(u, e)) continue;
          // Gesichtet → Meldung + (verzögerte) Bekanntgabe
          const brigadeId = u.parentId;
          const last = this.brigadeReportAt.get(brigadeId + ':' + e.id) || -999;
          const lastBde = this.brigadeReportAt.get('bde:' + brigadeId) || -999;
          if (this.time - last > 240 && this.time - lastBde > 75) {
            this.brigadeReportAt.set('bde:' + brigadeId, this.time);
            this.brigadeReportAt.set(brigadeId + ':' + e.id, this.time);
            const node = this.nodeById(brigadeId);
            const est = Math.round(e.strength / 50) * 50;
            this.sendReport(brigadeId, side, 'contact',
              `Feindkontakt! ${e.type === 'inf' ? 'Feindliche Infanterie' : e.type === 'cav' ? 'Feindliche Reiterei' : 'Feindliche Batterie'} ` +
              `(${e.name}, geschätzt ${e.type === 'art' ? e.guns + ' Geschütze' : '~' + est + ' Mann'}) ` +
              `gesichtet bei ${this.sectorName(e.pos.x, e.pos.y)}.`,
              e.id, { x: e.pos.x, y: e.pos.y, n: est, t: this.time, side: e.side });
          }
        }
      }
    }
    // Spieler-Sicht: Einheiten im eigenen Blickfeld sofort „bekannt“
    const pRange = 1400;
    const gx = this.general.x, gy = this.general.y;
    const gEye = this.terrain.heightAt(gx, gy) + 5; // hoch zu Ross, mit Fernrohr
    for (const e of this.enemiesOf('allied')) {
      const d = Math.hypot(e.pos.x - gx, e.pos.y - gy);
      if (d < pRange && this.terrain.losClear(gx, gy, gEye, e.pos.x, e.pos.y, this.terrain.heightAt(e.pos.x, e.pos.y) + 2.5)) {
        this.known.allied.set(e.id, { x: e.pos.x, y: e.pos.y, n: Math.round(e.strength / 50) * 50, t: this.time, direct: true });
      }
    }
  }

  // ---------- Automatische Zustandsmeldungen & Bitten ---------------------------
  autoReports() {
    for (const node of this.oob.nodes) {
      if (node.type !== 'brigade') continue;
      const units = this.oob.unitsOf(node);
      if (!units.length) continue;
      // Regelmäßige Zustandsmeldung (Digest)
      const next = this.brigadeDigestAt.get(node.id) || 240 + Math.random() * 180;
      if (this.time > next && node.side === 'allied') {
        this.brigadeDigestAt.set(node.id, this.time + 300 + Math.random() * 180);
        const ok = units.filter(u => u.state === 'ready').length;
        const total = units.reduce((s, u) => s + u.strength, 0);
        const start = units.reduce((s, u) => s + u.startStrength, 0);
        this.sendReport(node.id, 'allied', 'status',
          `Zustandsmeldung: ${ok}/${units.length} Verbände gefechtsbereit. Gesamtstärke ~${Math.round(total)} von ${start} Mann (${Math.round(total / start * 100)}%).`);
      }
      // Bitten um Unterstützung
      for (const u of units) {
        if (node.side !== 'allied') continue;
        const crit = (u.morale < 35 && u.state !== 'routed') ||
          (u.type === 'art' && u.ammoBall < 15 && u.ammoCannister < 4);
        if (crit && this.time - u.lastSupportRequest > 420) {
          u.lastSupportRequest = this.time;
          this.sendReport(node.id, 'allied', 'request',
            u.type === 'art'
              ? `BITTE UM MUNITION: ${u.name} verbraucht, Geschützfeuer bald eingestellt.`
              : `BITTE UM UNTERSTÜTZUNG: ${u.name} schwer bedrängt, Moral wankt (${u.morale > 25 ? 'noch fest stehend' : 'am Weichen'}).`);
        }
      }
    }
  }

  // ---------- Kampf-Rückmeldungen & Ereignisse -----------------------------------
  onCombatEffect(attacker, victim, loss, kind) {
    if (loss < 12) return;
    const node = this.nodeById(victim.parentId);
    if (!node || node.side !== 'allied') return;
    const last = this.brigadeReportAt.get('loss:' + node.id) || -999;
    if (this.time - last < 90) return;
    this.brigadeReportAt.set('loss:' + node.id, this.time);
    this.sendReport(node.id, 'allied', 'contact',
      `Wir leiden! ${victim.name} verliert ~${Math.round(loss)} Mann durch ${kind === 'kartätsche' ? 'Kartätschenfeuer' : kind === 'kugel' ? 'Granatfeuer' : 'Salvenfeuer'}.`);
  }

  onMeleeEvent(attacker, defender, kind) {
    // Historisches Ereignis: Pictons Tod beim Gegenangriff gegen die Kolonnen
    if (!this.eventFired.has('picton-death')) {
      const involves = (u) => ['a-bde-kempt', 'a-bde-pack'].includes(u.parentId);
      if (attacker.side === 'french' && involves(defender)) {
        this.eventFired.add('picton-death');
        const ev = this.scenario.events.find(e => e.id === 'picton-death');
        for (const u of this.oob.descendantsUnits(this.nodeById('a-div-5th'))) {
          u.morale = Math.max(0, u.morale - ev.moralePenalty);
        }
        this.msg('event', 'Hauptquartier', 'SCHLECHTE NACHRICHT: General Picton ist beim Gegenangriff gegen die feindlichen Kolonnen gefallen! „A veteran of fifty battles falls at the head of his division.“ Die 5. Division ist erschüttert.');
      }
    }
    if (kind === 'abgewiesen') {
      const node = this.nodeById(attacker.parentId);
      if (node && node.side === 'allied') {
        this.sendReport(node.id, 'allied', 'contact',
          `${attacker.name} hat einen Kavallerieangriff auf ein feindliches Carré abgewiesen, Reiterei ist zurückgeworfen.`);
      }
    }
  }

  onUnitReaction(unit, text) {
    // Nur bei wenigen Einheiten melden (Spam vermeiden)
    if (Math.random() < 0.4 && unit.side === 'allied') {
      const node = this.nodeById(unit.parentId);
      if (node) this.sendReport(node.id, 'allied', 'contact', `${unit.name} ${text}.`);
    }
  }

  // ---------- Französische KI ------------------------------------------------------
  frenchDirector() {
    // Zeitplan der historischen Operationsführung
    while (this.planQueue.length && this.planQueue[0].t * 60 <= this.time) {
      const p = this.planQueue.shift();
      const node = this.nodeById(p.node);
      const hq = this.nodeHQ(p.node);
      if (!node || !hq) continue;
      this.riders.push({
        id: this.riderSeq++, side: 'french', kind: 'aiOrder',
        pos: { x: 1600, y: 1850 }, from: { x: 1600, y: 1850 }, destNode: p.node, dest: hq, phase: 'out',
        payload: { targetKind: 'node', targetId: p.node, order: p.order, label: p.label }
      });
    }
    // Reaktive Befehle: Lücken ausnutzen (Initiative der Divisionsgeneräle)
    if (this.time < 55 * 60 || this.time < this.aiThink) return;
    this.aiThink = this.time + 45;
    for (const d of this.oob.nodes) {
      if (d.side !== 'french' || d.type !== 'brigade' || !(d.officer || {}).initiative) continue;
      const nextReact = this.reactAt.get(d.id) || 0;
      if (this.time < nextReact) continue;
      const us = this.oob.descendantsUnits(d).filter(u => u.type === 'inf' && u.state !== 'routed');
      if (!us.length) continue;
      const foes = this.enemiesOf('french').filter(e => e.state === 'routed' && e.type === 'inf');
      for (const gap of foes) {
        const near = us.some(u => dist(u, gap) < 700);
        if (near && Math.random() < (d.officer.initiative * 0.7)) {
          this.reactAt.set(d.id, this.time + 600);
          this.riders.push({
            id: this.riderSeq++, side: 'french', kind: 'aiOrder',
            pos: { x: 1600, y: 1850 }, from: { x: 1600, y: 1850 }, destNode: d.id, dest: this.nodeHQ(d.id), phase: 'out',
            payload: { targetKind: 'node', targetId: d.id, label: 'Eigeninitiative: Ausnutzen einer Lücke', order: { type: 'attack', point: { x: gap.pos.x, y: gap.pos.y - 150 } } }
          });
          break;
        }
      }
    }
  }

  // ---------- Sieg / Niederlage ------------------------------------------------------
  checkVictory(dt) {
    if (this.gameOver) return;
    const fr = this.units.filter(u => u.side === 'french' && u.type === 'inf' && u.state !== 'routed' && u.strength > 80);
    const across = fr.filter(u => u.pos.y < this.scenario.victory.breakthroughY);
    if (across.length > 0) {
      this.breakthroughTimer += dt;
      if (this.breakthroughTimer === dt) {
        this.msg('event', 'Hauptquartier', `DURCHBRUCH! Feindliche Truppen stehen NÖRDLICH der Ohain-Straße (${this.sectorName(across[0].pos.x, across[0].pos.y)})! Werfen Sie sie zurück oder alles ist verloren!`);
      }
      if (this.breakthroughTimer > this.scenario.victory.holdMinutes * 60) {
        this.gameOver = {
          winner: 'french', title: 'NIEDERLAGE – Der Rücken ist durchbrochen',
          text: 'Die französischen Kolonnen haben sich auf dem Plateau nördlich der Ohain-Straße festgesetzt. Ohne intakte Front ist die Schlacht verloren. Wellington befiehlt den Rückzug auf die Linie Brüssel–Antwerpen.'
        };
      }
    } else {
      this.breakthroughTimer = Math.max(0, this.breakthroughTimer - dt * 0.5);
    }
    const endTime = (this.scenario.endHour - this.scenario.startHour) * 3600;
    if (!this.gameOver && this.time >= endTime) {
      const routedFrac = this.units.filter(u => u.side === 'french' && u.type === 'inf')
        .filter(u => u.state === 'routed' || u.strength < u.startStrength * 0.3).length /
        Math.max(1, this.units.filter(u => u.side === 'french' && u.type === 'inf').length);
      this.gameOver = routedFrac > 0.5
        ? {
          winner: 'allied', title: 'SIEG – „A glorious victory“',
          text: `Die Angriffskolonnen des I. Korps sind vor dem Rücken zerschmettert. ${Math.round(routedFrac * 100)}% der französischen Infanterie ist aufgerieben oder geflohen. „It has been a damned nice thing – the nearest run thing you ever saw in your life.“ – Wellington`
        }
        : {
          winner: 'allied', title: 'GEHALTEN – Die Linie steht',
          text: 'Der Angriff des I. Korps ist abgewiesen. Die Franzosen sammeln sich im Tal – der nächste Schlag (die Kavallerieattacken Neys) wird bald folgen. Aber dieser Angriff: gescheitert.'
        };
    }
  }

  // ---------- TICK ---------------------------------------------------------------
  tick(dtGameSec) {
    if (this.gameOver) return;
    this.time += dtGameSec;
    this.hqCache.clear();
    this._bySide.allied = this.units.filter(u => u.side === 'allied');
    this._bySide.french = this.units.filter(u => u.side === 'french');
    this.frenchDirector();
    this.spot();
    this.stepRiders(dtGameSec);
    for (const u of this.units) stepUnit(u, dtGameSec, this);
    this.autoReports();
    this.checkVictory(dtGameSec);
  }
}
