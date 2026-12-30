// All the knobs worth turning while we tune the game.
window.LR = window.LR || {};

LR.config = {
  maxPlayers: 8,
  rounds: [11, 14],   // drawn anew for every game
  races: [1, 1],      // how many of the rounds are "first hand takes it"...
  raceDucks: [1, 4],  // ...how many ducks there are to take in one; always fewer than there are players...
  tests: [3, 4],      // ...how many are tests with a hidden local rule, each with a hint somewhere before it...
  ruleHints: [1, 2],  // ...and how many more hints speak of the river's rule; the rest are decisions. In a long game there may be more of either
                      // (the normal rule has no hints of its own: there, every hint speaks of a test)

  // seconds

  introTime: 19,
  arriveTime: 4.5,    // something appears ahead, before the options are shown
  outcomeTime: 5.8,   // the scene reacts to the choice
  waveDelay: 2.8,     // an angered river: how long after the outcome the wave comes...
  waveTime: 2.4,      // ...and how much longer the outcome then lasts
  resolveTime: 5.5,   // who gained and lost what
  driftTime: 6,       // quiet drifting before the next encounter
  tallyTime: 9,
  offerTime: 4,       // finale, per player: the river takes their ducks...
  offerPerDuck: 0.5,
  slideTime: 7,       // ...or, for whoever was thrown in, the dark inside the slide...
  cornerTime: 6.4,    // ...two blind corners in the canal...
  fateTime: 6.5,      // ...and what is behind it...
  formTime: { charge: 6.4, loop: 8.5, dark: 9, duck: 10 }, // ...or as long as that form of it takes
  fakeTime: 2.6,      // the false way out: how long until the cut
  chargeCut: 5.5,     // the great duck: the tape is cut just before she reaches us
  voteGrace: 0.3,     // forgives network lag

  // Rubber ducks. Final chance = baseChance + ducks * chancePerDuck, up to maxChance.
  startDucks: 0,
  maxDucks: 8,          // four already reach the ceiling; the rest count when only one may leave, or against thieves
  baseChance: 10,       // even with no ducks at all
  chancePerDuck: 20,
  maxChance: 90,
  missedVote: -1,     // hesitation costs a duck
  hellShare: 0.2,     // of those who do not get out, how many end in hell...
  cosmicShare: 0.1,   // ...and how many in space; the rest is the endless river
  forms: {            // the same fate may look different; numbers are weights: 2 comes twice as often as 1, 0 never
    hell: { charge: 1 },
    river: { plain: 4, fake: 1, loop: 1, dark: 1, duck: 1 }, // half of them plain
  },

  // One secret rule per game decides how ducks turn into a way out. Drawn evenly.
  rules: {
    // open: nothing secret about it, so no hint speaks of it
    normal: { pl: 'normalna', open: true, end: { pl: 'Każdy płynął na własny rachunek. Im więcej kaczek, tym większa szansa na wyjście.', en: 'Each of you drifted alone. The more ducks, the better the chance of a way out.' } },
    together: { pl: 'razem', end: { pl: 'Wszyscy albo nikt: jeden los dla was wszystkich.', en: 'All or none: one fate for all of you.' } },
    single: { pl: 'jeden', end: { pl: 'Wyjść mogła tylko jedna osoba: ta, która miała najwięcej kaczek.', en: 'Only one could leave: whoever carried the most ducks.' } },

    doom: { pl: 'piekło', end: { pl: 'Wszyscy mieli trafić do piekła. Omijała je tylko zjeżdżalnia.', en: 'Everyone was bound for hell. Only the slide led past it.' } },
  },

  // Pictures a player can hold up from the phone: files in the folder reactions/, square.
  reactions: ['groza', 'zerk', 'front', 'pies', 'przerwa', 'szok', 'krzyz', 'panika'],
  reactionTime: 2.5,  // how long one hangs over their head...
  reactionRest: 5,    // ...and how long, from its start, until they may show another

  debug: false,        // show the debug panel until someone hides it (key D)

  colors: ['#c8453f', '#d88a2c', '#cdbf4a', '#5f9e58', '#3f9fb0', '#5570c4', '#8f5bb5', '#c9729a'],
  botNames: ['Edith', 'Viktor', 'Nora', 'Simon', 'Agnes', 'Tobias', 'Vera', 'Martin'],

  // Prefix keeps our room codes apart from other apps on the public PeerJS broker.
  peerPrefix: 'lazy-river-level-',
};

LR.chanceFor = (ducks) => Math.min(LR.config.maxChance, LR.config.baseChance + ducks * LR.config.chancePerDuck);
