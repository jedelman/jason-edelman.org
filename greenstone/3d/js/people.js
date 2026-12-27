// The people: everybeast she can talk to. Their bodies, what they're busy with, what they say, and what they hand over.
//
// What anybeast knows, holds or gives is the world's. Keeper Rue telling her a thing is custom/telling; Wend's blade, the
// squirrel's sling and a folk's recipe are custom/giving; Delve taking a piece is mercy/bell receiveN, and casting her is
// mercy/bell cast; the rope is folk/hedge plait and the coracle is folk/carr weave. A line that does something carries the
// firing with it, and fires as it's read. This file keeps two things of its own, in the body's save (body.flag): which
// news somebeast has already told her ('said/...'), and whose turn it is among the lines they repeat ('turn/...').
//
// - WORDS holds every sentence a player can read here, with where it came from. TALK says when each is true.
// - A talk holds the world still, so it's one breath: a greeting, a gift, or one piece of news, and never two. Whoever has
//   something to do comes first (NOW), then news, each piece once (news), then what they always say (idle), whichever of
//   those was said longest ago. A line waits for the thing it's about: Rue says "You'll have noticed you died" when she has.
// - Home is where most of it's said, so it's said a little at a time: each time she's in from the fields, one new thing from
//   each of them at the most, and one overheard from the lot of them (comings, below). When a piece of Mercy goes in it's
//   Mercy who has the word, and nobeast else has one for a quarter of a minute after (peace).
// - What's said is said, once, whoever said it (spent): what she has had from Wick the Carr folk don't tell her again. With nothing
//   to say they look up at her, and go back to their work, and there's no box and no prompt (nothing, nods). What she has only
//   overheard of somebeast is no part of what they'd tell her to her face: a press on 'Speak with' always has an answer.
// - She finds out before she's told. What she sees first, and who says it after, one each time she's home, by the fire or
//   to her face and never over the lawn (TALE):
//     nobeast stays dead     the ones she's beaten are up again when she's back, or she is      Rue, once she has died herself
//     Mercy broke            a frame with no bell in it, a crown in her satchel, and one note   Rue, once the crown's home
//     somebeast broke her    a T on the stone, strokes on every pot, and somebeast counting     Rue: "the fox", and, another time or asked again, his name
//     there are captains     the first of them, on his own ground                               Rue, last of all
// - Nearly all of it can be overheard instead (murmur, below, by way of murmur.js): what's said that way is said, and the
//   next talk goes on from it. ASKED are the ones that only make sense as an answer; LOOSE the ones they'd say near a stranger.
// - A second beast's answer (b|), a line for her back as she goes, the way to the first captain, and what Rue has to tell her
//   by the fire are asides: held till the moment's right, and let go if it isn't.
// - When a place has burnt, the hare with the post comes running with the word of it (runner, below), and Rue has hers after.
// - CAST says who they are, what they wear, where they stand and what they're doing. Bodies are foes.js's makeBeast.
// - They stand at X.spot (land.js's lib.spots).
// - While somebeast talks, the frame is held (main.js calls still), so the camera over her shoulder is this file's.
import * as THREE from 'three';
import { makeBeast } from './foes.js';
import { seeThrough, update as seeUpdate } from './seethrough.js';

const FOLK = ['hedge', 'carr', 'hares', 'sleepers', 'delvers'].map((f) => `folk/${f}`);
const PAGE = 'player/page', LIBRARY = 'place/library', YES = 'status/yes', BELL = 'mercy/bell';

// ---------------------------------------------------------------- the words
// key: [where it's from, a line, another line, ...]. v1: ../index.html. facts: the world's own words; a line written as
// '=line/rue2' is read from the facts when it's said ('=line/rue2@2' from its third sentence, '@0-2' its first two). design: the design's words. new: written here, for Jason's pass;
// where a new line was made out of one of v1's, v1's is beside it.
// A line that begins with a letter and a bar is said by one of a group: a| is the one she spoke to, b| the next.
const WORDS = {
  ask: ['v1', 'Speak with {who}'],
  asleep: ['new', 'They’re curled up till spring.'],
  blade: ['v1', 'The porter’s blade'], // v1 had under it: "and a pot lid from the kitchen, for a shield"
  honey: ['v1', 'Honeycomb', 'One more sip of cordial at every hearth.'],
  recipe: ['new', 'A recipe. Tamsin’s pots will know it.'], // in the satchel, when the facts give a recipe no text
  // What the eye can't tell her about somebeast she hasn't met, if she stands about long enough. What she can see, she can see.
  see: {
    delve: ['new', 'It’s been the same dent for a while.'], // was: "A mole is knocking a dent out of something. It’s been the same dent for a while."
    hares: ['new', 'You’d have to be very good to surprise it.'], // was: "A hare is watching the skyline. You’d have to be very good to surprise it."
    delvers: ['new', 'It’s warm down here.'], // was: "It’s warm down here. Somebeast is painting a bowl."
  },

  rue: {
    first: ['v1', 'Ah. You’re up. Good. Sit by the fire a moment, page; it won’t mind.'],
    mercybroken: ['facts', '=line/rue2'], fox: ['facts', '=line/rue2@2'], died: ['facts', '=line/rue2@0-2'], // whole, to a page who has died; or the end of it to one who hasn't, and the start of it when she has
    mercysupper: ['facts', '=line/rue3'], grubbing: ['facts', '=line/rue4'],
    captains: ['v1', 'He set a captain in every corner of the fields and gave each of them a piece of her.'],
    delve: ['v1', 'Old Delve can cast her again if somebeast brings the pieces home.'],
    wend: ['new', 'Old Wend is out on the west lawn, past the hall. He has something for you.'], // v1: "Old Wend is under the big oak, just north of the gate. He has something for you."
    noblade: ['new', 'Old Wend. The west lawn, past the hall. Go on.'], // v1: "Old Wend. North of the gate, under the big oak. Go on."
    count: ['v1', 'That’s {n} of eight. Delve has been humming. He doesn’t hum.'],
    count2: ['new', 'That’s {n} of eight. It’s a tune, what Delve’s humming. He’d deny it.'], // from the third of her,
    count3: ['new', 'That’s {n} of eight. I know that tune now. So do the jackdaws.'],      // and from the sixth
    held: ['v1', 'Take what you’re carrying to him. He’s in the garden, by the bell frame.'],
    none: ['v1', 'Eight pieces, page. The fields are wide and the hedges are mean. Come home and eat when you can.'],
    eat: ['v1', 'When you can’t win, go and eat. Every hearth has a pot on it. Tamsin saw to that.'],
    end: ['v1', 'Sit down, page. There’s plenty. There was always plenty.'], // v1 went on: "; that was the whole point."
    // where next, in the order the story goes
    left: ['new', '{it} is still lying at {place}, I hear.'], // before anything else: something she's won, and hasn't picked up
    gnaw: ['new', 'If you want advice, and nobeast ever does: Gnaw keeps the old mill, out of the south gate and down the lane. He’s the least of them.'], // v1: "…Gnaw keeps the old mill, west along the fields. He’s the least of them."
    // Two that go before a direction whose names she couldn't know yet: to where the names are
    chalk: ['new', 'There’s a hare cut in the chalk, out of the west gate and over the fields.'], // fact/signposts
    carr: ['new', 'The Carr’s where the hedge gets its feet wet, out of the south gate and left. They’ve stopped weaving down there.'], // the last of it Wick's
    lantern: ['new', 'The Sleepers leave a lantern out in the glow-worm meadow, past the Rookery and over the Barrows.'],
    book: ['new', 'There’s a book down in the stacks that knows the way through the Mistwood.'],
    pole: ['new', 'You’ve Gnaw’s billhook now. The Mistwood’s all brambles, and there’s good hazel in the coppice on the far side.'], // v1: "You’ve Gnaw’s flint now. The Mistwood’s brambles will burn, and there’s something in there that ought to."
    buzzard: ['new', 'The Buzzard sits on the ash bridge, out of the east gate, and has an opinion of anybeast who crosses.'],
    ratking: ['new', 'There’s a knot of rats in the culvert, under the Carr, and the whole knot calls itself a king.'],
    coracle: ['new', 'The culvert’s quiet, so the Carr folk will be weaving again.'],
    rope: ['new', 'The hedge folk are on the lawn with more nettle cord than I’ve ever seen in one place.'],
    tower: ['new', 'You’ve a rope, then. The tower stair’s been broken since before my time, and the jackdaws have had the top to themselves.'],
    hollowhorn: ['new', 'Something in the loft of the Tithe Barn eats very well and sleeps by day. It’s always dusk up there.'], // v1: "Something on the moor under the Tor eats very well and sleeps by day. It’s always dusk up there."
    ninefold: ['new', 'Ninefold’s in the barrow halls. It’s the oldest thing in there, or says so.'],
    stillwater: ['new', 'The heron on Heronsholme waits for whoever comes over the water. You’ve a coracle now, so that’s you.'], // v1: "The heron on Heronsholme waits for whoever comes over the water. Wick rows from Ferry Close, for a price."
    brackwater: ['new', 'Brackwater has the great pollard, out on the water past the Carr. The Carr folk don’t like to talk about it.'],
    springhead: ['new', 'There’s a way down, under Brackwater’s floor.'],
    oldsmoke: ['new', 'That leaves Old Smoke, out where the fields are burning. Some of that fire is Tally’s. The rest is personal.'],
    casting: ['new', 'Delve’s in the garden, by the bell frame.'],
    granary: ['new', 'Go on, then. Up the hill. We’ll keep the pot on.'], // v1: "Go on, then. Up the Tor. We’ll keep the pot on."
    ledger: ['new', 'Is that his book? Put it on the shelf with the others. Somebeast will want to know how it went.'],
    ring: ['v1', 'Delve says she’s whole. Go and ring her, page. I’d do it myself, but it ought to be you.'],
    // news
    bridge: ['new', 'That’s the ash bridge alight.'],
    burnt: ['new', 'They’ve burnt {place}. It’ll come back, most of it.'],
    burnt2: ['new', '{place} went up, since you were in. Everybeast’s out of it. I caught myself counting them.'],
    burnt3: ['new', '{place} now. You can see it from the wall. I’ve stopped going up to look.'],
    guest: ['new', 'There’s one of {crew} at Tamsin’s table. It left its pot by the door. Nobeast has said a word about it, so don’t you.'],
    guest2: ['new', 'There’s {n} of {crew} at Tamsin’s table. They left their pots by the door. Nobeast has said a word about it, so don’t you.'],
    guests: ['new', 'I’ve had to find more chairs. There’s a good many of his at the table now.'],
    autumn: ['new', 'There ought to be a feast this week. There’s one every autumn, or there was. Nobeast’s said anything, so I’m saying it.'],
    winter: ['new', 'The Sleepers will be in by now. Keep the fires up, and don’t wake anybeast who looks comfortable.'],
    spring: ['new', 'Nettles are up. Somebeast will be along with a basket.'],
    fell: ['new', 'You fell at {place}. I heard before you were back. Sit down. There’s nothing there that won’t keep.'],
    fell2: ['new', 'Back again. It was {place}, was it? Put your feet up. The fire’s not counting.'],
    fellparry: ['new', 'You fell at {place}, with the lid down. Wend has a thing to say about lids. Let him say it.'],
    fellcrowd: ['new', 'There were too many of them at {place}. There generally are.'],
    // always
    wood: ['new', 'I keep the hearth. Mostly it’s wood.'],
    chairs: ['new', 'The chairs don’t match. They came with whoever brought them.'],
    built: ['new', 'Folk ask who built the place. It was here when I came. Whoever it was, they liked a high ceiling.'],
  },

  // Where next, when it's anybeast else who says it: a friend by a fire, whoever's at the hearth she has come to, or a captain who's
  // just down. Each is a sentence of Rue's, Tamsin's or Delve's, moved. What isn't here is said as Rue says it, and what Tamsin and
  // Delve have under to/ they say themselves.
  way: {
    gnaw: ['new', 'Gnaw keeps the old mill, out of the south gate and down the lane. He’s the least of them.'], // Rue's
    lantern: ['new', 'Sleepers leave a lantern out, past the Barrows.'],          // Delve's. (Was "a light out, over the Barrows": there are lights on the Barrows, and she went round the moat to one of those)
    book: ['new', 'There’s a whole wood in one of those books down the stacks. Mist and all.'], // Tamsin's
    pole: ['new', 'Good hazel, past the Mistwood. That hook’d see you through.'], // Delve's
    held: ['v1', 'Old Delve can cast her again if somebeast brings the pieces home.'], // Rue's
    rope: ['new', 'Hedge folk want you. Something about cord.'],                  // Delve's
    tower: ['new', 'The tower stair’s been broken since before my time, and the jackdaws have had the top to themselves.'], // Rue's
    hollowhorn: ['new', 'Something in the loft of the Tithe Barn eats very well and sleeps by day.'], // Rue's
    stillwater: ['new', 'The heron on Heronsholme waits for whoever comes over the water.'], // Rue's
    brackwater: ['new', 'Brackwater has the great pollard, out on the water past the Carr.'], // Rue's
    under: ['new', 'There’s a way down.'],                                        // Rue's, for Brackwater, whose floor it's under
    oldsmoke: ['new', 'That leaves Old Smoke, out where the fields are burning.'], // Rue's
    casting: ['new', 'Delve’s in the garden, by the bell frame.'], // Rue's
    ledger: ['new', 'Is that his book? Put it on the shelf with the others.'],    // Rue's
    ring: ['v1', 'Delve says she’s whole. Go and ring her, page.'],               // Rue's
  },

  tamsin: {
    first: ['v1', 'Sit. Eat. You’ll die better fed.'],
    green: ['new', 'There’s somebeast out on the green. Put another bowl out.'], // heard out on the grass, by one who hasn't been in
    hearths: ['facts', '=line/tamsin2'],
    dishes: ['v1', 'Pasty for the life in you, broth for your wind, crumble for your arm. Don’t argue with me about the crumble.'],
    mill: ['new', 'The crew at the mill are hungrier than you are. South gate, behind this hall, and down the lane.'], // crews.js, 2026-12-01
    rich: ['v1', 'Your satchel’s rattling. Go and sit by a hearth and eat something.'],
    thin: ['v1', 'You’re thin. Go and kill something and come back. That came out wrong.'],
    recipe: ['new', 'Somebeast’s been giving you their recipes. Good. A recipe’s no use in a drawer.'],
    guest: ['new', 'That one at the end hasn’t said a word since it sat down. It’s had four bowls.'],
    dent: ['new', 'That lid had a dent in it before. I’m not saying anything. I’m only looking at it.'],
    met: ['new', 'That’s not your fur on you. Did it eat?'], // the first time she comes in from the fields having had to do with somebeast she never struck
    end: ['v1', 'Everybeast came. I ran out of bowls. Best day of my life.'],
    // toward the next place, when another piece of her is home: said to the pot, and never as advice
    'to/book': ['new', 'There’s a whole wood in one of those books down the stacks, Rue says. Mist and all.'],
    'to/buzzard': ['new', 'Something big went over, the ash bridge way. I’ve put the lids on.'],
    'to/ratking': ['new', 'You can hear the culvert arguing, if you put an ear to the sink.'],
    'to/tower': ['new', 'The jackdaws have had my thimble. It’ll be up the tower, with everything else.'],
    'to/hollowhorn': ['new', 'There’s good flour up in the Tithe Barn loft. Nobeast’ll fetch it.'],
    'to/stillwater': ['new', 'No fish again. It’s that heron, out on Heronsholme.'],
    'to/brackwater': ['new', 'The Carr folk go the long way round now, sooner than pass the great pollard.'],
    'to/oldsmoke': ['new', 'My washing’s come in grey. It’s blowing in from where the fields are burning.'],
  },

  wend: {
    first: ['v1', 'Small feet, in a hurry. A page’s. Come in out of the hedges.'],
    hedges: ['facts', '=line/wend4'],
    blade: ['v1', 'I can’t see the blade, but I know where I left it. The old porter carried it. He won’t want it back; he’s been dying all week and he’s tired of it.'],
    lid: ['v1', 'And this, from the kitchen. Tamsin says she wants it back without dents.'],
    go: ['v1', 'Go well. If you can’t go well, go anyway, and come back to the fire.'],
    heard: ['new', 'I heard how it went at {place}. Come here. Give me your lid arm.'],
    parry: ['facts', '=lesson/parry'],
    roll: ['v1', 'Rolling is no shame. The porter rolled like a dropped cheese and lived to be very old. Until this week, anyway.'],
    // news
    sap: ['new', 'Sap on your blade. You’ve been cutting brambles. Good.'], // v1: "Smoke on your fur. You’ve been burning brambles. Good."
    smoke: ['new', 'That’s not woodsmoke. Woodsmoke means somebeast’s home.'],
    ours: ['new', 'You’ve one of our lanterns. I can’t see it. You’ve stopped walking into things.'],
    culvert: ['new', 'I heard the culvert go quiet. Water sounds different with nobeast standing in it.'],
    sleepers: ['new', 'You’ve been among the Sleepers. You smell of hazel. Did they ask after me? No. Well. They’d have had to wake up.'],
    // always
    lantern: ['new', 'The lantern? That’s for the rest of you. Otherwise you’d fall over me.'],
    twice: ['new', 'She rang twice, when I was small. Once for supper, and once after. I was always asleep before I could ask what the second one was for.'],
    knack: ['new', 'My people are asleep in the coppice, or pretending to be. I never had the knack.'],
    end: ['v1', 'I can hear the wind going all the way to the sea again.'],
  },

  delve: {
    bring: ['v1', 'Bring me Mercy. Pieces’ll do.'],
    hm: ['v1', 'Hm.'],
    gnaw: ['v1', 'That’s her crown.'], buzzard: ['v1', 'That’s her canons.'], brackwater: ['v1', 'That’s her shoulder.'], oldsmoke: ['v1', 'That’s her waist.'],
    ninefold: ['v1', 'That’s her sound-bow.'], stillwater: ['v1', 'That’s her lip.'], ratking: ['v1', 'That’s her clapper.'], hollowhorn: ['v1', 'That’s her inscription.'],
    scratches: ['new', 'Scratches’ll come out in the melt.'],                        // her waist: Tally's strokes are on it
    letters: ['new', 'Never learnt my letters. I know what that says, though.'],      // her inscription. Both of these he says after her
    keepon: ['v1', '{n} of eight. Keep on.'],
    rest: ['v1', '{n} of eight. The rest are out there.'], last: ['v1', '{n} of eight.'], // and there he stops: it's one that's out there
    cord: ['new', 'Hedge folk want you. Something about cord.'],
    all: ['v1', 'That’s all of her. Stand back.'],
    there: ['v1', 'There. A bit flat. She’ll do.'],
    hill: ['new', 'Can’t ring her with his lot at the gates.'], // and it's Rue who sends her up it
    ring: ['v1', 'Ring her, page. Go on.'],
    shelf: ['new', 'First put the ledger on the shelf, with the others.'], left: ['new', 'The fox’s ledger is still up at the Granary.'], // as story.js has him say over his head
    tapped: ['new', 'Tapped her once. With a knuckle. Had to know.'],
    rope: ['new', 'Rope’ll hold. Checked it.'],
    home: ['new', 'You’ve been down home. Did they feed you? They’ll have shown you the pots first.'],
    frame: ['new', 'Frame’s sound. Hammer’s sound. Just wants a bell.'],
    end: ['v1', 'Flat. Still flat. Nobeast minds.'],
    'to/lantern': ['new', 'Dark, down the stacks. Sleepers leave a lantern out, past the Barrows.'], // as Tamsin's are
    'to/pole': ['new', 'Good hazel, past the Mistwood. That hook’d see you through.'],
    'to/coracle': ['new', 'Carr folk sent up for tar. Weaving again.'],
    'to/ninefold': ['new', 'Something long’s moving, in under the Barrows. Feel it in my feet.'],
    'to/springhead': ['new', 'There’s water under that pollard. A long way down.'],
  },

  wick: {
    first: ['new', 'I used to row folk to Heronsholme. Fifty acorns. Then there was a heron on it, and I’d want more than fifty, myself.'], // v1: "Row you to Heronsholme? Fifty acorns. There’s a heron on it. I’d want more than fifty, myself."
    carr: ['new', 'You want a coracle of your own. My lot in the Carr weave them. They’ve stopped, mind, while the culvert’s full of rats.'],
    weaving: ['new', 'They’re weaving again, down the Carr. Say I sent you. It won’t help.'],
    coracle: ['new', 'That’s a Carr coracle. Sit in the middle. Don’t stand up. Don’t wave.'],
    heron: ['new', 'Heron’s gone quiet. I could row folk over again. For nothing, now. Seems right.'], // v1: "Heron’s gone quiet. I’ll row you for nothing now. Seems right."
    burnt: ['new', 'They’ve burnt the reeds. They come up green in a month, my mother used to say. She never said what you do for the month.'],
    trap: ['new', 'It’s a fish trap. There’s no fish up here. It keeps my paws in.'],
    sang: ['new', 'We used to carry rushes up to the Library at midsummer, and strew the floor. Brackwater sang the whole way. Badly.'], // the Carr folk's, and he's one of them: for a page who never had it from them
    end: ['new', 'Everybeast came, and I still had nobeast to row. Best night I’ve had.'],
  },

  thrift: {
    first: ['v1', 'Nobeast’s come in here since the hedge went up. I’d stopped expecting anybeast.', 'Have the honeycomb. Stir it into your cordial and the flask goes further. It’s done me no good, sitting here.'],
    gap: ['v1', 'Leave the gap open behind you. I like to see out.'],
    news: ['new', 'What’s the news? No, don’t tell me all of it. Tell me what’s for supper.'],
    end: ['new', 'I came to supper. I’d forgotten the noise. I’ll come again.'],
  },

  hedge: {
    first: ['new', 'a|Shut the door behind you. It’s a hedge, but it’s still a door.'],
    grub: ['new', 'a|They’re grubbing at the far end. You can hear it at night. We’ve moved up one.'],
    sloe: ['new', 'a|Sloe cordial. You prick them after the first frost, and then you leave them alone, which is the hard part. We’d be glad if it got about.'],
    cord: ['new', 'a|It’s only cord yet. Nettle. It stings until it’s plaited, and then it holds.', 'b|How many of her have you brought home? Well. When there’s a reason, there’ll be paws.'],
    lawn: ['new', 'a|Keeper says there’s room on the lawn. It’s very flat. Nobeast knows where to put their back.'],
    three: ['new', 'a|Three of her home. My gran came out for this, and she doesn’t come out.'],
    pull: ['new', 'a|Here. Take that end, and pull.'],
    plaited: ['new', 'b|That’s the rope, then. It’s everybeast’s, so bring it back. Or don’t, but bring yourself.'],
    throw: ['new', 'a|Throw it over anything that’ll hold you.'], // for her back, as she goes
    holding: ['new', 'a|Is it holding? It’ll hold. It’s the knots you want to thank.'],
    gran: ['new', 'a|My gran said nobeast planted this hedge. It just came up, all in a line.', 'b|Mine said hers planted it. Her and a squirrel.'],
    wren: ['new', '3|A collector counted me last week. I came to one.'],
    mill: ['new', 'a|Gnaw’s out of the mill? We used to take our corn there. We used to take it away again, too.'],
    smoke: ['new', 'a|Old Smoke laid hedges once. Along here, some of them. It’s a long way from that to a torch, and it’s all downhill.'],
    burnt: ['new', 'a|That was our door.', 'b|We’ll make another. It’s only plaiting. But that one had the good latch.'],
    autumn: ['new', 'a|The sloes are nearly ready. Everything’s nearly ready. It used to be a good week for that.'],
    end: ['new', 'a|We all came. The whole hedge. It took an hour to get through the gate, and nobeast pushed.'],
  },

  carr: {
    first: ['new', 'a|Mind the boards. The third one’s not there. We know which is the third one.'],
    knot: ['new', 'a|All in a knot up there, and all pulling. We can’t weave with that going on. The water comes down cross.'],
    sit: ['new', 'a|It’s quiet upstream. Sit. It takes two of us and an afternoon.'],
    woven: ['new', 'b|There. Withy and tar. It goes round and round until you stop wanting it to.'],
    cordial: ['new', 'a|And this, for your pot. Kingfisher cordial. There’s no kingfisher in it. They’d be furious.'],
    rushes: ['new', 'a|If you’re going by the great pollard, take these. Rushes, for a floor. Brackwater’s one of ours. Was. Is. We don’t agree about it.'],
    sang: ['new', 'a|We used to carry rushes up to the Library at midsummer, and strew the floor. Brackwater sang the whole way. Badly.'],
    turned: ['new', 'a|Brackwater’s at your table, somebeast says. We’ve not said anything. We’ve put a stool out.'],
    burnt: ['new', 'a|Reeds burn fast. We were on the water. That’s what the water’s for.'],
    rain: ['new', 'a|Rain’s coming. We like rain. It’s only more river.'],
    end: ['new', 'a|We brought the rushes in. First time since she broke. You walked on them.'],
  },

  hares: {
    first: ['new', 'a|You walk a great deal, for a mouse. Sit down. Not there, that’s my bed.'],
    nettle: ['new', 'a|Nettles, in spring. The top four leaves, and take hold quick, so they don’t know to sting. In a pasty they’ve forgotten all about it.'],
    post: ['new', 'a|We carry the post between the hedges. There’s less of it every week. There’s less hedge.'],
    figure: ['new', '1|That figure on the slope. We cut it. I say we. It was there when we cut it.'],
    scar: ['new', '1|I’m watching the scar. Nothing’s come over it. That’s what I watch for.'],
    buzzard: ['new', '1|The Buzzard’s off the bridge. I’ve had my ears down for weeks. You don’t notice until you put them up.'],
    owl: ['new', 'a|You can walk under the barn at dusk now, they say. I still run.'],
    burnt: ['new', 'a|Grass fire. We ran. We’re good at that. Then we came back, which is the harder one.'],
    winter: ['new', 'a|Snow shows the runs. Everybeast’s business, written out.'],
    end: ['new', 'a|I’ve sat down to supper now. It’s like lying down, but you have to talk.'],
  },

  sleepers: {
    first: ['new', 'a|Is it spring? No. Then sit down before I’m properly awake.'],
    spring: ['new', 'a|Is it spring? It is. Then I suppose I’m up.'],
    pasty: ['new', 'a|Chestnut and mushroom. Short pastry, a thumb’s depth of filling. We put it down for the winter. You’d better eat it before.'],
    stones: ['new', 'a|We remember who put the stones up. Don’t ask. We agreed not to say, and then we slept on it, and now nobeast’s sure who agreed.'],
    wend: ['new', 'a|Old Wend? He went off to be awake. We keep his place warm. Somebeast’s in it, but it’s warm.'],
    lantern: ['new', 'a|That lantern’s one of ours. We leave one in the meadow every year. Somebeast always turns out to need it.'],
    hazel: ['new', 'a|Take a pole, if you want one. Hazel’s cut so it comes back. That’s all there is to it.'],
    burnt: ['new', 'a|We slept through the fire. I’m told it was very bright. It’ll come up from the root. It always has.'],
    end: ['new', 'a|We stayed up for it. All of us. I’ve never been awake so late in the year.'],
  },

  delvers: {
    first: ['new', 'a|Mind your head. You needn’t, at your size. We say it to everybeast.'],
    ember: ['new', 'a|Ember cordial. One spoon, on the crumble. You’ll be warm till the week’s out.'],
    fire: ['new', 'a|Fire’s all right, if you keep it in a box.'],
    pots: ['new', 'a|That heap? Pots. They come in as hats. They go out as something useful.'],
    tunnels: ['new', 'a|Old, the long tunnels. Walk one and count your turns, then go up and look at the grass.'],
    delve: ['new', 'a|Delve went up to mend one bell. Takes his time.'],
    ninefold: ['new', 'a|Ninefold’s out of the halls. Good. We’d been going round.'],
    end: ['new', 'a|Too bright up here. Good bread, though.'],
  },

  red1: {
    first: ['new', 'Watch. Acorn. Strap. Round, and round, and let go before you think.'],
    give: ['new', 'Have this one. I’ve another. I’ve several, somewhere.'],
    trees: ['new', 'They’re only acorns. The ones you lose come back as trees.'],
    forty: ['new', 'I buried forty along here. Thirty-nine. Somewhere.'],
    end: ['new', 'I heard her from the top of the oak. I’m going. I’m only finding something to bring.'],
  },
  red2: {
    first: ['new', 'You’ve a strap. Good. You let go too soon, everybeast does. Keep it going round until it hums, and then a bit more.'],
    dig: ['new', 'I’m not burying it. I’m putting it somewhere.'],
    none: ['new', 'There’s another like me up the far end of the hedge, with a strap. Go and see. I’ll be here. It’s where the acorns are.'],
  },

  // The hare with the post, come running with word of a fire. After the first, two words will do.
  run: { who: ['new', 'The hare with the post'], first: ['new', 'I ran the whole way. Somebeast tell Rue.'], again: ['new', 'And {place}.'] },

  // How each firing reads in the corner. All new.
  chron: {
    'fact/mercybroken': ['new', 'Keeper Rue tells the page how Mercy broke'], 'fact/mercysupper': ['new', 'Keeper Rue tells the page what Mercy rang for'], 'fact/grubbing': ['new', 'Keeper Rue tells the page about the fox'],
    'fact/tamsinhearths': ['new', 'Tamsin tells the page about the hearths'], 'fact/hedgeolder': ['new', 'Old Wend tells the page about the hedges'],
    fell: ['new', 'the page tells {who} how she fell'], gives: ['new', '{from} gives the page {thing}'], give: ['new', '{from} give the page {thing}'], teaches: ['new', '{from} teach the page {thing}'],
    piece: ['new', 'Old Delve has {thing}'], cast: ['new', 'Old Delve casts Mercy'], plait: ['new', 'the hedge folk plait the nettle rope'], weave: ['new', 'the Carr folk weave a coracle'], meet: ['new', 'the page meets {who}'],
  },
};
const COUNT = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const Cap = (s) => s.replace(/^./, (c) => c.toUpperCase());

// ---------------------------------------------------------------- when each line is true
// F is the world as a talk needs it, read from the facts (facts(), below): season, fire (the Burning's phase), home (how
// many pieces Delve has), mine (the pieces she's carrying), hers (both), cast, rung, down (captains beaten), burnt, guests,
// fell, falls, seen (his mark, by her own eyes: a T on a stone, the strokes on a pot), and said(who, key), knows(fact).
// news: [key, when, { vars }], each once. idle: [key, when, { vars }], over and over. News is in the order it matters.
const always = () => true;
const bellNext = (F) => F.cast && F.down.has('tally') && !F.rung; // the bell's whole and the hill's hers: that comes before any news
const rushing = (F) => F.rung && F.season === 'summer' && F.week <= 5; // midsummer's to come
const tune = (n) => (n < 3 ? 'count' : n < 6 ? 'count2' : 'count3'); // Delve's humming comes on as she does
const TALK = {
  rue: {
    news: [
      ['mercybroken', (F) => F.falls > 0], ['died', (F) => F.falls > 0 && F.said('rue', 'fox')], // it's her own death she's noticed, so it waits for one
      ['bridge', (F) => F.burnt[F.burnt.length - 1] === 'place/ashbridge'], // what has burnt is today's, and goes before what has been so since the autumn
      ['burnt', (F) => !!F.lost && !F.told && !F.down.has('tally'), (F) => ({ place: F.lostName })], ['burnt2', (F) => !!F.lost && F.lately && F.told % 2 === 1 && !F.down.has('tally'), (F) => ({ place: F.lostName })], ['burnt3', (F) => !!F.lost && !F.down.has('tally'), (F) => ({ place: F.lostName })],
      ['mercysupper', (F) => F.home > 0 || F.said('page', 'frame')], ['fox', (F) => F.home > 0 && !F.falls && F.knows('fact/mercysupper')],
      ['fellparry', (F) => F.fell?.woke && F.fell.lacked === 'parry' && F.fell.times > 1 && !F.heard('wend', 'heard'), (F) => ({ place: F.fell.place })],
      ['fellcrowd', (F) => F.fell?.woke && F.fell.lacked.startsWith('crowd') && !F.fell.family && F.fell.times > 1, (F) => ({ place: F.fell.place })],
      ['fell', (F) => !!F.fell?.woke && F.falls % 2 === 1, (F) => ({ place: F.fell.place })], ['fell2', (F) => !!F.fell?.woke, (F) => ({ place: F.fell.place })],
      ['grubbing', (F) => F.seen && (F.knows('fact/mercybroken') || F.knows('fact/mercysupper'))], // "His name": the fox's, so somebeast has said "the fox"
      ['captains', (F) => (F.down.size > 0 || F.said('page', 'captain')) && F.knows('fact/grubbing') && F.home < 7], // (with one left it isn't news)
      ['winter', (F) => F.season === 'winter' && !F.rung && !bellNext(F)],
      ['spring', (F) => F.season === 'spring' && !F.rung && !bellNext(F)],
      ['guest', (F) => F.guests === 1 && !F.rung && !bellNext(F), (F) => ({ crew: F.crew })], ['guest2', (F) => F.guests > 1 && F.guests < 4 && !F.rung && !bellNext(F), (F) => ({ crew: F.crew, n: COUNT[F.guests] })],
      ['guests', (F) => F.guests >= 4 && !F.rung && !bellNext(F)],
      ['autumn', (F) => F.season === 'autumn' && F.home >= 2 && !F.rung && !bellNext(F)],
    ],
    idle: [
      ['end', (F) => F.feast], ['noblade', (F) => F.unarmed], ['held', (F) => F.mine.length > 0 && F.said('rue', 'held')], ...['count', 'count2', 'count3'].map((k) => [k, (F) => F.home > 0 && F.home < 8 && !F.mine.length && !F.counted && tune(F.home) === k]),
      ['wood', always], ['chairs', always], ['none', (F) => !F.hers && F.said('rue', 'captains')], ['eat', (F) => F.falls > 0 || F.down.size > 0], ['built', (F) => F.home >= 1],
      ['winter', (F) => F.rung && F.season === 'winter'], ['spring', (F) => F.rung && F.season === 'spring'],
    ],
  },
  tamsin: {
    news: [['met', (F) => F.brushed], ['hearths', (F) => F.sat || F.knows('detail/tamsinpot')], ['guest', (F) => F.guests === 1 && !F.spoken], ['recipe', (F) => F.recipes > 0], ['dent', (F) => F.falls > 0 && F.has('tool/lid')]],
    idle: [['end', (F) => F.feast], ['dishes', always], ['rich', (F) => F.acorns >= F.price && !F.rung && !F.fed], ['thin', (F) => F.acorns < F.price && !F.unarmed && !F.fed], ['recipe', (F) => F.rung && F.recipes > 0], ['first', always]],
  },
  wend: {
    news: [
      ['roll', (F) => F.fell?.lacked === 'roll' && F.fell.times > 1], ['hedges', (F) => !F.unarmed],
      ['ours', (F) => F.has('tool/lantern')], ['sap', (F) => F.cut], ['smoke', (F) => F.fire !== 'haze'],
      ['sleepers', (F) => F.met('sleepers')], ['culvert', (F) => F.down.has('ratking')],
    ],
    idle: [['end', (F) => F.rung], ['lantern', always], ['knack', (F) => F.season === 'autumn' || F.season === 'winter' || (F.rung && F.season === 'spring' && F.week < 4)], ['twice', (F) => F.home >= 1], ['roll', always], ['parry', always], ['go', always], ['hedges', always]],
  },
  delve: {
    news: [['cord', (F) => F.home >= 3 && F.is('folk/hedge', 'plaiting')], ['rope', (F) => F.has('tool/rope')], ['home', (F) => F.met('delvers')]],
    idle: [['end', (F) => F.rung], ['tapped', (F) => F.cast && !F.rung], ['rest', (F) => F.home > 0 && F.home < 7 && !F.counted], ['last', (F) => F.home === 7 && !F.counted], ['frame', (F) => !F.cast]],
  },
  wick: {
    news: [
      ['heron', (F) => F.down.has('stillwater')], ['burnt', (F) => F.burnt.includes('place/carr')], ['coracle', (F) => F.has('tool/coracle')],
      ['weaving', (F) => F.down.has('ratking') && !F.has('tool/coracle')], ['carr', (F) => !F.down.has('ratking') && (F.home > 0 || F.said('carr', 'first'))],
    ],
    idle: [['end', (F) => F.feast], ['sang', (F) => rushing(F) && !F.heard('carr', 'sang')], ['trap', (F) => !F.supper], ['carr', (F) => !F.down.has('ratking') && F.said('wick', 'carr')], ['heron', (F) => F.down.has('stillwater')], ['coracle', (F) => F.has('tool/coracle')], ['first', (F) => !F.down.has('stillwater')]],
  },
  thrift: { news: [], idle: [['end', (F) => F.feast], ['gap', always], ['news', always]] },
  hedge: {
    news: [
      ['burnt', (F) => F.burnt.includes('place/hedge')], ['grub', (F, b) => b.set === 'hedge' && F.is('folk/hedge', 'plaiting')], ['mill', (F) => F.follows('gnaw')], ['lawn', (F, b) => b.set === 'lawn'], ['three', (F, b) => b.set === 'lawn' && F.home === 3],
      ['smoke', (F) => F.down.has('oldsmoke')], ['holding', (F) => F.has('tool/rope')],
    ],
    idle: [['end', (F) => F.feast], ['cord', (F) => F.is('folk/hedge', 'plaiting')], ['gran', always], ['wren', (F, b) => b.set === 'hedge'], ['autumn', (F) => F.season === 'autumn'], ['holding', (F) => F.has('tool/rope')]],
  },
  carr: {
    news: [['sang', (F) => F.has('gift/rushes')], ['turned', (F) => F.follows('brackwater')], ['burnt', (F) => F.burnt.includes('place/carr')], ['knot', (F) => !F.down.has('ratking')]],
    idle: [['end', (F) => F.feast], ['knot', (F) => !F.down.has('ratking')], ['sang', (F) => F.down.has('ratking') && !F.follows('brackwater') && !F.rung], ['rain', (F) => F.season !== 'summer'], ['first', always]],
  },
  hares: {
    news: [['burnt', (F) => F.burnt.includes('place/fields')], ['buzzard', (F) => F.follows('buzzard')], ['owl', (F) => F.down.has('hollowhorn')], ['winter', (F) => F.season === 'winter']],
    idle: [['end', (F) => F.feast], ['post', always], ['figure', always], ['scar', always], ['winter', (F) => F.rung && F.season === 'winter'], ['owl', (F) => F.rung && F.down.has('hollowhorn')]],
  },
  sleepers: {
    news: [['burnt', (F) => F.burnt.includes('place/coppice') || F.burnt.includes('place/mistwood')], ['lantern', (F) => F.has('tool/lantern')], ['hazel', (F) => !F.has('tool/pole')]],
    idle: [['end', (F) => F.feast && !/spring|summer/.test(F.season)], ['stones', always], ['wend', always], ['hazel', (F) => !F.has('tool/pole')], ['spring', (F) => F.rung && F.season === 'spring']],
  },
  delvers: {
    news: [['ninefold', (F) => F.follows('ninefold')]],
    idle: [['end', (F) => F.feast], ['fire', always], ['tunnels', always], ['delve', (F) => !F.rung], ['pots', always]],
  },
  red1: { news: [], idle: [['end', (F) => F.feast], ['forty', always], ['trees', always]] },
  red2: { news: [], idle: [['dig', always], ['none', (F) => !F.has('tool/sling')], ['first', (F) => F.has('tool/sling')]] },
};
// A line that tells her something the world keeps count of (the facts' own `tells`): saying it fires the telling.
const TELLS = { mercybroken: 'fact/mercybroken', fox: 'fact/mercybroken', mercysupper: 'fact/mercysupper', grubbing: 'fact/grubbing', hearths: 'fact/tamsinhearths', hedges: 'fact/hedgeolder' };
const list = (s) => new Set(s.split(' '));
/** Lines that are as good as having seen where the acorns go: the seeing's the world's (the sapling rests on it), the telling's the squirrels'. */
const SQUIRRELS = list('red1/trees red1/forty red2/dig');
/** What the bell was, and who the fox is, and why his captains matter: Rue's, by the fire or to her face. */
const TALE = list('mercybroken died mercysupper fox grubbing captains');
/** Answers. Overheard, they'd be to nobeast's question. */
const ASKED = list('rue/noblade rue/none tamsin/first wend/lantern wend/roll wend/parry wend/go wick/first thrift/news carr/first sleepers/wend delvers/pots red2/none red2/first');
/** What they'd say over their work with somebeast near they've never met. */
const LOOSE = list('delve/frame wick/trap hedge/burnt hedge/grub hedge/gran hedge/wren hedge/autumn carr/burnt carr/knot carr/rain hares/burnt hares/buzzard hares/scar hares/figure hares/post sleepers/burnt sleepers/stones delvers/tunnels delvers/fire red1/forty red2/dig');
/** What still goes for saying once Mercy has rung. */
const AFTER = list('end wood chairs built winter spring dishes recipe wend/lantern twice knack go hedges heron wick/sang trap coracle gap news gran rain carr/first figure owl wend stones tunnels fire trees forty dig red2/first');

// ---------------------------------------------------------------- who they are
// The cloth is the peoples' (design, "The peoples"): the Hedge folk green, with smocking; the Carr folk blue; the Delvers
// red and cream; the Hares chalk white with a post ribbon; the Sleepers amber; the Library's own grey-brown.
// spot: the id asked of X.spot (or a function of F: null when they aren't there); at: [x, z, up, turn] from it, in the spot's own frame (z is the way it faces).
const CAST = [
  { id: 'npc/rue', talk: 'rue', kind: 'mouse', craft: 'read', wear: { size: 1.08, fur: 0xb0a494, cloth: 0x7c6a54, belt: 0xc9a13b, shawl: 0x5e5244, old: 0.35, held: 'book' } },
  { id: 'npc/wend', talk: 'wend', kind: 'dormouse', craft: 'lean', wear: { size: 1.08, cloth: 0x8a6a3a, eye: 0xa06a28, shawl: 0xc08a3a, old: 0.55, held: ['crook', 'blade'], off: 'lantern' } },
  { id: 'npc/delve', talk: 'delve', kind: 'mole', craft: 'hammer', wear: { size: 1.2, apron: 0x7a4e2c, held: 'hammer', old: 0.15 } },
  { id: 'npc/wick', talk: 'wick', kind: 'vole', craft: 'mend', wear: { size: 1.02, cloth: 0x2f64b0, straw: true, scarf: 0xe8e0c8 } },
  { id: 'npc/thrift', talk: 'thrift', kind: 'shrew', craft: 'knit', label: 'Gammer Thrift', place: 'place/lammas', wear: { size: 1, fur: 0x8a8078, cloth: 0x4f7a3a, shawl: 0x9a5a7a, apron: true, specs: true, old: 0.4 } },

  { id: 'folk/hedge/1', talk: 'hedge', folk: 'folk/hedge', kind: 'mouse', craft: 'plait', label: 'A hedge mouse', at: [-0.95, 0.5, 0, 0.45], lawn: true, wear: { fur: 0xb98a5a, cloth: 0x3f8f3a, belt: 0xe0c050, smock: 0x57a848, straw: true, held: 'rope' } },
  { id: 'folk/hedge/2', talk: 'hedge', folk: 'folk/hedge', kind: 'vole', craft: 'plait', label: 'A hedge vole', at: [1.0, 0.45, 0, -0.45], lawn: true, wear: { size: 1.05, cloth: 0xf0e8d0, smock: 0xe8dcb8, scarf: 0x3a9a40, held: 'rope' } },
  { id: 'folk/hedge/3', talk: 'hedge', folk: 'folk/hedge', kind: 'shrew', craft: 'carry', label: 'A hedge shrew', at: [2.5, -0.3, 0, -0.5], wear: { cloth: 0x2f7a3c, apron: 0xf0e4c0, band: 0xf0e4c0, held: 'basket' } },
  { id: 'folk/hedge/4', talk: 'hedge', folk: 'folk/hedge', kind: 'wren', craft: 'perch', label: 'A wren', at: [0, 0, 1.27, 0.2], wear: { size: 1.15 } },

  { id: 'folk/carr/1', talk: 'carr', folk: 'folk/carr', kind: 'vole', craft: 'weave', label: 'A water vole', at: [-1.25, 0.1, 0, 1.25], wear: { fur: 0x6a4a34, cloth: 0x2a6ac8, straw: true, belt: 0xe8e0c8 } },
  { id: 'folk/carr/2', talk: 'carr', folk: 'folk/carr', kind: 'vole', craft: 'weave', label: 'An old water vole', at: [1.25, 0.2, 0, -1.25], wear: { size: 1.06, fur: 0x7a6456, cloth: 0x1f4a90, shawl: 0x58a0e0, band: 0xd83a4a, old: 0.4 } },
  { id: 'folk/carr/3', talk: null, folk: 'folk/carr', kind: 'kingfisher', craft: 'perch', at: [2.5, -0.9, 1.25, -0.4], wear: {} },

  { id: 'folk/hares/1', talk: 'hares', folk: 'folk/hares', kind: 'hare', craft: 'watch', label: 'An old hare', at: [1.7, -1.1, 0, 0.5], wear: { size: 1.04, fur: 0xa89078, sash: 0xd83a3a, old: 0.15, held: 'crook' } },
  { id: 'folk/hares/2', talk: 'hares', folk: 'folk/hares', kind: 'hare', craft: 'braid', label: 'A hare', at: [-0.9, 0.5, 0, 0.3], wear: { cloth: 0xf4f4ee, scarf: 0x2a7ac8, pack: 0xc8a060 } },
  { id: 'folk/hares/3', talk: null, folk: 'folk/hares', kind: 'hare', craft: 'doze', at: [0.6, -2.3, 0.02, 1.2], wear: { size: 0.95, fur: 0xc8a070, cloth: 0xe8e8e0 } },

  { id: 'folk/sleepers/1', talk: 'sleepers', folk: 'folk/sleepers', kind: 'dormouse', craft: 'sort', label: 'A dormouse', at: [-0.75, 0.35, 0, 0.35], wear: { cloth: 0xc87a20, hood: 0x8a4a1c } },
  { id: 'folk/sleepers/2', talk: 'sleepers', folk: 'folk/sleepers', kind: 'dormouse', craft: 'nod', label: 'A sleepy dormouse', at: [0.95, 0.2, 0, -0.5], wear: { size: 0.96, fur: 0xe0a850, cloth: 0xf0c860, scarf: 0xa83a28 } },
  { id: 'folk/sleepers/3', talk: null, folk: 'folk/sleepers', kind: 'dormouse', craft: 'doze', at: [0.15, -1.2, 0.02, 2.2], wear: { size: 0.9, fur: 0xc88830, cloth: 0xa86a28 } },

  { id: 'folk/delvers/1', talk: 'delvers', folk: 'folk/delvers', kind: 'mole', craft: 'knead', label: 'A mole', at: [-1.3, 0.1, 0, 0.7], wear: { size: 1.12, cloth: 0xb03a24, apron: 0xe8d8b0 } },
  { id: 'folk/delvers/2', talk: 'delvers', folk: 'folk/delvers', kind: 'mole', craft: 'paint', label: 'A mole with a paintbrush', at: [0.95, 0.35, 0, -0.35], wear: { fur: 0x443a40, cloth: 0xe8d8b8, scarf: 0xc83a20, off: 'bowl', held: 'stick' } },
  { id: 'folk/delvers/3', talk: 'delvers', folk: 'folk/delvers', kind: 'mole', craft: 'stoke', label: 'A mole at the kilns', spot: 'detail/kilns', at: [-0.6, 1.65, 0, Math.PI + 0.12], wear: { size: 1.05, cloth: 0x8a2c1c, apron: 0x6a4a34, band: 0xf0e4c0, held: 'crook' } },

  { id: 'squirrel/red1', talk: 'red1', kind: 'squirrel', craft: 'whirl', label: 'A red squirrel', wear: { cloth: 0x2f7a3a, sash: 0xe0b840, belly: 0xeca070, held: 'sling' } },
  { id: 'squirrel/red2', talk: 'red2', kind: 'squirrel', craft: 'bury', label: 'A red squirrel in a scarf', place: 'place/hedge', wear: { size: 0.95, fur: 0xb8431c, cloth: 0x7ab040, scarf: 0xf0e4c0, belly: 0xe89a68 } },
];

// Places of this file's own: [x, z, face]. The first is a few steps from the land's spot, which has an alder close behind
// it and no room for a boat; the rest only stand in until the land makes one.
const INSTEAD = { 'folk/carr': [114.5, 63.4, -1.9] };
const AT = {
  'folk/hedge/lawn': [5.6, 12.8, -1.35], // where they plait the rope, before the hall's door
  'people/supper': [5.5, 18.5, -1.9],      // where the folk sit when Mercy has rung
};

// ---------------------------------------------------------------- what they're busy with
// act: how foes.js stands them. over(j, t, w): what the hands do on top of that, t the work's own clock and w how much of
// their mind is on it (0 while they look at her). sit: they're on the ground, so their heads are low.
const sin = Math.sin, cos = Math.cos;
const hands = (j, w, lx, ly, lz, le, rx, ry, rz, re) => { // eased from wherever the body has them toward the work
  const e = (o, a, v) => { o[a] += (v - o[a]) * w; };
  e(j.armL.rotation, 'x', lx); e(j.armL.rotation, 'y', ly); e(j.armL.rotation, 'z', lz); e(j.foreL.rotation, 'x', le);
  e(j.armR.rotation, 'x', rx); e(j.armR.rotation, 'y', ry); e(j.armR.rotation, 'z', rz); e(j.foreR.rotation, 'x', re);
};
const CRAFT = {
  read: { act: 'sit', sit: 1, over(j, t, w) { const turn = Math.max(0, sin(t * 0.7) - 0.93) * 8; hands(j, w, -0.85, 0, -0.28, -1.15, -0.8 - turn * 0.5, 0, 0.3, -1.2); j.head.rotation.x += 0.34 * w; j.handR.rotation.x = -0.35; } },
  lean: { act: null, over(j, t, w) { j.head.rotation.x -= 0.1; j.head.rotation.z += sin(t * 0.6) * 0.09; } }, // he listens
  knit: { act: 'sit', sit: 1, over(j, t, w) { const a = sin(t * 7), c = cos(t * 7); hands(j, w, -0.85 + a * 0.06, 0, -0.35, -1.2 + c * 0.12, -0.85 - a * 0.06, 0, 0.35, -1.2 - c * 0.12); j.head.rotation.x += 0.25 * w; } },
  mend: { act: 'sit', sit: 1, over(j, t, w) { const a = sin(t * 2.6); hands(j, w, -0.95, 0, -0.1, -0.7, -1.05 + a * 0.18, 0, 0.12 + cos(t * 2.6) * 0.16, -0.75 - a * 0.25); j.head.rotation.x += 0.3 * w; } },
  plait: { act: 'sit', sit: 1, over(j, t, w) { const a = sin(t * 3.4), c = cos(t * 3.4); hands(j, w, -1.2 + a * 0.22, 0, -0.2 + c * 0.22, -0.75 - a * 0.2, -1.2 - a * 0.22, 0, 0.2 + c * 0.22, -0.75 + a * 0.2); j.head.rotation.x += 0.12 * w; } },
  braid: { act: 'sit', sit: 1, over(j, t, w) { const a = sin(t * 4.6); hands(j, w, -0.95 + a * 0.12, 0, -0.22, -0.95, -0.95 - a * 0.12, 0, 0.22, -0.95); j.head.rotation.x += 0.3 * w; } },
  sort: { act: 'sit', sit: 1, over(j, t, w) { const a = sin(t * 1.5), yawn = Math.max(0, sin(t * 0.31) - 0.9) * 10; hands(j, w, -0.7, 0, -0.1, -0.75, -0.9 - a * 0.2, 0, -0.15 + a * 0.45, -0.55); j.head.rotation.x += (0.32 - yawn * 0.6) * w; } },
  paint: { act: 'sit', sit: 1, over(j, t, w) { const a = sin(t * 2.1); hands(j, w, -0.95, 0, -0.2, -0.95, -0.95 + a * 0.1, 0, 0.3, -1.05 + sin(t * 3.3) * 0.12); j.head.rotation.x += 0.28 * w; j.handR.rotation.x = 0.6; } },
  nod: { act: 'sit', sit: 1, over(j, t, w) { const k = (t * 0.16) % 1, droop = k < 0.86 ? (k / 0.86) ** 2 * 0.75 : 0.75 * (1 - (k - 0.86) / 0.14) ** 2 - 0.12; j.head.rotation.x += droop * w; j.chest.rotation.x += droop * 0.3 * w; } }, // sinks, and wakes with a start
  weave: { act: 'kneel', over(j, t, w) { const a = sin(t * 1.9); j.chest.rotation.x += 0.22 * w; hands(j, w, -1.25 - a * 0.3, 0, a * 0.35, -0.35, -1.25 + a * 0.3, 0, a * 0.35, -0.35); j.head.rotation.x += 0.1 * w; } },
  knead: { act: 'kneel', over(j, t, w) { const a = sin(t * 2.8), p = Math.max(0, a); j.chest.rotation.x += (0.16 + p * 0.22) * w; hands(j, w, -1.0 - p * 0.35, 0, -0.12, -0.5 + p * 0.35, -1.0 - p * 0.35, 0, 0.12, -0.5 + p * 0.35); j.head.rotation.x += 0.12 * w; } },
  stoke: { act: 'stir', over(j, t, w) { j.handR.rotation.x = -0.5; } },
  carry: { act: null, over(j, t, w) { hands(j, 1, -0.95, 0, -0.25, -0.9, -0.95, 0, 0.25, -0.9); j.head.rotation.x += Math.max(0, sin(t * 0.5)) * 0.3 * w; } },
  watch: { act: null, up: 0.12, over(j, t, w) { if (j.earL) { j.earL.rotation.z = -0.06 - Math.max(0, sin(t * 0.8)) * 0.25; j.earR.rotation.y = sin(t * 0.53) * 0.7; } } },
  doze: { act: 'sleep' },
  perch: { act: null },
  // Three blows and a look at it. A blow is foes.js's own overhead, slowed.
  hammer: { act: null, beat(b, w) { const k = (b.t * 0.42) % 1 * 4, i = Math.floor(k), u = k - i; if (i === 3 || w < 0.5) return null; BLOW.st = u < 0.5 ? 'w' : u < 0.62 ? 'a' : 'r'; BLOW.k = u < 0.5 ? u / 0.5 : u < 0.62 ? (u - 0.5) / 0.12 : (u - 0.62) / 0.38; return BLOW; } },
  whirl: { act: null, over(j, t, w) { const k = (t * 0.22) % 1; if (k < 0.72 && w > 0.4) { j.armR.rotation.set(-2.75, 0, -0.35); j.foreR.rotation.x = -0.25; j.handR.rotation.set(-1.35, 0, 0); j.handR.rotation.y = t * 11; j.chest.rotation.y += sin(t * 11) * 0.06; } else if (k < 0.8 && w > 0.4) { j.armR.rotation.set(-1.3, 0, 0.1); j.foreR.rotation.x = 0; j.head.rotation.x -= 0.1; } } },
  bury: { act: 'reach', beat(b) { REACH.k = Math.min(1, ((b.t * 0.3) % 1) * 1.6); return REACH; } },
};
const PLUME = [0, 0, 0, 0.9, 1.0];
const BLOW = { a: 'O', st: 'w', k: 0 }, REACH = { a: 'reach', k: 0 };

// ---------------------------------------------------------------- what's about them: one small mesh to a group
const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 7), BALL = new THREE.SphereGeometry(1, 6, 4), CONE = new THREE.ConeGeometry(1, 1, 7),
  DOME = new THREE.SphereGeometry(1, 9, 3, 0, Math.PI * 2, 0, Math.PI / 2), RING = new THREE.TorusGeometry(1, 0.12, 4, 11), HOOP = new THREE.TorusGeometry(1, 0.055, 4, 8, Math.PI);
/** draw(p): p(shape, colour, x, y, z, sx, sy, sz, rx, ry, rz, shade). Darker underneath, as foes.js shades a beast. */
function shape(draw) {
  const pos = [], col = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), c = new THREE.Color();
  draw((geo, hex, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, shade = 0.32) => {
    const g = geo.attributes.position, idx = geo.index, from = pos.length;
    m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)); c.setHex(hex);
    for (let i = 0; i < idx.count; i++) { v.fromBufferAttribute(g, idx.getX(i)).applyMatrix4(m); pos.push(v.x, v.y, v.z); }
    let lo = Infinity, hi = -Infinity; for (let i = from + 1; i < pos.length; i += 3) { lo = Math.min(lo, pos[i]); hi = Math.max(hi, pos[i]); }
    for (let i = from; i < pos.length; i += 3) { const k = 1 - shade + shade * (hi > lo ? (pos[i + 1] - lo) / (hi - lo) : 1); col.push(c.r * k, c.g * k, c.b * k); }
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); out.computeVertexNormals();
  return out;
}
const HAW = 0x6a4a2a, NETTLE = [0xc8b46a, 0x9cb04a, 0xb59a5e], WITHY = 0xc89a5a, TAR = 0x1c1a20;
const coil = (p, x, z, n, r = 0.42) => { for (let k = 0; k < n; k++) p(RING, NETTLE[k % 3], x + sin(k * 2.1) * 0.03, 0.06 + k * 0.085, z + cos(k * 2.1) * 0.03, r - (k % 2) * 0.05, r - (k % 2) * 0.05, 0.5, Math.PI / 2, 0, k); };
const THINGS = {
  // A frame of hawthorn with the cords hung on it, and the coil it's all going into: as big as Mercy is whole.
  plait: (p, F) => {
    for (const s of [-1, 1]) p(BOX, HAW, s * 0.6, 0.62, -0.25, 0.08, 1.3, 0.08, 0, 0, s * 0.06);
    p(BOX, HAW, 0, 1.24, -0.25, 1.42, 0.075, 0.09);
    for (let k = 0; k < 7; k++) p(BOX, NETTLE[k % 3], -0.42 + k * 0.14, 0.86, -0.2 + (k % 2) * 0.05, 0.05, 0.74, 0.05, 0.1, 0, (3 - k) * 0.11);
    p(BOX, 0xc8b46a, 0, 0.42, 0.02, 0.09, 0.4, 0.09, 0.7);
    coil(p, 0, 0.42, F.has('tool/rope') ? 1 : 1 + Math.min(4, F.home + 1));
    p(CYL, 0x7ab048, -1.75, 0.16, 0.15, 0.26, 0.32, 0.26); for (let k = 0; k < 6; k++) p(CONE, 0x4f8a34, -1.75 + sin(k) * 0.12, 0.42, 0.15 + cos(k) * 0.12, 0.05, 0.4, 0.05, cos(k) * 0.3, 0, sin(k) * -0.3); // cut nettles
  },
  // A coracle upside down on its ribs, half woven, and one that's done: tarred, with the Carr folk's roses on it.
  boat: (p, F, wet) => {
    const Y = 0.1;
    if (wet) for (let k = 0; k < 7; k++) if (k !== 4) p(BOX, k % 2 ? 0x8a6a44 : 0x9a7850, -2.45 + k * 0.82, 0.02, -0.25, 0.74, 0.1, 3.1, 0, noise(k) * 0.05, 0); // the boards. One's not there
    for (let k = -2; k <= 2; k++) { p(HOOP, WITHY, 0, Y, k * 0.27, 0.62 * cos(k * 0.5), 0.52 * cos(k * 0.42), 0.8); p(HOOP, 0xb08448, k * 0.24, Y, 0, 0.72 * cos(k * 0.45), 0.5 * cos(k * 0.42), 0.8, 0, Math.PI / 2, 0); }
    p(RING, WITHY, 0, Y, 0, 0.66, 0.76, 0.5, Math.PI / 2);
    p(DOME, 0xd8b070, 0, Y - 0.03, -0.02, 0.6, 0.46, 0.68, 0, 0, 0, 0.45);
    if (!F.is('folk/carr', 'woven') || F.has('tool/coracle')) { // the one that's done leans in the reeds
      p(DOME, TAR, 0.2, 0.42, -1.5, 0.72, 0.5, 0.78, -1.1, 0, 0, 0.5); p(RING, WITHY, 0.2, 0.42, -1.5, 0.72, 0.78, 0.5, 0.47);
      for (const [x, y] of [[-0.22, 0.62], [0.2, 0.86], [0.52, 0.5], [0.12, 0.42]]) { p(BALL, 0xe03a4a, 0.2 + x, y, -1.02 - (0.9 - y) * 0.25, 0.09, 0.09, 0.05, 0, 0, 0, 0.1); p(BALL, 0x48b050, 0.3 + x, y - 0.07, -1.02 - (0.9 - y) * 0.25, 0.06, 0.04, 0.04, 0, 0, 0, 0.1); }
    }
    p(CYL, HAW, 2.5, 0.62, -0.9, 0.06, 1.3, 0.06); p(BOX, HAW, 2.5, 1.24, -0.9, 0.34, 0.05, 0.07); // the kingfisher's post
    for (let k = 0; k < 5; k++) p(CYL, k % 2 ? 0xb8a84a : 0x8aa040, -2.1 + k * 0.07, 0.16, -0.9 + (k % 2) * 0.08, 0.035, 1.3, 0.035, Math.PI / 2, 0.25 * (k - 2), 0); // withies, cut
  },
  // The hares' post: a stake with a ribbon for each hedge that still gets one. And the shape a hare leaves in grass.
  post: (p) => {
    p(CYL, HAW, 0.55, 0.8, 0.5, 0.05, 1.6, 0.05, 0, 0, 0.05);
    [0xd83a3a, 0x2a7ac8, 0xf0c030, 0xf4f4ee].forEach((c, k) => { p(BOX, c, 0.74 + (k % 2) * 0.05, 1.42 - k * 0.17, 0.5, 0.34, 0.09, 0.03, 0, 0.2 * (k - 1), -0.25 - k * 0.06, 0.15); });
    for (const [x, z, s] of [[0.6, -2.3, 1], [-0.9, 0.35, 0.85]]) for (let k = 0; k < 9; k++) p(CONE, k % 2 ? 0x9aa84a : 0xc0b45a, x + sin(k * 0.7) * 0.78 * s, 0.12, z + cos(k * 0.7) * 0.6 * s, 0.09, 0.42, 0.09, cos(k * 0.7) * 0.75, 0, sin(k * 0.7) * -0.75);
    for (let k = 0; k < 4; k++) p(BOX, 0xb8b050, -0.35, 0.05 + k * 0.03, 0.9 + k * 0.05, 0.5, 0.03, 0.05, 0, k * 0.5, 0); // messages, braided
  },
  nuts: (p) => {
    for (let k = 0; k < 16; k++) { const r = 0.07 + (k % 5) * 0.055, a = k * 2.4; p(BALL, [0xa85c26, 0xc88a3c, 0x8a4a20][k % 3], -0.35 + cos(a) * r, 0.06 + (1 - r * 3) * 0.12 * (k % 3), 0.95 + sin(a) * r, 0.075, 0.07, 0.075, 0, 0, 0, 0.25); }
    p(CYL, 0xb08448, 0.2, 0.13, 1.0, 0.2, 0.26, 0.2); p(CYL, 0x7a5a30, 0.2, 0.255, 1.0, 0.16, 0.02, 0.16);
    p(CYL, 0x6a4a28, -1.35, 0.2, 0.5, 0.17, 0.4, 0.17); // a stub for the lantern
    for (let k = 0; k < 11; k++) p(BOX, k % 2 ? 0xb88040 : 0xd8a850, 0.15 + sin(k * 0.57) * 0.62, 0.05, -1.2 + cos(k * 0.57) * 0.52, 0.34, 0.07, 0.12, 0, k * 0.57, 0.12); // a nest of bark
  },
  pots: (p) => {
    p(BOX, 0x9a4a34, 1.9, 0.22, -0.35, 1.0, 0.44, 0.42); p(BOX, 0xb05a40, 1.9, 0.46, -0.35, 1.1, 0.06, 0.5); // a brick shelf of slipware: red, with cream trailed on it
    for (let k = 0; k < 4; k++) { const x = 1.52 + k * 0.26, h = 0.17 + (k % 3) * 0.05; p(CYL, k % 2 ? 0xe8d8b0 : 0xb83a22, x, 0.49 + h / 2, -0.35, 0.095, h, 0.095); p(CYL, k % 2 ? 0xb83a22 : 0xf0e4c0, x, 0.49 + h * 0.62, -0.35, 0.1, 0.035, 0.1, 0, 0, 0, 0); }
    p(BOX, 0x7a5a3a, -0.88, 0.16, 0.6, 0.62, 0.32, 0.5, 0, 0.7, 0); p(BALL, 0xd8b890, -0.88, 0.4, 0.6, 0.2, 0.13, 0.17); // a block, and the clay on it
    for (const [x, z] of [[0.35, 0.95], [0.62, 1.12]]) { p(CONE, 0xb83a22, x, 0.09, z, 0.16, 0.18, 0.16, Math.PI); p(CYL, 0xf0e4c0, x, 0.17, z, 0.155, 0.03, 0.155, 0, 0, 0, 0); }
  },
  anvil: (p, F) => { // Delve's block, and whichever piece he's at
    p(CYL, 0x6a4a28, 0.3, 0.24, 0.72, 0.27, 0.48, 0.27); p(BOX, 0x4a4c54, 0.3, 0.54, 0.72, 0.5, 0.14, 0.26); p(CONE, 0x4a4c54, 0.63, 0.55, 0.72, 0.09, 0.24, 0.09, 0, 0, -Math.PI / 2);
    if (F.home > 0 && !F.cast) p(BOX, 0xe0a83c, 0.28, 0.64, 0.72, 0.34, 0.07, 0.2, 0, 0.3, 0.05, 0.2);
    p(BOX, 0x7a5530, -0.75, 0.13, 0.55, 0.5, 0.26, 0.3); p(CYL, 0x8a6a3c, -0.75, 0.34, 0.55, 0.02, 0.5, 0.02, 0, 0, 1.4); // his box of tools
  },
  trap: (p) => { // a withy fish trap across his knees, and the mended ones
    for (let k = 0; k < 4; k++) p(RING, WITHY, -0.45 + k * 0.28, 0.42 + k * 0.012, 0.56, 0.2 - k * 0.03, 0.2 - k * 0.03, 0.55, 0, Math.PI / 2, 0);
    for (let k = 0; k < 6; k++) p(BOX, 0xb08448, -0.05, 0.42 + sin(k * 1.05) * 0.17, 0.56 + cos(k * 1.05) * 0.17, 1.0, 0.025, 0.025, 0, cos(k * 1.05) * 0.08, -sin(k * 1.05) * 0.08);
    for (let k = 0; k < 3; k++) p(RING, 0xa87c44, 0.95, 0.12 + k * 0.17, 0.05, 0.22 - k * 0.04, 0.22 - k * 0.04, 0.5, Math.PI / 2);
    p(CYL, 0x2f64b0, -0.85, 0.13, 0.35, 0.13, 0.26, 0.13); p(CYL, 0x14202c, -0.85, 0.27, 0.35, 0.1, 0.02, 0.1);
  },
  knitting: (p) => {
    p(CYL, 0x7a5a34, 0.75, 0.2, 0.1, 0.3, 0.4, 0.3); p(BALL, 0x9a5a7a, 0.72, 0.48, 0.1, 0.13); p(BALL, 0x4f7a3a, 0.9, 0.46, 0.02, 0.1);
    p(BOX, 0x9a5a7a, 0, 0.36, 0.42, 0.34, 0.3, 0.05, -0.7); p(CYL, 0xe8d8a8, 0, 0.52, 0.5, 0.012, 0.5, 0.012, 0, 0, 1.2); p(CYL, 0xe8d8a8, 0, 0.52, 0.5, 0.012, 0.5, 0.012, 0, 0, -1.2);
  },
};
THINGS.supper = (p) => { // a cloth, and what there is on it: whoever came brought something
  p(BOX, 0xf4ead0, 0, 0.03, 0, 3.6, 0.04, 3.6, 0, 0.3, 0, 0); p(BOX, 0xd83a3a, 0, 0.035, 0, 3.72, 0.03, 0.22, 0, 0.3, 0, 0); p(BOX, 0xd83a3a, 0, 0.034, 0, 0.22, 0.03, 3.72, 0, 0.3, 0, 0);
  for (let k = 0; k < 9; k++) { const a = k * 0.7, x = sin(a) * 1.35, z = cos(a) * 1.35; p(CYL, k % 3 ? 0xb83a22 : 0xe8d8b0, x, 0.13, z, 0.17, 0.14, 0.17); p(CYL, [0xe89030, 0xc83a4a, 0x9ab040][k % 3], x, 0.205, z, 0.14, 0.02, 0.14, 0, 0, 0, 0); }
  p(CYL, 0xc88a3c, 0.1, 0.17, 0.1, 0.5, 0.2, 0.5); p(DOME, 0xe0a850, 0.1, 0.26, 0.1, 0.47, 0.16, 0.47); // the pasty
  p(CYL, 0x3a3c44, -0.75, 0.28, -0.3, 0.3, 0.46, 0.3); p(CYL, 0xf0c060, -0.75, 0.515, -0.3, 0.26, 0.02, 0.26, 0, 0, 0, 0); // one of Tamsin's pots
  for (let k = 0; k < 7; k++) p(BALL, [0xd83a2a, 0xe0b030, 0x8ab040][k % 3], 0.75 + sin(k * 2.3) * 0.2, 0.13 + (k === 6 ? 0.14 : 0), -0.65 + cos(k * 2.3) * 0.2, 0.11);
  p(BOX, 0xd8a060, 0.35, 0.13, -1.0, 0.5, 0.2, 0.24, 0, 0.5); p(BOX, 0xd8a060, -0.5, 0.13, 0.85, 0.44, 0.2, 0.24, 0, -0.7);
};
const noise = (k) => sin(k * 91.7) * 0.5;
const GROUPS = [ // [what, the spot it's at, when it's there, and the world's words it's drawn from: a change redraws it]
  { id: 'hedge', draw: THINGS.plait, spot: () => 'folk/hedge', place: 'place/hedge', when: (F) => !F.rung, by: (F) => `${F.home}${F.has('tool/rope')}` },
  { id: 'lawn', draw: THINGS.plait, spot: () => 'folk/hedge/lawn', place: LIBRARY, when: (F) => lawn(F), by: (F) => `${F.home}` },
  { id: 'carr', draw: THINGS.boat, spot: () => 'folk/carr', place: 'place/carr', when: always, by: (F) => `${F.is('folk/carr', 'woven')}` },
  { id: 'hares', draw: THINGS.post, spot: () => 'folk/hares', place: 'place/fields', when: always, by: () => '' },
  { id: 'sleepers', draw: THINGS.nuts, spot: () => 'folk/sleepers', place: 'place/coppice', when: always, by: () => '' },
  { id: 'delvers', draw: THINGS.pots, spot: () => 'folk/delvers', place: 'place/delvings', when: always, by: () => '' },
  { id: 'delve', draw: THINGS.anvil, spot: () => 'npc/delve', place: LIBRARY, when: always, by: (F) => `${F.home > 0}${F.cast}` },
  { id: 'wick', draw: THINGS.trap, spot: () => 'npc/wick', place: LIBRARY, when: (F) => !F.supper, by: () => '' },
  { id: 'supper', draw: THINGS.supper, spot: () => 'people/supper', place: LIBRARY, when: (F) => F.supper, by: () => '' },
  { id: 'thrift', draw: THINGS.knitting, spot: () => 'npc/thrift', place: 'place/lammas', when: (F) => !F.rung, by: () => '' },
];
// The hedge folk bring their cord up to the Library once the ground has started to burn, and take it home as a rope.
const lawn = (F) => F.fire !== 'haze' && !F.rung && F.is('folk/hedge', 'plaiting');

export default function make(X) {
  const { G, P, lib, body, bus, ui, scene, camera } = X;
  const short = (id) => id.split('/')[1], known = (thing, who = 'page') => !!G.one(`know/${who}/${thing}`, 'holder');
  const layer = new THREE.Group(); layer.name = 'people'; scene.add(layer);

  // ---------------------------------------------------------------- coming home
  // How often she's been home: in from the fields, or off her feet, or a week gone by at the fire here. What's told her here is told by this.
  const comings = () => body.flag('people/comings') || 0, HOUSE = list('place/library place/stacks place/tower'); let outAt = HOUSE.has(G.at()) ? null : -99, cameAt = -99;
  // (And how often she's come in at the gate or off her feet, which a week at the fire isn't: Rue's tale goes by that.)
  const ins = () => body.flag('people/ins') || 0, came = (rested) => { if (clock - cameAt < 20) return; cameAt = clock; body.flag('people/comings', comings() + 1); if (!rested) body.flag('people/ins', ins() + 1); };
  bus.on('place', ({ to }) => { if (!HOUSE.has(to)) outAt ??= clock; else if (to === LIBRARY && outAt !== null) { if (clock - outAt > 25) came(); outAt = null; } });
  bus.on('wake', ({ place }) => { if (place === LIBRARY) came(); }); bus.on('rest', ({ place }) => { if (place === LIBRARY) came(true); });

  // ---------------------------------------------------------------- the world, as a talk needs it
  let F = null, Fv = -1, ate = -1e9; bus.on('eat', () => { ate = X.time; });
  /** Everything the lines ask about, read from the facts once per change of the world. */
  function facts() {
    if (F && Fv === G.version) return F;
    Fv = G.version;
    const f = { down: new Set(), burnt: [], guests: 0, crews: new Set(), recipes: 0, falls: 0, fell: null, read: 0, mine: [], season: (G.one('sky/greenstone', 'season') || '').split('/')[1] || 'autumn', fire: G.one('fire/burning', 'state') || 'haze' };
    let fall = null; const lack = (e) => (G.one(e, 'lacked') || '').split('/')[1] || '', lacks = [];
    for (const [k, alts] of G.w.facts) {
      const [s, p] = k.split('\u0000'), v = alts[0]?.node;
      if (p === 'beaten' && v === YES && s.startsWith('captain/')) f.down.add(short(s));
      else if (p === 'burnt' && v === YES) f.burnt.push(s);
      else if (p === 'leans' && v === 'pole/common' && G.at(s) === LIBRARY && G.one(s, 'leftCrew') && !s.startsWith('captain/')) { f.guests++; f.crews.add(G.one(s, 'leftCrew')); }
      else if (p === 'holder' && v === PAGE && s.startsWith('know/page/recipe/') && !G.one(s.slice(10), 'heldBy')?.startsWith('book/')) f.recipes++; // (somebeast gave it her: not out of a book)
      else if (p === 'holder' && v === PAGE && s.startsWith('know/page/member/')) f.read++; // one of his crews' she has watched
      else if (p === 'by' && v === PAGE && G.one(s, 'kind') === 'event/fall') { f.falls++; fall = s; lacks.push(lack(s)); } // the newest is last
      else if (p === 'heldBy' && s.startsWith('piece/') && alts.some((x) => x.node === PAGE)) f.mine.push(s);
    }
    // Her last fall, till she's won a fight since: how often the same thing has had her (advice is for the second time), and
    // whether it's what she has just woken from, here ("Back again" is for that, and not for walking in with the fox beaten).
    if (fall && f.falls > (body.flag('people/won') || 0)) f.fell = { event: fall, lacked: lack(fall), at: G.one(fall, 'at'), place: X.placeName(G.one(fall, 'at')), times: lacks.filter((l) => l === lack(fall)).length, family: ((h) => h?.[0] === fall && h[1] === 'family')(body.flag('hearths/how')), woke: body.flag('people/woke') === fall };
    const bell = G.one(BELL, 'state') || 'n0';
    f.home = /^n\d$/.test(bell) ? +bell[1] : 8; f.rung = bell === 'rung'; f.cast = bell === 'cast' || f.rung;
    // the pieces in the order the story goes, so Delve takes them so
    const order = ['gnaw', 'buzzard', 'ratking', 'hollowhorn', 'ninefold', 'stillwater', 'brackwater', 'oldsmoke'];
    f.mine.sort((a, b) => order.indexOf(short(a)) - order.indexOf(short(b)));
    // the last place to burn, till Rue has told her of it: she tells the newest, and the ones before it are old news
    // (a way burns too, when a crew shuts it with fire, but it has no name to tell her)
    const lost = f.burnt.filter((p) => p.startsWith('place/') && p !== 'place/burning' && p !== 'place/ashbridge'); f.told = body.flag('said/rue/fires') || 0; f.fires = lost.length;
    f.lost = lost.length > (body.flag('said/rue/burnt') || 0) ? lost[lost.length - 1] : null;
    const went = body.flag('people/fires') || [0, 0]; if (went[0] !== lost.length) body.flag('people/fires', [lost.length, comings()]);
    const set = body.flag('people/pieces') || [0, -1]; if (set[0] !== f.home) body.flag('people/pieces', [f.home, ins()]);
    if (f.rung && body.flag('people/rang') === undefined) body.flag('people/rang', body.s.weeks || 0); f.hers = f.home < 8 ? f.home + f.mine.length : 8; f.unarmed = !f.rung && G.holds('tool/blade', 'npc/wend'); f.brushed = !!X.sys.gentle?.clean && !!body.flag('people/brushed'); f.said = said; f.knows = (thing) => known(thing); f.heard = (who, key) => !!turns(who)[key];
    f.lostName = f.lost ? X.placeName(f.lost) : ''; f.crew = f.crews.size === 1 ? G.one([...f.crews][0], 'name') : 'his lot';
    f.book = G.holds('book/ledger') ? 'shelf' : G.at('book/ledger') === LIBRARY ? 'ring' : 'left'; // what the fox's ledger wants doing with, before she's rung
    f.has = (id) => G.holds(id); f.is = (id, state) => G.one(id, 'state') === state;
    f.met = (folk) => f.is(`folk/${folk}`, 'met'); f.follows = (c) => G.one(`captain/${c}`, 'follows') === PAGE;
    Object.defineProperties(f, { // these move without the world changing
      supper: { get: () => supper(f) }, feast: { get: () => f.rung && !cleared() },
      cut: { get: () => ['way/fields/mistwood', 'way/lammas/mistwood', 'way/hedge/underhedge'].some((w) => G.one(w, 'state') === 'open') }, // some of the brambles
      left: { get: () => X.sys.finds?.left || [] }, // hers, and still lying where it was won (finds.js)
      spoken: { get: () => Object.keys(body.s.flags).some((k) => /^murmur\/member\/.*\/table$/.test(k)) }, // a guest has been heard to say something
      fed: { get: () => !!body.s.meal || X.time - ate < 600 }, // she has a dinner in her, or has only just slept one off
      acorns: { get: () => body.s.acorns }, price: { get: () => X.sys.hearths?.price?.() ?? 30 },
      week: { get: () => X.sys.hearths?.week?.n || 1 },
      lately: { get: () => comings() - (body.flag('people/fires') || [0, 0])[1] < 2 }, // the last fire was since she was last in
      counted: { get: () => (body.flag('people/pieces') || [0, -1])[1] === ins() }, // Delve has just said how many that is
      sat: { get: () => Object.keys(body.s.flags).some((k) => k.startsWith('hearths/met/') && k !== `hearths/met/${LIBRARY}`) }, // she's rested at a fire away from home
      seen: { get: () => f.down.size > 0 || f.read > 0 || known('detail/stumps') || known('detail/tallytoken') || !!body.flag('finds/read/boundary') },
    });
    return (F = f);
  }

  // ---------------------------------------------------------------- firings, each checked by the world and never assumed
  const fire = (machine, transition, params) => (G.w.machines.has(machine) ? G.fire({ machine, transition, params }).fired : false);
  const may = (machine, transition, params) => G.w.machines.has(machine) && G.may({ machine, transition, params }).fired;
  const tell = (from, to, thing) => () => fire('custom/telling', 'tell', { teller: from, listener: to, place: G.at(), thing, told: `know/${short(from)}/${thing}`, heard: `know/${short(to)}/${thing}` });
  const give = (from, thing) => () => { if (fire('custom/giving', 'give', { from, to: PAGE, place: G.at(), thing }) && !X.sys.finds) ui.notice(Cap(X.thing(thing))); }; // finds.js lifts a tool over her head
  const teach = (from, recipe) => () => {
    if (!fire('custom/giving', 'teach', { from, to: PAGE, place: G.at(), recipe, known: `know/page/${recipe}` })) return;
    ui.notice(Cap(G.one(recipe, 'name') || short(recipe))); bus.emit('find', { id: recipe, kind: 'recipe' }); // its name; what it's for is in the satchel
  };
  const knows = (recipe) => known(recipe) || !G.one(recipe, 'a');
  // A fall is something she knows about once it has happened to her, and so something she can tell.
  bus.on('fired', ({ f }) => { if (f.machine === 'custom/falling' && f.params.who === PAGE) fire('custom/seeing', 'see', { who: PAGE, place: f.params.place, thing: f.params.event, seen: `know/page/${f.params.event}` }); });

  // ---------------------------------------------------------------- lines
  const said = (who, key) => body.flag(`said/${who}/${key}`), mark = (who, key) => body.flag(`said/${who}/${key}`, 1);
  const read = (t) => { const [id, cut] = t.split('@'), [a, b] = (cut || '').split('-'); return (t[0] !== '=' ? t : (G.one(id.slice(1), 'said') || '').split(/(?<=[.!?]) /).slice(+a || 0, +b || undefined).join(' ')).replace(/'/g, '’'); };
  const fill = (t, vars) => t.replace(/\{(\w+)\}/g, (_, k) => vars?.[k] ?? '');
  /** A key's lines as { t, by } (by: which of the group says it), and anything to do as they're read. */
  function L(b, key, vars, o) {
    const [, ...lines] = WORDS[b.talk][key];
    return lines.map((t) => { const m = /^([ab]|\d)\|/.exec(t); return { t: Cap(fill(read(m ? t.slice(2) : t), vars)), by: m ? voice(b, m[1]) : b, ...o }; });
  }
  /** Who says it: a is the one she spoke to, b another of them who's up, a number is that one of the group. */
  function voice(b, who) {
    if (who === 'a' || !b.folk) return b;
    const near = cast.filter((o) => o !== b && o.folk === b.folk && o.talk && o.here && o.at && Math.hypot(o.at.pos.x - b.at.pos.x, o.at.pos.z - b.at.pos.z) < 9);
    if (who === 'b') return near.find((o) => o.kind !== 'wren') || near[0] || b; // the wren only if there's nobeast else
    return near.find((o) => o.id === `${b.folk}/${who}`) || b;
  }
  // Everything somebeast says is counted, asked for or overheard: { n, last, key: when, and the homecoming they last had something in:
  // new (a piece of news), old (one of the things they always say, to her face), over (one of those, overheard) }.
  const turns = (who) => body.flag(`turns/${who}`) || { n: 0 };
  const line_ = (key) => (key === 'left' ? `left/${facts().left[0]?.id}` : key); // another thing left lying is another thing to say
  const took = (who, key, as) => { const t = turns(who), k = line_(key); body.flag(`turns/${who}`, { ...t, n: t.n + 1, [k]: t.n + 1, last: key, ...(as && G.at() === LIBRARY && { [as]: comings() }) }); };
  /** Two lines with a sentence in common are the one line: Rue's of the way, and a friend's by a fire; Wick's of the rushes, and the Carr folk's. */
  let twins = null;
  function twinsOf(who, key) {
    if (!twins) {
      twins = new Map(); const by = new Map();
      for (const w of [...Object.keys(TALK), 'way']) for (const [k, [, ...lines]] of Object.entries(WORDS[w])) for (const t of lines) for (const s of read(t.replace(/^\w\|/, '')).split(/(?<=[.!?]) /)) if (!s.includes('{') && s.split(' ').length > 3) by.set(s, (by.get(s) || new Set()).add(`${w}/${k}`));
      for (const same of by.values()) if (same.size > 1) for (const k of same) twins.set(k, new Set([...(twins.get(k) || []), ...same]));
    }
    return twins.get(`${who}/${key}`) || [];
  }
  /** She's had it: from them, or from anybeast. */
  const spent = (who, key) => !!turns(who)[line_(key)] || [...twinsOf(who, key)].some((k) => { const i = k.indexOf('/'); return !!turns(k.slice(0, i))[k.slice(i + 1)]; });
  /** They've had their one new thing for her, or their one old one, since she came in. Only here: out in the fields she's a visitor, and they talk. */
  const enough = (b, as) => G.at() === LIBRARY && turns(b.talk)[as] === comings();
  const rowKey = (row, f) => (row[0].startsWith('fell') ? `fell ${f.fell.event}` : row[0].startsWith('burnt') && row[2] ? `burnt ${f.fires}` : row[0]);
  const had = (b, row, f) => !!said(b.talk, rowKey(row, f)) || (!!TELLS[row[0]] && known(TELLS[row[0]]));
  const answers = (b, key) => ASKED.has(`${b.talk}/${key}`), loose = (b, key) => met(b) || LOOSE.has(`${b.talk}/${key}`);
  const anothers = (b, key) => { const m = /^(\d)\|/.exec(WORDS[b.talk][key]?.[1] || ''); return !!m && voice(b, m[1]) !== b; }; // one of the others' to say: whoever she asks is who answers
  /** The first thing somebeast has for her that she hasn't had, or null. over: to be overheard, so nothing that's an answer, nor what Rue
   *  has to tell her; and here at home, one between the lot of them each time she's in. She'd ask again after a fox, if she'd seen his mark. */
  const toldIt = () => body.flag('people/tale') === ins(); // she's had a piece of Rue's tale since she came in
  function news(b, over) {
    const f = facts(), full = enough(b, 'new') || (over && G.at() === LIBRARY && body.flag('people/news') === comings()); if (f.rung || bellOnly(b) || (full && (over || b.talk !== 'rue'))) return null;
    return TALK[b.talk].news.find((r) => (!full || r[0] === 'grubbing') && !(b.talk === 'rue' && r[0] !== 'grubbing' && TALE.has(r[0]) && toldIt()) && r[1](f, b) && !had(b, r, f) && !spent(b.talk, r[0]) && !(over ? answers(b, r[0]) || !loose(b, r[0]) || (b.talk === 'rue' && TALE.has(r[0])) : anothers(b, r[0]))) || null;
  }
  /** She has come home with the fox beaten, and there's the bell. Whoever isn't Delve looks up at her, and has nothing to say about chairs. */
  const bellOnly = (b) => bellNext(facts()) && G.at() === LIBRARY && b.talk !== 'delve';
  /** The next of the things they always say that she hasn't had. */
  function idle(b, over) {
    const f = facts(); if (enough(b, 'old') || (over && enough(b, 'over')) || bellOnly(b)) return null;
    return TALK[b.talk].idle.find((r) => r[1](f, b) && !spent(b.talk, r[0]) && (!f.rung || AFTER.has(r[0]) || AFTER.has(`${b.talk}/${r[0]}`)) && !(over ? answers(b, r[0]) || !loose(b, r[0]) : anothers(b, r[0]))) || null;
  }
  const words = (b, row) => { const f = facts(); return L(b, row[0], row[2]?.(f) || { n: COUNT[b.talk === 'rue' ? f.hers : f.home] }); };
  /** It's been said: whose turn it is, that she's had it, and whatever the world should know of it. */
  function noted(b, row, isNews, as = 'old') {
    const f = facts(), key = row[0];
    if (TELLS[key]) tell(b.id, PAGE, TELLS[key])();
    if (isNews) { mark(b.talk, rowKey(row, f)); if (G.at() === LIBRARY) body.flag('people/news', comings()); if (b.talk === 'rue' && TALE.has(key)) body.flag('people/tale', ins()); }
    took(b.talk, key, isNews ? 'new' : as); sent(b, key);
    if (SQUIRRELS.has(`${b.talk}/${key}`)) fire('custom/seeing', 'see', { who: PAGE, place: G.at(), thing: 'detail/squirrelcache', seen: 'know/page/detail/squirrelcache' });
    if (row[2] && key.startsWith('burnt')) { body.flag('said/rue/burnt', f.fires); body.flag('said/rue/fires', f.told + 1); F = null; if (!post) body.flag('people/run', lit().length); } // and nobeast need run with it now
    // what somebeast says about a fall, they've been told: her own knowing of it, passed on (custom/telling)
    if (key.startsWith('fell')) heardOf(b, f.fell);
    if (/^(mercybroken|died)$/.test(key) && f.fell && !/^(parry|crowd)/.test(f.fell.lacked) && !said(b.talk, `fell ${f.fell.event}`)) { heardOf(b, f.fell); mark(b.talk, `fell ${f.fell.event}`); } // and that was her word about it
  }
  function heardOf(b, fell) { tell(PAGE, b.id, fell.event)(); if (fell.lacked === 'parry') fire(b.id, 'advise', { heard: `know/${short(b.id)}/${fell.event}`, fall: fell.event, place: G.at(), page: PAGE }); }
  function chat(b) { const n = news(b), row = n || idle(b); return row ? [...words(b, row), () => noted(b, row, !!n)] : []; }
  const first = (b, key = 'first') => (said(b.talk, 'first') ? [] : [...L(b, key), () => greeted(b)]);
  const greeted = (b) => { mark(b.talk, 'first'); took(b.talk, 'first', b.talk === 'rue' ? undefined : 'new'); }; // (and hello's enough to be going on with)

  // ---------------------------------------------------------------- what comes first: gifts, meetings, the bell
  /** Is a place's name one she could know: has she been there, or is any of it on her map (ui.js keeps both)? */
  function named(place) {
    if ((body.flag('been') || {})[place]) return true; const cells = String(body.flag('map') || ''), marks = X.world.places[place]?.glyphs || '';
    return X.world.rows.some((row, r) => [...row].some((g, c) => marks.includes(g) && (cells[r * 16 + c] || '0') !== '0'));
  }
  /** What Rue would point her at, in the order the story goes, and what draws her on out there (moments.js). Asked again, she has another.
   *  Nowhere's named that she couldn't know: the lantern waits till she has the Rookery's name, and what's past the Carr for the Carr's,
   *  and till then she's sent to where the names are (chalk: standing on the hare fills in her map round it). */
  function next(again) {
    const f = facts(), d = f.down, north = () => (named('place/rookery') ? 'lantern' : 'chalk'), wet = (to) => (named('place/carr') ? to : 'carr');
    if (f.left.length && (!f.cast || d.has('tally'))) return 'left'; // nothing else is any use to her till she's been back for it
    if (d.has('brackwater') && !d.has('tally') && !known('sign/springhead')) return f.has('tool/lantern') ? 'springhead' : north(); // the red sky and the Granary's doors wait on it
    if (f.cast) return d.has('tally') ? (G.holds('book/ledger') ? 'ledger' : 'ring') : 'granary';
    if (f.home === 8) return 'casting';
    if (!d.has('gnaw')) return !f.has('tool/lantern') && north() === 'lantern' && (said('rue', 'hint') === 'lantern') !== (!!again && !!said('rue', 'hint')) ? 'lantern' : 'gnaw'; // either will do first
    if (!f.has('tool/lantern')) return north();
    if (!known('path/mistwood')) return 'book';
    if (!f.has('tool/pole')) return 'pole';
    if (!d.has('buzzard')) return 'buzzard';
    if (!d.has('ratking')) return wet('ratking');
    if (!f.has('tool/coracle')) return wet('coracle');
    if (!f.has('tool/rope')) return f.home >= 3 ? 'rope' : 'held'; // three of her are won by now, and the rope waits till they're home
    if (!f.has('tool/call')) return 'tower';
    return ['hollowhorn', 'ninefold', 'stillwater', 'brackwater', 'oldsmoke'].find((c) => !d.has(c)) || (f.mine.length ? 'held' : 'eat');
  }
  // What each of those is about, and whether there's still any use in having been told it.
  const LEADS = {
    wend: ['npc/wend', (f) => f.unarmed], left: [null, (f, it) => f.left.some((l) => l.id === it)], chalk: ['detail/chalkfigure', (f) => !f.has('tool/lantern') && !named('place/rookery')], lantern: ['tool/lantern', (f) => !f.has('tool/lantern')],
    book: ['path/mistwood', () => !known('path/mistwood')], pole: ['tool/pole', (f) => !f.has('tool/pole')], carr: ['place/carr', () => !named('place/carr')], coracle: ['tool/coracle', (f) => !f.has('tool/coracle')], rope: ['tool/rope', (f) => !f.has('tool/rope')], tower: ['tool/call', (f) => !f.has('tool/call')],
    waking: ['folk/sleepers', (f) => f.week < 4], rushes: ['folk/carr', (f) => rushing(f) && body.flag('feast/strewn') !== Math.floor((body.s.weeks || 0) / 52) + 1], sloes: ['folk/hedge', always], snow: ['folk/sleepers', always], jack: ['folk/hedge', always], longrun: ['folk/hares', always], firstfire: ['folk/delvers', always], // the year's, below
    held: ['npc/delve', (f) => f.mine.length > 0], casting: ['mercy/bell', (f) => f.home === 8 && !f.cast], springhead: ['sign/springhead', () => !known('sign/springhead')], granary: ['captain/tally', (f) => !f.down.has('tally')], ledger: ['book/ledger', () => G.holds('book/ledger')], ring: ['mercy/bell', () => true],
  };
  const about = (to) => LEADS[to]?.[0] || `captain/${to}`, stands = (to, it, f) => (LEADS[to] ? LEADS[to][1](f, it) : !f.down.has(to));
  /** Somebeast has told her where to go: kept, in the words they used, with whose they were. If it's to one of the captains, he's on her map. */
  function told(to, who, name, text) {
    const it = to === 'left' ? facts().left[0]?.id : about(to); if (!it) return;
    body.flag('said/leads', [...(body.flag('said/leads') || []).filter((l) => l[0] !== to), [to, who, name, text, it, comings()]].slice(-6)); if (it.startsWith('captain/')) body.flag(`met/${it}`, 1);
  }
  /** When Mercy has rung there's nowhere she's wanted, and a year with something in it. What each season has, in the words of whoever
   *  has told her of it, before the bell or after: [who, their line, what it's a lead to]. Or as the calendar has it, if that's
   *  what she's read: PAGES are what its pages (finds.js) are about, up to the last week of the season each is on. */
  const YEAR = { spring: [['wend', 'knack', 'waking']], summer: [['carr', 'sang', 'rushes'], ['wick', 'sang', 'rushes']], autumn: [['hedge', 'autumn', 'sloes']], winter: [['rue', 'winter', 'snow']] };
  const PAGES = { winter: [[13, 'firstfire']], spring: [[3, 'waking']], summer: [[3, 'jack'], [7, 'rushes'], [13, 'longrun']] }, page = (f) => PAGES[f.season]?.find(([last]) => f.week <= last)?.[1];
  bus.on('find', ({ id }) => { if (id === 'book/calendar') body.flag('people/page', [page(facts()) || '', body.s.weeks || 0]); });
  function inSeason(f) {
    if (f.feast) return null; const y = (YEAR[f.season] || []).find(([who, key, to]) => stands(to, about(to), f) && f.heard(who, key));
    if (!y) { const [to, at] = body.flag('people/page') || [], w = to && to === page(f) && (body.s.weeks || 0) - at < 13 && stands(to, about(to), f) && X.sys.finds?.WORDS?.calendar?.[`season/${f.season}`]?.find(([last]) => f.week <= last); return w ? { text: read(w[1]), who: 'book/calendar', name: Cap(G.one('book/calendar', 'name') || ''), about: about(to), to } : null; }
    const b = cast.find((o) => o.talk === y[0]);
    return { text: all_(L(b, y[1]).slice(0, 1)), who: b.id, name: nameOf(b), about: about(y[2]), to: y[2] };
  }
  /** The last two things somebeast told her to go and see that are still there to be seen, the newest first: { text, who, name, about, to, at }.
   *  (`who` is the world's id for them, `name` what they're called, `at` the homecoming she was told in.) The satchel and the map have them
   *  (ui.js). Till she has the blade it's Wend before anybeast: Tamsin spoke of the mill, and she'd have gone there with nothing in her paws. */
  function leads() {
    const f = facts(); if (f.rung) return [inSeason(f)].filter(Boolean);
    const kept = body.flag('said/leads'), out = (kept || []).filter(([to, , , , it]) => stands(to, it, f)).map(([to, who, name, text, it, at]) => ({ text, who, name, about: it, to, at })).reverse();
    if (f.unarmed) out.sort((p, q) => (q.to === 'wend') - (p.to === 'wend'));
    const to = said('rue', 'hint'); if (!kept && HINTS.has(to) && to !== 'left' && stands(to, about(to), f)) out.push({ text: L(cast[0], to).map((l) => l.t).join(' '), who: cast[0].id, name: nameOf(cast[0]), about: about(to), to }); // a save from before these were kept
    if (f.unarmed && out[0]?.to !== 'wend') return []; // (and if nobeast has spoken of him, the rest keeps till she's been)
    return out.filter((l, i) => out.findIndex((q) => q.about === l.about) === i).slice(0, 2);
  }
  const lead = () => leads()[0] || null;
  /** She has gone down before somebeast who has a fire near him that she's never found: that wants showing before anything
   *  else does (moments.js leads her there, and hearths.js puts a little smoke over it). The first of them a way off past
   *  the mill, the second down the well he counts by, and up again under the great pollard; and the Carr's cold one, on the
   *  way to the pollard, that she went by. */
  function unfound() {
    const f = facts(), at = f.fell?.at; if (!at || f.rung) return null;
    if (at === 'place/mill') return G.one('place/lammas', 'kindled') === YES ? null : 'lammas';
    if (at === 'place/carr' || at === 'place/pollard') return G.one('place/carr', 'kindled') === YES ? null : 'carr';
    return at === 'place/granary' && !body.flag('hearths/met/place/springhead') ? 'springhead' : null;
  }
  const HINTS = list('left gnaw chalk lantern book pole buzzard carr ratking coracle rope tower hollowhorn ninefold stillwater brackwater springhead oldsmoke casting granary ledger ring');
  /** What Rue says of the way there, and what's lying where, if that's what it is. */
  const lying = () => { const [l] = facts().left; return l && { it: Cap(l.name), place: X.placeName(l.place) }; }, wayTo = (b, to) => L(b, to, lying()), all_ = (ls) => ls.map((l) => l.t).join(' ');
  const hinted = (to) => { body.flag('said/rue/hint', to); body.flag('said/rue/hintat', facts().hers); if (to === 'gnaw') mark('page', 'mill'); };
  const pointed = (to) => { told(to, cast[0].id, nameOf(cast[0]), all_(wayTo(cast[0], to))); took('rue', to); hinted(to); };
  const wended = () => { mark('rue', 'wend'); took('rue', 'wend'); told('wend', cast[0].id, nameOf(cast[0]), all_(L(cast[0], 'wend'))); };
  /** Lines of theirs that send her somewhere as well: what each is a lead to. */
  const SENDS = { 'rue/held': 'held', 'tamsin/mill': 'gnaw', 'delve/cord': 'rope', 'delve/ring': 'ring', 'delve/shelf': 'ledger', 'delve/left': 'left', 'wick/carr': 'ratking', 'wick/weaving': 'coracle', 'carr/knot': 'ratking', 'hares/figure': 'chalk', 'sleepers/hazel': 'pole' };
  const sends = (b, to, text) => { if (to === 'left' ? facts().left.length : to && stands(to, about(to), facts())) told(to, b.id, nameOf(b), text); };
  const sent = (b, key) => sends(b, SENDS[`${b.talk}/${key}`], all_(L(b, key).slice(0, 1)));
  /** News and the way take turns: when the last thing Rue said was news, the way goes before the rest of it, if she hasn't pointed
   *  there yet, or there's another piece in since she did. */
  const wayFirst = () => { const to = next(); return TALK.rue.news.some((r) => r[0] === turns('rue').last) && HINTS.has(to) && (said('rue', 'hint') !== to || said('rue', 'hintat') !== facts().hers); };
  /** Somebeast has told her who Mercy is, or she's picked up a piece with the name on it, so "her" is somebody. */
  const knowsHer = () => facts().hers > 0 || known('fact/mercysupper') || known('fact/mercybroken');
  const NOW = {
    rue(b) {
      const f = facts(), say = (k, v, o) => L(b, k, v, o);
      if (f.rung) return null;
      const hello = known('fact/mercybroken') || f.down.size ? [] : first(b);
      if (f.unarmed && !said('rue', 'wend')) return [...hello, ...say('wend'), wended];
      if (hello.length) return hello;
      if (f.unarmed || (bellNext(f) && f.book === 'shelf')) return null; // (it's under her arm. Rue looks up from her own, and that's all)
      const one = f.home === 0 && !said('rue', 'held');
      if (f.mine.length && said('rue', 'held') !== f.hers && !spent('rue', one ? 'held' : tune(f.hers))) { // where to take the first of them, and how many that is, as Delve's humming comes on
        return [...(one ? [...(said('rue', 'delve') || spent('rue', 'delve') ? [] : say('delve')), ...say('held')] : say(tune(f.hers), { n: COUNT[f.hers] })), () => { mark('rue', 'delve'); body.flag('said/rue/held', f.hers); took('rue', one ? 'held' : tune(f.hers)); if (one) told('held', b.id, nameOf(b), WORDS.rue.delve[1]); }]; // (the one that says who "him" is)
      }
      // Where to next is for when she asks: never stacked on news, but turn about with it, and with the house and the fire.
      const way = wayFirst() || bellNext(f); if (!bellNext(f) && (HINTS.has(turns('rue').last) || (news(b) && !way))) return null;
      const to = next(!way), l = lead(); return HINTS.has(to) && !spent('rue', to) && !(l?.to === to && l.at === comings()) ? [...wayTo(b, to), () => pointed(to)] : null; // (whoever told her, she's been told, since she came in)
    },
    tamsin(b) {
      const f = facts();
      if (f.rung) return null;
      if (!met(b)) return first(b);
      if (wanted()) return [...L(b, 'mill'), () => { took('tamsin', 'mill'); mark('page', 'mill'); sent(b, 'mill'); }];
      return null;
    },
    wend(b) {
      const f = facts(), say = (k, v, o) => L(b, k, v, o);
      const lid = G.holds('tool/lid', b.id);
      if (f.unarmed || lid) return [...(f.unarmed ? [...first(b), ...say('blade', null, { act: 'offer', show: 'blade' }), give(b.id, 'tool/blade')] : []), ...say('lid', null, { act: 'offer' }), give(b.id, 'tool/lid'),
        () => { greeted(b); if (!X.sys.finds) ui.notice(WORDS.blade[1]); parting(b, 'parry'); }]; // over his shoulder, as she goes off with it: before there's anything to hold it up to
      if (f.rung) return null;
      const e = f.fell?.event;
      if (e && f.fell.lacked === 'parry' && f.fell.times > 1 && !f.heard('wend', 'heard')) return [...say('heard', { place: f.fell.place }), () => { heardOf(b, f.fell); mark('wend', e); took('wend', 'parry'); took('wend', 'heard'); }, ...(spent('wend', 'parry') ? [] : say('parry'))];
      return null;
    },
    delve(b) {
      const f = facts(), say = (k, v, o) => L(b, k, v, o);
      if (f.rung) return null;
      if (f.cast) { const k = f.down.has('tally') ? f.book : 'hill'; return said('delve', k) || spent('delve', k) ? null : [...say(k), () => { mark('delve', k); took('delve', k); sent(b, k); }]; }
      if (f.home === 8) return [() => { casting = true; }];
      if (!f.mine.length) return f.home || f.heard('delve', 'bring') ? null : [...(f.heard('delve', 'frame') ? [] : say('frame')), ...say('bring'), () => { took('delve', 'frame'); took('delve', 'bring', 'old'); }]; // what's wanted, and it's to her face: there's a frame, and no bell in it
      const give = f.mine.slice(0, 8 - f.home), n = f.home + give.length, out = f.home === 0 && give.length === 1 ? say('hm') : [], pages = [[], []];
      // a page to each piece; if she's brought an armful, two pages for the lot
      give.forEach((piece, i) => pages[give.length > 2 && i < give.length - 1 ? 0 : Math.min(i, 1)].push([piece, f.home + 1 + i]));
      for (const page of pages) if (page.length) out.push(() => { for (const [piece, at] of page) if (fire(BELL, `receive${at}`, { who: PAGE, piece })) bus.emit('mercy', { n: at }); }, { ...say(short(page[0][0]))[0], t: page.map(([piece]) => say(short(piece))[0].t).join(' '), act: 'offer' });
      out.push(() => { mark('delve', 'first'); took('delve', 'rest'); for (const [c, k] of [['hollowhorn', 'letters'], ['oldsmoke', 'scratches']]) if (give.includes(`piece/${c}`)) { parting(b, k, () => facts().cast); break; } if (n < 8) nudge(b); });
      return n === 8 ? [...out, () => { casting = true; }] : X.sys.story?.sounds ? out : [...out, ...say('keepon', { n: COUNT[n] })]; // (story.js strikes her first, and then has him say it over his head)
    },
    wick(b) { return facts().rung || said('wick', 'first') ? null : first(b); },
    thrift(b) {
      if (facts().rung || said('thrift', 'first')) return null;
      const [a, c] = L(b, 'first');
      return [a, { ...c, act: 'offer' }, () => { greeted(b); body.s.honey++; body.s.sips = body.maxSips; body.save(); (X.sys.finds?.hold ? (big, small) => X.sys.finds.hold('honey', big, small) : ui.notice)(WORDS.honey[1], WORDS.honey[2]); bus.emit('find', { id: 'nook/thrift', kind: 'honey' }); }];
    },
    hedge(b) {
      const f = facts(), who = { who: PAGE };
      if (f.rung) return null;
      if (G.at() === LIBRARY && may('folk/hedge', 'plait', who)) return [...(f.home === 3 && !said('hedge', 'three') ? [...L(b, 'three'), () => mark('hedge', 'three')] : []), ...L(b, 'pull', null, { hold: 'rope' }), () => fire('folk/hedge', 'plait', who), ...L(b, 'plaited'), () => parting(b, 'throw')];
      if (b.set === 'lawn') return null;
      const hello = known('recipe/sloecordial') ? [] : first(b), sloe = knows('recipe/sloecordial') ? [] : [...L(b, 'sloe', null, { act: 'offer' }), teach('folk/hedge', 'recipe/sloecordial')];
      return hello.length || sloe.length ? [...hello, ...sloe] : null;
    },
    carr(b) {
      const f = facts(), say = (k, v, o) => L(b, k, v, o), who = { who: PAGE };
      if (f.rung) return null;
      const hello = known('recipe/kingfisherbroth') ? [] : first(b);
      if (may('folk/carr', 'weave', who)) return [...hello, ...say('sit'), () => fire('folk/carr', 'weave', who), ...say('woven', null, { act: 'offer' })];
      if (f.down.has('ratking') && !knows('recipe/kingfisherbroth')) return [...hello, ...say('cordial', null, { act: 'offer' }), teach('folk/carr', 'recipe/kingfisherbroth')];
      if (rushes(f)) return [...hello, ...say('rushes', null, { act: 'offer' }), () => { if (fire('custom/giving', 'give', { from: 'folk/carr', to: PAGE, place: G.at(), thing: 'gift/rushes' })) { ui.notice(Cap(G.one('gift/rushes', 'name'))); bus.emit('find', { id: 'gift/rushes', kind: 'gift' }); } }];
      return hello.length ? hello : null;
    },
    hares: (b) => meeting(b, 'first', 'nettle', 'recipe/nettlepasty'),
    sleepers: (b) => meeting(b, facts().season === 'spring' ? 'spring' : 'first', 'pasty', 'recipe/chestnutpasty'),
    delvers: (b) => meeting(b, 'first', 'ember', 'recipe/embercrumble'),
    red1(b) {
      if (facts().rung || !G.holds('tool/sling', b.id)) return null;
      return [...L(b, 'first'), () => fire('custom/seeing', 'see', { who: PAGE, place: G.at(), thing: 'detail/sling', seen: 'know/page/detail/sling' }), ...L(b, 'give', null, { act: 'offer', show: 'sling' }), give(b.id, 'tool/sling'), () => { greeted(b); parting(b, 'trees'); }];
    },
    red2(b) {
      const f = facts();
      if (f.rung || said('red2', 'first')) return null;
      if (!f.has('tool/sling')) return turns('red2').none ? null : [...L(b, 'none'), () => took('red2', 'none')];
      return [...first(b), () => { body.flag('sling/charge', 1); bus.emit('taught', { what: 'sling/charge', by: b.id }); }];
    },
  };
  /** The three folk she can meet: hello, the world told they've met, and the recipe they hold. */
  function meeting(b, hello, line, recipe) {
    if (facts().rung) return null;
    const out = [];
    if (may(b.folk, 'meet', { who: PAGE })) out.push(...first(b, hello), () => fire(b.folk, 'meet', { who: PAGE }));
    if (!knows(recipe)) out.push(...L(b, line, null, { act: 'offer' }), teach(b.folk, recipe));
    return out.length ? out : null;
  }
  const rushes = (f) => f.down.has('brackwater') && !f.follows('brackwater') && G.holds('gift/rushes', 'folk/carr');
  /** She has something cooked in her satchel, and Tamsin knows who could do with it. (Not till she has been to Wend: it's his crew's door she'd be sent to.) */
  const wanted = () => !facts().unarmed && X.crews?.held?.().length > 0 && hungry() && !spent('tamsin', 'mill');
  /** Somebeast of Gnaw's is still at the mill, for what there is to eat there. */
  const hungry = () => [...(X.crews?.beasts?.values() || [])].some((m) => m.loyal && m.place === 'place/mill' && m.motive === 'motive/hunger');

  // ---------------------------------------------------------------- bodies, and where they stand
  // A beast is built the first time she's near enough to see it, one a step, and put away again when she's far off. It
  // changes where it stands (up to the Library with the cord, down to supper) only where she can't see it go.
  const cast = CAST.map((c, i) => ({ ...c, i, at0: c.at || [0, 0, 0, 0], rig: null, at: null, here: true, set: '', t: i * 7.3, heed: 0, watch: 0, glance: 4 + i % 5, near: false, hail: 0, hailed: false, nod: 0, nodded: false, mur: 0, more: 0, turn: 0, s: { speed: 0, act: null, look: undefined, up: 0 }, act: { a: null }, lent: false }));
  const NEAR = 62, SEEN = 95, spotOf = new Map();
  const groundAt = (x, y, z) => { const f = X.floorBelow(x, y + 1.4, z, 4); return f ? f.point.y : y; };
  /** A spot by its id, on the ground: { pos, face, wet } (wet: how far under water its floor is). */
  function spot(id, place) {
    let s = spotOf.get(id); if (s) return s;
    const a = INSTEAD[id] || (!lib.spots?.[id] && AT[id]);
    s = a ? { pos: new THREE.Vector3(a[0], groundAt(a[0], 0, a[1]), a[1]), face: a[2] } : X.spot(id, place);
    const w = lib.waterAt?.(s.pos.x, s.pos.z), wet = w !== null && w !== undefined && w > s.pos.y ? w - s.pos.y : 0;
    s = { pos: s.pos.clone(), face: s.face || 0, wet }; if (wet) s.pos.y += wet + 0.07; // standing in the shallows they stand on boards
    spotOf.set(id, s); return s;
  }
  /** Where the world has them now: { key, pos, face, place, set }, or null. */
  function placeOf(b) {
    const f = facts(), home = b.folk || b.id, at = G.at(home) || b.place;
    if (SEATED(b) && supper(f) && (!b.folk || at === LIBRARY)) return seatAt(b);
    const there = b.folk && at === LIBRARY && !(b.lawn && lawn(f)) ? GROUPS.find((g) => `folk/${g.id}` === b.folk).place : at; // up for the supper, and home since
    const up = b.lawn && lawn(f), id = up ? 'folk/hedge/lawn' : b.spot || (lib.spots?.[b.id] ? b.id : home), s = spot(id, up ? LIBRARY : there);
    const [r, fw, h, turn] = lib.spots?.[b.id] ? [0, 0, 0, 0] : b.at0;
    const c = cos(s.face), n = sin(s.face), x = s.pos.x + r * c + fw * n, z = s.pos.z - r * n + fw * c; // the group's own frame, as its props are drawn
    const y = s.wet ? s.pos.y : groundAt(x, s.pos.y, z);
    return { key: id, pos: new THREE.Vector3(x, (Math.abs(y - s.pos.y) > 1.2 ? s.pos.y : y) + h, z), face: s.face + turn, place: up ? LIBRARY : there, set: up ? 'lawn' : (b.folk || b.id).split('/')[1] };
  }
  // Mercy's supper, for whoever won't fit at Tamsin's table: a cloth on the grass by the hall, and all of them round it.
  // They're there once the world has any of the folk at the Library (custom/supper), which is after she has rung.
  const SEATED = (b) => b.id !== 'npc/rue' && !b.id.startsWith('squirrel/');
  // Till Mercy has sent them to bed, or a week has gone: then it's cleared, and they've gone home, and say what they'd say there.
  const cleared = () => !X.sys.story?.scene && (G.one(BELL, 'calledToSleep') === YES || (body.s.weeks || 0) > (body.flag('people/rang') ?? 1e9));
  const supper = (f) => f.rung && FOLK.some((id) => G.at(id) === LIBRARY) && !cleared();
  function seatAt(b) {
    if (b.kind === 'kingfisher') return null;
    const s = spot('people/supper', LIBRARY), those = cast.filter((o) => SEATED(o) && o.kind !== 'kingfisher'), k = those.indexOf(b), a = ((k + 0.5) / those.length) * Math.PI * 2, r = 3.7 + (k % 2) * 0.95;
    const x = s.pos.x + sin(a) * r, z = s.pos.z + cos(a) * r;
    return { key: 'supper', pos: new THREE.Vector3(x, groundAt(x, s.pos.y, z), z), face: Math.atan2(s.pos.x - x, s.pos.z - z), place: LIBRARY, set: 'supper' };
  }
  const fwd = new THREE.Vector3();
  const unseen = (p, ahead = -0.1) => { const dx = p.x - P.pos.x, dz = p.z - P.pos.z, d = Math.hypot(dx, dz); if (d > 40 || (X.fade || 0) > 0.95) return true; camera.getWorldDirection(fwd); return (d > 9 || ahead > 0) && (dx * fwd.x + dz * fwd.z) / d < ahead; };
  let stale = true;
  function settle(now) {
    stale = false;
    for (const b of cast) {
      const to = placeOf(b);
      if (!now && b.at && (!to || to.key !== b.at.key) && !(unseen(b.at.pos) && (!to || unseen(to.pos)))) { stale = true; continue; } // wait till she isn't looking
      if (b.at && to && to.key === b.at.key) continue;
      if (!now && !b.at && to && !unseen(to.pos)) { stale = true; continue; }
      b.at = to; b.here = !!to; b.turn = 0; if (to) { b.set = to.set; b.face = to.face; if (b.rig) put(b); } else if (b.rig) b.rig.root.visible = false;
    }
  }
  const put = (b) => { b.rig.root.position.copy(b.at.pos); b.rig.root.rotation.y = b.face; };
  function build(b) {
    const { held } = b.wear, rig = (b.rig = makeBeast(b.kind, { ...b.wear, see: true }));
    if (held === 'rope') { rig.show('rope', false); rig.held = null; } // the hedge folk's rope isn't one yet
    if (b.craft === 'carry') rig.held = null;
    if (b.id === 'squirrel/red1' && !G.holds('tool/sling', b.id)) b.spare = true; // it has several
    layer.add(rig.root); put(b); rig.root.visible = false;
  }

  // ---------------------------------------------------------------- what's about them
  const propMat = seeThrough(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }));
  const groups = GROUPS.map((g) => ({ ...g, m: null, key: null }));
  function dress(f) {
    for (const g of groups) {
      const on = g.when(f), key = on ? g.by(f) : null;
      if (key === g.key && (g.m || !on)) continue;
      const s = spot(g.spot(f), g.place);
      if (Math.hypot(s.pos.x - P.pos.x, s.pos.z - P.pos.z) > NEAR + 10) { if (g.m) g.m.visible = on; continue; } // when she's near
      if (g.m && !on && !unseen(s.pos)) continue;
      g.key = key;
      if (!on) { if (g.m) g.m.visible = false; continue; }
      const geo = shape((p) => g.draw(p, f, s.wet > 0));
      if (g.m) { g.m.geometry.dispose(); g.m.geometry = geo; } else { g.m = new THREE.Mesh(geo, propMat); layer.add(g.m); }
      g.m.position.copy(s.pos); if (s.wet) g.m.position.y -= 0.07; g.m.rotation.y = s.face; g.m.visible = true;
    }
  }

  // ---------------------------------------------------------------- how they pass the time
  const angle = (from, to) => { const d = (to - from) % (Math.PI * 2); return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };
  const winter = () => facts().season === 'winter' && !facts().feast;
  /** One of them, for a step. They look round when she comes, and go back to work, with a glance up now and then. */
  function live(b, dt, d) {
    const rig = b.rig, talking = talk && talk.b === b, with_ = talk && talk.cast.includes(b);
    const craft = b.risen ? STAND : b.folk === 'folk/sleepers' && winter() ? CRAFT.doze : b.set === 'supper' && b.kind !== 'wren' ? CRAFT.supper : CRAFT[b.craft];
    if (d < (b.set === 'lawn' ? 9 : 6) && craft !== CRAFT.doze) {
      if (!b.near) { b.near = true; b.watch = 2.2 + (b.i % 4) * 0.3; if (d > 3 && b.talk && !b.hailed && craft !== CRAFT.hammer && b.id !== 'npc/wend' && b.kind !== 'wren' && due(b)) { b.hail = 1.7; b.hailed = true; } } // up on their feet: they've been waiting for her
      else if (b.watch <= 0 && (b.glance -= dt) <= 0) { b.glance = 6 + ((b.i * 5 + b.t) % 6); b.watch = 0.9; }
    } else if (d > 11) b.near = b.hailed = false;
    if (d > 6) b.nodded = false; else if (d < 2.5 && b.talk && !b.nodded && !talk && !noticing()) { b.nodded = true; if (nothing(b)) nods(b); } // she's come right up, and there's nothing they'd say
    if (craft === CRAFT.doze && d < 2.7 && !(b.folk === 'folk/sleepers' && winter())) b.watch = Math.max(b.watch, 0.5); // one eye open, while she's as near as that
    if (b.mur > 0) b.mur -= dt; if (b.more > 0) { b.more = talk || d > 5 ? 0 : b.more - dt; b.watch = Math.max(b.watch, 0.1); }
    b.watch = Math.max(0, b.watch - dt);
    const mind = with_ || b.watch > 0 ? 1 : 0;
    b.heed += (mind - b.heed) * Math.min(1, dt * 7);
    b.t += dt * (1 - 0.92 * b.heed);
    const to = Math.atan2(P.pos.x - b.at.pos.x, P.pos.z - b.at.pos.z), other = with_ && !talking ? Math.atan2(talk.b.at.pos.x - b.at.pos.x, talk.b.at.pos.z - b.at.pos.z) : to;
    // they turn round to talk, and back to the work afterward
    const want = b.risen && !with_ ? (b.s.speed ? 0 : angle(b.at.face, to)) : with_ && craft !== CRAFT.doze ? angle(b.at.face, talking ? to : other) * (craft.sit ? 0.75 : 1) : 0;
    b.turn += (want - b.turn) * Math.min(1, dt * (craft.sit ? 4 : 6)); b.face = b.at.face + b.turn;
    const rel = angle(b.face, talking || !with_ ? to : other), s = b.s;
    s.look = mind ? (b.id === 'npc/wend' ? rel * 0.5 + 0.45 : rel) : craft === CRAFT.watch ? sin(b.t * 0.35) * 0.9 : b.kind === 'wren' || b.kind === 'kingfisher' ? undefined : craft.act === 'sit' ? 0 : sin(b.t * 0.4) * 0.3; // Wend turns an ear, not his eyes
    s.up = (1 - b.heed) * (craft.up || 0); s.act = null;
    const doing = talking ? talk.act : b.more > 0 ? 'offer' : null; // there's another thing to come: they've it in their paws already
    const up = !talk && b.hail > 0; if (up) b.hail -= dt;
    if (doing || up) { b.act.a = doing || 'wave'; s.act = b.act; } else if (craft.beat) s.act = craft.beat(b, 1 - b.heed); else if (craft.act) { b.act.a = craft.act; s.act = b.act; }
    if (craft === CRAFT.hammer && s.act && s.act.st === 'a') { if (!b.struck) { b.struck = true; if (d < 30) bus.emit('hammer', { pos: b.at.pos, d }); if (d < 20) X.sys.combat?.fx?.burst?.(anvil(b), 4, 0xffd070, SPARK); } } else b.struck = false;
    rig.pose(dt, s);
    if (craft.over && !doing && !up) craft.over(rig.j, b.t, 1 - b.heed);
    if (craft === CRAFT.doze && b.heed > 0.01) { rig.j.head.rotation.x -= 0.6 * b.heed; rig.j.head.rotation.y += Math.max(-0.9, Math.min(0.9, rel)) * b.heed; }
    if (b.kind === 'squirrel') for (let i = 0; i < 5; i++) rig.j[`tail${i}`].rotation.x += PLUME[i]; // up the back, and over at the top
    if (talking && rig.j.head) { const k = Math.max(0, 1 - talk.t / 1.4); rig.j.head.rotation.x += sin(talk.t * 14) * 0.07 * k; if (rig.j.armR && !doing && craft.act !== 'kneel') { rig.j.armR.rotation.x += -0.35 * k * sin(Math.min(1, talk.t * 2.2) * Math.PI); } if (rig.j.jaw) rig.j.jaw.rotation.x = 0.35 * k * Math.abs(sin(talk.t * 13)); }
    if (b.nod > 0 && !with_) { b.nod -= dt; NOD(b, rig.j, sin(Math.min(1, Math.max(0, 1 - b.nod / 1.5)) * Math.PI), b.nod); }
    if (b.mur > 0 && !with_) { const k = Math.min(1, b.mur * 2); if (rig.j.head) rig.j.head.rotation.x += sin(b.mur * 9) * 0.045 * k; if (rig.j.jaw) rig.j.jaw.rotation.x = 0.28 * k * Math.abs(sin(b.mur * 11)); } // saying something, and still at it
    rig.root.rotation.y = b.face;
  }
  /** They've nothing for her that she hasn't had: a look up at her, and something small to go with it, and back to what they were at. */
  const nods = (b) => { b.watch = Math.max(b.watch, 1.7); b.nod = 1.5; };
  const NOD = (b, j, k, left) => {
    if (b.set === 'supper' && j.armR && j.foreR) { j.armR.rotation.x += (-1.95 - j.armR.rotation.x) * k; j.foreR.rotation.x += (-0.75 - j.foreR.rotation.x) * k; if (j.head) j.head.rotation.x -= 0.14 * k; } // here's to her
    else if (b.kind === 'squirrel') for (let i = 1; i < 5; i++) j[`tail${i}`].rotation.x += sin(left * 17 - i * 0.7) * 0.24 * k;
    else if (b.kind === 'hare' && j.earL) { j.earL.rotation.x -= 0.55 * k * Math.max(0, sin(left * 8)); j.earR.rotation.x -= 0.55 * k * Math.max(0, sin(left * 8 + 1.4)); }
    else if (b.kind === 'dormouse' && b.folk && j.jaw) { j.head.rotation.x -= 0.32 * k; j.jaw.rotation.x = 0.5 * k; } // a yawn
    else if (j.head) j.head.rotation.x += (0.3 * Math.max(0, sin(left * 4.2)) - 0.06) * k;
  };
  // Somebeast out in the fields has settled for what she put down, or has knocked her about, and she never struck it. The ones with fur on them: Tamsin sees that (tamsin/met).
  for (const e of ['settled', 'hurt']) bus.on(e, ({ foe } = {}) => { if (foe?.def && !foe.boss && !foe.hers && !foe.def.fly && !foe.def.low && !body.flag('people/brushed')) { body.flag('people/brushed', 1); Fv = null; } });
  // Overheard, they don't leave off: a glance up as it's said, and back to it.
  bus.on('murmur', ({ who, text }) => { const b = cast.find((o) => o.id === who); if (!b) return; b.mur = 1.2 + text.length / 17; b.watch = Math.max(b.watch, 0.7); });
  const SPARK = { up: 1.6, speed: 1.8, size: 0.05, g: 6, life: 0.35 }, anv = new THREE.Vector3();
  const anvil = (b) => anv.set(b.at.pos.x + sin(b.at.face) * 0.72 + cos(b.at.face) * 0.3, b.at.pos.y + 0.7, b.at.pos.z + cos(b.at.face) * 0.72 - sin(b.at.face) * 0.3);
  CRAFT.supper = { act: 'sit', sit: 1, over(j, t, w) { const a = Math.max(0, sin(t * 0.9)); hands(j, w, -0.85, 0, -0.15, -0.8, -0.9 - a * 0.5, 0, 0.2, -0.8 - a * 0.9); } };
  function everybeast(dt) {
    let built = false;
    const f = facts(), rising = noticing(); if (rising) { crumb(); X.hush?.(1.5); } if (one > 0) headUp(dt); // (and nobeast talks over it)
    for (const b of cast) {
      if (!b.at || b.lent) continue;
      const d = Math.hypot(P.pos.x - b.at.pos.x, P.pos.z - b.at.pos.z);
      if (!b.rig) { if (d > NEAR || built) continue; build(b); built = true; }
      const on = d < SEEN && Math.abs(P.pos.y - b.at.pos.y) < 40; if (b.rig.root.visible !== on) b.rig.root.visible = on;
      if (!on) continue;
      if (rising || b.risen) attend(b, dt, d);
      // far off, a third of the steps is plenty
      if (d > 34) { b.owed = (b.owed || 0) + dt; if ((beat + b.i) % 3) continue; live(b, b.owed, d); b.owed = 0; } else live(b, dt, d);
    }
    if (++beat % 20 === 1) { dress(f); if (FRAME && !said('page', 'frame') && G.at() === LIBRARY && Math.hypot(P.pos.x - FRAME.x, P.pos.z - FRAME.z) < 4.2) mark('page', 'frame'); }
  }
  const FRAME = lib.spots?.['mercy/frame']?.pos; // where a bell ought to be

  // ---- the yard notices
  // Nobeast says anything. She comes in with a piece of Mercy, and one head comes up. She comes in from the hill with Tally
  // beaten, and they all do, one and then the next: what was in a paw is put down, they get to their feet, and when she
  // goes on by they come along after her, the way she went, as far as the bell.
  const STAND = { act: null }, STANDS = { 'npc/rue': [19.4, 6.6], 'npc/wick': [16.4, 13.6], 'npc/wend': [20.2, 21.4] }; // round the frame, clear of who else is there (story.js, ROUND)
  const noticing = () => { const f = facts(); return f.cast && !f.rung && f.down.has('tally') && G.at() === LIBRARY && !X.sys.story?.scene; };
  let one = 0; const crumbs = []; // one: how long yet somebeast may look up at what she's brought. crumbs: the way she's walked, since she came in
  bus.on('place', ({ to }) => { crumbs.length = 0; const f = facts(); one = to === LIBRARY && f.mine.length && !f.cast && said('yard', 'piece') !== f.hers ? 40 : 0; });
  function crumb() { const l = crumbs[crumbs.length - 1]; if (P.mode === 'walk' && P.grounded && (!l || l.distanceTo(P.pos) > 0.9)) { crumbs.push(P.pos.clone()); if (crumbs.length > 240) crumbs.shift(); } }
  function headUp(dt) {
    one -= dt; let to = null; camera.getWorldDirection(fwd);
    for (const b of cast) if (b.at && b.rig?.root.visible && !b.lent && b.kind !== 'wren' && b.kind !== 'kingfisher' && reach(b) < 13 && (!to || reach(b) < reach(to)) && (b.at.pos.x - P.pos.x) * fwd.x + (b.at.pos.z - P.pos.z) * fwd.z > reach(b) * 0.75 && !X.solidBetween(V1.copy(camera.position), V2.set(b.at.pos.x, b.at.pos.y + 0.9, b.at.pos.z))) to = b; // one she can see
    if (to) { one = 0; to.watch = 4.2; body.flag('said/yard/piece', facts().hers); }
  }
  function sitBack(b) { if (!b.risen) return; const [held] = [].concat(b.wear.held || []); b.risen = b.seenAt = 0; b.there = false; if (held && b.id !== 'npc/wend' && b.rig) { b.rig.show(held, true); b.rig.held = held; } }
  function attend(b, dt, d) {
    const q = b.at.pos, s = b.s, rig = b.rig, [held] = [].concat(b.wear.held || []); s.speed = 0;
    if (!noticing()) { if (X.sys.story?.scene) return; sitBack(b); b.at = { ...b.at, key: 'yard' }; stale = true; return; } // it's over: home again, when she isn't looking
    if (!b.risen) {
      if (d > 27 || b.kind === 'kingfisher' || (!b.seenAt && X.solidBetween(V1.set(q.x, q.y + 1.2, q.z), V2.set(P.pos.x, P.pos.y + 1.2, P.pos.z)))) return;
      b.seenAt = (b.seenAt || 0) + dt; b.watch = Math.max(b.watch, 0.4); if (b.seenAt < (b.i ? 0.4 + (b.i % 5) * 0.35 : 3)) return; // (Rue looks up from her book, and it's a good while before she puts it down)
      b.risen = 1; b.way = null; if (held && b.id !== 'npc/wend') { rig.show(held, false); rig.held = null; } // he'd not find his crook again
    }
    b.watch = Math.max(b.watch, 0.4); if (talk) return;
    const to = STANDS[b.id]; if (!to || b.there) return;
    if (b.way === null) { if (d < 13) b.way = -1; return; } // till she's been by
    if (b.way < 0) { if (d < 5) return; let k = crumbs.length - 1; while (k >= 0 && (crumbs[k].distanceTo(q) > 14 || X.solidBetween(V1.set(q.x, q.y + 0.7, q.z), V2.set(crumbs[k].x, crumbs[k].y + 0.7, crumbs[k].z)))) k--; if (k < 0) return; b.way = k; b.crumb = crumbs[k]; }
    const near = Math.hypot(to[0] - q.x, to[1] - q.z), home = near < 11 && !X.solidBetween(V1.set(q.x, q.y + 0.7, q.z), V2.set(to[0], q.y + 0.7, to[1]));
    if (!home && d < 3.4) return; // not on her heels
    const k = crumbs.indexOf(b.crumb), g = home ? null : crumbs[k + 1] || null; if (!home && !g) return;
    const gx = home ? to[0] : g.x, gz = home ? to[1] : g.z, dx = gx - q.x, dz = gz - q.z, L = Math.hypot(dx, dz), v = d > 9 ? 3.1 : 2;
    if (L < 0.3) { if (home) { b.there = true; b.at.face = Math.atan2(FRAME.x - q.x, FRAME.z - q.z); } else b.crumb = g; return; }
    b.at.face += angle(b.at.face, Math.atan2(dx, dz)) * Math.min(1, dt * 7); const n = Math.min(L, v * dt); q.x += (dx / L) * n; q.z += (dz / L) * n; q.y += (groundAt(q.x, q.y, q.z) - q.y) * Math.min(1, dt * 12);
    s.speed = v; rig.root.position.copy(q);
  }
  bus.on('cast', () => { X.hush?.(13); const k = facts().down.has('tally') ? 'ring' : 'hill'; if (X.sys.story?.cast) { mark('delve', k); took('delve', k); } if (k === 'hill') upTheHill(); }); // story.js has him say it, by the bell
  /** And it's Rue who sends her up it: as she goes by the fire, or after her as she's going out at the gate. */
  function upTheHill() { const b = cast[0], [l] = L(b, 'granary'); aside({ id: 'rue/to/granary', text: l.t, who: b.id, up: head(b), r: 60, till: 900, gap: 5, clear: 1, keep: true, when: () => G.at() === LIBRARY && !b.lent && ((reach(b) < 13 && reach(b) > 2) || P.pos.x > 35), last: () => P.pos.x > 40, off: () => facts().down.has('tally') || lead()?.to === 'granary', heard: () => pointed('granary') }); }
  bus.on('captain', ({ on, won }) => { if (on && !said('page', 'captain')) mark('page', 'captain'); if (won) { body.flag('people/won', facts().falls); F = null; } });
  let beat = 0;

  // ---------------------------------------------------------------- talking
  // talk: who's speaking (b), everybeast in it (cast), how long since this line began (t), what they're doing as they say
  // it (act), and where the camera is going (eye, look) from where it was.
  let talk = null;
  const tamsin = { id: 'npc/tamsin', talk: 'tamsin', kind: 'hedgehog', at: { pos: new THREE.Vector3(lib.table.x + 0.4, 0, lib.table.z + lib.table.len / 2 + 0.9), face: 0 }, tall: 1.15 }; // crews.js draws her
  const nameOf = (b) => b.label || G.one(b.id, 'name') || short(b.id);
  const tallOf = (b) => (b.tall || (b.rig ? b.rig.height : 1.1)) * (b.rig && (CRAFT[b.craft]?.sit || b.set === 'supper') ? 0.66 : 1);
  const low = (s) => s.replace(/^(A|An|Another|The) /, (m) => m.toLowerCase());

  let casting = false; // she's just given Delve the last of her: the casting is story.js's, and comes when he's put it down
  /** Speak with one of them: what they'd say now. */
  function speak(b) {
    if (talk || ui.modal) return null;
    X.crews?.tell?.('', 0); const up = heardOut(b);
    // a talk belongs to whoever has something to say: a first meeting or a gift, then news, then the things they always say
    const seq = saying(b); empty.clear(); if (!seq.length && up) seq.push({ t: up.text, by: up.by }); // that was all they had: then it's what they say to her
    if (!seq.length) { if (b.at && b.rig) nods(b); return null; }
    return run(b, seq);
  }
  const saying = (b) => NOW[b.talk](b) || chat(b);
  /** Would they say anything, if she asked? Asked every step, for the prompt, so it's only looked into now and then. */
  const empty = new Map();
  function nothing(b) { let e_ = empty.get(b.id); if (!e_ || e_.v !== G.version || Math.abs(X.time - e_.at) > 0.4) empty.set(b.id, (e_ = { v: G.version, at: X.time, is: !saying(b).length })); return e_.is; }
  /** A line of theirs that's over somebeast's head as she speaks to them, and has been long enough to be read, is said: the talk goes on from it. */
  const once = (fn) => { let done = false; return () => { if (done) return; done = true; fn?.(); }; };
  const offered = new Map(); let aloft = null; bus.on('murmur', ({ id, who, text }) => { passed(); const h = offered.get(id); aloft = h ? { id, who, h, text, at: X.time } : null; empty.clear(); });
  /** And what they say first, as she goes by, isn't said to her again when she comes back and speaks to them, if it was up long enough to be read. */
  function passed() { if (!aloft?.id.endsWith('/first')) return; if (X.sys.murmur?.now?.id === aloft.id) { aloft.for = X.time - aloft.at; return; } const { h, for: up = 0 } = aloft; aloft = null; if (up > 1.7) h(); }
  function heardOut(b) {
    const up = aloft, by = up && [...cast, tamsin].find((o) => o.id === up.who); if (!up || X.sys.murmur?.now?.id !== up.id || X.time - up.at < 1 || by?.talk !== b.talk) return null;
    aloft = null; body.flag(`murmur/${up.id}`, (body.flag(`murmur/${up.id}`) || 0) + 1); up.h(); return { text: up.text, by };
  }
  async function run(b, seq) {
    if (!seq.length) return;
    const them = [...new Set([b, ...seq.map((q) => q.by).filter(Boolean)])];
    talk = { b: null, cast: them, t: 0, k: 1, act: null, eye: new THREE.Vector3(), look: new THREE.Vector3(), e0: camera.position.clone(), l0: new THREE.Vector3(), e1: new THREE.Vector3(), l1: new THREE.Vector3(), head: new THREE.Vector3(), shot: false };
    talk.eye.copy(camera.position); camera.getWorldDirection(fwd); talk.look.copy(camera.position).addScaledVector(fwd, 5);
    bus.emit('talk', { who: b.id });
    for (let i = asides.length; i--;) if (!asides[i].keep) asides.splice(i, 1); // somebeast else has the floor
    try {
      for (let i = 0; i < seq.length;) { // each run of lines by one of them is one box
        const who = seq.slice(i).find((q) => q.by)?.by || b, lines = [];
        aim(who);
        for (; i < seq.length && (typeof seq[i] === 'function' || seq[i].by === who); i++) { const q = seq[i]; if (typeof q === 'function') lines.push(q); else lines.push(() => turnTo(who, q), q.t); }
        await ui.say(nameOf(who), lines);
        showing(who, null);
      }
    } finally { leave(); if (due(b)) b.more = 6; }
    if (!casting) return;
    casting = false;
    if (X.sys.story?.cast) X.sys.story.cast(); else await run(b, [...L(b, 'all'), () => { if (fire(BELL, 'cast', {})) bus.emit('cast'); }, ...L(b, 'there', null, { act: 'wave' })]);
  }
  function turnTo(who, q) { if (!talk) return; talk.b = who; talk.t = 0; talk.act = q.act || null; showing(who, q.show || q.hold || null); if (q.act === 'offer' && who.rig) bus.emit('offer', { who: who.id }); }
  /** What's in a hand while they hand it over; then whatever they had in it before. */
  function showing(b, thing) {
    const h = b.rig && [].concat(b.wear.held || []); if (!h || !h.length) return;
    if (thing && !h.includes(thing)) thing = null;
    const rest = h[0] === 'rope' ? null : h[0];
    for (const n of h) b.rig.show(n, n === (thing || rest));
  }

  // The camera for a talk: over her shoulder, on whichever side is open, near enough to see who's speaking.
  const a = new THREE.Vector3(), c = new THREE.Vector3(), e = new THREE.Vector3();
  const ROOM = 1.15; // how far apart two beasts stand to talk
  /** Where she'd stand to talk to them, if she has come up closer than that (or right into them): a step back the way she came, or to whichever side there's floor. */
  function apart(b) {
    const q = b.at.pos, p = P.pos, d = Math.hypot(p.x - q.x, p.z - q.z); if (d >= ROOM) return null;
    const from = d > 0.2 ? Math.atan2(p.x - q.x, p.z - q.z) : b.at.face;
    for (const o of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2]) {
      const x = q.x + sin(from + o) * ROOM, z = q.z + cos(from + o) * ROOM, f = X.floorBelow(x, p.y + 0.9, z, 2);
      if (!f || Math.abs(f.point.y - p.y) > 0.5) continue; e.set(x, f.point.y + 0.6, z); a.set(q.x, p.y + 0.6, q.z);
      const w = X.clearTo(a, e); if (w > ROOM + 0.25 || w >= a.distanceTo(e) - 0.01) return new THREE.Vector3(x, f.point.y, z);
    }
    return null;
  }
  function aim(b) {
    talk.b = b; talk.t = 0; talk.act = null; talk.step = apart(b);
    talk.e0.copy(talk.eye); talk.l0.copy(talk.look); talk.k = 0;
    const p = talk.step || P.pos, q = b.at.pos, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, tall = tallOf(b);
    talk.head.set(q.x, q.y + tall * 0.86, q.z);
    a.set(p.x, p.y + 1.15, p.z); c.set(q.x, q.y + tall * 0.8, q.z);
    const side = (camera.position.x - p.x) * -uz + (camera.position.z - p.z) * ux > 0 ? 1 : -1; // the side the camera's on already
    talk.shot = false;
    const wide = 1.25 + Math.max(0, 2.6 - d) * 0.75; // the closer they stand, the further round it goes, so she isn't in the way
    const far = Math.max(0, 1.3 - camera.aspect) * 2.4; // a phone held upright sees less to either side, so it stands further back
    const with_ = (X.sys.companions?.who?.() || []).map((id) => X.sys.companions.where(id)).filter((v) => v && Math.hypot(v.x - q.x, v.z - q.z) > 0.3);
    const inWay = (v, to) => { const x = to.x - e.x, z = to.z - e.z, k = Math.min(0.9, Math.max(0, ((v.x - e.x) * x + (v.z - e.z) * z) / (x * x + z * z || 1))); return Math.hypot(e.x + x * k - v.x, e.z + z * k - v.z) < 0.8; }; // whoever's along, between the camera and the two of them
    const fire = (X.sys.hearths?.list || []).filter((h) => h.lit && Math.hypot(h.pos.x - q.x, h.pos.z - q.z) < 9 && Math.abs(h.pos.y - q.y) < 3).map((h) => h.pos), lit = () => fire.some((v) => Math.hypot(v.x - e.x, v.z - e.z) < 1.5 || inWay(v, c)); // nor a flame, across the one who's speaking
    for (const kind of with_.length || fire.length ? [1, 0] : [0]) for (const [s, back, out, up] of talk.shot ? [] : [[side, 1.7 + far, wide, 1.6 + far * 0.25], [-side, 1.7 + far, wide, 1.6 + far * 0.25], [side, 0.7, wide, 1.5], [-side, 0.7, wide, 1.5], [side, 0.9, 0.9, 1.6], [-side, 0.9, 0.9, 1.6], [side, -0.3, wide + 0.5, 1.4], [-side, -0.3, wide + 0.5, 1.4]]) {
      e.set(p.x - ux * back - uz * s * out, p.y + up, p.z - uz * back + ux * s * out);
      if (X.clearTo(a, e) < a.distanceTo(e) - 0.05 || X.solidBetween(e, c) || (kind && (with_.some((v) => inWay(v, c) || inWay(v, a)) || lit()))) continue;
      talk.shot = true; break;
    }
    if (!talk.shot) { talk.k = 1; talk.e1.copy(talk.eye); talk.l1.copy(talk.look); return; } // nowhere to stand: leave the camera be
    talk.e1.copy(e);
    // between them, nearer the one talking, and low enough that both heads clear the words at the foot of the screen
    talk.l1.set(p.x + dx * 0.72, Math.max(q.y, p.y - 0.4) + tall * 0.5, p.z + dz * 0.72);
  }
  const out = { t: 1, new: false, pos: new THREE.Vector3(), q: new THREE.Quaternion() };
  function leave() { if (!talk) return; spoke = { who: talk.b?.id || null, at: clock }; for (const b of talk.cast) showing(b, null); if (talk.shot) { out.t = 0; out.pos.copy(camera.position); out.q.copy(camera.quaternion); } talk = null; }

  /** While a talk holds the world, the frame is still ours: her turning to look, theirs, and the camera. */
  function still(dt) { ticks++; yearT += dt;
    if (!talk || !talk.b) { if (X.sys.hearths?.sitting && !ui.modal) { everybeast(dt); sayAsides(dt); } return; } // she's by the fire, and they go on with what they're at
    talk.t += dt;
    const b = talk.b, to = Math.atan2(b.at.pos.x - P.pos.x, b.at.pos.z - P.pos.z);
    if (talk.step) { if (P.pos.distanceTo(talk.step) < 0.02) talk.step = null; else P.pos.lerp(talk.step, Math.min(1, dt * 9)); X.page.root.position.copy(P.pos); P.peak = undefined; }
    P.face += angle(P.face, to) * Math.min(1, dt * 8); P.vel.set(0, 0, 0);
    X.page.root.rotation.y = P.face; X.page.pose(dt, IDLE);
    everybeast(dt);
    if (!talk.shot) return;
    talk.k = Math.min(1, talk.k + dt * 2.1); const k = talk.k * talk.k * (3 - 2 * talk.k);
    talk.eye.lerpVectors(talk.e0, talk.e1, k); talk.look.lerpVectors(talk.l0, talk.l1, k);
    camera.position.copy(talk.eye); camera.lookAt(talk.look);
    X.sky.follow?.(); seeUpdate(camera, talk.head, true);
  }
  const IDLE = { act: null, speed: 0, run: 0, air: false, rope: null };

  // ---------------------------------------------------------------- overheard
  // murmur.js picks the moment; this says what's true, for whoever is near enough. They don't stop for it and nor does she.
  const GREET = { rue: 4.5, tamsin: 3.6, wend: 9, carr: 7, hedge: 6, delvers: 7 }; // how near she comes before some of them speak first
  const head = (b) => tallOf(b) + 0.2;
  /** A row of TALK to be overheard. If another of them answers it, that comes after, when the first has died away. */
  /** They're in the hall and she isn't, and it's not the open front of it she's at: what's said in there isn't for her. */
  const shutIn = (b) => !!b.at && !!lib.indoors?.(b.at.pos) && !lib.indoors(P.pos) && !!X.solidBetween(V1.set(P.pos.x, P.pos.y + 1, P.pos.z), V2.set(b.at.pos.x, b.at.pos.y + 1.2, b.at.pos.z));
  function over(b, row, isNews, rank) {
    const [l, answer] = words(b, row);
    return { id: `${b.talk}/${isNews ? rowKey(row, facts()) : row[0]}`, text: l.t, who: l.by.id, up: head(l.by), r: b.folk ? 7 : 6, rank, once: isNews, ...(l.by.at && lib.indoors?.(l.by.at.pos) && { pos: () => (shutIn(l.by) ? null : l.by.at.pos) }), // (and it goes when she goes out)
      heard: () => { noted(b, row, isNews, 'over'); if (answer) aside({ id: `${b.talk}/${row[0]}/b`, text: answer.t, who: answer.by.id, up: head(answer.by), r: 9, gap: 1.4, when: () => reach(answer.by) < 11 }); } };
  }
  function murmur() {
    if (talk || X.sys.story?.scene) return null;
    const f = facts(), out = [], groups = new Set(), last = new Set(asides.filter((c) => c.back).map((c) => c.who));
    const by = [...cast, tamsin].filter((b) => b.talk && b.at && !b.lent && b.kind !== 'wren' && (b.rig || (b === tamsin && G.at() === LIBRARY)) && Math.abs(b.at.pos.y - P.pos.y) < 3 && reach(b) < 11 && !(b.folk === 'folk/sleepers' && winter()));
    for (const b of by.sort((x, y) => reach(x) - reach(y))) { // the nearest of each lot speaks for them
      if (groups.has(b.talk)) continue; groups.add(b.talk);
      if (shutIn(b)) continue;
      if (last.has(b.id)) continue; // they've a line for her back, and it's the next thing they'll say
      if (!f.rung && GREET[b.talk] && !met(b) && !said(b.talk, 'first') && !(b.talk === 'rue' && f.down.size)) { // (not "You're up", when she's been out and back with a piece of her)
        const [l] = L(b, 'first');
        out.push({ id: `${b.talk}/first`, text: l.t, who: b.id, up: head(b), r: GREET[b.talk], rank: 3, once: true, heard: () => { greeted(b); if (b.talk === 'rue') aside({ id: 'rue/wend', text: L(b, 'wend')[0].t, who: b.id, up: head(b), r: 60, till: 90, keep: true, when: () => reach(b) > 4.2 && reach(b) < 30, last: () => reach(b) > 18, off: () => said('rue', 'wend') || !facts().unarmed, heard: wended }); } });
        if (!b.folk) continue;
      }
      const n = news(b, true), i = idle(b, true);
      if (n) out.push(over(b, n, true, TELLS[n[0]] ? 2.6 : 2)); if (i) out.push(over(b, i, false, 1));
      if (b.talk === 'rue' && f.unarmed && !f.rung && !said('rue', 'wend') && (said('rue', 'first') || knowsHer())) out.push({ id: 'rue/wend', text: L(b, 'wend')[0].t, who: b.id, up: head(b), r: 7, rank: 3, once: true, heard: wended }); // she ran off before it was said, and she's back with no blade
      if (b.talk === 'rue' && f.mine.length && !f.home && !said('rue', 'delve') && !spent('rue', 'delve') && knowsHer()) out.push({ id: 'rue/delve', text: L(b, 'delve')[0].t, who: b.id, up: head(b), r: 7, rank: 3, once: true, heard: () => { mark('rue', 'delve'); took('rue', 'delve'); told('held', b.id, nameOf(b), WORDS.rue.delve[1]); } }); // the first of her, come home
      if (b.talk === 'rue' && !f.unarmed && !f.rung && (!news(b) || wayFirst())) { // where to next: over her book, once, turn about with the news
        const to = next(); if (HINTS.has(to) && said('rue', 'hint') !== to && !said('nudge', to) && !spent('rue', to) && lead()?.to !== to && !(f.down.has('gnaw') ? false : to === 'lantern' || said('page', 'mill'))) out.push({ id: `rue/to/${to}`, text: wayTo(b, to)[0].t, who: b.id, up: head(b), r: 6, rank: news(b) ? 2.8 : 1.6, once: true, heard: () => pointed(to) });
      }
    }
    if (G.at() === LIBRARY && !f.rung && !f.siege && !met(tamsin) && !said('tamsin', 'first') && !said('tamsin', 'green') && P.pos.y < 3 && reach(tamsin) > 9 && reach(tamsin) < 34 && !X.lib.indoors(P.pos)) out.push({ id: 'tamsin/green', text: L(tamsin, 'green')[0].t, who: tamsin.id, pos: fromHall, up: 0.4, r: 34, rank: 1.5, once: true, heard: () => mark('tamsin', 'green') });
    offered.clear(); for (const c of [...out, ...asides]) offered.set(c.id, c.heard = once(c.heard));
    return out;
  }
  /** Where a voice in the kitchen comes from, to somebeast out on the grass: toward the open front of it, and near enough to read. */
  const front = new THREE.Vector3(), fromHall = () => { front.set(lib.hearth.x + 0.5, 1.6, lib.hall.z0); const d = Math.hypot(front.x - P.pos.x, front.z - P.pos.z), k = Math.min(1, 9 / d); return front.set(P.pos.x + (front.x - P.pos.x) * k, 1.6, P.pos.z + (front.z - P.pos.z) * k); };
  // Asides: { id, text, who, up, r, when(), heard(), and
  //   gap: how long since the last line died away. clear: how long since there was anything else to read. till: how long it'll keep
  //   off(): it isn't wanted now. last(): she's nearly out of hearing, so it's said whatever else is up. keep: a talk doesn't end it
  //   back: it's for her back as she goes. first: nobeast else says anything till it's out }.
  const asides = []; let clock = 0, since = 9, clear = 9, askT = 0, spoke = { who: null, at: -99 };
  const aside = (c) => { const h = once(c.heard); asides.push({ till: 40, gap: 0.8, clear: 0.4, ...c, heard: h, by: clock + (c.till || 40) }); offered.set(c.id, h); };
  /** One line for her back, as she goes. Seldom: it's lovely once. She may be running, so it carries. */
  const parting = (b, key, off) => { const [l] = L(b, key); if (!spent(b.talk, key)) aside({ id: `${b.talk}/${key}`, text: l.t, who: l.by.id, up: head(l.by), r: 60, till: 75, back: true, when: () => reach(l.by) > 3 && reach(l.by) < 34, last: () => reach(l.by) > 25, off: () => reach(l.by) > 48 || off?.(), heard: () => took(b.talk, key) }); };
  /** Another piece is home, so one of them, once, says something that leans toward the next place: Delve for her back, or Tamsin as she passes. */
  function nudge(delve) {
    const to = next(), key = `to/${to}`, b = WORDS.delve[key] ? delve : WORDS.tamsin[key] ? tamsin : null; if (!b || said('nudge', to) || spent(b.talk, key)) return;
    const off = () => next() !== to || facts().rung || lead()?.to === to, [l] = L(b, key), heard = () => { mark('nudge', to); took(b.talk, key); told(to, b.id, nameOf(b), l.t); };
    if (b === tamsin) aside({ id: `tamsin/${key}`, text: l.t, who: b.id, up: head(b), r: 22, till: 600, gap: 2, clear: 1, keep: true, when: () => G.at() === LIBRARY && reach(b) < 13 && reach(b) > 2, off, heard });
    else aside({ id: `delve/${key}`, text: l.t, who: b.id, up: head(b), r: 60, till: 75, gap: 2.5, back: true, when: () => reach(b) > 3 && reach(b) < 34, last: () => reach(b) > 19, off: () => reach(b) > 48 || off(), heard });
  }
  const strip = document.getElementById('read'); // the line at the foot of the screen: ui.js's, and only looked at here
  bus.on('murmur', ({ who }) => { spoke = { who, at: clock }; });
  bus.on('wake', ({ place }) => {
    for (let i = asides.length; i--;) if (asides[i].back) asides.splice(i, 1);
    if (place === LIBRARY && fallen) { body.flag('people/woke', fallen); F = null; } fallen = null;
    if (unfound() === 'springhead' && !said('nudge', 'springhead')) wellUnder();
  });
  /** Where that one is, from Delve, once, when she next goes by him to the hill. */
  function wellUnder() { const b = cast.find((o) => o.talk === 'delve'), [l] = L(b, 'to/springhead'); if (asides.some((c) => c.id === 'delve/to/springhead')) return; aside({ id: 'delve/to/springhead', text: l.t, who: b.id, up: head(b), r: 22, till: 900, gap: 2, clear: 1, keep: true, when: () => G.at() === LIBRARY && !b.lent && reach(b) < 13 && reach(b) > 2, off: () => unfound() !== 'springhead', heard: () => { mark('nudge', 'springhead'); took('delve', 'to/springhead'); told('springhead', b.id, nameOf(b), l.t); } }); }
  let fallen = null; bus.on('fired', ({ f }) => { if (f.machine === 'custom/falling') fallen = f.params.event; });
  bus.on('place', ({ to }) => { if (to !== LIBRARY && body.flag('people/woke')) { body.flag('people/woke', 0); F = null; } });
  /** What the bell was, who the fox is and why his captains matter: from Rue, at her book, to a page who's sitting by the fire with
   *  her. One of them each time she's home, and what she doesn't sit for keeps, or she can ask. */
  const byFire = () => G.at() === LIBRARY && !!X.sys.hearths?.biding;
  function tale() {
    const rue = cast[0], at = clock, row = byFire() && !rue.lent && !facts().rung && !asides.some((c) => c.tale) && news(rue); if (!row || !TALE.has(row[0]) || toldIt() || enough(rue, 'new')) return;
    const c = over(rue, row, true); aside({ ...c, pos: undefined, tale: true, r: 60, gap: 1.5, clear: 1, till: 90, keep: true, first: true, when: () => byFire() && clock - at > 1.6, last: () => clock - at > 5, off: () => X.sys.hearths?.sitting !== LIBRARY || had(rue, row, facts()) });
  }
  // When a piece goes in, Mercy has the word (story.js strikes her), and Delve says how many; and then for a quarter of a minute nobeast says
  // anything. It's what she came home for. A line for her back is let go by, if she's nearly out of hearing.
  const QUIET = 16; let peace = 0; bus.on('mercy', ({ n }) => { if (n < 8) peace = QUIET; });
  function sayAsides(dt) {
    const free = !X.paused || !!X.sys.hearths?.biding, s = ui.state; // by a fire she can still hear
    if (free) clock += dt;
    since = X.sys.murmur?.now ? 0 : since + dt; clear = !free || s.notice || s.look || s.place || s.toast || (strip && !strip.hidden) ? 0 : clear + dt;
    if (peace > 0) { X.hush?.(1.5); if (free && !talk && !ui.modal && !X.hushed && !X.sys.murmur?.now) peace -= dt; }
    if (asides.some((c) => c.first || (c.back && c.when()))) X.hush?.(2);
    if ((askT -= dt) <= 0) { askT = 0.4; tale(); if (!asides.length && !(peace > 0) && free && since > 8 && clear > 1 && clock - spoke.at > 8) { if (!X.paused) pointer(); if (!asides.length) onward(); } }
    for (let i = 0; i < asides.length; i++) {
      const c = asides[i];
      if (clock > c.by || c.off?.()) { asides.splice(i--, 1); continue; }
      if (since < c.gap || !c.when() || (peace > 0 && !(c.back && c.last?.()))) continue;
      if (talk || ui.modal || !free || X.hushed || noticing() || X.sys.story?.scene || X.sys.combat?.inFight || (X.fade || 0) > 0.05) return;
      if (clear < c.clear && !c.last?.()) continue; // one thing at a time
      if (X.murmur?.(c) === false) return;
      asides.splice(i, 1); return;
    }
  }
  /** Once she has a blade, whoever sees her come through the hall says where it might go. Once, and in passing. */
  function pointer() {
    const atGate = () => Math.hypot(P.pos.x, P.pos.z - 27) < 8; // the gate says it itself
    if (G.at() !== LIBRARY || said('page', 'mill') || atGate()) return;
    const f = facts(); if (f.unarmed || f.rung || !f.has('tool/blade') || f.down.has('gnaw')) return;
    camera.getWorldDirection(fwd);
    const before = (o) => { const x = o.at.pos.x - camera.position.x, z = o.at.pos.z - camera.position.z; return x * fwd.x + z * fwd.z > Math.hypot(x, z) * 0.5; }; // not from behind her
    const b = [hungry() && tamsin, !cast[0].lent && cast[0]].find((o) => o && o.at && !(spoke.who === o.id && clock - spoke.at < 45) && reach(o) > 2 && reach(o) < 10 && before(o)); if (!b) return;
    aside({ id: b === tamsin ? 'tamsin/mill' : 'rue/to/gnaw', text: L(b, b === tamsin ? 'mill' : 'gnaw')[0].t, who: b.id, up: head(b), r: 14, till: 6, when: () => reach(b) < 12, off: () => said('page', 'mill') || atGate(), heard: () => { mark('page', 'mill'); if (b === tamsin) { took('tamsin', 'mill'); sent(b, 'mill'); } else pointed('gnaw'); } });
  }

  /** What she was told of is done, and nobeast has told her the next. Whoever's nearest says it, with nothing stopping: a friend, as they
   *  walk; whoever's at the hearth she has come to; or the captain who's just down, for her back as she goes. */
  const OWN = { 'carr/ratking': 'knot', 'hares/chalk': 'figure', 'sleepers/pole': 'hazel', 'carr/carr': '', 'carr/coracle': '', 'carr/brackwater': '' }; // where the way goes by their own door, their own word for it, or none
  const FIRST = list('left casting springhead granary ledger ring'); // what the rest of it waits on, whatever else she has been told of
  let lately = null; bus.on('captain', ({ id, on, won }) => { lately = !on && won ? { id: `captain/${id}`, at: clock } : null; });
  function onward() {
    const f = facts(); if (f.rung || f.unarmed || X.sys.combat?.inFight || X.sys.captains?.fighting) return;
    const to = next(), had = lead(), W = X.sys.hearths, K = X.sys.companions, C = X.sys.captains, out = []; if (to === 'eat' || (had && (had.to === to || !FIRST.has(to)))) return;
    const off = (p) => (p && Math.abs(p.y - P.pos.y) < 3 ? Math.hypot(p.x - P.pos.x, p.z - P.pos.z) : 99);
    const add = (id, name, pos, talk, far = 14, near = 0) => { const d = off(pos()), k = to === 'granary' && talk !== 'rue' ? '' : OWN[`${talk}/${to}`], by = k ? [talk, k] : WORDS[talk]?.[`to/${to}`] ? [talk, `to/${to}`] : talk !== 'rue' && WORDS.way[to] ? ['way', to] : ['rue', to], w = k !== '' && !spent(...by) && WORDS[by[0]][by[1]]; if (w && d < far && d > near) out.push({ id, name, pos, by, text: w[1].replace(/^\w\|/, ''), d }); };
    const fire = (W?.list || []).some((h) => h.lit && off(h.pos) < 8);
    if (fire || (to !== 'left' && !(lately && clock - lately.at < 25))) if (!K?.hiding) for (const id of K?.who?.() || []) add(id, K.name(id), () => K.where(id)); // (whoever's just down has the first word)
    if (fire) {
      const g = W.guest; if (g) add(g.id, g.name, () => W.guest?.pos, short(g.id));
      for (const b of [...cast, tamsin]) if (b.talk && b.at && !b.lent && b.kind !== 'wren' && (b.rig || b === tamsin) && !(b.folk === 'folk/sleepers' && winter()) && (b !== tamsin || G.at() === LIBRARY)) add(b.id, nameOf(b), () => b.at?.pos, b.talk);
    }
    if (lately && !['left', 'granary', 'ledger', 'ring'].includes(to) && clock - lately.at > 12 && C?.beaten(short(lately.id))) add(lately.id, G.one(lately.id, 'name'), () => C.where(lately.id), '', 26, 4);
    const s = out.sort((x, y) => x.d - y.d)[0]; if (!s) return; const cpt = s.id === lately?.id, text = Cap(fill(read(cpt && to === 'springhead' ? WORDS.way.under[1] : s.text), lying()));
    aside({ id: `way/${to}/${s.id}`, text, who: s.id, name: Cap(s.name), pos: s.pos, up: cpt ? 1.9 : 1.35, r: cpt ? 34 : 16, till: 9, back: cpt, when: () => off(s.pos()) < (cpt ? 30 : 16), off: () => next() !== to || lead()?.to === to,
      heard: () => { if (s.id === cast[0].id) return pointed(to); if (s.by[1].startsWith('to/')) mark('nudge', to); took(...s.by); told(to, s.id, s.name, text); hinted(to); } });
  }

  // ---------------------------------------------------------------- word of a fire
  // The smoke has told her already. The next time she's home, or out on a road, the hare with the post comes running, in from
  // where she isn't looking and up beside her, not before her; it has a line, and its breath to get back, and it's off again.
  const ROADS = list('library fields barrows lammas holloway hillfoot ridge rookery carr coppice ashbridge'), RUN = 8.4;
  const lit = () => facts().burnt.filter((p) => p.startsWith('place/') && p !== 'place/burning'), calm = () => !(peace > 0) && !talk && !ui.modal && !X.paused && !X.hushed && !X.sys.story?.scene && !X.sys.combat?.inFight && !X.crews?.chased && !(X.fade > 0.05);
  let post = null, sought = 4, tries = 0; const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3();
  bus.on('place', () => { sought = Math.max(sought, 3); }); bus.on('wake', () => { sought = 9; });
  /** Is somebeast at w between the camera and v? */
  const hides = (w, v) => { const cx = camera.position.x, cz = camera.position.z, x = v.x - cx, z = v.z - cz, k = ((w.x - cx) * x + (w.z - cz) * z) / (x * x + z * z || 1); return k > 0 && k < 1.05 && Math.hypot(cx + x * k - w.x, cz + z * k - w.z) < 0.9; };
  /** Beside her, and a little ahead, on whichever side there's ground, and nobeast of hers: where it's running to. */
  const SPOTS = [[2.1, 2], [-2.1, 2], [2.9, 2.9], [-2.9, 2.9], [1.5, 3.4], [-1.5, 3.4], [3.4, 1.2], [-3.4, 1.2]]; // [to her right, ahead]
  function beside([r, on], v) {
    camera.getWorldDirection(fwd); const L = Math.hypot(fwd.x, fwd.z) || 1, x = fwd.x / L, z = fwd.z / L;
    v.set(P.pos.x - z * r + x * on, P.pos.y, P.pos.z + x * r + z * on); if ((X.sys.companions?.who?.() || []).some((id) => { const w = X.sys.companions.where(id); return w && (Math.hypot(w.x - v.x, w.z - v.z) < 1.3 || (tries < 25 && hides(w, v))); })) return false; const f = X.floorBelow(v.x, v.y + 1.2, v.z, 3); if (!f) return false;
    v.y = f.point.y; return !X.solidBetween(V2.set(P.pos.x, P.pos.y + 0.8, P.pos.z), V1.set(v.x, v.y + 0.8, v.z));
  }
  function setOut() {
    const f = facts(), fires = lit(), n = body.flag('people/run') || 0, place = fires[fires.length - 1];
    if (f.rung || fires.length <= n || place === G.at() || !ROADS.has(short(G.at())) || lib.indoors?.(P.pos) || P.mode !== 'walk' || !P.grounded || !calm()) return null;
    if (f.fires && !f.lost && place !== 'place/ashbridge') { body.flag('people/run', fires.length); return null; } // Rue has told her
    const to = new THREE.Vector3(), side = SPOTS.find((q) => beside(q, to)); tries++; if (!side) return null;
    for (let k = 0; k < 14; k++) {
      const a = P.face + Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.35, d = 21 - (k % 3) * 4, x = P.pos.x + sin(a) * d, z = P.pos.z + cos(a) * d, g = X.floorBelow(x, P.pos.y + 7, z, 14);
      if (!g || Math.abs(g.point.y - P.pos.y) > 4.5 || (lib.waterAt?.(x, z) ?? -99) > g.point.y - 0.05 || !unseen(V1.set(x, g.point.y, z)) || X.solidBetween(V1.set(x, g.point.y + 0.9, z), V2.set(to.x, to.y + 0.9, to.z))) continue;
      const rig = setOut.rig ||= makeBeast('hare', { size: 0.98, fur: 0xb09070, cloth: 0xf4f4ee, scarf: 0xd83a3a, pack: 0xc8a060 });
      layer.add(rig.root); rig.root.visible = true;
      return { rig, pos: new THREE.Vector3(x, g.point.y, z), from: new THREE.Vector3(x, g.point.y, z), side, to, face: Math.atan2(to.x - x, to.z - z), t: 0, mode: 'come', place, n: fires.length, first: !n };
    }
    return null;
  }
  const RUNNER = { speed: 0, run: 0, act: null, look: undefined, up: 0 };
  function runner(dt) {
    if (!post) { if ((sought -= dt) <= 0) { sought = 0.8; post = setOut(); } return; }
    const q = post; q.t += dt; RUNNER.speed = RUNNER.run = 0; RUNNER.look = undefined;
    const end = () => { q.rig.root.visible = false; layer.remove(q.rig.root); post = null; sought = 6; tries = 0; };
    if (q.mode === 'come' && (q.t > 9 || !calm())) { q.mode = 'go'; q.t = 0; } // she has gone where it can't follow, or there's something nearer to mind: it'll try again
    if (q.mode === 'stand') {
      q.face += angle(q.face, Math.atan2(P.pos.x - q.pos.x, P.pos.z - q.pos.z)) * Math.min(1, dt * 7);
      if (q.t > 0.45 && !q.said && !unseen(q.pos, 0.35) && X.murmur?.({ id: `run/${q.first ? 'first' : 'again'}/${q.n}`, name: WORDS.run.who[1], call: true, text: Cap(fill(WORDS.run[q.first ? 'first' : 'again'][1], { place: X.placeName(q.place) })), pos: () => q.pos, up: q.rig.height + 0.15, r: 14 }) !== false) { q.said = true; q.t = 0.5; body.flag('people/run', q.n); }
      if (q.t > (q.said ? (q.first ? 5 : 2.6) : 8)) { q.mode = 'go'; q.t = 0; }
    } else {
      if (q.mode === 'go') q.to.copy(q.from); else if (beside(q.side, V3)) q.to.copy(V3); else q.side = SPOTS.find((k) => beside(k, q.to)) || q.side;
      const dx = q.to.x - q.pos.x, dz = q.to.z - q.pos.z, d = Math.hypot(dx, dz), step = Math.min(d, RUN * dt);
      if (q.mode === 'come' && d < 0.5) { q.mode = 'stand'; q.t = 0; }
      else {
        q.face += angle(q.face, Math.atan2(dx, dz)) * Math.min(1, dt * 9); q.pos.x += (dx / (d || 1)) * step; q.pos.z += (dz / (d || 1)) * step;
        const f = X.floorBelow(q.pos.x, q.pos.y + 1.1, q.pos.z, 3); if (f) q.pos.y += (f.point.y - q.pos.y) * Math.min(1, dt * 14);
        RUNNER.speed = RUN; RUNNER.run = 1;
      }
      if (q.mode === 'go' && (d < 0.6 || q.t > 7 || (q.t > 1 && unseen(q.pos)))) return end();
    }
    q.rig.pose(dt, RUNNER);
    if (q.mode === 'stand') { const p = Math.min(1, q.t * 3), j = q.rig.j; j.chest.rotation.x += (0.5 + sin(clock * 9) * 0.07) * p; j.head.rotation.x -= 0.35 * p; hands(j, p, -0.75, 0, -0.2, -0.35, -0.75, 0, 0.2, -0.35); } // bent over, paws on its knees
    q.rig.root.position.copy(q.pos); q.rig.root.rotation.y = q.face;
  }

  // ---------------------------------------------------------------- what a system gives back
  const reach = (b) => (b.at ? Math.hypot(b.at.pos.x - P.pos.x, b.at.pos.z - P.pos.z) : 99);
  const up = (b) => b.talk && b.at && !b.lent && Math.abs(b.at.pos.y - P.pos.y) < 1.7, chin = (b) => b.at.pos.clone().setY(b.at.pos.y + 1.2); // (their heads, and not their laps: over a bench or a stall, main.js's `walled`, and still not through a wall)
  function nearest(r, talks) { let best = null, bd = r; for (const b of cast) if (up(b)) { const d = reach(b); if (d < bd && !(talks && nothing(b))) { bd = d; best = b; } } return best; } // talks: only one who'd have something to say
  /** Something of the story waits with them: a gift, a piece to hand over, the rope to pull. */
  const due = (b) => { const f = facts(); return {
    wend: () => G.holds('tool/blade', b.id) || (!f.rung && f.fell?.lacked === 'parry' && f.fell.times > 1 && !f.heard('wend', 'heard')), delve: () => f.mine.length > 0 || (f.home === 8 && !f.cast),
    hedge: () => b.set === 'lawn' && may('folk/hedge', 'plait', { who: PAGE }), carr: () => !f.rung && (may('folk/carr', 'weave', { who: PAGE }) || rushes(f) || (f.down.has('ratking') && !knows('recipe/kingfisherbroth'))) }[b.talk]?.() || false; };
  /** Anything to hear that she hasn't, or to be given? Then talking to them comes before what else is in reach, and the prompt is marked for it (ui.js). */
  const NEWS = 1.3; // and main.js puts whoever she's turned to before the fire beside them, or the fire if she's turned to that
  const fresh = (b) => due(b) || !met(b) || !!news(b), eager = (b) => (facts().rung ? { rank: 1 } : fresh(b) ? { rank: NEWS, news: true } : { rank: b === tamsin && wanted() ? NEWS : 1 });
  const met = (b) => ({ rue: () => !!said('rue', 'wend') || known('fact/mercybroken'), wend: () => facts().rung || !G.holds('tool/blade', 'npc/wend'), tamsin: () => !!said('tamsin', 'first') || known('fact/tamsinhearths'), delve: () => facts().home > 0 || said('delve', 'met'), red1: () => !G.holds('tool/sling', 'squirrel/red1'),
    hares: () => facts().met('hares'), sleepers: () => facts().met('sleepers'), delvers: () => facts().met('delvers'), hedge: () => known('recipe/sloecordial') || said('hedge', 'first'), carr: () => known('recipe/kingfisherbroth') || said('carr', 'first') }[b.talk] || (() => !!said(b.talk, 'first')))();
  function prompt() {
    if (X.sys.combat?.inFight || X.paused) return null;
    if (G.at() === LIBRARY && reach(tamsin) < 2.2 && X.crews?.larder?.()?.go === 'talk' && !nothing(tamsin)) return { text: fill(WORDS.ask[1], { who: nameOf(tamsin) }), ...eager(tamsin), d: reach(tamsin), at: tamsin.at.pos.clone().setY(0.9), go: () => speak(tamsin) };
    const wend = cast[1], doze = winter() && nearest(2.7), b = (doze && doze.folk === 'folk/sleepers' && doze) || nearest(2.7, true) || (facts().unarmed && up(wend) && reach(wend) < 3.6 ? wend : null); if (!b) return null; // (the one she's been sent to, from a bit further: he's behind a bench, and he hears her first)
    if (b.folk === 'folk/sleepers' && winter()) return { text: WORDS.asleep[1], d: reach(b) };
    return { text: fill(WORDS.ask[1], { who: low(nameOf(b)) }), d: reach(b), at: chin(b), ...eager(b), go: () => { if (b.talk === 'delve') mark('delve', 'met'); return speak(b); } };
  }
  // What the eye can't tell her comes late, once, and only if she's standing about.
  let by = null, stood = 0;
  function loiter(dt) {
    const b = (X.speed || 0) < 0.5 && !talk ? nearest(6) : null;
    if (b !== by) { if (by && stood > 6) mark('see', by.talk); by = b; stood = 0; }
    if (!b || !WORDS.see[b.talk] || said('see', b.talk) || met(b)) { stood = 0; return; }
    if (stood < 6 && stood + dt >= 6) X.hush?.(12); if (stood > 6 || !X.sys.murmur?.now) stood += dt; if (stood > 13) mark('see', b.talk);
  }
  const line = () => (stood > 6 && by && !ui.modal && !X.paused ? WORDS.see[by.talk][1] : '');
  const chron = (key, vars) => fill(WORDS.chron[key][1], vars);
  function chronicle(f) {
    const { machine, transition, params: p } = f;
    if (machine === 'custom/telling') return p.teller === PAGE ? (p.listener.startsWith('npc/') ? chron('fell', { who: G.one(p.listener, 'name') }) : undefined) : WORDS.chron[p.thing] && p.listener === PAGE ? chron(p.thing) : undefined;
    if (machine === 'custom/giving' && !p.from?.startsWith('book/')) {
      const from = Cap(G.one(p.from, 'name') || '');
      if (transition === 'give' && p.to === PAGE) return chron(p.from.startsWith('folk/') ? 'give' : 'gives', { from, thing: G.one(p.thing, 'name') || X.thing(p.thing) });
      if (transition === 'teach' && p.to === PAGE) return chron('teaches', { from, thing: `to make ${G.one(p.recipe, 'name')}` });
    }
    if (machine === BELL) return transition === 'cast' ? chron('cast') : transition.startsWith('receive') ? chron('piece', { thing: G.one(p.piece, 'name') || 'a piece of Mercy' }) : undefined;
    if (machine === 'folk/hedge') return chron('plait');
    if (machine === 'folk/carr') return chron('weave');
    if (machine.startsWith('folk/') && transition === 'meet') return chron('meet', { who: G.one(machine, 'name') });
    if ((machine === 'npc/rue' || machine === 'npc/wend') && transition === 'advise') return '';
    if (machine === 'custom/seeing' && p.thing?.startsWith('event/')) return '';
    return undefined;
  }

  // ---------------------------------------------------------------- the year round
  // Once she has rung and they've eaten, a great beast has said what it had to say. What it has instead is the time of year:
  // one small thing each for every season of it, laid over how captains.js sits them. It looks up when she comes by, and
  // goes on with it. (The fox has his ladder: story.js. And in the autumn Gnaw eats.)
  const DOES = { //    spring    summer    autumn    winter
    gnaw: ['crumbs', 'nod', '', 'warm'], buzzard: ['preen', 'sun', 'watch', 'cold'], ratking: ['pass', 'bask', 'turns', 'warm'], hollowhorn: ['round', 'tuck', 'preen', 'cold'], ninefold: ['new', 'yawn', 'rub', 'old'],
    stillwater: ['preen', 'sun', 'jab', 'tuck'], brackwater: ['count', 'bask', 'mend', 'warm'], oldsmoke: ['cock', 'nod', 'leaf', 'whittle'], chatterjack: ['build', 'hat', 'watch', 'cold'],
  };
  const QUARTER = ['season/spring', 'season/summer', 'season/autumn', 'season/winter'], busy = new Map(), mouth = new THREE.Vector3(); // busy: id -> { t, w: how far it's at it, saw }
  const mix = (a, b, k) => a + (b - a) * k, smooth = (k) => { const q = Math.min(1, Math.max(0, k)); return q * q * (3 - 2 * q); };
  let ticks = 0, drawn = 0, yearT = 0;
  function year() {
    if (drawn === ticks) return; drawn = ticks; const f = facts(), dt = Math.min(0.1, yearT); yearT = 0; if (!f.rung || !body.flag('story/ended') || X.sys.story?.scene) return;
    const n = QUARTER.indexOf(X.sky.season), fx = X.sys.combat?.fx;
    for (const id in DOES) {
      const c = X.sys.captains?.all?.get(id), rig = c?.rest; if (!rig?.root.visible || c.restAt !== LIBRARY || c.talk) continue; const d = rig.root.position.distanceTo(P.pos); if (d > 42) continue;
      const b = busy.get(id) || { t: id.length * 1.7, w: 1, saw: 0 }; busy.set(id, b); b.t += dt; b.saw = d > 6 ? 0 : b.saw || d < 3.4 ? b.saw + dt : 0;
      b.w += ((ui.state.talk ? 0 : b.saw > 0 && b.saw < 1.8 ? 0.15 : 1) - b.w) * Math.min(1, dt * 5); const what = DOES[id][n], t = b.t, w = b.w; if (rig.hat) rig.hat.rotation.x = what === 'hat' ? 0.62 * w : 0; if (!what) continue;
      const each_ = (secs, at = 0) => Math.floor((t - at) / secs) !== Math.floor((t - at - dt) / secs), puff = (j, col, o, up = 0) => { if (d < 22 && fx && j.head) { j.head.localToWorld(mouth.set(0, up, 0.32)); fx.burst(mouth, o.n || 3, col, o); } };
      const rigs = rig.rats ? rig.rats.map((q) => q.r) : [rig], crook = rig.neck ? -0.95 : 0; // (the heron's neck lies forward, and his head goes by that)
      rigs.forEach((r, i) => {
        const j = r.j, to = (m, x, y = 0, z = 0, k = w) => { if (j[m]) j[m].rotation.set(mix(j[m].rotation.x, x, k), mix(j[m].rotation.y, y, k), mix(j[m].rotation.z, z, k)); }, u = t + i * 1.3;
        const arms = (lx, lz, le, rx, rz, re) => { to('armL', lx, 0, lz); to('foreL', le); to('armR', rx, 0, rz); to('foreR', re); }, wings = (y, z, tip) => { to('wingL', 0, y, z); to('tipL', 0, tip); to('wingR', 0, -y, -z); to('tipR', 0, -tip); };
        switch (what) {
          // ---- those with paws
          case 'nod': { const k = (u % 7) / 7, h = k < 0.86 ? smooth(k / 0.86) : 1 - smooth((k - 0.86) / 0.05); to('chest', 0.15 + h * 0.3); to('head', 0.1 + h * 0.65, 0, h * 0.2); arms(-0.6, -0.3, -1.15, -0.6, 0.3, -1.15); break; } // down it goes, and up with a jerk
          case 'bask': to('chest', -0.34 + Math.sin(u * 1.1) * 0.02); to('head', -0.42, Math.sin(u * 0.3) * 0.25); arms(0.8, 0.32, -0.05, 0.8, -0.32, -0.05); break;
          case 'warm': { const a = Math.sin(u * 9) * 0.15; to('chest', 0.38); to('head', 0.3); arms(-1.15 + a, -0.42, -0.6, -1.15 - a, 0.42, -0.6); if (each_(3.4, i * 0.7)) puff(j, 0xe4e8ee, { speed: 0.35, size: 0.1, g: -0.5, up: 0.2, life: 1.3 }); break; }
          case 'crumbs': { const k = (u % 3.2) / 3.2, a = smooth(k / 0.3) - smooth((k - 0.3) / 0.12); to('chest', 0.3); to('head', 0.34, -0.2); to('armR', -0.9 - a * 0.5, 0, -0.2 + a * 0.7); to('foreR', -0.5 - a * 0.7); if (each_(3.2, 1.15) && d < 22) { r.j.handR?.getWorldPosition(mouth); fx?.burst(mouth, 6, 0xe0c088, { speed: 1.4, size: 0.045, g: 6, up: 0.4, life: 0.7 }); } break; }
          case 'count': { const k = Math.floor(u / 0.9) % 9, a = Math.max(0, Math.sin(((u / 0.9) % 1) * Math.PI)); to('head', 0.1 + a * 0.16, k < 8 ? 0.7 - k * 0.2 : 0); arms(-1.15, -0.3, -1.2, -1.2 - a * 0.25, 0.35, -1.0 - a * 0.2); break; } // eight of them, and then again
          case 'mend': { const a = Math.sin(u * 2.4); to('chest', 0.3); to('head', 0.32); arms(-0.95, -0.12, -0.7, -1.05 + a * 0.2, 0.14, -0.75 - a * 0.3); break; }
          case 'cock': to('head', -0.22, 0.35 + Math.round(Math.sin(u * 0.5)) * 0.3, 0.34); arms(-0.6, -0.2, -1.1, -2.25, 0.42, -2.0); break; // a paw behind its ear
          case 'leaf': { const a = Math.sin(u * 0.9); to('chest', 0.28); to('head', 0.42, a * 0.15); arms(-1.0, -0.2 + a * 0.1, -0.75, -1.0, 0.2 + a * 0.1, -0.75); if (each_(5.5) && d < 22) { r.j.handL?.getWorldPosition(mouth); fx?.burst(mouth, 1, 0xd07a2a, { speed: 0.3, size: 0.14, g: 0.7, up: 0.3, drag: 2, life: 2.6 }); } break; }
          case 'whittle': { const k = (u % 1.5) / 1.5, a = smooth(k / 0.35) * (1 - smooth((k - 0.6) / 0.4)); to('chest', 0.32); to('head', 0.36); arms(-0.95, -0.25, -0.8, -1.0 - a * 0.35, 0.3 - a * 0.25, -1.1 + a * 0.6); if (each_(1.5, 0.45) && d < 22) { r.j.handR?.getWorldPosition(mouth); fx?.burst(mouth, 2, 0xd8b880, { speed: 0.9, size: 0.06, g: 5, up: 1, life: 0.7 }); } break; }
          case 'pass': { const m = (t * 0.7) % 5, a = Math.max(0, 1 - Math.abs(((m - i + 7.5) % 5) - 2.5) * 1.1); to('head', 0.05 + a * 0.2, a * 0.5); arms(-0.75 - a * 0.55, a * 0.3, -0.55, -0.75 - a * 0.55, a * 0.3, -0.55); break; } // whatever it is, it's going round
          case 'turns': { const on = Math.floor(t / 4) % 5 === i, k = on ? smooth(((t % 4) - 0.4) / 1.6) * (1 - smooth(((t % 4) - 3.4) / 0.25)) : 0; if (on) { to('chest', 0.2 + k * 0.4); to('head', k * 0.7, 0, k * 0.25); } else to('head', 0.02, Math.sin(u * 0.4) * 0.3); break; } // never two of them asleep at once
          // ---- those with wings
          case 'preen': { const k = u % 9, o = Math.floor(u / 9) % 2 ? 1 : -1, a = smooth(k / 0.8) * (1 - smooth((k - 5.6) / 0.6)), z = k > 6.6 && k < 7.3 ? Math.sin(k * 46) * 0.09 : 0; to('head', crook + 0.5 + Math.sin(u * 13) * 0.1 * a, (rig.neck ? 1.3 : 2.05) * o, 0, w * a); if (j.jaw) j.jaw.rotation.x += a * w * Math.max(0, Math.sin(u * 13)) * 0.18; to(o > 0 ? 'wingL' : 'wingR', 0, 0.95 * o, -0.55 * o, w * a); if (j.body) j.body.rotation.z += z * w; if (each_(9, 7) && d < 22) puff(j, 0x8a7458, { n: 2, speed: 0.6, size: 0.1, g: 0.6, drag: 2, up: 0.4, life: 2.2 }, -0.2); break; }
          case 'sun': wings(0.3, -0.06 + Math.sin(u * 0.7) * 0.03, 0.12); to('head', crook - 0.35, Math.sin(u * 0.25) * 0.2); if (j.jaw) j.jaw.rotation.x = mix(j.jaw.rotation.x, 0.22, w); break; // hung out to dry
          case 'watch': to('head', -0.45, Math.round(Math.sin(u * 0.8) * 2.2) * 0.5, 0.12); break;
          case 'round': { const k = (u % 11) / 11, y = k < 0.45 ? smooth(k / 0.45) : k < 0.6 ? 1 : 1 - 2 * smooth((k - 0.6) / 0.06) * (k < 0.95 ? 1 : 1 - smooth((k - 0.95) / 0.05)); to('head', 0, 2.6 * Math.max(-1, Math.min(1, k >= 0.95 ? -1 + smooth((k - 0.95) / 0.05) : y))); break; } // as far as it goes, and the other way
          case 'tuck': if (rig.neck) { to('neck', -0.9); to('neck2', 1.5); to('head', 0.9); } else { to('neck', -0.25); to('head', 0.35, 2.4); } break;
          case 'jab': { const k = u % 6, a = k < 0.12 ? k / 0.12 : 1 - smooth((k - 0.3) / 0.9); to('neck', j.neck ? j.neck.rotation.x + 0.7 * a : 0); to('head', (j.head?.rotation.x || 0) + 0.2 * a); if (j.jaw) j.jaw.rotation.x = mix(j.jaw.rotation.x, 0.35 * (k < 0.3 ? 1 : 0), w); break; } // there was something in the grass
          case 'build': { const k = u % 2.6, a = k < 1.5 ? Math.max(0, Math.sin(k * 4.2)) : 0; if (j.body) j.body.rotation.x += 0.5 * a * w; to('neck', 0.8 * a); if (each_(2.6, 0.4) && d < 22) puff(j, 0xa88a50, { n: 3, speed: 1.1, size: 0.07, g: 5, up: 1, life: 0.6 }); break; }
          case 'hat': to('head', 0.25); if (j.neck) to('neck', -0.2); break; // tipped over its eyes
          case 'cold': to('neck', -0.4); to('head', 0.3, Math.sin(u * 0.3) * 0.2); if (j.body) j.body.rotation.z += (u % 5 < 0.5 ? Math.sin(u * 48) * 0.05 : 0) * w; if (each_(3.8)) puff(j, 0xe4e8ee, { speed: 0.35, size: 0.1, g: -0.5, up: 0.2, life: 1.3 }); break;
          // ---- and the one with neither
          case 'new': case 'old': case 'rub': case 'yawn': {
            if (r.bright !== (what === 'new' || what === 'yawn')) r.skin(!r.bright); const k = u % 12, a = what === 'yawn' ? smooth((k - 1) / 1.2) * (1 - smooth((k - 3) / 0.5)) : 0; if (a) { j.jaw.rotation.x = 1.15 * a * w; j.fangs.scale.setScalar(Math.max(1e-4, a * 1.25)); j.head.rotation.x -= 0.35 * a * w; }
            if (what === 'new') j.tongue.scale.setScalar(Math.sin(u * 5) > 0.55 && u % 5 < 2.4 ? 1 : 1e-4); if (what === 'rub') { j.head.rotation.z += Math.sin(u * 2.2) * 0.55 * w; j.head.position.x += Math.sin(u * 2.2) * 0.16 * w; } break; }
        }
      });
    }
  }

  settle(true);
  const FAR = new THREE.Vector3(1e6, 0, 1e6);
  return {
    prompt, line, murmur, chronicle, still,
    sync() { stale = true; F = null; },
    update(dt) { ticks++; yearT += dt; passed(); if (stale) settle(); everybeast(dt); sayAsides(dt); runner(dt); loiter(dt); if (out.t < 1) { out.t = Math.min(1, out.t + dt * 2.2); out.new = true; } },
    draw() { year(); // and back from a talk to where the camera would be, over half a second
      if (out.t >= 1 || !out.new) return;
      out.new = false; if (out.pos.distanceToSquared(camera.position) > 300) { out.t = 1; return; } // she's been taken somewhere else
      const k = out.t * out.t * (3 - 2 * out.t);
      camera.position.lerpVectors(out.pos, camera.position, k); camera.quaternion.slerpQuaternions(out.q, camera.quaternion, k); X.sky.follow?.();
    },
    /** Where somebeast is, by the world's id for them: a folk's id gives the nearest of them. While a talk has the camera
     *  they're framed in the upper half of the screen, so ui.js is told they're nowhere near its words. */
    where(id) {
      if (talk?.shot) return FAR;
      if (id === 'npc/tamsin') return tamsin.at.pos;
      let best = null; for (const b of cast) if (b.at && (b.id === id || b.folk === id) && (!best || reach(b) < reach(best))) best = b;
      return best?.at.pos || null;
    },
    /** Talk to somebeast as if she'd pressed the button. Resolves when it's over. */
    speak(id) { const b = id === 'npc/tamsin' ? tamsin : cast.find((o) => o.id === id && o.at); return b ? speak(b) : null; },
    /** Everybeast to where the world says they are, this instant, seen or not: for a scene that has the screen dark. */
    gather() { F = null; cast.forEach(sitBack); settle(true); beat = 0; },
    /** A scene wants a beast of ours: { rig, pos, face, label }, and this file lets go of it until giveBack. */
    lend(id) { const b = cast.find((o) => o.id === id); if (!b) return null; if (!b.at) return null; if (!b.rig) build(b); b.lent = true; b.rig.root.visible = true; return { rig: b.rig, pos: b.at.pos, face: b.face, label: nameOf(b) }; },
    giveBack(id) { const b = cast.find((o) => o.id === id); if (b?.lent) { b.lent = false; put(b); } },
    get talking() { return talk?.b?.id || null; }, /** Where the lens stands for the one who's speaking: null, nowhere good (main.js finds it a place). */ get shot() { return talk?.shot ? talk.e1 : null; }, /** She has come in with Tally beaten, and they're all looking at her (crews.js asks, for those at the table). */ get noticing() { return !!noticing(); }, get cast() { return cast; }, facts, next, lead, leads, unfound, WORDS, TALK, COUNT,
    /** Has she had this of theirs? And: she's had it now. (For whoever else is at the table: who is any id, and key any word for the line.) */
    spent, took,
    /** Somebeast has sent her somewhere over his head, and been heard out (story.js): it's kept, as it is when he says it to her face. */
    sends(id, to, text) { const b = cast.find((o) => o.id === id), k = b?.talk === 'delve' && { ring: 'ring', ledger: 'shelf', left: 'left' }[to]; if (k) took('delve', k); if (b && to !== 'granary') sends(b, to, text); }, // (up the hill it's Rue who sends her)
  };
}
