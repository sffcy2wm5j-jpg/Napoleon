// ============================================================================
// oob.js – Historischer Kommandobaum (Order of Battle)
// Armee → Division → Brigade → Bataillon/Eskadron/Batterie.
// Jeder Knoten hat einen Offizier mit Persönlichkeit:
//   aggression  – wie stark er Befehle ins Offensive übersteigert
//   competence  – wie schnell/sauber er Befehle verarbeitet
//   initiative  – wie oft er selbst meldet und Vorschläge macht
// ============================================================================

import { createUnit } from './units.js';

export function buildOOB(scenario, reassignments) {
  const nodes = [];
  const units = [];
  const nodeById = new Map();
  const unitById = new Map();

  const walk = (def, side, parent, level) => {
    const node = {
      id: def.id, side, name: def.name, type: def.type, level,
      officer: def.officer, parent: parent ? parent.id : null,
      children: [], unitIds: []
    };
    nodes.push(node);
    nodeById.set(node.id, node);
    if (parent) parent.children.push(node);
    for (const c of (def.children || [])) walk(c, side, node, level + 1);
    for (const u of (def.units || [])) {
      const unit = createUnit(u, side, node.id);
      units.push(unit);
      unitById.set(unit.id, unit);
      node.unitIds.push(unit.id);
    }
    return node;
  };

  const alliedArmy = walk(scenario.oob.allied, 'allied', null, 0);
  const frenchArmy = walk(scenario.oob.french, 'french', null, 0);

  // --- Spieler-Neuzuordnung aus dem Aufstellungsbildschirm anwenden --------
  if (reassignments) {
    for (const [unitId, newParentId] of Object.entries(reassignments)) {
      const unit = unitById.get(unitId);
      const newParent = nodeById.get(newParentId);
      if (!unit || !newParent || newParent.side !== unit.side) continue;
      const old = nodeById.get(unit.parentId);
      if (old) {
        old.unitIds = old.unitIds.filter(id => id !== unitId);
      }
      unit.parentId = newParentId;
      newParent.unitIds.push(unitId);
    }
  }

  // Hilfsfunktionen
  const unitsOf = (node) => node.unitIds.map(id => unitById.get(id));
  const descendantsUnits = (node) => {
    let out = [];
    for (const id of node.unitIds) out.push(unitById.get(id));
    for (const c of node.children) out = out.concat(descendantsUnits(c));
    return out;
  };
  const hqPosition = (node) => {
    const us = descendantsUnits(node);
    if (!us.length) return null;
    let x = 0, y = 0;
    for (const u of us) { x += u.pos.x; y += u.pos.y; }
    return { x: x / us.length, y: y / us.length };
  };
  const allowedParents = (unit) => {
    const list = [];
    for (const n of nodes) {
      if (n.side !== unit.side) continue;
      if (unit.type === 'art') { if (n.type === 'division') list.push(n.id); }
      else { if (n.type === 'brigade') list.push(n.id); }
    }
    return list;
  };

  return { nodes, units, nodeById, unitById, alliedArmy, frenchArmy, unitsOf, descendantsUnits, hqPosition, allowedParents };
}
