// How fast time runs: 1 as always, less in slow motion (rpglesson.js), all but none while a reward is given (reward.js). Everything that moves reads it: main.js (the whole world),
// thrift.js (smoke and sparks), weapons.js (flashes), airdust.js. What belongs to the player and not to the world (voices, the page) does not.
export const pace = { world: 1, foe: 1 }; // foe: the enemy's men, on top of that
