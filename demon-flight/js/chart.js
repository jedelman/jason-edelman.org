// What is asked, and when. Pure data: no pictures, no sound, so the tests can walk it.
// Each piece is played by music/score.py at exactly this tempo. A cue is `bar move[:side] what`, bars counted from 0.
export const PIECES = {
  bell: { bpm: 168, bars: 16, loop: 8 }, run: { bpm: 168, bars: 96 }, towards: { bpm: 84, bars: 20 },
  night: { bpm: 84, bars: 26 }, flight: { bpm: 150, bars: 64 }, higher: { bpm: 200, bars: 56 },
};
export const bar = (piece) => 240 / PIECES[piece].bpm;

const RAW = {
  // the boy, running away. `what` is the thing that comes; the judge doesn't care, the world does
  run: `
    6 leanL lunge | 8 leanR lunge | 10 block:left brand | 12 up drop | 14 parry:right claw | 16 down crawl | 18 squat arch 1.25 | 19.25 jump fence
    21 leanR lunge | 22.5 leanL lunge | 24 parry:left claw | 26 up drop | 27.5 down crawl | 29 block:right brand | 31 squat arch 1 | 32 jump fence | 34 up drop
    36 leanL lunge | 37 leanR lunge | 38.5 block:left brand | 39.5 parry:left claw | 41 up drop | 42 down crawl | 43.5 squat arch 1 | 44.5 jump fence
    46 leanR lunge | 47 leanL lunge | 48 parry:right claw | 49.5 up drop | 50.5 down crawl
    52 leanR hoof | 54 leanL hoof | 56 squat belly 1.75 | 57.75 jump tail
    60 up drop | 61 down crawl | 62.5 up drop | 63.5 down crawl | 65 block:right brand | 66 parry:right claw | 67.5 leanL lunge | 68.5 leanR lunge | 70 squat arch 1 | 71 jump fence | 72.5 down crawl | 73.5 up drop | 75 leanR lunge
    77 leanL lunge | 78 leanR lunge | 79 block:left brand | 80 parry:left claw | 81.5 squat arch 1 | 82.5 jump fence | 84 up drop | 85 down crawl | 86 leanR lunge | 87 leanL lunge | 88 block:right brand | 89 up drop | 90 leanR lunge`,
  // turned round. The men are running the other way, and nothing here is aimed at you
  towards: `
    1.5 leanL man | 2.25 leanR man | 3 squat ladder .5 | 3.75 jump:low heap | 4.5 leanR man | 5.25 parry:left man | 6 squat ladder .75 | 6.75 jump heap | 7.5 leanL man | 8.25 parry:right man | 9.25 leanR man | 10 squat ladder .75 | 10.75 jump heap | 11.5 leanL man
    12.75 squat branch .75 | 13.5 jump root | 14.25 leanL trunk | 15 leanR trunk`,
  // the games. Nothing here can be missed
  night: `
    1 squat frog .5 | 1.5 jump frog | 2.5 squat frog .5 | 3 jump frog | 4.5 leanL fox | 5 leanR fox | 5.5 leanL fox | 6.5 parry:left cat | 7.25 parry:right cat | 8.5 shout wolf | 10 shout wolf | 11.5 squat sheep .5 | 12 jump sheep | 12.75 squat sheep .5 | 13.25 jump sheep
    15.5 block:left stone | 17 block:right stone | 18.5 block:left stone | 25.75 block:right wing`,
  // the whole sky gold
  flight: `
    5 up rise | 7 up rise | 9 leanL turn | 10.25 leanR turn
    13 up boulder | 16 up boulder | 17 down boulder | 18 up boulder | 20 leanL bolt | 21 leanR bolt | 22.25 down boulder | 23.25 up boulder | 25 parry:left bolt | 26 parry:right bolt
    28.5 flurry hail 4.5 | 34 squat net 1 | 35 jump net | 36.25 flurry hail 3.25
    45 leanR bolt | 46 leanL bolt | 47 parry:right bolt | 48.5 shout wall | 50 leanL bolt | 51 parry:left bolt | 52.5 shout wall | 54 squat net 1 | 55 jump net | 56.5 shout wall | 58 up boulder | 59 down boulder | 60 up boulder | 62 shout wall`,
  higher: `
    1 leanL missile | 2.25 leanR missile | 4 parry:left missile | 5.25 parry:right missile | 7 up missile | 8.25 down missile
    10 squat missile 1 | 11 jump ride 4 | 15.5 shout swarm | 17.5 leanR missile | 18.75 leanL missile | 20 block:left missile | 21.25 parry:left missile | 23 shout swarm
    25 squat missile 1 | 26 jump ride 4 | 30.5 shout swarm | 32.5 leanL missile | 33.75 leanR missile | 35 up missile | 36.25 down missile | 38 shout swarm`,
};
export const cues = (piece) => RAW[piece].split(/[|\n]/).map((s) => s.trim()).filter(Boolean).map((s) => {
  const [at, m, what, len] = s.split(' '), [move, side = ''] = m.split(':'), k = bar(piece); return { t: +at * k, move, side: side === 'low' ? '' : side, what, len: (+len || 0) * k, low: side === 'low' };
});
export const LESSONS = [
  ['leanL', '', 'Lean left', 'lunge'], ['leanR', '', 'Lean right', 'lunge'], ['block', 'left', 'Block', 'brand'], ['parry', 'right', 'Parry', 'claw'],
  ['up', '', 'Strike up', 'drop'], ['down', '', 'Strike down', 'crawl'], ['squat', '', 'Get down', 'arch'], ['jump', '', 'Jump up', 'fence'],
];
export const HOW = {
  leanL: 'Shoulders over, as the ring closes.', leanR: 'Shoulders over, feet where they are.', block: 'Sweep an arm across your body.', parry: 'Swipe an arm out to the side.', up: 'Both hands, low to high.',
  down: 'Both hands, high to low.', squat: 'Squat, and stay down.', jump: 'Stay down until the ring closes, then stand up fast.', shout: 'Throw both arms back. Out loud, if you can.',
};
export const KEYHOW = { leanL: 'Press the left arrow as the ring closes.', leanR: 'Press the right arrow as the ring closes.', block: 'Press A.', parry: 'Press D.', up: 'Press the up arrow.', down: 'Press the down arrow.', squat: 'Hold S.', jump: 'Stay down until the ring closes, then let go of S.', shout: 'Press Space.' };
