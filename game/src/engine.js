// The duel engine: pure rules, no DOM. The renderer asks it what happened;
// the AI asks it what is legal. A match is plain data, so a screenshot
// setup can play real moves through the same functions a click uses.
//
// Rules in one breath: heroes start at 30 life. Each turn you gain a
// lantern (energy, up to 8), refill, and draw. Play cards by paying their
// cost; creatures attack once a turn, not on the turn they arrive unless
// Swift, and must fight Guard creatures first. Playing a second card of a
// faction in one turn Kindles it: +1/+1 for a creature, +1 effect for a
// spell. Reduce the other hero to 0 to win; an empty deck fatigues you.

import { freshDeck, FACTIONS } from './cards.js';
import { makeRng, shuffled } from './rng.js';

export const MAX_BOARD = 5;
export const MAX_HAND = 7;
export const MAX_LANTERNS = 8;
export const START_LIFE = 30;

let nextUid = 1;

function makeSide(name, title, deck) {
  return {
    name,
    title,
    life: START_LIFE,
    maxLife: START_LIFE,
    deck,
    hand: [],
    board: [],
    lanterns: 0,
    maxLanterns: 0,
    fatigue: 0,
    playedFactions: [],
    relightUsed: false,
  };
}

/** Start a match. Difficulty only tunes the Keeper, never the rules. */
export function createMatch(seed, difficulty = 'keeper') {
  nextUid = 1;
  const rng = makeRng(seed);
  const player = makeSide('You', 'Lantern-bearer of the ninth tide', shuffled(freshDeck(), rng));
  const keeper = makeSide('The Keeper', 'Warden of the harbour light', shuffled(freshDeck(), rng));
  if (difficulty === 'casual') keeper.life = keeper.maxLife = 26;
  if (difficulty === 'storm') keeper.life = keeper.maxLife = 34;
  const state = {
    seed,
    difficulty,
    rng,
    turn: 1,
    active: 'player',
    player,
    keeper,
    log: [],
    winner: null,
    stats: { cardsPlayed: 0, damageDealt: 0, kindles: 0, creaturesLost: 0 },
  };
  drawCards(state, player, 4);
  drawCards(state, keeper, difficulty === 'storm' ? 5 : 4);
  beginTurn(state, 'player');
  logLine(state, `Duel ${seed}: your lanterns are lit. Kindle a faction twice in a turn for a bonus.`);
  return state;
}

export function sideOf(state, who) {
  return who === 'player' ? state.player : state.keeper;
}

export function foeOf(state, who) {
  return who === 'player' ? state.keeper : state.player;
}

export function logLine(state, text) {
  state.log.push(text);
  if (state.log.length > 60) state.log.splice(0, state.log.length - 60);
}

/** Draw cards, applying escalating fatigue when the deck runs dry. */
export function drawCards(state, side, count) {
  for (let i = 0; i < count; i += 1) {
    if (side.deck.length === 0) {
      side.fatigue += 1;
      hurtHero(state, side, side.fatigue, 'fatigue');
      logLine(state, `${side.name} has no cards left: fatigue ${side.fatigue}.`);
    } else if (side.hand.length >= MAX_HAND) {
      const burned = side.deck.pop();
      logLine(state, `${side.name}'s hand is full: ${burned.name} burns away.`);
    } else {
      side.hand.push(side.deck.pop());
    }
  }
}

/** Open a side's turn: lantern up, refill, wake creatures, draw. */
export function beginTurn(state, who) {
  const side = sideOf(state, who);
  state.active = who;
  side.maxLanterns = Math.min(MAX_LANTERNS, side.maxLanterns + 1);
  side.lanterns = side.maxLanterns;
  side.playedFactions = [];
  for (const creature of side.board) {
    if (creature.frozen) {
      creature.frozen = false;
      creature.ready = false;
      logLine(state, `${creature.def.name} thaws out and cannot attack.`);
    } else {
      creature.ready = true;
    }
  }
  if (!(who === 'player' && state.turn === 1)) drawCards(state, side, 1);
}

/** Would playing this card Kindle (second of its faction this turn)? */
export function wouldKindle(side, card) {
  return side.playedFactions.includes(card.faction);
}

/** Can this hand card be played right now, ignoring target choice? */
export function canPlay(state, who, card) {
  const side = sideOf(state, who);
  if (state.winner || state.active !== who) return false;
  if (card.cost > side.lanterns) return false;
  if (card.kind === 'creature' && side.board.length >= MAX_BOARD) return false;
  if (card.effect && card.effect.startsWith('growth:') && side.board.length === 0) return false;
  return true;
}

/** Does this card need the player to pick a target before it resolves? */
export function needsTarget(card) {
  return Boolean(card.effect) && (card.effect.startsWith('damage:') || card.effect.startsWith('growth:'));
}

/**
 * Play a hand card. `target` is { kind: 'hero' } or
 * { kind: 'creature', uid } for damage/growth spells.
 * Returns true when the card resolved.
 */
export function playCard(state, who, handIndex, target = null) {
  const side = sideOf(state, who);
  const foe = foeOf(state, who);
  const card = side.hand[handIndex];
  if (!card || !canPlay(state, who, card)) return false;
  if (needsTarget(card) && !target) return false;

  side.hand.splice(handIndex, 1);
  side.lanterns -= card.cost;
  const kindled = wouldKindle(side, card);
  if (!side.playedFactions.includes(card.faction)) side.playedFactions.push(card.faction);
  if (who === 'player') state.stats.cardsPlayed += 1;
  if (kindled && who === 'player') state.stats.kindles += 1;

  const faction = FACTIONS[card.faction];
  logLine(state, `${side.name} plays ${faction.shape} ${card.name}${kindled ? ' — KINDLED!' : ''}.`);

  if (card.kind === 'creature') {
    const creature = {
      uid: nextUid++,
      def: card,
      atk: card.atk + (kindled ? 1 : 0),
      hp: card.hp + (kindled ? 1 : 0),
      maxHp: card.hp + (kindled ? 1 : 0),
      ready: card.keywords.includes('swift'),
      frozen: false,
      kindled,
    };
    side.board.push(creature);
    applyOnPlay(state, who, card, kindled ? 1 : 0);
  } else {
    applySpell(state, who, card, kindled ? 1 : 0, target);
  }
  sweepDead(state);
  checkWinner(state);
  return true;
}

function effectAmount(card, bonus) {
  const parts = String(card.effect || '').split(':');
  return (Number(parts[1]) || 0) + bonus;
}

function applyOnPlay(state, who, card, bonus) {
  const side = sideOf(state, who);
  const foe = foeOf(state, who);
  if (!card.effect) return;
  const amount = effectAmount(card, bonus);
  if (card.effect.startsWith('spark:')) {
    hurtHero(state, foe, amount, card.name);
    logLine(state, `${card.name} sparks the ${foe.name === 'You' ? 'lantern-bearer' : 'Keeper'} for ${amount}.`);
  } else if (card.effect.startsWith('bloom:')) {
    healHero(state, side, amount);
    logLine(state, `${card.name} blooms: ${side.name} heals ${amount}.`);
  } else if (card.effect.startsWith('insight:')) {
    drawCards(state, side, amount);
    logLine(state, `${card.name} peers through mist and draws ${amount}.`);
  } else if (card.effect === 'freeze') {
    const strongest = foe.board.slice().sort((a, b) => b.atk - a.atk || a.uid - b.uid)[0];
    if (strongest) {
      strongest.frozen = true;
      strongest.ready = false;
      logLine(state, `${card.name} freezes ${strongest.def.name} solid.`);
    } else {
      logLine(state, `${card.name} calls a wave over an empty shore.`);
    }
  }
}

function applySpell(state, who, card, bonus, target) {
  const side = sideOf(state, who);
  const foe = foeOf(state, who);
  const amount = effectAmount(card, bonus);
  if (card.effect.startsWith('damage:')) {
    if (target && target.kind === 'creature') {
      const victim = foe.board.find((c) => c.uid === target.uid);
      if (victim) {
        victim.hp -= amount;
        logLine(state, `${card.name} hits ${victim.def.name} for ${amount}.`);
      }
    } else {
      hurtHero(state, foe, amount, card.name);
      logLine(state, `${card.name} hits ${foe.name} for ${amount}.`);
    }
  } else if (card.effect.startsWith('mend:')) {
    healHero(state, side, amount);
    drawCards(state, side, 1);
    logLine(state, `${card.name} mends ${side.name} for ${amount} and draws a card.`);
  } else if (card.effect.startsWith('growth:')) {
    const friend = side.board.find((c) => c.uid === (target && target.uid)) || side.board[0];
    if (friend) {
      friend.atk += amount;
      friend.hp += amount;
      friend.maxHp += amount;
      logLine(state, `${friend.def.name} grows by +${amount}/+${amount}.`);
    }
  } else if (card.effect === 'surge') {
    side.lanterns += 2 + bonus;
    drawCards(state, side, 1);
    logLine(state, `${card.name} flares: +${2 + bonus} lanterns and a card.`);
  }
}

/** Legal attack targets for a creature: Guard creatures, else anything. */
export function legalTargets(state, who) {
  const foe = foeOf(state, who);
  const guards = foe.board.filter((c) => c.def.keywords.includes('guard'));
  if (guards.length > 0) return guards.map((c) => ({ kind: 'creature', uid: c.uid }));
  return [
    ...foe.board.map((c) => ({ kind: 'creature', uid: c.uid })),
    { kind: 'hero' },
  ];
}

/** Attack with a ready creature. Returns true when the blow landed. */
export function attack(state, who, attackerUid, target) {
  const side = sideOf(state, who);
  const foe = foeOf(state, who);
  const attacker = side.board.find((c) => c.uid === attackerUid);
  if (!attacker || !attacker.ready || state.winner || state.active !== who) return false;
  const legal = legalTargets(state, who).some(
    (t) => t.kind === target.kind && t.uid === target.uid,
  );
  if (!legal) return false;

  attacker.ready = false;
  if (target.kind === 'hero') {
    hurtHero(state, foe, attacker.atk, attacker.def.name);
    logLine(state, `${attacker.def.name} strikes ${foe.name} for ${attacker.atk}.`);
    if (attacker.def.keywords.includes('drain')) {
      healHero(state, side, attacker.atk);
      logLine(state, `${attacker.def.name} drains ${attacker.atk} life back.`);
    }
  } else {
    const defender = foe.board.find((c) => c.uid === target.uid);
    defender.hp -= attacker.atk;
    attacker.hp -= defender.atk;
    logLine(state, `${attacker.def.name} (${attacker.atk}) trades blows with ${defender.def.name} (${defender.atk}).`);
  }
  sweepDead(state);
  checkWinner(state);
  return true;
}

export function hurtHero(state, side, amount, source) {
  side.life -= amount;
  if (side === state.keeper && source !== 'fatigue') state.stats.damageDealt += amount;
}

export function healHero(state, side, amount) {
  side.life = Math.min(side.maxLife, side.life + amount);
}

/** Remove creatures at or below 0 health, narrating each fall. */
export function sweepDead(state) {
  for (const side of [state.player, state.keeper]) {
    const fallen = side.board.filter((c) => c.hp <= 0);
    for (const creature of fallen) {
      logLine(state, `${creature.def.name} goes out like a snuffed lantern.`);
      if (side === state.player) state.stats.creaturesLost += 1;
    }
    side.board = side.board.filter((c) => c.hp > 0);
  }
}

export function checkWinner(state) {
  if (state.winner) return state.winner;
  if (state.keeper.life <= 0 && state.player.life <= 0) state.winner = 'draw';
  else if (state.keeper.life <= 0) state.winner = 'player';
  else if (state.player.life <= 0) state.winner = 'keeper';
  if (state.winner) {
    logLine(state, state.winner === 'player'
      ? 'The harbour light is yours. You win the duel!'
      : state.winner === 'keeper'
        ? 'Your lanterns gutter and die. The Keeper wins.'
        : 'Both lights go out together. A draw.');
  }
  return state.winner;
}

/** Hand the turn over; the round counter ticks on the player's turns. */
export function passTurn(state) {
  if (state.winner) return;
  if (state.active === 'player') {
    logLine(state, 'You lower your lanterns. The Keeper stirs…');
    beginTurn(state, 'keeper');
  } else {
    state.turn += 1;
    logLine(state, `— Round ${state.turn}: your lanterns flare anew. —`);
    beginTurn(state, 'player');
  }
}

/**
 * Relight: each hero may once per duel spend 2 lanterns to heal 2 and
 * draw a card — a small second wind that rewards holding lanterns back
 * instead of always spending to zero. Returns true when it fired.
 */
export function relight(state, who) {
  const side = sideOf(state, who);
  if (state.winner || state.active !== who) return false;
  if (side.relightUsed || side.lanterns < 2) return false;
  side.relightUsed = true;
  side.lanterns -= 2;
  healHero(state, side, 2);
  drawCards(state, side, 1);
  logLine(state, `${side.name} relights a guttering lantern: heal 2, draw a card.`);
  checkWinner(state);
  return true;
}

/** Total attack a side could send at a hero this turn. */
export function readyAttack(side) {
  return side.board.filter((c) => c.ready).reduce((sum, c) => sum + c.atk, 0);
}
