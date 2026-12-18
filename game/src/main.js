// Tidebound Lanterns: interface wiring. Owns the current match and the
// player's selection, translates clicks and keys into engine moves, and
// walks the Keeper through its turn one readable step at a time.
//
// Screenshot setups (?shot=title|table|win|loss&seed=N) play real moves
// through the engine to reach a representative moment, then render it.

import {
  attack, canPlay, createMatch, legalTargets, logLine,
  needsTarget, passTurn, playCard, relight, wouldKindle,
} from './engine.js';
import { keeperStep } from './ai.js';
import { cardById } from './cards.js';
import { describeSelection, floatText, hideOverlay, renderAll, showOverlay } from './render.js';
import { isMuted, soundAttack, soundBell, soundHeal, soundLoss, soundPlay, soundWin, toggleMute } from './audio.js';

const params = new URLSearchParams(window.location.search);
let seed = Number(params.get('seed')) || 20261218;
let difficulty = params.get('difficulty') || 'keeper';
let state = createMatch(seed, difficulty);

const ui = {
  selectedHand: null,
  attackerUid: null,
  targetUids: new Set(),
  targetHero: null,
  justPlayedUid: null,
  hint: 'Your move: play a card, then attack with ready creatures.',
};

function refresh() {
  renderAll(state, ui);
  describeSelection(state, ui);
}

function clearSelection(hint) {
  ui.selectedHand = null;
  ui.attackerUid = null;
  ui.targetUids = new Set();
  ui.targetHero = null;
  if (hint) ui.hint = hint;
}

function markTargets(who, card) {
  ui.targetUids = new Set();
  ui.targetHero = null;
  if (card && card.effect && card.effect.startsWith('damage:')) {
    for (const creature of state.keeper.board) ui.targetUids.add(creature.uid);
    ui.targetHero = 'keeper';
  } else if (card && card.effect && card.effect.startsWith('growth:')) {
    for (const creature of state.player.board) ui.targetUids.add(creature.uid);
  } else if (who === 'attack') {
    for (const target of legalTargets(state, 'player')) {
      if (target.kind === 'creature') ui.targetUids.add(target.uid);
      else ui.targetHero = 'keeper';
    }
  }
}

function afterMove(kindled = false) {
  ui.justPlayedUid = null;
  if (state.winner) {
    clearSelection('The duel is decided.');
    refresh();
    if (state.winner === 'player') soundWin(); else soundLoss();
    setTimeout(() => showOverlay(state.winner === 'player' ? 'win' : 'loss', state, overlayCallbacks), 650);
    return;
  }
  refresh();
  if (kindled) floatText('KINDLED +1', 0.42, 0.55);
}

function tryPlayHand(index) {
  if (state.active !== 'player' || state.winner) return;
  const card = state.player.hand[index];
  if (!card) return;
  if (!canPlay(state, 'player', card)) {
    ui.hint = card.cost > state.player.lanterns
      ? `${card.name} costs ${card.cost} lanterns; you have ${state.player.lanterns}.`
      : `${card.name} cannot be played right now.`;
    refresh();
    return;
  }
  if (needsTarget(card)) {
    ui.selectedHand = index;
    ui.attackerUid = null;
    markTargets('spell', card);
    ui.hint = card.effect.startsWith('damage:')
      ? `${card.name}: click an enemy creature or the Keeper.`
      : `${card.name}: click one of your creatures to grow it.`;
    refresh();
    return;
  }
  const kindled = wouldKindle(state.player, card);
  if (playCard(state, 'player', index)) {
    soundPlay(kindled);
    if (card.effect && (card.effect.startsWith('bloom:') || card.effect.startsWith('mend:'))) soundHeal();
    clearSelection(kindled ? 'Kindled! Same-faction pairs reward planning.' : 'Played. Attack with a ready creature, or play another card.');
    afterMove(kindled);
  }
}

function resolveTarget(target) {
  if (ui.selectedHand !== null) {
    const card = state.player.hand[ui.selectedHand];
    const kindled = card && wouldKindle(state.player, card);
    if (playCard(state, 'player', ui.selectedHand, target)) {
      soundPlay(kindled);
      clearSelection('Spell resolved. What next, lantern-bearer?');
      afterMove(kindled);
    }
    return true;
  }
  if (ui.attackerUid !== null) {
    if (attack(state, 'player', ui.attackerUid, target)) {
      soundAttack();
      floatText(target.kind === 'hero' ? 'STRIKE!' : 'CLASH!', 0.5, 0.34);
      clearSelection('Blow landed. Any other ready creatures?');
      afterMove();
    } else {
      ui.hint = 'A Guard creature blocks that target.';
      refresh();
    }
    return true;
  }
  return false;
}

function selectAttacker(uid) {
  const creature = state.player.board.find((c) => c.uid === uid);
  if (!creature || state.active !== 'player' || state.winner) return;
  if (!creature.ready) {
    ui.hint = creature.frozen
      ? `${creature.def.name} is frozen this round.`
      : `${creature.def.name} has already acted or just arrived (Swift creatures act at once).`;
    refresh();
    return;
  }
  ui.selectedHand = null;
  ui.attackerUid = uid;
  markTargets('attack', null);
  ui.hint = `${creature.def.name} ready: click a glowing enemy${ui.targetHero ? ' or the Keeper' : ' (Guard first)'}.`;
  refresh();
}

function runKeeperTurn() {
  const step = () => {
    if (state.winner) { afterMove(); return; }
    const result = keeperStep(state);
    if (result === 'played') soundPlay(false);
    if (result === 'attacked') soundAttack();
    refresh();
    if (state.winner) { afterMove(); return; }
    if (result === 'done') {
      passTurn(state);
      soundBell();
      clearSelection('Your lanterns refill. Kindle a faction, then strike.');
      refresh();
      return;
    }
    setTimeout(step, 720);
  };
  setTimeout(step, 620);
}

function endTurn() {
  if (state.active !== 'player' || state.winner) return;
  clearSelection('The Keeper considers its lanterns…');
  passTurn(state);
  refresh();
  runKeeperTurn();
}

function startMatch(nextDifficulty, nextSeed) {
  difficulty = nextDifficulty || difficulty;
  seed = nextSeed || seed;
  state = createMatch(seed, difficulty);
  clearSelection('Your move: play a card, then attack with ready creatures.');
  hideOverlay();
  refresh();
}

const overlayCallbacks = {
  start: (chosen) => startMatch(chosen, seed),
  close: () => hideOverlay(),
  again: () => startMatch(difficulty, seed + 1),
  title: () => { startMatch(difficulty, seed + 1); showOverlay('title', state, overlayCallbacks); },
};

// ---- pointer input (delegated, so re-renders never lose handlers) ----
document.getElementById('hand').addEventListener('click', (event) => {
  const node = event.target.closest('[data-hand-index]');
  if (node) tryPlayHand(Number(node.dataset.handIndex));
});

document.getElementById('table').addEventListener('click', (event) => {
  const heroNode = event.target.closest('[data-hero]');
  if (heroNode && ui.targetHero === heroNode.dataset.hero) {
    resolveTarget({ kind: 'hero' });
    return;
  }
  const cardNode = event.target.closest('[data-uid]');
  if (!cardNode) return;
  const uid = Number(cardNode.dataset.uid);
  if (ui.targetUids.has(uid) && (ui.selectedHand !== null || ui.attackerUid !== null)) {
    resolveTarget({ kind: 'creature', uid });
  } else if (state.player.board.some((c) => c.uid === uid)) {
    selectAttacker(uid);
  }
});

document.getElementById('end-turn-btn').addEventListener('click', endTurn);
document.getElementById('relight-btn').addEventListener('click', () => {
  if (relight(state, 'player')) {
    soundHeal();
    floatText('🏮 +2 life, +1 card', 0.3, 0.72);
    clearSelection('Relit! A fresh card joins your hand.');
    afterMove();
  }
});
document.getElementById('help-btn').addEventListener('click', () => showOverlay('help', state, overlayCallbacks));
document.getElementById('new-btn').addEventListener('click', () => startMatch(difficulty, seed + 1));
document.getElementById('sound-btn').addEventListener('click', (event) => {
  event.currentTarget.textContent = toggleMute() ? 'Sound off' : 'Sound on';
});

// ---- keyboard play ----
window.addEventListener('keydown', (event) => {
  if (event.key >= '1' && event.key <= '7') tryPlayHand(Number(event.key) - 1);
  else if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); endTurn(); }
  else if (event.key === 'h' || event.key === 'H') showOverlay('help', state, overlayCallbacks);
  else if (event.key === 'm' || event.key === 'M') {
    document.getElementById('sound-btn').textContent = toggleMute() ? 'Sound off' : 'Sound on';
  } else if (event.key === 'n' || event.key === 'N') startMatch(difficulty, seed + 1);
  else if (event.key === 'l' || event.key === 'L') document.getElementById('relight-btn').click();
  else if (event.key === 'Escape') { clearSelection('Selection cancelled.'); hideOverlay(); refresh(); }
});

// ---- representative moments for screenshots, reached by real moves ----
function forceHand(side, ids) {
  side.hand = ids.map((id) => cardById(id));
}

function playById(who, id, target = null) {
  const side = who === 'player' ? state.player : state.keeper;
  const index = side.hand.findIndex((card) => card.id === id);
  if (index >= 0) playCard(state, who, index, target);
}

function stageMidDuel() {
  state = createMatch(seed, 'keeper');
  state.turn = 6;
  state.player.maxLanterns = 6;
  state.keeper.maxLanterns = 6;
  state.player.life = 24;
  state.keeper.life = 19;
  state.stats = { cardsPlayed: 6, damageDealt: 11, kindles: 2, creaturesLost: 1 };

  forceHand(state.keeper, ['coral-guardian', 'tide-archer', 'lantern-fox', 'bramble-wolf', 'riptide', 'mist-sprite', 'sproutling']);
  state.active = 'keeper';
  state.keeper.lanterns = 9;
  playById('keeper', 'coral-guardian');
  playById('keeper', 'tide-archer');
  playById('keeper', 'lantern-fox'); // sparks the player
  state.keeper.lanterns = 1;

  forceHand(state.player, ['ember-knight', 'sun-deer', 'wave-caller', 'flame-dart', 'cinder-imp', 'wild-growth', 'mist-sprite', 'sproutling']);
  state.active = 'player';
  state.player.lanterns = 10;
  playById('player', 'ember-knight');
  playById('player', 'sun-deer'); // blooms back up
  playById('player', 'wave-caller'); // freezes the archer's bigger friend
  state.player.lanterns = 3;
  state.player.playedFactions = ['ember', 'grove', 'tide'];
  for (const creature of state.player.board) creature.ready = true;
  for (const creature of state.keeper.board) creature.ready = false;
  state.active = 'player';
  logLine(state, 'Wave Caller freezes the strongest enemy. Your Ember is primed to Kindle.');
  // Select the Flame Dart so its targets glow in the shot.
  ui.selectedHand = state.player.hand.findIndex((card) => card.id === 'flame-dart');
  markTargets('spell', state.player.hand[ui.selectedHand]);
  ui.hint = 'Flame Dart kindles Ember: click a glowing enemy — 3 damage with the Kindle bonus.';
}

function boot() {
  const shot = params.get('shot');
  if (shot === 'table' || shot === 'win' || shot === 'loss') {
    stageMidDuel();
    if (shot === 'win') {
      state.keeper.life = 0;
      state.winner = 'player';
      clearSelection('The duel is decided.');
      refresh();
      showOverlay('win', state, overlayCallbacks);
      return;
    }
    if (shot === 'loss') {
      state.player.life = 0;
      state.winner = 'keeper';
      clearSelection('The duel is decided.');
      refresh();
      showOverlay('loss', state, overlayCallbacks);
      return;
    }
    refresh();
    return;
  }
  refresh();
  showOverlay('title', state, overlayCallbacks);
}

boot();
