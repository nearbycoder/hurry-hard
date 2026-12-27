// Everything anybody says. The rules in Blood decide when; this file only
// knows what. Speakers: U Una, G Gran Effie, M Morven, T Tam, V the vicar.
export const names = { U: 'Una', G: 'Gran Effie', M: 'Morven', T: 'Tam', V: 'The Vicar' }

/** One short exchange per milestone, keyed by the TOLD_ constants. */
export const story = {
  HELLO: ['M|That’s Una Brack. Nineteen. Youngest skip in a hundred years.', 'T|Good arm. Who’s she playing?', 'M|Nobody, yet. That’s the trouble.'],
  GRAN: ['G|Move over, Una. I’ve swept longer floors than this.', 'U|Gran, it’s eleven kilometres.', 'G|Then we’d best get on.'],
  TWINS: ['T|There are two children on the ice with brooms.', 'M|Pip and Dot. Nobody asked them. Nobody ever has.'],
  FEUD: ['M|If you’ve just joined us, Nether Skerry and Over Skerry haven’t spoken since 1926.', 'T|Except us.', 'M|We’re not speaking, Tam. We’re commentating.'],
  1926: ['T|It was the last stone of the last match. Too close to call. Somebody had to measure.', 'M|And nobody ever did.', 'T|Your lot wouldn’t.', 'M|Your lot couldn’t find it.'],
  BOOM_SEEN: ['M|That’s the Herring Boom. My village built it.', 'T|To keep us out.', 'M|To keep the herring in. And you out.'],
  BOOM: ['T|She’s through! First thing through that boom in ninety years!', 'M|Somebody ought to tell the herring.'],
  THAW: ['G|Hear that creaking? The ice wants to go. Let it.', 'U|What about my stones?', 'G|They sink, love. You don’t.'],
  SECOND_WINTER: ['G|New ice. New shape. Same village, only warmer. Put your gansey on.'],
  VICAR: ['V|I prefer not to intervene. But I’m told there’s a broom.', 'M|The vicar has joined the sweepers. Attendance is up.'],
  BAILIFF: ['T|Is that a goat?', 'M|That’s Bailiff. He collects.'],
  NARROWS: ['T|My grandmother said you could hear our village from here.', 'M|What did it sound like?', 'T|Arguing.'],
  LETTER: ['U|There’s a letter frozen in the wall. From Over Skerry. 1927.', 'U|It says: we do not have your stone. Kindly stop pretending you’ve lost it.', 'G|Us? We thought they had it.'],
  CRANE: ['M|That crane hasn’t turned since the herring left.', 'T|It’s turning now.'],
  OLD: ['T|That one had a brass handle. Nobody’s used a brass handle since...', 'M|Since 1926.', 'T|It never stopped, Morven.', 'M|No. No wonder nobody measured it.'],
  ANDERS: ['M|Big Anders has come out to clear the way.', 'T|I liked that hut.'],
  GLACIER: ['U|A hundred years. Round and round, waiting for somebody to keep up.', 'G|So keep up.'],
  POST: ['M|The postmistress is running the scores to Over Skerry. By hand.', 'T|And they’re writing back!'],
  SHORE: ['T|I can see our lights, Morven.', 'M|How long is it since you were home?', 'T|Forty-one years. I married a Nether Skerry girl.', 'M|You did, aye.'],
  OLAF: ['M|Olaf’s brought his squeezebox.', 'T|On purpose?'],
  OVER: ['T|They’re coming out on the ice. My whole village.', 'M|To stop her?', 'T|Morven. They’ve all got brooms.'],
  BOTH: ['M|That’s Over Skerry, sweeping for Nether Skerry.', 'T|Say it again. Slowly.'],
  READY: ['G|It’ll come round once more, same as every winter. Be on the ice when it does.', 'U|One stone. One broom.', 'G|And everybody we know.'],
  CLUB: ['T|The club’s putting rosettes up again. Trick shots. Tuesdays.', 'M|Win one and Over Skerry will hear about it.', 'T|I’ll make sure they do.'],
  ROAD: ['G|There used to be a lamp every mile, all the way over. We let them go out.', 'U|All of them?', 'G|One side did. Then the other side did.'],
  COMPANY: ['U|It’s there again. It’s keeping up with me.', 'G|It can see where it’s going, love. First time in a hundred years.'],
  GANSEY: ['G|There. Cast off. Your great-gran started this one the night of the match.', 'U|It fits.', 'G|It was always going to fit.'],
}

/** Beats the page calls for by name: the old stone, the last throw, the end. */
export const scene = {
  sighting: ['U|Whose stone is that?', 'M|Nobody threw that.'],
  edge: ['M|And that’s as far as the ice goes this year.', 'T|It holds further every winter.'],
  boomshut: ['T|It bounced off! The boom held!', 'M|Harder, then.'],
  creed: ['G|Everybody sweeps their own way in the end. Pick one. You can always change your mind.'],
  beside: ['M|There it is.', 'T|Stay beside it, lass. It’s waited long enough.'],
  far1: ['M|A hundred brooms. Both villages. I never thought I’d say that out loud.'],
  far2: ['G|That’s your great-gran’s stone, Una. Say hello.', 'U|Hello.'],
  far3: ['T|It’s slowing down. Morven, it’s slowing down.', 'M|It’s found somebody to stop with.'],
  hush: ['M|Quiet, now. Everybody.'],
  measure: ['T|They’re touching. Who’s nearest?', 'M|Somebody has to measure.', 'U|I’ll do it.'],
  level: ['U|It’s level.', 'M|Dead level.', 'T|A hundred years, and it’s a draw.', 'G|Same time next winter, then.'],
  credits: ['M|And that’s the end of our broadcast.', 'T|Is that microphone still on?', 'M|It’s always been on, Tam.'],
}

/** Somebody at the door. One line when a favour is taken on. */
export const asks = {
  CHOIR: ['V|The choir can’t find the note. Ring them a few, would you?'], EGGS: ['G|A dozen eggs, for the far end. Whole ones, Una.'], SOUP: ['G|It’s hot now. That’s all I’ll say.'],
  WOOD: ['T|They’re out of kindling. There’s barrels, there’s snowmen. Hats burn lovely.'], GOAT: ['M|The goat would like a lift. The goat does not like walls.'], POST: ['M|One letter. Stop at the box. Not near it. At it.'],
  LAMPS: ['T|Half those lanterns are frozen shut. Go and wake them up.'], NAP: ['G|Baby’s finally down. Not a bell. Not a word.'], SEALS: ['V|I’m doing a census of the seals. They won’t come to me.'],
  LAUNDRY: ['G|It’ll never dry down here. Get it up in the air.'], BREAKFAST: ['G|Eggs and soup, for Anders. He’s poorly. He’s also very hungry.'], CRADLE: ['M|The goat and the baby are going visiting. Neither has been consulted.'],
  LETTERS: ['M|Light the way as you go, then stop at the box. It’s that sort of letter.'], ENCORE: ['V|The goat has joined the choir. I didn’t like to say no.'],
}
/** Over Skerry's stones, and what is said about them. */
export const match = {
  come1: ['M|There’s a blue stone on the button.', 'T|That’s one of ours. That’s how we used to ask for a game.', 'M|Nobody’s asked since 1926.'],
  come2: ['T|Another one. They want a proper end this time.', 'M|Well, they’ve waited long enough for it.'],
  come3: ['M|They’ve put guards up.', 'T|That’s a compliment, that is.'],
  come4: ['T|They’ve asked her over. To our ice. Morven, that’s my old rink.', 'M|Then you’d better commentate properly.'],
  yours: ['M|Theirs is in. Una to throw.', 'T|Nice stone, that. I’m allowed to say so.', 'M|Beat that.', 'T|She’ll want to sit in front of it.'],
  won1: ['T|She’s nearest! They’re taking their hats off!', 'M|There goes the rope off the ice. We can go further.'],
  won2: ['M|That’s two.', 'T|They’ve sent a cake over. It’s got a stone on it.'],
  won3: ['T|Through the guards! Did you see that?', 'M|They saw it. They’re clapping. In mittens.'],
  won4: ['T|She’s won it. On our ice. And listen to them.', 'M|They’re cheering, Tam.', 'T|Aye. They’re cheering.'],
  end1: ['T|That’s ours.', 'M|One end to Una. She goes first now, mind.', 'T|Good end.'],
  end2: ['M|Theirs. But we get the last stone next.', 'T|Oh, that’s tidy.', 'M|Plenty of ice left.'],
  blank: ['T|Nobody in the house. Do it again.', 'M|Nothing in it. Nothing at all.'],
  lost: ['M|Theirs by a whisker.', 'T|They’ll play again. They like her.', 'M|No shame in it.', 'T|Same again?'],
}
/** When something the village built does its work. */
export const built = {
  SLIP: ['T|Off the slip and away!'], ARCH: ['M|All five. In order, too.'], ROPE: ['T|Heave! Heave!'], SMOKE: ['M|It’ll smell of kippers till spring.'], WEIR: ['T|Like glass! Look at that!'],
  FORT: ['M|The children have opened fire.'], MILL: ['T|There’s the wind behind her!'], FOLD: ['M|The goats are aboard.'], TABLE: ['T|They’re sweeping with their mouths full!'], LIGHT: ['M|Every lamp on the shore.'],
}
export const extra = { rosette: ['T|That’s a rosette, that is.', 'M|Pin it on her.', 'T|I’m writing that one down.'], lamp: ['G|There. That one’s awake.', 'T|I can see that from here!', 'M|Another one.', 'U|Next.'], dark: ['T|Just out of reach.', 'G|Lean out a bit further, somebody.'],
  spoilt: ['M|Ah. That’s done it.', 'T|They won’t mind. They’ll mind a bit.', 'G|Never mind, love. Again.'],
  thanks: ['T|Delivered! They’re waving!', 'M|That’s one they’ll remember.', 'G|That’s my girl.'] }

/** Commentary. Said once each until a pool runs dry, never twice in a row. */
export const talk = {
  clean: ['M|Clean release.', 'T|Oh, that’s lovely out of the hand.', 'M|She’s been practising.', 'T|Perfect weight. Perfect!', 'M|Tidy.'],
  soft: ['M|Gentle. Possibly too gentle.', 'T|She’s put it down to sleep.', 'M|I’ve posted faster letters.'],
  wild: ['T|Bit hot, that!', 'M|All arm, no manners.', 'T|Off it goes. Goodbye!'],
  begin: ['T|Here we go again!', 'M|Una Brack, in the hack.', 'T|Brooms ready!', 'M|One stone. One broom.', 'T|I’ve a good feeling about this one.', 'M|You said that last time.'],
  chain5: ['T|Five in a row!', 'M|She’s warming up.', 'T|It’s like Christmas down there!', 'M|That’s most of the brass section.'],
  chain10: ['T|Ten! Ten, Morven!', 'M|I’ve stopped counting. You count.', 'T|Somebody’s going to have to put all that back!'],
  chain20: ['T|I’ve run out of fingers!', 'M|Borrow mine.', 'T|This is getting silly. Don’t stop!'],
  bell: ['M|Bell.', 'T|Ding!', 'M|That one’s flat. It was always flat.'],
  seal: ['M|The seal would like it noted that it was asleep.', 'T|Sorry! Sorry, seal!', 'M|Seals remember faces, you know.', 'T|He helped! Did you see that? He helped!', 'M|That’s a formal complaint.'],
  hut: ['M|Somebody was in there.', 'T|That’s Hamish’s hut!', 'M|Hamish has another hut.', 'T|Any fish?', 'M|He’s waving. I think it’s waving.'],
  snowman: ['T|Down he goes!', 'M|He had a family.', 'T|That was my best hat!', 'M|A snowman has no natural enemies. Except this.'],
  barrel: ['T|Herring everywhere!', 'M|That was somebody’s supper.', 'T|Mind the fish!'],
  lantern: ['M|That’s thawed that one out.', 'T|Let there be light!', 'M|Pretty.'],
  gold: ['T|A gold one! She got a gold one!', 'M|That’ll pay for the roof.'],
  bank: ['T|Off the wall!', 'M|She meant that.', 'T|Did she mean that?', 'M|It’s only off if you don’t say it was on purpose.'],
  stone: ['T|Granite on granite!', 'M|That’s one of hers from last week.', 'T|Off you go, old friend!', 'M|Lovely sound. Like a kettle having an idea.'],
  crack: ['T|Over the crack!', 'M|Don’t look down.', 'T|Wheee!', 'M|Tam.'],
  trip: ['M|Ah. It tripped.', 'T|Oh, the poor thing.', 'M|Faster over the cracks, Una.'],
  ramp: ['T|It’s flying! Is it meant to fly?', 'M|It’s granite, Tam. It’s falling slowly.'],
  push: ['T|She’s put her shoulder to it!', 'M|Is that allowed?', 'T|Nobody’s ever checked!'],
  vicar: ['V|Bless you. Off you go.', 'V|I saw nothing. Neither did He.', 'M|The vicar has intervened.', 'V|Up and at it.'],
  goat: ['T|The goat’s got it!', 'M|Bailiff disagrees with where it was.', 'T|Good lad!', 'M|He does that to the postman.'],
  relay: ['T|They’re all pushing!', 'M|Whole village. One stone. No dignity.'],
  swan: ['M|Wait. It’s not done.', 'T|Look at it go. Slowly.'],
  dying: ['T|Come on, come on, come on...', 'M|Sweep, girl.', 'T|A bit more. A wee bit more!', 'M|It’s thinking about it.', 'T|Don’t you dare stop!', 'M|I can’t look. Tell me when.', 'T|It’s stopping. It’s not stopping. It’s stopping.'],
  record: ['T|That’s the furthest yet!', 'M|Write that down.', 'T|A new record! Somebody ring something!', 'M|Well. I never. And I’ve been here for all of them.', 'T|Look how far that is! I can hardly see it!'],
  good: ['M|That’ll do nicely.', 'T|Well swept!', 'M|Respectable.', 'T|That’s herring in the bank!', 'M|Her gran’s smiling. Or it’s wind.'],
  poor: ['M|We’ll say no more about that one.', 'T|She was saving it.', 'M|It’s the taking part. Apparently.', 'T|Nearly! No. Not nearly.', 'M|Shorter than my patience.'],
  button: ['T|On the button! Dead centre!', 'M|You could hang a picture on that.', 'T|She’s stopped it on a sixpence!'],
  ring: ['M|In the house.', 'T|In the rings! That counts!', 'M|Shoes off, it’s in the house.'],
  nearly: ['T|So close! A yard more!', 'M|One more stroke would have done it.', 'T|Oh, I nearly had it. She nearly had it!'],
  avalanche: ['T|That’s the mountain! The mountain’s coming!', 'M|Technically that’s an own goal.'],
  great: ['M|There’s the great bell.', 'T|Feel that in your boots!'],
  call: ['T|Hear that? Look at them go!', 'M|The whole village heard that. So did the next one.'],
  crowd: ['M|I count thirty sweepers and a goat.', 'T|Who’s minding the village?', 'M|Nobody. It’s lovely and quiet.', 'T|There’s more of them every time I look!'],
  wind: ['T|Feel that wind! It’s behind her!', 'M|Hold your hat, Tam.'],
  cheese: ['M|That is a cheese.', 'T|The seals have noticed.', 'M|It’s a very good cheese.'],
  split: ['T|It’s broken!', 'M|No. Now there are three.'],
  two: ['T|I’m seeing double!', 'M|It’s two stones, Tam. Put your glasses back on.'],
  still: ['T|She’s thinking.', 'M|Let her think.', 'T|Shall I put the kettle on?', 'M|It’s been on since four.', 'T|Fifty-one years I’ve been doing this.', 'M|It feels longer.', 'T|Grand night for it.', 'M|You’re leaning on the microphone.', 'T|Do you ever wonder who’s listening?', 'M|The seals.'],
  shop: ['M|They’re selling something. Over by the kirk.', 'T|Ooh, is that new?', 'M|Never buy a broom on an empty stomach.'],
  spring: ['M|And there goes the ice.', 'T|Same every year. I always cry.', 'M|He does.'],
  old: ['T|It’s back! It’s come round again!', 'M|Stay in its line, Una. It’s the fastest ice there is.', 'T|Evening, old stone.'],
  home: ['T|Welcome back! We kept your seat.', 'M|You’ve been a while. We carried on.'],
}

/** Una, out loud, on the ice. */
export const shouts = ['U|Hurry hard! Hurry hard!', 'U|Hurry! Hurry hard!', 'U|Hard! Hurry hard!', 'U|Hurry hard, everybody!', 'G|Hurry hard!', 'M|Hurry hard!', 'T|Hurry hard!', 'V|Hurry hard!']

export const line = s => ({ who: s[0], text: s.slice(2) })

/** Every line with a stable id, for the recording scripts and the player. */
export function* everyLine() {
  for (const [book, pages] of Object.entries({ story, scene, asks, match, built, talk, extra, shouts: { all: shouts } })) for (const [key, list] of Object.entries(pages)) for (let i = 0; i < list.length; i++) yield { id: `${book}.${key}.${i}`, ...line(list[i]) }
}
