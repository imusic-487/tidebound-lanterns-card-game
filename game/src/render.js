// Rendering: builds the table from match state as DOM, so card text stays
// crisp at any size and a screenshot reads like the game itself. This file
// never changes state; main.js owns clicks and the engine owns rules.

import { FACTIONS, cardById } from './cards.js';
import { readyAttack } from './engine.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function keywordLine(card) {
  const words = card.keywords.map((k) => k[0].toUpperCase() + k.slice(1));
  return words.join(' · ');
}

/** One face-up card. `creature` overrides stats for board copies. */
export function cardElement(card, creature = null) {
  const faction = FACTIONS[card.faction];
  const node = el('article', `card ${card.faction}${creature ? ' board-card' : ''}`);
  node.dataset.cardId = card.id;
  if (creature) node.dataset.uid = String(creature.uid);
  node.append(el('span', 'cost', String(card.cost)));
  node.append(el('span', 'faction-tag', `${faction.shape} ${faction.label}`));
  node.append(el('div', 'art', card.icon));
  node.append(el('div', 'name', card.name));
  const detail = card.text;
  node.append(el('div', 'text', creature ? keywordLine(card) : detail));
  if (card.kind === 'creature') {
    const stats = el('div', 'stats');
    const atk = creature ? creature.atk : card.atk;
    const hp = creature ? creature.hp : card.hp;
    const maxHp = creature ? creature.maxHp : card.hp;
    stats.append(el('span', 'stat atk', String(atk)));
    stats.append(el('span', `stat hp${hp < maxHp ? ' hurt' : ''}`, String(hp)));
    node.append(stats);
    node.title = `${card.name} — ${atk}/${hp}. ${card.text}`;
  } else {
    const stats = el('div', 'stats');
    stats.append(el('span', 'spell-tag', '✦ SPELL'));
    stats.append(el('span', 'spell-tag', faction.shape));
    node.append(stats);
    node.title = `${card.name} — spell. ${card.text}`;
  }
  return node;
}

function heroElement(side, who, ui) {
  const hero = el('div', `hero ${who === 'keeper' ? 'keeper' : ''}`);
  hero.dataset.hero = who;
  if (ui.targetHero === who) hero.classList.add('targetable');
  hero.append(el('div', 'portrait', who === 'keeper' ? '🗼' : '🏮'));
  const names = el('div');
  names.append(el('div', 'hero-name', side.name));
  names.append(el('div', 'hero-sub', side.title));
  hero.append(names);
  const life = el('div', 'life', String(side.life));
  life.title = `${side.name}: ${side.life} of ${side.maxLife} life`;
  hero.append(life);
  return hero;
}

function energyElement(side) {
  const wrap = el('div');
  const label = el('div', 'hero-sub', `Lanterns ${side.lanterns}/${side.maxLanterns}`);
  const pips = el('div', 'energy');
  for (let i = 0; i < Math.max(side.maxLanterns, 1); i += 1) {
    pips.append(el('span', `pip${i < side.lanterns ? ' lit' : ''}`));
  }
  wrap.append(label, pips);
  return wrap;
}

function deckElement(side) {
  const wrap = el('div', 'deck-pile');
  wrap.append(el('div', 'pile'));
  wrap.append(el('div', '', `${side.deck.length} in deck`));
  return wrap;
}

function boardElement(state, who, ui) {
  const side = who === 'player' ? state.player : state.keeper;
  const row = document.getElementById(who === 'player' ? 'player-board' : 'opponent-board');
  row.replaceChildren();
  if (side.board.length === 0) {
    row.append(el('div', 'empty-board', who === 'player' ? 'Your shore is empty — play a creature.' : "The Keeper's shore is empty."));
    return;
  }
  for (const creature of side.board) {
    const node = cardElement(creature.def, creature);
    if (who === 'player' && creature.ready && state.active === 'player' && !state.winner) node.classList.add('ready');
    if (who === 'player' && !creature.ready && state.active === 'player') node.classList.add('exhausted');
    if (creature.frozen) node.classList.add('frozen');
    if (ui.attackerUid === creature.uid) node.classList.add('attacker');
    if (ui.targetUids.has(creature.uid)) node.classList.add('targetable');
    if (ui.justPlayedUid === creature.uid) node.classList.add('dealt');
    row.append(node);
  }
}

/** Paint the whole table, sidebar and banners from state + ui selection. */
export function renderAll(state, ui) {
  document.getElementById('match-meta').textContent =
    `Round ${state.turn} · ${state.difficulty} Keeper · seed ${state.seed}`;

  const oppZone = document.getElementById('opponent-zone');
  oppZone.replaceChildren();
  oppZone.append(heroElement(state.keeper, 'keeper', ui));
  oppZone.append(energyElement(state.keeper));
  const oppHand = el('div', 'opp-hand');
  oppHand.title = `The Keeper holds ${state.keeper.hand.length} cards`;
  for (let i = 0; i < state.keeper.hand.length; i += 1) oppHand.append(el('div', 'card-back'));
  oppZone.append(oppHand);
  oppZone.append(deckElement(state.keeper));

  const playerZone = document.getElementById('player-zone');
  playerZone.replaceChildren();
  playerZone.append(heroElement(state.player, 'player', ui));
  playerZone.append(energyElement(state.player));
  const ready = readyAttack(state.player);
  playerZone.append(el('div', 'hero-sub', ready > 0 ? `Ready to strike for ${ready}` : 'No creature ready yet'));
  playerZone.append(deckElement(state.player));

  boardElement(state, 'keeper', ui);
  boardElement(state, 'player', ui);

  const banner = document.getElementById('turn-banner');
  banner.textContent = state.winner
    ? 'The duel is decided'
    : state.active === 'player'
      ? '☀ Your turn'
      : '🌙 The Keeper is thinking…';

  const kindle = document.getElementById('kindle-track');
  kindle.replaceChildren(el('span', '', 'Kindled:'));
  for (const [key, faction] of Object.entries(FACTIONS)) {
    const dot = el('span', `kindle-dot ${key}${state.player.playedFactions.includes(key) ? ' on' : ''}`,
      `${faction.shape} ${faction.label}`);
    kindle.append(dot);
  }

  const endBtn = document.getElementById('end-turn-btn');
  endBtn.disabled = state.active !== 'player' || Boolean(state.winner);
  const relightBtn = document.getElementById('relight-btn');
  relightBtn.disabled = state.active !== 'player' || Boolean(state.winner)
    || state.player.relightUsed || state.player.lanterns < 2;
  relightBtn.textContent = state.player.relightUsed ? '🏮 Relight spent' : '🏮 Relight (2): heal+draw';

  const hand = document.getElementById('hand');
  hand.replaceChildren();
  state.player.hand.forEach((card, index) => {
    const node = cardElement(card);
    node.dataset.handIndex = String(index);
    if (card.cost > state.player.lanterns) node.classList.add('unaffordable');
    if (ui.selectedHand === index) node.classList.add('selected');
    node.title += ` (key ${index + 1})`;
    hand.append(node);
  });
  if (state.player.hand.length === 0) {
    hand.append(el('div', 'empty-board', 'Your hand is empty. End the turn to draw.'));
  }

  document.getElementById('hint-line').textContent = ui.hint;

  const score = document.getElementById('score-body');
  score.replaceChildren();
  const rows = [
    ['Your life', `${state.player.life} / ${state.player.maxLife}`],
    ["Keeper's life", `${state.keeper.life} / ${state.keeper.maxLife}`],
    ['Round', String(state.turn)],
    ['Damage dealt', String(state.stats.damageDealt)],
    ['Kindle combos', String(state.stats.kindles)],
  ];
  for (const [label, value] of rows) {
    const row = el('div', 'score-row');
    row.append(el('span', '', label), el('b', '', value));
    score.append(row);
  }

  const log = document.getElementById('battle-log');
  log.replaceChildren();
  for (const line of state.log.slice(-9)) log.append(el('li', '', line));
}

/** Describe the selected hand card or attacker in the sidebar. */
export function describeSelection(state, ui) {
  const body = document.getElementById('selected-body');
  body.replaceChildren();
  if (ui.selectedHand !== null && state.player.hand[ui.selectedHand]) {
    const card = state.player.hand[ui.selectedHand];
    const faction = FACTIONS[card.faction];
    body.append(el('b', '', `${faction.shape} ${card.name} · cost ${card.cost}`));
    body.append(el('div', '', card.kind === 'creature'
      ? `${card.atk} attack / ${card.hp} health. ${card.text}`
      : `Spell. ${card.text}`));
    body.append(el('div', '', ui.hint));
    return;
  }
  if (ui.attackerUid !== null) {
    const creature = state.player.board.find((c) => c.uid === ui.attackerUid);
    if (creature) {
      body.append(el('b', '', `${creature.def.name} is ready`));
      body.append(el('div', '', `Click a glowing target to strike for ${creature.atk}. Guard creatures must be fought first.`));
      return;
    }
  }
  body.textContent = 'Click a card in your hand, or press 1–7. Click one of your ready creatures to attack.';
}

/** Title, help, win and loss sheets share one overlay. */
export function showOverlay(kind, state, callbacks) {
  const overlay = document.getElementById('overlay');
  overlay.replaceChildren();
  overlay.hidden = false;
  const sheet = el('div', 'sheet');

  if (kind === 'title') {
    sheet.append(el('div', 'lanterns', '🏮 🏮 🏮'));
    sheet.append(el('h2', '', 'Tidebound Lanterns'));
    sheet.append(el('p', '', 'A card duel on a harbour wall at dusk. Kindle Ember, Tide and Grove, '
      + 'raise a shore of creatures, and put out the Keeper\u2019s light before yours gutters.'));
    const fan = el('div', 'fan');
    for (const id of ['lantern-fox', 'wave-caller', 'elder-treant']) fan.append(cardElement(cardById(id)));
    sheet.append(fan);
    sheet.append(el('p', '', 'Mouse or keys 1–7 to play · Space ends the turn · H for rules'));
    const choices = el('div', 'choices');
    for (const [label, difficulty] of [['Casual crossing', 'casual'], ['Keeper\u2019s duel', 'keeper'], ['Storm watch', 'storm']]) {
      const button = el('button', difficulty === 'keeper' ? 'primary' : '', label);
      button.type = 'button';
      button.addEventListener('click', () => callbacks.start(difficulty));
      choices.append(button);
    }
    sheet.append(choices);
  } else if (kind === 'help') {
    sheet.append(el('h2', '', 'How to play'));
    const rules = el('ul', 'rules');
    const lines = [
      'Each round you gain a lantern (up to 8), refill, and draw a card.',
      'Click a hand card to play it. Damage and growth spells then ask for a target.',
      'Kindle: the second card of a faction in one turn gains +1/+1 or +1 effect.',
      'Creatures attack once per round, not the round they arrive unless Swift.',
      'Guard creatures must be attacked before the hero behind them.',
      'Drain heals you when it hits the Keeper; freeze stops a creature for a round.',
      'Reduce the Keeper from 30 life to 0. An empty deck causes fatigue damage.',
      'Relight: once per duel, spend 2 lanterns to heal 2 and draw a card (L).',
      'Keys: 1–7 select, Space end turn, L relight, H help, M mute, N new duel.',
    ];
    for (const line of lines) rules.append(el('li', '', line));
    sheet.append(rules);
    const choices = el('div', 'choices');
    const close = el('button', 'primary', 'Back to the duel');
    close.type = 'button';
    close.addEventListener('click', callbacks.close);
    choices.append(close);
    sheet.append(choices);
  } else {
    const won = kind === 'win';
    sheet.append(el('div', 'lanterns', won ? '🏮 ✦ 🏮' : '🌙 · 🌙'));
    sheet.append(el('h2', won ? 'win' : 'loss', won ? 'The light is yours!' : 'Your lanterns go out'));
    sheet.append(el('p', '', won
      ? `The Keeper bows over a dark harbour. Final life ${state.player.life} to ${Math.max(0, state.keeper.life)} — a harbour worth lighting.`
      : `The Keeper trims the great lamp and waits for the next challenger. Final life ${Math.max(0, state.player.life)} to ${state.keeper.life}.`));
    const stats = el('div', 'stats-grid');
    const cells = [
      [String(state.turn), 'rounds'],
      [String(state.stats.damageDealt), 'damage dealt'],
      [String(state.stats.kindles), 'Kindle combos'],
      [String(state.stats.cardsPlayed), 'cards played'],
    ];
    for (const [value, label] of cells) {
      const cell = el('div');
      cell.append(el('b', '', value), el('span', '', label));
      stats.append(cell);
    }
    sheet.append(stats);
    const fan = el('div', 'fan');
    for (const id of won ? ['ash-phoenix', 'harbour-leviathan', 'sun-deer'] : ['mist-sprite', 'coral-guardian', 'sproutling']) {
      fan.append(cardElement(cardById(id)));
    }
    sheet.append(fan);
    const choices = el('div', 'choices');
    const again = el('button', 'primary', 'Play again');
    again.type = 'button';
    again.addEventListener('click', callbacks.again);
    const title = el('button', '', 'Title screen');
    title.type = 'button';
    title.addEventListener('click', callbacks.title);
    choices.append(again, title);
    sheet.append(choices);
  }
  overlay.append(sheet);
}

export function hideOverlay() {
  const overlay = document.getElementById('overlay');
  overlay.hidden = true;
  overlay.replaceChildren();
}

/** A floating number over the table, for damage and healing feedback. */
export function floatText(text, xRatio, yRatio) {
  const layer = document.getElementById('floaters');
  const node = el('div', 'floater', text);
  node.style.left = `${Math.round(xRatio * 100)}%`;
  node.style.top = `${Math.round(yRatio * 100)}%`;
  layer.append(node);
  setTimeout(() => node.remove(), 1150);
}
