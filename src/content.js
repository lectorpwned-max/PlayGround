/* Story, dialogue, items and tuning for UNDERFALL: THE LAST PAGE. */

export const nyx = (text) => ({ who: 'nyx', text });
export const wren = (text) => ({ who: 'wren', text });
export const nar = (text) => ({ who: '', text: '* ' + text });

export const BOSS = {
  name: 'NYX',
  title: 'KEEPER OF THE FINAL DRAFT',
  maxHp: 200,
  phase2At: 126,
  phase3At: 58,
  atk: 8,
  def: 3,
};

export const PLAYER = {
  name: 'WREN',
  lv: 1,
  maxHp: 72,
  atk: 8,
};

export const ITEMS = [
  { id: 'candy', name: 'Monster Candy', count: 2, heal: 16, desc: 'A sticky sweet from the surface. Restores 16 HP.' },
  { id: 'star', name: 'Star Piece', count: 1, heal: 26, desc: 'A shard of a fallen wish. Restores 26 HP.' },
  { id: 'tea', name: 'Sea Tea', count: 1, heal: 12, desc: 'Tastes like a tide pool. Restores 12 HP.' },
  { id: 'bandage', name: 'Clean Bandage', count: 2, heal: 10, desc: 'Still warm from a pocket. Restores 10 HP.' },
];

export const ACTS = [
  { id: 'check', name: 'CHECK', desc: 'Look closely at NYX. Reveals who you are really dealing with.' },
  { id: 'joke', name: 'JOKE', desc: 'Tell a joke from the surface. It might land. (Builds understanding.)' },
  { id: 'listen', name: 'LISTEN', desc: 'Hear what NYX is not saying. (Builds understanding.)' },
  { id: 'remember', name: 'REMEMBER', desc: 'Say the name behind the mask. (Builds understanding. Needs the final phase.)' },
];

export const INTRO = [
  nar('The Archive sleeps beneath the mountain.'),
  nar('Dust drifts between shelves that touch the sky.'),
  nyx('Ah. Another page falls from the sky.'),
  nyx('Welcome, little inkblot. I am Nyx, Keeper of the Final Draft.'),
  nyx('Every story that lands in this Archive is given its ending.'),
  nyx('Yours is... long overdue.'),
  nar('NYX blocks the way!'),
];

export const RETRY_INTRO = [
  nar('The page rewinds. Ink runs backward into the well.'),
  nyx('Back so soon? ...Very well. Let us try that ending again.'),
  nar('NYX blocks the way!'),
];

export const PHASE_LINES = {
  2: [
    nar("NYX's mask splinters. Crimson ink seeps from the cracks."),
    nyx('Fine. If you will not accept your ending...'),
    nyx('...then I will write you a tragedy.'),
  ],
  3: [
    nar('The Archive falls silent. The moon fractures behind NYX.'),
    nyx('This is the final draft, Wren. One of us does not leave this page.'),
  ],
};

export const PHASE_HINT_READY = nar("NYX's name glows yellow. Maybe there is another way.");
export const PHASE_HINT_LOCKED = nar("NYX guards what is left of their heart. Perhaps ACT can still reach them.");
export const SPARE_NOW_READY = nar("NYX's name glows yellow.");

export const CHECK_TEXT = [
  nar('NYX — ATK 8  DEF 3'),
  nar('Keeper of the Final Draft. Has written an ending for every soul but their own.'),
  nar('Seems tired. Keeps glancing at the last blank page.'),
];

export const ACT_TEXT = {
  joke: {
    1: [
      nyx('A joke? At a time like this?'),
      nar("NYX's mask twitches. A tiny, reluctant laugh escapes."),
      nyx('...Objection. That was almost funny.'),
    ],
    2: [
      nyx('I have read a thousand comedies. I have never laughed once.'),
      nar("A pause. The corner of NYX's mask lifts by one pixel."),
      nyx('...Do not tell anyone I smiled.'),
    ],
    3: [
      nar('You tell the worst joke you know.'),
      nyx('Ha... haha. Oh. I had forgotten what that sounded like.'),
      nar('A crack in the mask softens, just slightly.'),
    ],
  },
  listen: {
    1: [
      nar('You listen. Beneath the wind, the Archive is humming.'),
      nyx('...Long ago, this place held a thousand voices. Now it holds only echoes.'),
      nyx('I keep them company. Someone must.'),
    ],
    2: [
      nyx('I write endings so no story is left unfinished.'),
      nyx('A story without an ending is just... waiting. I could not bear that.'),
      nyx('...I thought that was kindness.'),
    ],
    3: [
      nyx('If I am not the Keeper of Endings...'),
      nyx('...then what is left of me?'),
      nar('For once, NYX does not seem to have an answer.'),
    ],
  },
  remember: {
    2: [
      nar('You say the name behind the mask: NYX. Not the Keeper. Just Nyx.'),
      nyx('...You remember me?'),
      nyx('Most souls only remember the mask.'),
      nar('Their eye wavers. Something in the Archive shifts.'),
    ],
    3: [
      nar('You say their name again, gently. NYX.'),
      nyx("I... had forgotten how that sounded in someone else's voice."),
      nar('A page turns somewhere, all by itself.'),
    ],
  },
};

export const TURN_QUIPS = {
  1: [
    'Take your time. I have read this part before.',
    'Your turn, little inkblot. Surprise me.',
    'Go on. The page is not going to turn itself.',
    'How curious. You keep getting back up.',
  ],
  2: [
    'The plot thickens. Careful it does not stain.',
    'I have edited out happier endings, you know.',
    'You are rewriting my pages... how rude.',
    'Every hero needs a villain. I am simply better written.',
  ],
  3: [
    'This is the last page, Wren.',
    'No more revisions. No more second drafts.',
    'If this story ends... what becomes of its keeper?',
    'I am running out of ink. And time.',
  ],
};

export const ACTION_QUIPS = {
  fight: {
    1: [
      'A swift edit! But I have survived worse critics.',
      'You cut through the sentence. How dramatic.',
      'Hmph. A little punctuation would have sufficed.',
    ],
    2: [
      'You cut deep. I felt that in the footnotes.',
      'Careful. Ink stains, little inkblot.',
      'Every scar is a revision. I do not mind the red ones.',
    ],
    3: [
      'Ngh... the ink runs thin.',
      'You are a ruthless editor, Wren.',
      'Even the last page can be torn.',
    ],
  },
  check: {
    1: ['Staring is rude, little inkblot.'],
    2: ['Read me all you like. The ending stays the same.'],
    3: ['Look all you want. Even I do not know how this one ends.'],
  },
  item: {
    1: ['Take a moment. I will wait.', 'Healing salve? How practical.'],
    2: ['Patch yourself up. It only delays the final paragraph.'],
    3: ['Hold on to whatever keeps you standing.'],
  },
  joke: {
    1: ['Laugh while you can.'],
    2: ['A comedian. Wonderful. The Archive is saved.'],
    3: ['...Do not make me laugh again. I am trying to be dramatic.'],
  },
  listen: {
    1: ['You listen too closely.'],
    2: ['Careful, little inkblot. Understanding is a sharp tool.'],
    3: ['You make it very difficult to be a monster.'],
  },
  remember: {
    2: ['Do not... call me that. Not while I am holding the quill.'],
    3: ['Say it again after this is over. If there is an after.'],
  },
  flee: [
    'There are no doors in the Archive, little inkblot. Only pages.',
  ],
};

export const FLEE_TEXT = [
  nar('You look for the exit.'),
  nyx('There are no doors in the Archive, little inkblot. Only pages.'),
];

export const SPARE_LINES = [
  nar('You lower your weapon and offer NYX your hand.'),
  nyx('...You would let me choose?'),
  nar('The Keeper stares at your hand as if it were a word they never learned to read.'),
];

export const SPARE_TRUE_LINES = [
  nyx('Then... let us write something new. Together.'),
  nar('The last blank page fills with light.'),
];

export const SPARE_TRUE_PARTIAL = [
  nyx('I do not know what comes after the ending.'),
  nar('You tell them: neither do you. That can be the next page.'),
  nyx('...Heh. Then let us find out.'),
];

export const KILL_LINES = [
  nyx('...Ah.'),
  nyx('So you wrote the ending after all.'),
  nar("The quill slips from NYX's hand. Their mask cracks clean in two."),
  nyx('It is a good ending, little inkblot. Clean. Certain.'),
  nyx('I only wish... I could have read what came next.'),
  nar('The Keeper of the Final Draft folds into the dark, like a page turning over.'),
];

export const ENDINGS = {
  true: {
    kicker: 'TRUE ENDING',
    title: 'A NEW PAGE',
    scene: 'dawn',
    lines: [
      'Nyx sets down the quill.',
      'For the first time, the Archive has no last page — only a next one.',
      'You leave the mountain together, two authors of a story still being written.',
    ],
    quote: '“Stories do not end. They are only passed on.”',
  },
  spare: {
    kicker: 'SPARE ENDING',
    title: 'THE PAGE TURNS',
    scene: 'warm',
    lines: [
      'Nyx lays down the quill, uncertain but free.',
      'The ending is not neat. It is not finished. It is theirs.',
      'Somewhere below the mountain, a new chapter begins.',
    ],
    quote: '“I do not know what comes next. Let us find out.”',
  },
  kill: {
    kicker: 'NEUTRAL ENDING',
    title: 'THE FINAL DRAFT',
    scene: 'ash',
    lines: [
      'The Archive is quiet. The last page is written at last.',
      'You won. The story is complete.',
      '...So why does the silence feel unfinished?',
    ],
    quote: '“The End.”',
  },
};

export const HOW_TO = [
  ['MOVE', 'Arrow Keys / WASD — steer your SOUL in the battle box.'],
  ['CONFIRM', 'Z / Enter / Space — talk, choose, strike, advance text.'],
  ['BACK', 'X / Backspace — return to the previous menu.'],
  ['PAUSE', 'Esc — pause the fight.  M — mute the music.'],
  ['FIGHT', 'Stop the meter at the center for a critical blow.'],
  ['ACT', 'Joke, listen, and remember to understand NYX.'],
  ['ITEM', 'Spend healing items to survive the bullet-hell turns.'],
  ['MERCY', 'In the final phase, once you understand enough, SPARE NYX.'],
];

export const THRESHOLD_NOTES = {
  spare: 'NYX can be SPARED. Deepen your understanding for the truest ending.',
  locked: 'NYX is not ready to be spared yet. Use ACT to understand them.',
};
