// Every word in the walk, in one place, so they're easy to rewrite. (Drafts by Claude, 12-22, for Jason's pass, except the title and subtitle, which are Jason's.)
// Each stop: ask = said when you arrive. name, tell = given only after you've seen it for yourself.
// {turn}, {plan}, {five} and {six} become the key or the button, whichever the visitor has.
export const TITLE = 'Urbanism in 4 Dimensions';
export const SUBTITLE = "Housing Abundance for R'lyeh";
export const INTRO = "The ground here goes three ways instead of two, so eleven times the houses fit in the same five-block walk. You'll see one slice at a time.";
export const START = 'Set off';
export const HOW = { keys: 'WASD to walk. Drag to look. Hold Shift and drag to turn into the fourth direction.', touch: 'Left thumb walks. Drag to look. A second finger turns you into the fourth direction.' };

export const STOPS = [
  { id: 'corner', ask: "New? Keep your street in front of you and turn. {turn}.", name: 'Six-Way Corner', tell: "Your street stayed put and its other two sides swung in. Every street here has four." },
  { id: 'causeway', ask: "It's like this as far as anyone's walked, both ways. We just go past it.", name: 'The Old Causeway', tell: "Somebody built it to cut the town in two. A road is a line, and a line can't divide ground that goes three ways. Everyone walked around." },
  { id: 'stones', ask: 'Five stones. Stand in line with them, then {turn}.', alt: "Looks like one long arm from there, doesn't it. {turn}, and see what it leaves in the road.", name: 'Five Stones', tell: "One tentacle. You were seeing the places where it crossed your slice of the street." },
  { id: 'shop', ask: "Go on, ring it. Every lantern within five blocks' walk will answer.", name: 'The Corner Shop', tell: "231 corners inside five blocks. On flat ground it would be 61. That's how a street this small keeps a shop.", extra: 'See them all at once: {plan}.' },
  { id: 'ring', ask: 'Two towers, one landlord. Stand between them, face one, and turn.', name: 'The Ring House', tell: "One building. You're in its yard, with wall all the way round, and you can leave whenever you like. To keep anyone in, here, you'd need a sphere." },
  { id: 'angle', ask: '“An angle which was acute, but behaved as if it were obtuse.” We get a lot of sailors at this one. {turn}.', name: "Johansen's Corner", tell: "He wasn't mad. Both walls are dead straight. It's one corner, and your slice of it went from {lo}° to {hi}°." },
  { id: 'nursery', ask: "Twelve eggs round the middle one. Count them, then turn and count again.", name: 'The Nursery', tell: "Twenty-four, all touching the one in the middle. You met twelve each way, four of them twice, and the last four only show partway through a turn. Where you come from, twelve is the most that will fit." },
  { id: 'sleeper', ask: "Shh. Look, both eyes shut. Now {turn}, quietly.", alt: "Shh. He's got an eye on you. {turn}, and he'll look fast asleep.", name: 'The Sleeper', tell: "Half asleep. Ducks do it too: half the brain at a time, one eye open. He came down from the stars, and a town grew on him. The sailors wrote down dead. The gardeners say reef. We say keep your voice down." },
  { id: 'round', ask: "Go right up to him and listen. Then {five} and look along him. Who's that? Go and catch them up.", name: 'All the Way Round', tell: "That was you. Fourteen metres in a straight line and you're back where you started, because the fifth direction is wrapped. He's wider than it is long, so he goes all the way round and meets himself. That's who he's singing with.", extra: 'The sixth is half as far round. {six}.' },
];
// The controls, each offered once, when it's useful, and dropped as soon as your hands have done it.
// keys or touch = the offer. after = said once you've done it, even if you found it by accident before anyone offered.
export const HANDS = {
  walk: { keys: 'WASD to walk. Drag to look around.', touch: 'Left thumb walks. Drag anywhere else to look around.' },
  hand: { keys: 'Now by hand. Hold Shift and drag sideways.', touch: 'Now by hand. Hold one finger on the town and slide a second one sideways.', after: "That's you, turning through the fourth direction. Every angle on the way is a real slice of town. Let go near straight and it settles." },
  pin: { keys: "On the ball, the disc is your slice and the gold pin is your next stop. When the pin's off the disc, {turn} to swing it in.", touch: "On the ball, the disc is your slice and the gold pin is your next stop. When the pin's off the disc, {turn} to swing it in." },
  lean: { keys: 'One more. Hold Shift and drag up.', touch: 'One more. Hold one finger on the town and slide a second one up.', after: "You've tipped your slice over, toward the plan of the town. Stop short and it falls back. Go all the way and it stays." },
};
export const GATE = "The nursery's in the middle of the block. Everyone's garden is. You can't see it from any street, so turn here and go in.";
export const PASSING = [
  { at: [-1.5, 70.5, 14], c: 3, hat: 2, say: 'Every house has six sides out here. We never run out of windows.' },
  { at: [14.8, 96.6, 14], c: 6, hat: 0, say: "That big thing overhead? It's only the eel. It's all one eel." },
  { at: [57.4, 110, 14], c: 1, hat: 1, say: "The big green ones were here first. Nobody could live in them, so we live on them." },
  { at: [54.6, 154.5, 56], c: 5, hat: 0, say: 'First the hagfish came, then the worms, then the cafés.' },
  // and round the back, half way along the fifth
  { at: [53.8, 176, 56], u: [7, 0], c: 7, hat: 1, say: 'Lovely hill, isn\'t it? Hums a bit.' },
  { at: [1.5, 1.2, 0], u: [7, 0], c: 4, hat: 2, say: "You're from round the front. I can tell by the way you look at the lanterns." },
];
export const MAIL = "Mail! Eight legs, four down at all times, or I'd tip over.";
export const DONE = "That's the walk. The town goes on a good deal further, and so can you.";
export const UI = { leaflet: 'Leaflet', close: 'Close', unseen: 'Not found yet', turn: 'Turn', plan: 'Plan', back: 'Street', ring: 'Ring', sound: 'Sound', mute: 'Mute', planNote: "The plan of this town is a solid. Each block is a house's footprint, each light a corner.", here: 'You', blocks: (n) => (n < 0.75 ? 'here' : n < 1.5 ? '1 block' : Math.round(n) + ' blocks'), next: 'Next', ways: ['east', 'west', 'north', 'south', 'ana', 'kata'], loops: ['Fifth', 'Sixth'], rounds: ['5th', '6th'], count: (n) => n + ' here', again: 'Start the leaflet over', handsTitle: 'Getting about', hands: {
  keys: [['Walk', 'WASD or arrows. Shift to run'], ['Look', 'Drag'], ['Turn by hand', 'Shift and drag sideways'], ['Tip by hand', 'Shift and drag up'], ['Quarter turn', 'E, or Q the other way'], ['Town plan', 'M'], ['Step back', 'Scroll'], ['Leaflet', 'L'], ['Sound', 'N']],
  touch: [['Walk', 'Left thumb. Push further to run'], ['Look', 'Drag'], ['Turn by hand', 'A second finger, sideways'], ['Tip by hand', 'A second finger, up'], ['Quarter turn', 'The Turn button'], ['Town plan', 'The Plan button']] }, handsLoops: { keys: ['The fifth and sixth', '5 and 6. Hold one and drag to do it by hand'], touch: ['The fifth and sixth', 'Their buttons. Hold one and drag with another finger'] }, nogl: "This walk needs WebGL 2, which this browser doesn't have switched on." };
export const NOTES = [
  "Everything you see is an exact slice of a flat, ordinary, four-dimensional town. Nothing bends. H. P. Lovecraft's sailors called the geometry of R'lyeh “abnormal, non-Euclidean”; it's Euclidean, with one more direction than they had.",
  "Ana and kata are Charles Howard Hinton's names for the two ways out of our space.",
  "The quoted line is from “The Call of Cthulhu” (1928).",
  "Extra directions wrapped up small are a real idea, from Theodor Kaluza and Oskar Klein in the 1920s. Theirs were far too small to walk round.",
];
