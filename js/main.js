// ============================================================================
// main.js – Spielstart: Aufstellungsbildschirm → Schlacht.
// ============================================================================

import { WATERLOO } from './data/scenario_waterloo.js';
import { createTerrain } from './engine/terrain.js';
import { buildOOB } from './engine/oob.js';
import { Sim } from './engine/sim.js';
import { paintTerrain } from './render/painter.js';
import { Renderer } from './render/renderer.js';
import { Minimap } from './render/minimap.js';
import { SetupUI } from './ui/setup.js';
import { HUD } from './ui/hud.js';

// Zeitraffer: Spielsekunden pro Echtsekunde
const SPEED_MULT = { 0: 0, 1: 3, 2: 8, 3: 20 };

let sim = null, renderer = null, hud = null, minimap = null;
let setup = null;
let lastFrame = performance.now();
let running = false;

function initSetup() {
  const terrain = createTerrain(WATERLOO.map);
  const oob = buildOOB(WATERLOO, null);
  setup = new SetupUI(WATERLOO, terrain, oob);
  setup.draw();
  document.getElementById('btn-start').addEventListener('click', () => {
    const cfg = setup.getConfig();
    startBattle(cfg);
  });
}

function startBattle(cfg) {
  const terrain = createTerrain(WATERLOO.map);
  const oob = buildOOB(WATERLOO, cfg.reassignments);
  sim = new Sim(WATERLOO, terrain, oob, cfg.generalPos);
  const terrainImg = paintTerrain(terrain, 8);
  const canvas = document.getElementById('battle-canvas');
  renderer = new Renderer(canvas, sim, terrain, terrainImg);
  minimap = new Minimap(document.getElementById('minimap'), sim, terrain, terrainImg);
  hud = new HUD(sim, renderer, minimap);
  document.getElementById('setup-screen').classList.add('hidden');
  document.getElementById('battle-screen').classList.remove('hidden');
  document.getElementById('end-overlay').classList.add('hidden');
  renderer.resize();
  wireInput(canvas);
  running = true;
  requestAnimationFrame(loop);
}

function wireInput(canvas) {
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
    if (hud.pointMode) { hud.receivePoint(renderer.toWorld(sx, sy)); return; }
    const pick = renderer.pick(sx, sy);
    if (pick) hud.select(pick.kind, pick.id);
    else hud.clearSelection();
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    renderer.zoom = Math.max(0.22, Math.min(1.6, renderer.zoom * (e.deltaY < 0 ? 1.12 : 0.9)));
  }, { passive: false });
  window.addEventListener('keydown', (e) => {
    if (!running) return;
    if (e.key === 'Escape') hud.clearSelection();
    if (e.key === ' ') { e.preventDefault(); hud.setSpeed(hud.speed === 0 ? 1 : 0); }
  });
  document.getElementById('end-restart').addEventListener('click', () => {
    running = false;
    location.reload();
  });
  window.addEventListener('resize', () => { if (renderer) renderer.resize(); });
}

const keysDown = new Set();
window.addEventListener('keydown', (e) => keysDown.add(e.key.toLowerCase()));
window.addEventListener('keyup', (e) => keysDown.delete(e.key.toLowerCase()));

function moveGeneral(dtGameSec) {
  // Der General reitet: 150 m/min im Schritt, 300 mit Umschalt (Galopp)
  const speed = (keysDown.has('shift') ? 300 : 150) / 60; // m pro Spielsekunde
  let dx = 0, dy = 0;
  if (keysDown.has('w') || keysDown.has('arrowup')) dy -= 1;
  if (keysDown.has('s') || keysDown.has('arrowdown')) dy += 1;
  if (keysDown.has('a') || keysDown.has('arrowleft')) dx -= 1;
  if (keysDown.has('d') || keysDown.has('arrowright')) dx += 1;
  if (dx || dy) {
    const l = Math.hypot(dx, dy);
    sim.general.x = Math.max(20, Math.min(sim.terrain.W - 20, sim.general.x + dx / l * speed * dtGameSec));
    sim.general.y = Math.max(20, Math.min(sim.terrain.H - 20, sim.general.y + dy / l * speed * dtGameSec));
    renderer.visDirty = true;
    renderer.frame = 0; // Sichtbarkeit sofort neu berechnen
  }
}

function loop(now) {
  if (!running) return;
  const dtReal = Math.min(0.2, (now - lastFrame) / 1000);
  lastFrame = now;
  const dtGame = dtReal * SPEED_MULT[hud.speed];
  if (dtGame > 0) {
    moveGeneral(dtGame);
    // In kleinen Teilschritten ticken (Feuer-/Nahkampfzyklen bleiben stabil)
    let rest = dtGame;
    while (rest > 0 && !sim.gameOver) {
      const step = Math.min(rest, 5);
      sim.tick(step);
      rest -= step;
    }
  }
  renderer.draw();
  minimap.draw();
  if (sim.frameCounter === undefined) sim.frameCounter = 0;
  sim.frameCounter++;
  if (sim.frameCounter % 12 === 0) hud.update();
  if (sim.gameOver && !hud.gameOverShown) {
    hud.gameOverShown = true;
    hud.setSpeed(0);
    document.getElementById('end-title').textContent = sim.gameOver.title;
    document.getElementById('end-text').textContent = sim.gameOver.text;
    document.getElementById('end-overlay').classList.remove('hidden');
  }
  requestAnimationFrame(loop);
}

initSetup();
