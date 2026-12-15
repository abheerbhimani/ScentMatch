// The image record for the quiz: one visual per answer, chosen to show the answer itself, neutrally.
// Keyed by question id, then by the answer's verbatim text, so a wording change drops the image
// rather than mislabelling an answer. Presentation only: nothing here affects scoring.
// Photographs: Unsplash License (unsplash.com/license), downloaded through Unsplash's own
// download link, stored in public/images/quiz/ at 400 and 720px (AVIF + JPEG), credited on the
// credits page. Questions whose answers are abstract, colours or degrees use drawn visuals
// (Quiz.jsx) instead of photographs, so no photo nudges the choice.
export const QUIZ_PHOTOS = {
  q01: {
    'On a rooftop or balcony with open air': ['q01a', 'A rooftop terrace with a table and chairs above a city at sunset', 'Garrett Parker', 'xQWLtlQb7L0'],
    'Somewhere warm and dimly lit indoors': ['q01b', 'A corner of a room lit by a small red lamp', 'Claire', 'TIO35YHf0ik'],
    'Walking outside somewhere green after rain': ['q01c', 'A muddy forest path with puddles after rain', 'Pavlo Bieliaiev', 'xYVUggraR1I'],
    'A busy cafe or somewhere with food and people': ['q01d', 'The blurred interior of a cafe with food on the counter', 'Denise Chan', 'IyH6ePGolyc'],
  },
  q02: {
    'Lemon tart or sorbet': ['q02a', 'Slices of lemon tart topped with raspberries and cream', 'Phoebe Lynch', 'XarViByL7ME'],
    'Vanilla or caramel something': ['q02b', 'A slice of caramel cake on a dark plate', 'Aliona Gumeniuk', 'GAauSStia3s'],
    'Dark chocolate': ['q02c', 'Chopped dark chocolate in a glass bowl', 'Dovile Ramoskaite', '-JeZAUkvhYU'],
    'Fresh fruit': ['q02d', 'A dark bowl of fresh berries and strawberries, from above', 'Irina Reichert', 'qP1GvA7OUkQ'],
  },
  q03: {
    'Fresh laundry or clean sheets': ['q03a', 'Soft white sheets and pillows on a bed', 'Dina Makhmutova', 'ooDvIpnXkwo'],
    'Coffee, baking or vanilla': ['q03b', 'A cup of coffee beside a pastry on a plate', 'Jonathan Chng', 'lLlcEFXeF28'],
    'Cut grass, rain or forest': ['q03c', 'A drop of water on a blade of green grass', 'Portia Weiss', 'LlYdbmXd0fo'],
    'Sea air or a swimming pool': ['q03d', 'Clear blue swimming pool water with rippling light', 'Lee Jeffs', '60wCqYf7Fg8'],
  },
  q04: {
    'Hot and sunny': ['q04a', 'A sandy beach under a bright sun', 'Gavin Allanwood', 'AzdSpgkD9dk'],
    'Cool and crisp': ['q04b', 'Frost-covered branches against a clear blue sky', 'Kristiina Klaas', 'sCTAYgRblwc'],
    'Warm and humid': ['q04c', 'A misty green jungle with a stream', 'Adrian Valverde', 'Fds0AacDe90'],
    'Cold and grey': ['q04d', 'A grey sea disappearing into fog', 'Brandon Griggs', 'p8Nr9fEKWcI'],
  },
  q05: {
    'Iced citrus soda or lemonade': ['q05a', 'A glass of lemon soda with ice and lemon slices', 'Montatip Lilitsanong', 'mZT5bMpmDGQ'],
    'Hot coffee or chai': ['q05b', 'Chai in small clay cups on a table', 'VD Photography', 'HHM4Ejj0SCE'],
    'Sparkling water': ['q05c', 'Water splashing up in a clear glass', 'Andrew R', 'BhspCN17HT8'],
    'Something spiced': ['q05d', 'A warm drink topped with cinnamon and star anise', 'blackieshoot', 'hlgKiC9t4N8'],
  },
  q06: {
    'Smooth cool glass or metal': ['q06a', 'A smooth, brushed silver metal surface', 'Logan Voss', 'u9enPDMCAVY'],
    'Soft warm wool or wood': ['q06b', 'Close-up of soft white knitted wool', 'engin akyurt', '-ikp7hwRJ_M'],
    'Crisp cotton or linen': ['q06c', 'Folds of cream linen fabric', 'Kateryna Hliznitsova', '2NDtPNiLcD0'],
    'Something velvety or rich': ['q06d', 'Deep wine-red velvet in soft folds', 'Kassia Melo', 'MuUwn0geeec'],
  },
  q08: {
    'Definitely sweet': ['q08a', 'Honey dripping from a wooden dipper into a jar', 'Benyamin Bohlouli', 'Rcj302Npzis'],
    'Slightly sweet': ['q08b', 'Ripe peaches, one cut in half', 'Vlad Deep', 'dAjYxJrcdd8'],
    'Fairly dry': ['q08c', 'Plain square crackers on a wooden table', 'Joceline Painho', 'QVG2SSnhDW4'],
    'Definitely dry and sharp': ['q08d', 'A wedge of aged hard cheese', 'Samuele Pieretti', '738SccVrnD8'],
  },
  q10: {
    'Early morning': ['q10a', 'Mist over a still lake at sunrise', 'Alexandre Gregoire', 'w-EAWnIgoM0'],
    Afternoon: ['q10b', 'Bright sun shining through tall trees', 'Mak', 'rBlMaQwuumU'],
    Evening: ['q10c', 'An orange sunset sky over a dark horizon', 'Milen Kolev', '0bq37pjtnhw'],
    'Late at night': ['q10d', 'A city skyline lit up at night', 'Henry Chen', 'x7clQSWhlfE'],
  },
}

export function quizPhoto(qid, text) {
  const p = QUIZ_PHOTOS[qid]?.[text]
  return p && { src: p[0], alt: p[1], credit: [p[2], p[3]] }
}

// The art-directed questions (DESIGN.md → Layout → Quiz → Chapters): 7, 9 and 12 show rendered stills from the
// stills studio (frontend/scripts/stills), one per answer plus a resting frame, in public/images/chapters/. Keyed by
// the verbatim answers, so a wording change drops the chapter and the question falls back to the standard tiles.
// Every answer is the same set and light with only what the question asks about changed, so no picture is the
// "better" answer. Presentation only: nothing here affects scoring.
export const CHAPTERS = {
  q07: {
    kind: 'room',
    answers: ['That you seem calm and put together', 'That you seem warm and approachable', 'That you seem interesting or unusual', 'Nothing particular, you’d rather not stand out'],
    label: 'One room, its doorway lit by each answer',
    credit: '3D illustration modelled for ScentMatch. Plaster texture: Poly Haven, CC0.',
  },
  q09: {
    kind: 'reach',
    answers: ['Barely there, only if someone is close', 'Noticeable but subtle', 'Clearly noticeable', 'Something people comment on'],
    label: 'The house bottle’s mist, carrying further at each step',
    credit: 'An illustrative bottle, modelled in 3D. ScentMatch doesn’t make or sell perfume.',
  },
  q12: {
    kind: 'line',
    answers: ['Something familiar that I know works', 'Mostly familiar with a small twist', 'Something new but not extreme', 'The most unusual option available'],
    label: 'A row of the same flacon; the one in front departs further each time',
    credit: 'Illustrative bottles, modelled in 3D for ScentMatch. Not products in the collection.',
  },
}

const fold = (t) => t.replace(/[’']/g, "'")
export function chapterOf(q) {
  const c = CHAPTERS[q?.id]
  return c && c.answers.length === q.options.length && c.answers.every((t, i) => fold(t) === fold(q.options[i].text)) ? c : null
}
