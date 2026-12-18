// The Keeper's mind. It plays one visible step at a time so the player can
// read its intentions: spend lanterns on the best card it can afford
// (preferring a Kindle), aim removal at the scariest creature, trade only
// when the trade is favourable, otherwise go for the hero. Difficulty
// changes how carefully it counts, never the rules it plays by.

import { attack, canPlay, legalTargets, needsTarget, playCard, relight, wouldKindle } from './engine.js';

function cardValue(state, card) {
  let value = card.cost * 2;
  if (card.kind === 'creature') {
    value += card.atk + card.hp;
    if (card.keywords.includes('guard')) value += 2;
    if (card.keywords.includes('swift')) value += 1;
    if (card.keywords.includes('drain')) value += 1;
  }
  if (card.effect) value += 2;
  if (wouldKindle(state.keeper, card)) value += 3;
  return value;
}

function bestDamageTarget(state, amount) {
  const board = state.player.board;
  const killable = board
    .filter((c) => c.hp <= amount)
    .sort((a, b) => b.atk - a.atk || a.uid - b.uid)[0];
  if (killable && killable.atk >= 3) return { kind: 'creature', uid: killable.uid };
  const guard = board.find((c) => c.def.keywords.includes('guard') && c.hp <= amount + 2);
  if (guard) return { kind: 'creature', uid: guard.uid };
  return { kind: 'hero' };
}

function choosePlay(state) {
  const keeper = state.keeper;
  const options = keeper.hand
    .map((card, index) => ({ card, index }))
    .filter(({ card }) => canPlay(state, 'keeper', card));
  if (options.length === 0) return null;
  if (state.difficulty === 'casual' && state.rng() < 0.35) {
    // A gentler Keeper sometimes just plays the first thing it can afford.
    return options[0];
  }
  options.sort((a, b) => cardValue(state, b.card) - cardValue(state, a.card) || a.index - b.index);
  return options[0];
}

function targetFor(state, card) {
  if (!needsTarget(card)) return null;
  if (card.effect.startsWith('damage:')) {
    const amount = Number(card.effect.split(':')[1]) + (wouldKindle(state.keeper, card) ? 1 : 0);
    if (state.difficulty === 'casual') return { kind: 'hero' };
    return bestDamageTarget(state, amount);
  }
  // Growth: fatten the biggest creature already standing.
  const biggest = state.keeper.board.slice().sort((a, b) => b.atk - a.atk || a.uid - b.uid)[0];
  return biggest ? { kind: 'creature', uid: biggest.uid } : null;
}

function chooseAttack(state) {
  const keeper = state.keeper;
  const ready = keeper.board.filter((c) => c.ready && c.atk > 0);
  if (ready.length === 0) return null;
  const attacker = ready.sort((a, b) => b.atk - a.atk || a.uid - b.uid)[0];
  const targets = legalTargets(state, 'keeper');
  const creatureTargets = targets.filter((t) => t.kind === 'creature');
  const heroOpen = targets.some((t) => t.kind === 'hero');

  // Lethal first: if the whole ready board can finish the player, do it.
  const totalReady = ready.reduce((sum, c) => sum + c.atk, 0);
  if (heroOpen && totalReady >= state.player.life && state.difficulty !== 'casual') {
    return { attacker, target: { kind: 'hero' } };
  }
  // Favourable trade: kill something bigger without dying, or trade up.
  for (const target of creatureTargets) {
    const defender = state.player.board.find((c) => c.uid === target.uid);
    const kills = defender.hp <= attacker.atk;
    const survives = attacker.hp > defender.atk;
    if (kills && (survives || defender.atk > attacker.atk)) {
      return { attacker, target };
    }
  }
  if (heroOpen) return { attacker, target: { kind: 'hero' } };
  // A Guard blocks the way: hit the frailest one.
  const frailest = creatureTargets
    .map((t) => state.player.board.find((c) => c.uid === t.uid))
    .sort((a, b) => a.hp - b.hp || a.uid - b.uid)[0];
  return frailest ? { attacker, target: { kind: 'creature', uid: frailest.uid } } : null;
}

/**
 * Take one Keeper action. Returns 'played', 'attacked' or 'done' so the
 * interface can animate step by step and narrate each choice.
 */
export function keeperStep(state) {
  if (state.winner || state.active !== 'keeper') return 'done';
  const play = choosePlay(state);
  if (play) {
    const target = targetFor(state, play.card);
    if (playCard(state, 'keeper', play.index, target)) return 'played';
  }
  // A wounded Keeper relights before attacking: the drawn card may matter.
  if (state.keeper.life <= 14 && relight(state, 'keeper')) return 'played';
  const move = chooseAttack(state);
  if (move && attack(state, 'keeper', move.attacker.uid, move.target)) return 'attacked';
  return 'done';
}
