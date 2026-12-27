// ============================================================================
// units.js – Truppenkörper: Formationen, Bewegung, Feuer, Moral, Flucht.
// Historisch orientierte Parameter (Meter, Minuten):
//   Linie 50 m/min, Kolonne 80 m/min, Carré 15 m/min, Kavallerie im Trab 120,
//   Galopp ~300 m/min. Muskete wirksam bis ~150 m, Batteriefeuer bis ~900 m,
//   Kartätschen bis ~320 m.
// ============================================================================

export const QUALITY = {
  guard:   { morale: 85, fire: 1.2, melee: 1.25, delay: 15 },
  veteran: { morale: 78, fire: 1.1, melee: 1.15, delay: 25 },
  line:    { morale: 68, fire: 1.0, melee: 1.0,  delay: 40 },
  light:   { morale: 74, fire: 1.15, melee: 0.9, delay: 25 },
  militia: { morale: 48, fire: 0.7, melee: 0.7,  delay: 90 }
};

export const FORMATION = {
  inf: {
    line:    { speed: 50, fire: 1.0, target: 1.0, melee: 1.0 },
    column:  { speed: 80, fire: 0.35, target: 1.6, melee: 1.3 },
    square:  { speed: 15, fire: 0.5, target: 1.35, melee: 0.85 },
    skirmish:{ speed: 70, fire: 0.55, target: 0.35, melee: 0.5 }
  },
  cav: {
    mounted: { speed: 120, fire: 0.15, target: 0.9, melee: 1.0 }
  },
  art: {
    battery: { speed: 60, fire: 1.0, target: 1.0, melee: 0.15 }
  }
};

const T = {
  musketRange: 150, ballRange: 900, cannisterRange: 320,
  meleeRange: 40, fireCycle: 20, artCycle: 30, meleeCycle: 10,
  chargeSpeed: 300, routSpeed: 1.5
};

export function createUnit(def, side, parentId) {
  const q = QUALITY[def.sub] || QUALITY.line;
  return {
    id: def.id, name: def.name, side, type: def.type, sub: def.sub,
    cmdr: def.cmdr || '', note: def.note || '', guns: def.guns || 0,
    strength: def.strength, startStrength: def.strength,
    morale: q.morale, fatigue: 0,
    formation: def.type === 'art' ? 'battery' : (def.type === 'cav' ? 'mounted' : (def.formation || 'line')),
    pos: { ...def.pos }, facing: def.facing || 0, garrison: def.garrison || null,
    parentId, order: { type: 'hold' }, execAt: 0,
    fireAt: true, nextFire: 0, nextMelee: 0, nextThink: 0,
    state: 'ready', shakenUntil: 0, stateSince: 0,
    ammoBall: def.type === 'art' ? 100 : 0, ammoCannister: def.type === 'art' ? 24 : 0,
    squaringUntil: 0, resumeFormationAfterThreat: 0,
    charging: false, meleeWith: null, moved: false,
    lastContactReport: -999, lastSupportRequest: -999, lastStatusSent: -999
  };
}

// ---------- Hilfsfunktionen --------------------------------------------------
export const dist = (a, b) => Math.hypot(a.pos.x - b.pos.x, a.pos.y - b.pos.y);
export const distP = (u, p) => Math.hypot(u.pos.x - p.x, u.pos.y - p.y);
export const bearing = (a, b) => Math.atan2(b.pos.y - a.pos.y, b.pos.x - a.pos.x);

function inFrontArc(unit, target, cosTol = 0.35) {
  const dx = Math.cos(unit.facing), dy = Math.sin(unit.facing);
  const tx = target.pos.x - unit.pos.x, ty = target.pos.y - unit.pos.y;
  const l = Math.hypot(tx, ty) || 1;
  return (dx * tx + dy * ty) / l > cosTol;
}

export function formationParams(unit) {
  const table = FORMATION[unit.type];
  return table[unit.formation] || Object.values(table)[0];
}

export function nearestEnemy(unit, enemies, maxDist = Infinity) {
  let best = null, bd = maxDist;
  for (const e of enemies) {
    if (e.state === 'routed' && unit.type === 'cav' && false) continue;
    const d = dist(unit, e);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

// ---------- Moral ------------------------------------------------------------
export function moraleCheck(unit, sim, mods = 0) {
  const q = QUALITY[unit.sub] || QUALITY.line;
  let m = unit.morale + mods;
  // Nähe eines eigenen General/offiziers wirkt
  const hq = sim.nodeHQ(unit.parentId);
  if (hq && Math.hypot(hq.x - unit.pos.x, hq.y - unit.pos.y) < 350) m += 8;
  if (unit.garrison) m += 12;
  if (sim.terrain.featureAt(unit.pos.x, unit.pos.y) === 4) m += 6; // Hecke
  if (unit.fatigue > 40) m -= (unit.fatigue - 40) / 4;
  if (unit.state === 'shaken') m -= 18;
  m += (Math.random() - 0.5) * 24;
  if (m >= 50) return true;
  // Fehlschlag
  if (unit.state === 'ready') {
    unit.state = 'shaken';
    unit.shakenUntil = sim.time + 90 + Math.random() * 60;
    unit.morale = Math.max(5, unit.morale - 6);
  } else if (unit.state === 'shaken') {
    unit.state = 'routed';
    unit.stateSince = sim.time;
    unit.order = { type: 'rout' };
  }
  return false;
}

export function applyCasualties(unit, loss, sim) {
  const n = Math.min(unit.strength, Math.max(1, Math.round(loss)));
  unit.strength -= n;
  unit.morale = Math.max(0, unit.morale - (n / unit.startStrength) * 55);
  if (unit.strength <= unit.startStrength * 0.15 && unit.state !== 'routed') {
    unit.state = 'routed';
    unit.stateSince = sim.time;
    unit.order = { type: 'rout' };
  }
  return n;
}

// ---------- Feuer ------------------------------------------------------------
function fireStep(unit, sim, dt) {
  if (unit.state === 'routed' || !unit.fireAt) return;
  if (sim.time < unit.nextFire) return;
  const enemies = sim.enemiesOf(unit.side);
  const fp = formationParams(unit);

  if (unit.type === 'art') {
    unit.nextFire = sim.time + T.artCycle;
    const alive = unit.strength; // Geschütze
    if (alive <= 0 || (unit.ammoBall <= 0 && unit.ammoCannister <= 0)) return;
    // Ziel wählen: nächstes mit Sichtlinie, bevorzugt dichte Ziele
    let best = null, bestScore = -1;
    for (const e of enemies) {
      if (e.state === 'routed') continue;
      const d = dist(unit, e);
      if (d > T.ballRange) continue;
      if (!sim.los(unit, e)) continue;
      const density = formationParams(e).target;
      const score = (e.type === 'inf' ? 1.2 : e.type === 'cav' ? 0.9 : 0.6) * density * (1 / (1 + d / 300));
      if (score > bestScore) { bestScore = score; best = e; }
    }
    if (!best) return;
    const d = dist(unit, best);
    const eyeH = sim.terrain.heightAt(unit.pos.x, unit.pos.y);
    // Höhenvorteil: von oben flacht die Bahn ab → besser
    const heightAdv = Math.max(0, eyeH - sim.terrain.heightAt(best.pos.x, best.pos.y)) * 0.02;
    // Garnison in Gebäuden ist gegen Batteriefeuer stark gedeckt
    const garrisonCover = best.garrison ? 0.4 : 1;
    if (d <= T.cannisterRange && unit.ammoCannister > 0) {
      unit.ammoCannister--;
      const df = 1 - d / (T.cannisterRange * 1.2);
      const loss = alive * 2.4 * df * (1 + heightAdv) * formationParams(best).target * QUALITY[best.sub].fire * 0.5 * garrisonCover;
      const real = applyCasualties(best, loss, sim);
      best.morale = Math.max(0, best.morale - real * 0.12);
      sim.onCombatEffect(unit, best, real, 'kartätsche');
    } else if (unit.ammoBall > 0) {
      unit.ammoBall--;
      const df = Math.max(0.12, 1 - d / T.ballRange);
      const loss = alive * 0.55 * df * (1 + heightAdv) * formationParams(best).target * garrisonCover;
      applyCasualties(best, loss, sim);
      sim.onCombatEffect(unit, best, loss, 'kugel');
    }
    return;
  }

  // Musketen-/Gewehrfeuer
  if (sim.time < unit.nextFire) return;
  unit.nextFire = sim.time + T.fireCycle;
  let best = null, bd = T.musketRange * (unit.sub === 'light' ? 1.6 : 1);
  for (const e of enemies) {
    if (e.state === 'routed' || e.type === 'cav') continue;
    const d = dist(unit, e);
    if (d < bd && inFrontArc(unit, e) && sim.los(unit, e)) { bd = d; best = e; }
  }
  // Kavallerie kann mit Karabinern kaum wirken – hier ignoriert
  if (unit.type === 'cav') return;
  if (!best) return;
  const q = QUALITY[unit.sub] || QUALITY.line;
  const rangeF = Math.max(0.15, 1 - bd / (T.musketRange * 1.8));
  const cover = best.garrison ? 0.45 : (sim.terrain.featureAt(best.pos.x, best.pos.y) === 4 ? 0.75 : 1);
  const screen = 0.88; // Plänkler absorbieren einen Teil
  const volley = unit.strength * 0.011 * q.fire * fp.fire * rangeF * cover * screen
    * (unit.state === 'shaken' ? 0.5 : 1) * (unit.fatigue > 60 ? 0.7 : 1);
  const loss = applyCasualties(best, volley, sim);
  sim.onCombatEffect(unit, best, loss, 'salve');
}

// ---------- Nahkampf ---------------------------------------------------------
function meleeStep(unit, sim) {
  if (sim.time < unit.nextMelee) return;
  const enemies = sim.enemiesOf(unit.side);
  let foe = null, bd = T.meleeRange + 25;
  for (const e of enemies) {
    const d = dist(unit, e);
    if (d < bd) { bd = d; foe = e; }
  }
  if (!foe || unit.type === 'art') return;
  // Angriffsspitzen prüfen oft, haltende Verbände selten
  const cadence = (unit.charging || unit.order.type === 'attack') ? 3 : 10;
  unit.nextMelee = sim.time + cadence;
  const q = QUALITY[unit.sub] || QUALITY.line;
  const fp = formationParams(unit);
  const fq = QUALITY[foe.sub] || QUALITY.line;
  const ffp = formationParams(foe);

  // Kavallerie gegen Carré prallt ab
  if (unit.type === 'cav' && foe.type === 'inf' && foe.formation === 'square') {
    applyCasualties(unit, unit.strength * 0.01, sim);
    unit.charging = false;
    unit.order = { type: 'hold' };
    if (!moraleCheck(unit, sim, -10)) unit.order = { type: 'rout' };
    sim.onMeleeEvent(unit, foe, 'abgewiesen');
    return;
  }
  // Kavallerie gegen Linie/Kolonne: Schock
  let atkMod = 1;
  if (unit.type === 'cav' && unit.charging) atkMod = 2.6;
  if (unit.type === 'inf' && unit.formation === 'column') atkMod = 1.35;
  let defMod = 1;
  if (foe.garrison) defMod = 1.5;
  if (sim.terrain.featureAt(foe.pos.x, foe.pos.y) === 4) defMod *= 1.2;

  const atkPower = unit.strength * q.melee * fp.melee * atkMod;
  const defPower = foe.strength * fq.melee * ffp.melee * defMod;
  const total = atkPower + defPower || 1;
  const foeLoss = (atkPower / total) * unit.strength * 0.02 * (foe.sub === 'militia' ? 1.3 : 1);
  const myLoss = (defPower / total) * foe.strength * 0.018;
  applyCasualties(foe, foeLoss, sim);
  applyCasualties(unit, myLoss, sim);
  unit.fatigue = Math.min(100, unit.fatigue + 2);
  foe.fatigue = Math.min(100, foe.fatigue + 2);
  sim.onMeleeEvent(unit, foe, 'nähkampf');

  const ratio = atkPower / (defPower || 1);
  if (ratio > 1.15) {
    if (!moraleCheck(foe, sim, -18)) { unit.meleeWith = null; }
  } else if (ratio < 0.85) {
    if (!moraleCheck(unit, sim, -15)) { unit.charging = false; }
  }
}

// ---------- Natürliche Truppenreaktionen --------------------------------------
function threatReaction(unit, sim, dt) {
  const enemies = sim.enemiesOf(unit.side);
  // Bedrohung durch Kavallerie → Carré (braucht ZEIT – das ist historisch der Punkt:
  // die Kolonnen bei Waterloo schafften es oft nicht mehr rechtzeitig)
  if (unit.type === 'inf' && unit.state !== 'routed') {
    let cavThreat = null;
    for (const e of enemies) {
      if (e.type === 'cav' && e.state !== 'routed' && dist(unit, e) < 300) { cavThreat = e; break; }
    }
    if (cavThreat && unit.formation !== 'square' && unit.squaringUntil === 0) {
      const base = unit.sub === 'militia' ? 32 : unit.sub === 'guard' ? 8 : (unit.sub === 'veteran' ? 12 : 18);
      let need = base + Math.random() * 12;
      if (unit.state === 'shaken') need *= 2;
      if (unit.fatigue > 60) need *= 1.5;
      unit.squaringUntil = sim.time + need;
    }
    if (!cavThreat && unit.squaringUntil > 0 && unit.formation !== 'square') {
      unit.squaringUntil = 0; // Bedrohung vorüber, Formierung abgebrochen
    }
    if (unit.squaringUntil > 0 && unit.formation !== 'square' && sim.time >= unit.squaringUntil) {
      unit.formation = 'square';
      unit.squaringUntil = 0;
      unit.resumeFormationAfterThreat = sim.time + 180;
      sim.onUnitReaction(unit, 'bildet Carré (Kavallerie in Sichtweite!)');
    }
    if (!cavThreat && unit.formation === 'square' && sim.time > unit.resumeFormationAfterThreat) {
      // Bedrohung vorüber → zurück in vorherige Formation
      unit.formation = (unit.order && (unit.order.type === 'attack' || unit.order.type === 'advance')) ? 'column' : 'line';
    }
  }
  // Artillerie ohne Ziel-Wirkungsschuss & unter Nahbedrohung → Abzugsmoral
  if (unit.type === 'art') {
    for (const e of enemies) {
      if (e.type === 'cav' && e.state !== 'routed' && dist(unit, e) < 150) {
        if (!moraleCheck(unit, sim, -25)) break;
      }
    }
  }
}

// ---------- Bewegung ----------------------------------------------------------
function moveTo(unit, tx, ty, sim, speedOverride) {
  const d = Math.hypot(tx - unit.pos.x, ty - unit.pos.y);
  if (d < 12) return true;
  const dirX = (tx - unit.pos.x) / d, dirY = (ty - unit.pos.y) / d;
  const fp = formationParams(unit);
  let v = (speedOverride || fp.speed) * (unit.state === 'routed' ? T.routSpeed : 1);
  if (unit.state === 'shaken') v *= 0.5;
  if (unit.fatigue > 60) v *= 0.7;
  const h1 = sim.terrain.heightAt(unit.pos.x, unit.pos.y);
  const h2 = sim.terrain.heightAt(unit.pos.x + dirX * 30, unit.pos.y + dirY * 30);
  const uphill = h2 > h1 + 0.05;
  v *= sim.terrain.moveMod(unit.pos.x, unit.pos.y, uphill);
  const step = Math.min(d, v * dtGlobal / 60);
  unit.pos.x = Math.max(10, Math.min(sim.terrain.W - 10, unit.pos.x + dirX * step));
  unit.pos.y = Math.max(10, Math.min(sim.terrain.H - 10, unit.pos.y + dirY * step));
  unit.facing = Math.atan2(dirY, dirX);
  unit.moved = true;
  unit.fatigue = Math.min(100, unit.fatigue + 0.25 * dtGlobal / 60);
  return d - step < 12;
}

let dtGlobal = 0;

function stepMovement(unit, sim) {
  const o = unit.order;
  // Formationwechsel erst nach Befehlsausführungsverzögerung
  if (unit.pendingFormation && sim.time >= unit.execAt) {
    unit.formation = unit.pendingFormation;
    unit.pendingFormation = null;
  }
  if (unit.state === 'routed') {
    const homeY = unit.side === 'allied' ? 250 : 2350;
    moveTo(unit, unit.pos.x + (Math.random() - 0.5) * 200, homeY, sim, 110);
    return;
  }
  if (sim.time < unit.execAt) return; // Befehl ist noch unterwegs / wird gelesen
  switch (o.type) {
    case 'hold': case 'fireAtWill': case 'ceaseFire': case 'form':
      break;
    case 'advance': {
      const tgt = o.point || { x: unit.pos.x + Math.cos(unit.facing) * (o.dist || 100), y: unit.pos.y + Math.sin(unit.facing) * (o.dist || 100) };
      if (moveTo(unit, tgt.x, tgt.y, sim)) unit.order = { type: 'hold' };
      break;
    }
    case 'attack': {
      // Gegner in der Nähe angreifen, sonst Richtung Befehlspunkt
      const enemies = sim.enemiesOf(unit.side);
      let foe = null, bd = 500;
      for (const e of enemies) { if (e.state === 'routed') continue; const d = dist(unit, e); if (d < bd) { bd = d; foe = e; } }
      const goal = foe && foe.side !== unit.side ? foe.pos : (o.point || unit.pos);
      const arrived = moveTo(unit, goal.x, goal.y, sim, unit.type === 'cav' && bd < 350 ? T.chargeSpeed : undefined);
      if (arrived && !foe) unit.order = { type: 'hold' };
      break;
    }
    case 'charge': {
      unit.charging = true;
      const arrived = moveTo(unit, o.point.x, o.point.y, sim, T.chargeSpeed);
      unit.fatigue = Math.min(100, unit.fatigue + 1.2 * dtGlobal / 60);
      if (arrived) { unit.charging = false; unit.order = { type: 'hold' }; unit.execAt = sim.time + 60; }
      break;
    }
    case 'withdraw': {
      const arrived = moveTo(unit, o.point.x, o.point.y, sim);
      if (arrived) unit.order = { type: 'hold' };
      break;
    }
    case 'rout': break;
    default: break;
  }
}

// ---------- Hauptschritt -------------------------------------------------------
export function stepUnit(unit, dtGameSec, sim) {
  dtGlobal = dtGameSec;
  unit.moved = false;

  // Erholung & Moral-Regeneration
  if (unit.state === 'shaken' && sim.time > unit.shakenUntil) {
    unit.state = 'ready';
    unit.morale = Math.max(unit.morale, 35);
  }
  if (unit.state !== 'routed') {
    unit.morale = Math.min(QUALITY[unit.sub].morale * 0.9, unit.morale + 0.05 * dtGameSec / 60 * 30);
    unit.fatigue = Math.max(0, unit.fatigue - (unit.moved ? 0 : 0.6) * dtGameSec / 60);
  }

  // Flucht: Wiederappell
  if (unit.state === 'routed') {
    const hq = sim.nodeHQ(unit.parentId);
    const enemies = sim.enemiesOf(unit.side);
    const safe = !enemies.some(e => e.state !== 'routed' && dist(unit, e) < 450);
    if (hq && safe && Math.hypot(hq.x - unit.pos.x, hq.y - unit.pos.y) < 500 && sim.time - unit.stateSince > 120) {
      unit.state = 'shaken';
      unit.shakenUntil = sim.time + 90;
      unit.order = { type: 'hold' };
      unit.morale = 30;
      sim.onUnitReaction(unit, 'wiederappelliert, aber noch wankend');
    }
  }

  if (sim.time >= unit.nextThink) {
    unit.nextThink = sim.time + 8;
    threatReaction(unit, sim, dtGameSec);
  }
  stepMovement(unit, sim);
  fireStep(unit, sim, dtGameSec);
  meleeStep(unit, sim);
}

// Gute Feuerstellung für Artillerie suchen: hoch, freie Sicht, nah am Befehlspunkt
export function findBatteryPosition(terrain, point, enemies) {
  let best = { x: point.x, y: point.y }, bestScore = -Infinity;
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 12) {
    for (const r of [0, 40, 80, 120]) {
      const x = point.x + Math.cos(a) * r, y = point.y + Math.sin(a) * r;
      if (x < 20 || y < 20 || x > terrain.W - 20 || y > terrain.H - 20) continue;
      const h = terrain.heightAt(x, y);
      let score = h * 2 - r * 0.005;
      const f = terrain.featureAt(x, y);
      if (f === 1 || f === 5) score -= 50;
      for (const e of enemies.slice(0, 40)) {
        const d = Math.hypot(x - e.pos.x, y - e.pos.y);
        if (d < 850 && terrain.losClear(x, y, h + 2, e.pos.x, e.pos.y, terrain.heightAt(e.pos.x, e.pos.y) + 2)) score += 2;
      }
      if (score > bestScore) { bestScore = score; best = { x, y }; }
    }
  }
  return best;
}
