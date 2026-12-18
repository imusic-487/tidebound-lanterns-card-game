// The card pool: three harbour factions, each with its own shape, colour
// and habit. Ember (triangle) burns, Tide (circle) freezes and draws,
// Grove (leaf) heals and grows. Every card is original to this game.
//
// Effect codes read by the engine:
//   spark:N  deal N to the enemy hero when played
//   bloom:N  heal your hero for N when played
//   insight:N draw N cards when played
//   freeze   freeze the strongest enemy creature when played
//   damage:N spell, choose an enemy creature or hero
//   mend:N   spell, heal your hero and draw a card
//   growth:N spell, give a friendly creature +N/+N
//   surge    spell, gain 2 lanterns this turn and draw a card
// Keywords: guard (must be attacked first), swift (attacks at once),
// drain (heals your hero for the damage it deals to the enemy hero).

export const FACTIONS = {
  ember: { label: 'Ember', shape: '▲', colourName: 'ember red' },
  tide: { label: 'Tide', shape: '●', colourName: 'tide teal' },
  grove: { label: 'Grove', shape: '❦', colourName: 'grove green' },
};

export const CARD_POOL = [
  // --- Ember: fast, bright, fragile ---
  { id: 'cinder-imp', name: 'Cinder Imp', faction: 'ember', cost: 1, kind: 'creature', atk: 2, hp: 1, icon: '🔥', keywords: ['swift'], effect: null, text: 'Swift. A spark with somewhere to be.' },
  { id: 'lantern-fox', name: 'Lantern Fox', faction: 'ember', cost: 2, kind: 'creature', atk: 3, hp: 2, icon: '🦊', keywords: [], effect: 'spark:1', text: 'Spark 1: deal 1 to the enemy hero.' },
  { id: 'ember-knight', name: 'Ember Knight', faction: 'ember', cost: 3, kind: 'creature', atk: 3, hp: 4, icon: '♞', keywords: ['guard'], effect: null, text: 'Guard. Holds the harbour gate.' },
  { id: 'pyre-serpent', name: 'Pyre Serpent', faction: 'ember', cost: 5, kind: 'creature', atk: 6, hp: 4, icon: '🐍', keywords: [], effect: 'spark:2', text: 'Spark 2: deal 2 to the enemy hero.' },
  { id: 'ash-phoenix', name: 'Ash Phoenix', faction: 'ember', cost: 6, kind: 'creature', atk: 5, hp: 6, icon: '🕊', keywords: ['swift'], effect: 'spark:2', text: 'Swift. Spark 2. Rises already burning.' },
  { id: 'flame-dart', name: 'Flame Dart', faction: 'ember', cost: 1, kind: 'spell', atk: 0, hp: 0, icon: '➶', keywords: [], effect: 'damage:2', text: 'Deal 2 damage to an enemy.' },
  { id: 'rekindle', name: 'Rekindle', faction: 'ember', cost: 2, kind: 'spell', atk: 0, hp: 0, icon: '✦', keywords: [], effect: 'surge', text: 'Gain 2 lanterns this turn. Draw a card.' },

  // --- Tide: patient, freezing, card-rich ---
  { id: 'mist-sprite', name: 'Mist Sprite', faction: 'tide', cost: 1, kind: 'creature', atk: 1, hp: 3, icon: '🌫', keywords: [], effect: 'insight:1', text: 'Insight: draw a card.' },
  { id: 'tide-archer', name: 'Tide Archer', faction: 'tide', cost: 2, kind: 'creature', atk: 2, hp: 3, icon: '🏹', keywords: [], effect: null, text: 'Arrows arrive with the evening tide.' },
  { id: 'coral-guardian', name: 'Coral Guardian', faction: 'tide', cost: 3, kind: 'creature', atk: 2, hp: 6, icon: '🪸', keywords: ['guard'], effect: null, text: 'Guard. A reef that says no.' },
  { id: 'wave-caller', name: 'Wave Caller', faction: 'tide', cost: 4, kind: 'creature', atk: 4, hp: 4, icon: '🌊', keywords: [], effect: 'freeze', text: 'Freeze the strongest enemy creature.' },
  { id: 'harbour-leviathan', name: 'Harbour Leviathan', faction: 'tide', cost: 7, kind: 'creature', atk: 8, hp: 7, icon: '🐋', keywords: ['guard'], effect: null, text: 'Guard. The harbour moves aside.' },
  { id: 'riptide', name: 'Riptide', faction: 'tide', cost: 3, kind: 'spell', atk: 0, hp: 0, icon: '🌀', keywords: [], effect: 'damage:3', text: 'Deal 3 damage to an enemy.' },
  { id: 'still-water', name: 'Still Water', faction: 'tide', cost: 2, kind: 'spell', atk: 0, hp: 0, icon: '💧', keywords: [], effect: 'mend:4', text: 'Heal your hero for 4. Draw a card.' },

  // --- Grove: slow, healing, enormous ---
  { id: 'sproutling', name: 'Sproutling', faction: 'grove', cost: 1, kind: 'creature', atk: 1, hp: 2, icon: '🌱', keywords: [], effect: 'bloom:2', text: 'Bloom 2: heal your hero for 2.' },
  { id: 'bramble-wolf', name: 'Bramble Wolf', faction: 'grove', cost: 2, kind: 'creature', atk: 3, hp: 2, icon: '🐺', keywords: ['drain'], effect: null, text: 'Drain: hero hits heal your hero.' },
  { id: 'sun-deer', name: 'Sun Deer', faction: 'grove', cost: 3, kind: 'creature', atk: 3, hp: 3, icon: '🦌', keywords: [], effect: 'bloom:3', text: 'Bloom 3: heal your hero for 3.' },
  { id: 'oak-warden', name: 'Oak Warden', faction: 'grove', cost: 4, kind: 'creature', atk: 3, hp: 7, icon: '🌳', keywords: ['guard'], effect: null, text: 'Guard. Rooted, watching, unbothered.' },
  { id: 'elder-treant', name: 'Elder Treant', faction: 'grove', cost: 6, kind: 'creature', atk: 6, hp: 8, icon: '🍂', keywords: [], effect: 'bloom:3', text: 'Bloom 3: heal your hero for 3.' },
  { id: 'wild-growth', name: 'Wild Growth', faction: 'grove', cost: 2, kind: 'spell', atk: 0, hp: 0, icon: '🌿', keywords: [], effect: 'growth:2', text: 'Give a friendly creature +2/+2.' },
  { id: 'first-rain', name: 'First Rain', faction: 'grove', cost: 3, kind: 'spell', atk: 0, hp: 0, icon: '🌦', keywords: [], effect: 'mend:6', text: 'Heal your hero for 6. Draw a card.' },
];

const BY_ID = new Map(CARD_POOL.map((card) => [card.id, card]));

/** Look a card definition up by id; throws on a typo rather than hiding it. */
export function cardById(id) {
  const card = BY_ID.get(id);
  if (!card) throw new Error(`unknown card id: ${id}`);
  return card;
}

// Thirty cards: two copies of the workhorses, one of each finisher, so a
// duel turns on drawing the right faction pair for a Kindle combo.
export const DECK_LIST = [
  'cinder-imp', 'cinder-imp', 'lantern-fox', 'lantern-fox', 'ember-knight', 'ember-knight',
  'pyre-serpent', 'ash-phoenix', 'flame-dart', 'flame-dart', 'rekindle',
  'mist-sprite', 'mist-sprite', 'tide-archer', 'tide-archer', 'coral-guardian',
  'wave-caller', 'harbour-leviathan', 'riptide', 'riptide', 'still-water',
  'sproutling', 'sproutling', 'bramble-wolf', 'bramble-wolf', 'sun-deer',
  'oak-warden', 'elder-treant', 'wild-growth', 'first-rain',
];

/** A fresh, unshuffled deck of card definitions. */
export function freshDeck() {
  return DECK_LIST.map((id) => cardById(id));
}
