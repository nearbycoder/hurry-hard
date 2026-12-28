# The upgrades, typed once: name, text, tab, cost, growth, ranks, reach, winter, after.
# Writes src/catalogue.blood.   python3 tools/catalogue.py
T='throw stone broom crew fjord glide carnage village'.split()
U=[
# key name text tab cost growth most reach winter after
('LONG_SLIDE', 'Long Slide', 'Una leaves the hack faster. Every rank adds 6% to delivery pace.', 0, 20, 1.75, 20, 0, 0, None),
('MITTENS', 'Waxed Mittens', 'The clean-release mark is twice as wide, and a clean release leaves 15% faster.', 0, 120, 1, 1, 100, 0, None),
('GOOD_EYE', "Gran's Good Eye", 'The aiming line reaches three times as far and bends with the turn.', 0, 90, 1, 1, 100, 0, None),
('HANDLE', 'Turned Handle', 'Put a turn on the stone. A turning stone keeps its pace 12% longer.', 0, 180, 1, 1, 140, 0, 'GOOD_EYE'),
('RUN_UP', 'Running Start', 'Una takes a proper run at the hack. A fifth more pace.', 0, 120, 1, 1, 100, 0, None),
('SECOND_PUSH', 'Second Push', 'Once a throw, when the stone is dying, Una puts her shoulder to it.', 0, 1800.0, 1, 1, 380, 0, 'RUN_UP'),
('SHOULDER', 'Whole Shoulder', 'The push is two thirds stronger, and she gets two of them.', 0, 60000, 1, 1, 1200, 2, 'SECOND_PUSH'),
('GOAT_SLEDGE', 'Goat-Drawn Hack', 'Bailiff tows the stone out of the hack. A quarter more pace, no dignity.', 0, 60000, 1, 1, 1200, 2, 'SECOND_PUSH'),
('DOUBLE', 'Double Delivery', 'Two stones at once. The second runs in the wake of the first and scores for itself.', 0, 484000.0, 1, 1, 3500, 3, 'SHOULDER'),
('POLISH', 'Polished Band', 'The running band is polished again. Each rank takes 4% off the friction.', 1, 30, 1.7, 15, 40, 0, None),
('RING_ON', 'Ring On', 'Every bell the stone rings gives back a little pace.', 1, 130, 1, 1, 120, 0, None),
('RUNNERS', 'Steel Runners', 'Frost and slush lose two thirds of their grip on the stone.', 1, 1200, 1, 1, 420, 0, None),
('SPRINGS', 'Crack Springs', 'The stone clears cracks at any pace, flies further and lands running.', 1, 1200, 1, 1, 420, 0, None),
('WARM_HEART', 'Warm Heart', 'A hot coal in the handle. The stone melts a little of its own film.', 1, 6500, 1, 1, 600, 1, None),
('SECOND_WIND', 'Second Wind', 'At every fifth link of a chain the stone surges.', 1, 6500, 1, 1, 600, 1, None),
('HARD_EDGE', 'Hard Edge', 'Light things no longer slow the stone, and they fly on to hit whatever is behind them.', 1, 62000, 1, 1, 1300, 2, None),
('ECHO', 'Echo', 'Stones you strike run on harder, hit things for you and pay two and a half times as much.', 1, 62000, 1, 1, 1300, 2, None),
('BRISTLES', 'Fresh Bristles', 'The broom melts ice faster. 12% more for each rank.', 2, 30, 1.5, 20, 30, 0, None),
('LONG_HANDLE', 'Long Handle', 'The broom reaches further to each side and lays its film well ahead.', 2, 220, 1, 1, 130, 0, 'BRISTLES'),
('MORE_STRAW', 'Twelve More Straws', 'Half as much width again to every stroke, and a little more melt.', 2, 220, 1, 1, 130, 0, 'BRISTLES'),
('PORRIDGE', 'Proper Porridge', 'Twice the breath for hard scrubbing.', 2, 700, 1, 1, 240, 0, None),
('GROOVE', 'In the Groove', 'Keep a steady rhythm and the broom starts to steam: up to three quarters more melt.', 2, 700, 1, 1, 240, 0, None),
('SALT', 'Pinch of Salt', 'What you sweep stays wet three times as long, and a little slicker.', 2, 2400, 1, 1, 420, 0, 'LONG_HANDLE'),
('FIRM_WRIST', 'Firm Wrist', 'The stone answers the broom 30% more sharply and straightens up when told. Glancing off a bank costs it half as much.', 2, 2400, 1, 1, 420, 0, 'LONG_HANDLE'),
('SCRAPER', 'Ice Scraper', 'The broom turns frost and slush into plain ice as it goes.', 2, 50000, 1, 1, 1000, 2, 'GROOVE'),
('KETTLE_WATER', 'Kettle Water', 'In full groove the film runs hot: the stone barely curls and barely slows.', 2, 50000, 1, 1, 1000, 2, 'GROOVE'),
('GRAN', 'Gran Effie', 'Joins the crew. Sweeps dead ahead, slow and wide, and never tires.', 3, 55, 1, 1, 70, 0, None),
('TWINS', 'Pip and Dot', 'Join the crew. They sweep in all directions and ring any bell you miss.', 3, 480, 1, 1, 240, 0, 'GRAN'),
('VICAR', 'The Vicar', 'Joins the crew. Once a throw, when all seems lost, he intervenes.', 3, 3000.0, 1, 1, 450, 1, 'TWINS'),
('BAILIFF', 'Bailiff the Goat', 'Joins the crew. Butts the stone up the fjord whenever it annoys him.', 3, 8100.0, 1, 1, 700, 1, 'TWINS'),
('ANDERS', 'Big Anders', 'Joins the crew. Clears huts, drifts and snowmen out of the way by walking into them.', 3, 39600.0, 1, 1, 1200, 2, 'VICAR'),
('POSTMISTRESS', 'The Postmistress', 'Joins the crew. Runs far ahead with the mail, and word of you. Every purse grows by a quarter.', 3, 92400.0, 1, 1, 1800, 2, 'BAILIFF'),
('OLAF', 'Olaf and his Squeezebox', 'Joins the crew. Plays while he sweeps, so the groove never fades.', 3, 220000.0, 1, 1, 2600, 3, 'ANDERS'),
('PRACTICE', 'Tuesday Practice', 'The whole crew sweeps harder. 16% more for each rank.', 3, 140, 1.52, 20, 90, 0, 'GRAN'),
('WHISTLE', "Shepherd's Whistle", '"Hurry hard!" is ready again in half the time.', 3, 1600, 1, 1, 330, 0, 'GRAN'),
('FLASKS', 'Hot Flasks', '"Hurry hard!" lasts twice as long.', 3, 1600, 1, 1, 330, 0, 'GRAN'),
('DRILL_BOOK', 'The Drill Book', 'Teaches the crew to hold a formation: Vee, Line, Fan or Wall.', 3, 10800.0, 1, 1, 800, 1, 'PRACTICE'),
('SUNDAY_BEST', 'Sunday Best', 'Six more villagers turn out to sweep with every rank.', 3, 12000, 1.8, 10, 1100, 1, 'VICAR'),
('MARKET', 'Herring Market', 'Every purse fetches 25% more for each rank.', 4, 44, 1.5, 25, 60, 0, None),
('LOUD_BELLS', 'Louder Bells', 'Bells pay two and a half times as much.', 4, 140, 1, 1, 90, 0, None),
('TALLY', 'Tally Board', 'Every link in a chain is worth 20% more than the last, up from 12%.', 4, 420, 1, 1, 200, 0, None),
('LONG_BREATHS', 'Held Breath', 'Chains wait half as long again for the next link.', 4, 420, 1, 1, 200, 0, None),
('PAINTED_HOUSE', 'Painted House', 'The village paints rings where it thinks the stone will stop. Stop in them for a bonus.', 4, 320, 1, 1, 150, 0, None),
('LEAVE_IT', 'Leave It Lie', 'Old stones pay three times as much, and the children push them back into good places.', 4, 320, 1, 1, 150, 0, None),
('WORN_LINE', 'Worn Line', 'Your longest throw wears a groove in the ice. Follow it and the stone runs easier.', 4, 5200, 1, 1, 500, 1, None),
('LAMPLIGHTER', 'Lamplighter', 'Lanterns you free stay lit all winter and pay again each time you pass.', 4, 5200, 1, 1, 500, 1, None),
('SEAL_FISH', 'Fish for the Seals', 'Seals shove twice as hard, pay four times as much and look almost pleased.', 4, 140, 1, 1, 90, 0, None),
('RAMPS', "Joiner's Ramps", 'More ramps on the ice, and every metre in the air pays.', 4, 45000, 1, 1, 1000, 2, None),
('BEDSHEET', 'Borrowed Bedsheet', 'A sail for the stone. It fills whenever the wind is behind you.', 4, 45000, 1, 1, 1000, 2, None),
('GREAT_BELLS', 'Great Bells', 'A great bell every 250 metres. Passing one pays a tenth of the purse so far.', 4, 176000.0, 1, 1, 2400, 3, 'RAMPS'),
('QUIET_ICE', 'Quiet Ice', 'Glide. While the stone touches nothing, it steadily loses its friction.', 5, 1600.0, 1, 1, 0, 1, None),
('FEATHER', 'Feather Strokes', 'Glide. Slow, even sweeping counts as hard sweeping and takes a third of the breath.', 5, 3500.0, 1, 1, 0, 1, None),
('GLASS_ROAD', 'Glass Road', 'Glide. Swept ice is slicker than water has any right to be, and stays so after it freezes.', 5, 9400.0, 1, 1, 0, 1, 'QUIET_ICE'),
('LINE_SENSE', 'Line Sense', 'Glide. A perfect line glows on the ice. On it, a third less friction.', 5, 33000.0, 1, 1, 0, 2, 'FEATHER'),
('BOTTOMLESS', 'Bottomless Lungs', 'Glide. Breath never runs out.', 5, 57200.0, 1, 1, 0, 2, 'FEATHER'),
('SWAN', 'Swan Song', 'Glide. A dying stone finds a second, slower life.', 5, 110000.0, 1, 1, 0, 2, 'GLASS_ROAD'),
('SILENCE', 'Silence', 'Glide. Distance pays triple whenever the stone has touched nothing for four seconds.', 5, 209000.0, 1, 1, 0, 3, 'LINE_SENSE'),
('MIRROR_ICE', 'Mirror Ice', 'Glide. Whole reaches of the fjord freeze black.', 5, 374000.0, 1, 1, 0, 3, 'SWAN'),
('MOMENTUM', 'Momentum', 'Carnage. Everything the stone hits makes it faster.', 6, 1600.0, 1, 1, 0, 1, None),
('POWDER', 'Powder Snow', 'Carnage. Things burst, and the pieces set off their neighbours.', 6, 3500.0, 1, 1, 0, 1, None),
('WRECKER', 'Wrecking Season', 'Carnage. Huts and drifts no longer stop the stone. They stop existing.', 6, 9400.0, 1, 1, 0, 1, 'MOMENTUM'),
('PINBALL', 'Pinball', 'Carnage. Snowbanks throw the stone back faster than it came.', 6, 33000.0, 1, 1, 0, 2, 'POWDER'),
('REBUILD', 'Rebuilding', 'Carnage. The children build snowmen twice as fast as you can flatten them.', 6, 57200.0, 1, 1, 0, 2, 'POWDER'),
('CHIPS', 'Chips off the Block', 'Carnage. Every eighth link knocks a spare stone loose to run beside you.', 6, 110000.0, 1, 1, 0, 2, 'WRECKER'),
('BOUNTY', 'Bounty', 'Carnage. Chain bonuses count double.', 6, 209000.0, 1, 1, 0, 3, 'PINBALL'),
('AVALANCHE', 'Avalanche', 'Carnage. A chain of twelve brings the mountain down behind you.', 6, 374000.0, 1, 1, 0, 3, 'CHIPS'),
('WORK_SONG', 'Work Song', 'Village. The crew sweeps in time with you: your groove is theirs.', 7, 1600.0, 1, 1, 0, 1, None),
('ERRANDS', 'Errands', 'Village. The crew reaches out and rings, lights or topples whatever you miss.', 7, 3500.0, 1, 1, 0, 1, None),
('RELAY', 'Relay', 'Village. When the stone stops, everyone pushes it off again. Once.', 7, 9400.0, 1, 1, 0, 1, 'WORK_SONG'),
('BIG_SHOUT', 'Big Shout', 'Village. "Hurry hard!" shoves the stone as well.', 7, 33000.0, 1, 1, 0, 2, 'ERRANDS'),
('SOUP', 'Endless Soup', 'Village. The crew works as though you were always shouting, and the stone runs a seventh easier for it.', 7, 57200.0, 1, 1, 0, 2, 'WORK_SONG'),
('SUNDAY_SCHOOL', 'Sunday School', 'Village. Twenty children, all with brooms.', 7, 110000.0, 1, 1, 0, 2, 'RELAY'),
('MANY_HANDS', 'Many Hands', 'Village. Each person on the ice adds 1% to every purse.', 7, 209000.0, 1, 1, 0, 3, 'SUNDAY_SCHOOL'),
('HUMAN_WALL', 'Human Wall', 'Village. The crowd lines the banks and hands the stone back to the middle.', 7, 374000.0, 1, 1, 0, 3, 'BIG_SHOUT'),
# What each of them does once they have found their feet. One or the other.
('GRAN_REST', 'Gran Takes Over', 'Whenever you lift your broom, Gran sweeps five times as hard. Steer, rest, steer.', 3, 2600, 1, 1, 520, 1, 'GRAN'),
('GRAN_DUET', 'Elbows Together', 'Gran sweeps right beside your broom, in time with it. While you scrub, the stone loses a tenth less pace.', 3, 2600, 1, 1, 520, 1, 'GRAN'),
('TWIN_DARES', 'Double Dares', 'Pip and Dot run twice as far for a bell, twice as often, and every one they ring is two links.', 3, 9000, 1, 1, 850, 1, 'TWINS'),
('TWIN_TRAIN', 'Skate Train', 'Pip and Dot stop sweeping, hang on behind the stone and push for as long as a chain lasts.', 3, 9000, 1, 1, 850, 1, 'TWINS'),
('TWO_HYMNS', 'Two Hymns', 'The Vicar intervenes twice in a throw instead of once.', 3, 24000, 1, 1, 1100, 2, 'VICAR'),
('ON_YOUR_WORD', 'On Your Word', 'The Vicar waits for your first "Hurry hard!" and then heaves. The slower the stone, the bigger the heave: up to 80% of launch pace.', 3, 24000, 1, 1, 1100, 2, 'VICAR'),
('HUNGRY_GOAT', 'Hungry Goat', 'Every link in a chain brings the next butt a second nearer.', 3, 40000, 1, 1, 1500, 2, 'BAILIFF'),
('BORED_GOAT', 'Bored Goat', 'The longer the stone touches nothing, the harder Bailiff butts it: three times as hard after ten seconds.', 3, 40000, 1, 1, 1500, 2, 'BAILIFF'),
('OVERARM', 'Overarm Anders', 'What Big Anders clears he throws up the ice. Each one sets off six more things.', 3, 110000, 1, 1, 2200, 3, 'ANDERS'),
('BROAD_BACK', 'Broad Back', 'Big Anders walks in front and breaks the wind. Half the drag at high speed.', 3, 110000, 1, 1, 2200, 3, 'ANDERS'),
('REGISTERED', 'Registered Post', 'Every 100 metres of a throw adds 2% to its purse, up to 60%.', 3, 180000, 1, 1, 2800, 3, 'POSTMISTRESS'),
('ROUNDS', 'House to House', 'Every bell and lantern on a throw adds 1% to its purse, up to 60%.', 3, 180000, 1, 1, 2800, 3, 'POSTMISTRESS'),
('POLKA', 'Fast Polka', 'Olaf plays faster. Every link gives back a twelfth of a "Hurry hard!".', 3, 420000, 1, 1, 3600, 4, 'OLAF'),
('WALTZ', 'Slow Waltz', 'Olaf plays slower. While you hold the groove, the stone loses a seventh less pace.', 3, 420000, 1, 1, 3600, 4, 'OLAF'),
]
# key name text cost row col after(list)
K=[
('CAST_ON','Cast On','Every purse is a quarter bigger, for good.',1,0,3,[]),
('STRONG_ARMS','Strong Arms','Every throw leaves the hack 12% faster.',2,1,2,['CAST_ON']),
('NEST_EGG','Biscuit Tin','Each winter opens with herring already in the tin.',2,1,4,['CAST_ON']),
('INVITATION','Standing Invitation','The whole crew sweeps 40% harder, and turns up without being asked.',3,1,3,['CAST_ON']),
('TIDY_SHED','Tidy Shed','Opens the broom rack: Hog Bristle, Barn Broom and Heather Besom.',2,2,1,['STRONG_ARMS']),
('STONE_SHED','Stone Shed','Two more stones: the Skipper hops, the Kettle melts.',3,2,2,['STRONG_ARMS']),
('OLD_HANDS','Old Hands','Keep a third of your practice and polish when the ice goes out.',4,2,3,['INVITATION']),
('WHOLESALE','Wholesale','Everything in the village costs a fifth less.',4,2,4,['NEST_EGG']),
('NIGHT_SHIFT','Night Shift','The village keeps throwing while you rest. Pay while away doubles.',3,2,5,['NEST_EGG']),
('THICK_SOCKS','Thick Socks','A third more breath, and it comes back twice as fast.',4,3,0,['TIDY_SHED']),
('SPLIT_GRAIN','Split Grain','A stone that breaks in three and is better for it.',5,3,1,['TIDY_SHED','STONE_SHED']),
('FINE_GRANITE','Fine Granite','A tenth less friction on every stone.',6,3,2,['STONE_SHED']),
('CHEESE_ROOM','Cheese Room','A stone that is a cheese. The seals have views on this.',5,3,3,['OLD_HANDS']),
('FROZEN_IN','Frozen In','Old stones survive the thaw and wait where they lay.',6,3,4,['WHOLESALE','OLD_HANDS']),
('LONG_NIGHTS','Long Nights','The village will throw for a whole day while you are away.',4,3,5,['NIGHT_SHIFT']),
('RULE_BOOK','The Rule Book','Two more winters to choose from at every thaw, and all of them pay better.',5,3,6,['NIGHT_SHIFT']),
('CHORUS','Chorus','"Hurry hard!" is ready the moment the stone leaves the hack.',7,4,1,['SPLIT_GRAIN','FINE_GRANITE']),
('SAIL_LOFT','Sail Loft','A stone with a mast. Wind finds it anywhere on the fjord.',8,4,2,['FINE_GRANITE']),
('GOLDEN_LANTERNS','Golden Lanterns','Now and then a lantern burns gold and pays ten times over.',7,4,3,['CHEESE_ROOM']),
('SECOND_NATURE','Second Nature','The worn line survives the thaw, whatever shape the fjord takes.',7,4,4,['FROZEN_IN']),
('FISH_SUPPER','Fish Supper','Every fourth throw is for supper and pays triple.',8,4,5,['LONG_NIGHTS','RULE_BOOK']),
('TRUE_BELIEVER','True Believer','Your creed costs half as much and its stone and broom come at once.',10,5,2,['SAIL_LOFT','CHORUS']),
('DEEP_WINTER','Deep Winter','Every broom melts a third more ice.',10,5,3,['GOLDEN_LANTERNS']),
('FOLLOWING_WIND','Following Wind','The wind is always at your back.',11,5,4,['SECOND_NATURE']),
('BOTH_VILLAGES','Both Villages','Over Skerry turns out as well. Forty more sweepers, in the other colours.',14,6,3,['TRUE_BELIEVER','DEEP_WINTER','FOLLOWING_WIND']),
('CAST_OFF','Cast Off','The gansey is finished. Every purse doubles.',20,7,3,['BOTH_VILLAGES']),
]
def up(i,u):
    k,n,t,tab,c,g,m,r,w,a=u
    ids={x[0]:j for j,x in enumerate(U)}
    creed=tab-4 if tab>4 else 0
    return f'''/// {n} | {t}
pub const UP_{k}: u64 = {i}
''', f'    if id == UP_{k} {{ return Deal {{ tab: {tab}, creed: {creed}, cost: {float(c)}, growth: {float(g)}, most: {m}, reach: {float(r)}, winter: {w}, after: {ids[a]+1 if a else 0}, rival: {ids[rival[k]]+1 if k in rival else 0} }} }}\n'
F=[('MITTENS', 'RUN_UP'), ('SHOULDER', 'GOAT_SLEDGE'), ('RUNNERS', 'SPRINGS'), ('WARM_HEART', 'SECOND_WIND'), ('HARD_EDGE', 'ECHO'), ('LONG_HANDLE', 'MORE_STRAW'), ('GROOVE', 'PORRIDGE'), ('SALT', 'FIRM_WRIST'), ('SCRAPER', 'KETTLE_WATER'), ('WHISTLE', 'FLASKS'), ('LOUD_BELLS', 'SEAL_FISH'), ('TALLY', 'LONG_BREATHS'), ('PAINTED_HOUSE', 'LEAVE_IT'), ('WORN_LINE', 'LAMPLIGHTER'), ('RAMPS', 'BEDSHEET'), ('SILENCE', 'MIRROR_ICE'), ('BOUNTY', 'AVALANCHE'), ('MANY_HANDS', 'HUMAN_WALL'),
   ('GRAN_REST', 'GRAN_DUET'), ('TWIN_DARES', 'TWIN_TRAIN'), ('TWO_HYMNS', 'ON_YOUR_WORD'), ('HUNGRY_GOAT', 'BORED_GOAT'), ('OVERARM', 'BROAD_BACK'), ('REGISTERED', 'ROUNDS'), ('POLKA', 'WALTZ')]
rival={}
for a,b in F: rival[a]=b; rival[b]=a
A=[up(i,u) for i,u in enumerate(U)]
kid={x[0]:j for j,x in enumerate(K)}
s='''namespace sim

// Everything the village sells for herring, and everything Gran will knit for
// stitches. The doc comment above each id is what the player reads.
@derive(Copy)
pub struct Deal {
    tab: u64 = 0
    creed: u64 = 0
    cost: f64 = 0.0
    growth: f64 = 1.0
    most: u64 = 1
    // Needs: metres reached, winters finished, and another upgrade (id + 1).
    reach: f64 = 0.0
    winter: u64 = 0
    after: u64 = 0
    // The other half of an either/or (id + 1). Having one shuts out the other.
    rival: u64 = 0
}

pub const UPS: u64 = %d
pub const KNITS: u64 = %d

'''%(len(U),len(K))
s+=''.join(a for a,_ in A)
s+='\npub fn deal(id: u64) -> Deal {\n'+''.join(b for _,b in A)+'    Deal {}\n}\n\n'
s+='''// The gansey. Each piece needs any one of the pieces it hangs from.
@derive(Copy)
pub struct Knit {
    cost: u64 = 1
    row: u64 = 0
    col: u64 = 0
    // Up to three parents, as id + 1.
    a: u64 = 0
    b: u64 = 0
    c: u64 = 0
}

'''
for i,k in enumerate(K): s+=f'/// {k[1]} | {k[2]}\npub const KNIT_{k[0]}: u64 = {i}\n'
s+='\npub fn knit(id: u64) -> Knit {\n'
for k in K:
    p=[kid[x]+1 for x in k[6]]+[0]*3
    s+=f'    if id == KNIT_{k[0]} {{ return Knit {{ cost: {k[3]}, row: {k[4]}, col: {k[5]}, a: {p[0]}, b: {p[1]}, c: {p[2]} }} }}\n'
s+='    Knit {}\n}\n'
s+='''
/// Old Faithful | Plain granite, red handle. Does what the broom tells it.
pub const STONE_FAITHFUL: u64 = 0
/// The Skipper | Bounces as it runs. Hops cracks and slush, and every landing keeps a chain alive.
pub const STONE_SKIPPER: u64 = 1
/// The Iron Kettle | Always steaming. Melts its own film and hardly curls, but it is slow to start.
pub const STONE_KETTLE: u64 = 2
/// The Splitter | Breaks in three at the first good knock. The pieces score for you.
pub const STONE_SPLITTER: u64 = 3
/// The Cheese | Soft, slow and delicious. Seals chase it up the fjord and shove it along.
pub const STONE_CHEESE: u64 = 4
/// The Sailstone | Carries a mast. Gusts push it on; it steers like a boat.
pub const STONE_SAIL: u64 = 5
/// The Ailsa | Glide. The finest stone ever cut. Every second untouched makes it faster.
pub const STONE_AILSA: u64 = 6
/// The Anvil | Carnage. Three times the weight. Nothing on the ice can turn it.
pub const STONE_ANVIL: u64 = 7
/// The Drumstone | Village. The crew sweeps to its beat, and each beat moves it on.
pub const STONE_DRUM: u64 = 8
pub const STONE_KINDS: u64 = 9

/// Straw Broom | A broom.
pub const HEAD_STRAW: u64 = 0
/// Hog Bristle | Narrow and fierce. Melts twice as fast under half the width.
pub const HEAD_HOG: u64 = 1
/// Barn Broom | Enormous. Wets the whole road ahead, gently.
pub const HEAD_BARN: u64 = 2
/// Heather Besom | Its film freezes slowly and pulls the stone round hard.
pub const HEAD_HEATHER: u64 = 3
/// Silk Head | Glide. Leaves water like glass. A stone on it scarcely slows.
pub const HEAD_SILK: u64 = 4
/// The Flail | Carnage. The broom hits things too.
pub const HEAD_FLAIL: u64 = 5
/// Banner Broom | Village. The crew copies every stroke you make.
pub const HEAD_BANNER: u64 = 6
pub const HEAD_KINDS: u64 = 7

/// Gran Effie | Steady
pub const FOLK_GRAN: u64 = 0
/// Pip | Everywhere
pub const FOLK_PIP: u64 = 1
/// Dot | Everywhere else
pub const FOLK_DOT: u64 = 2
/// The Vicar | Intervenes
pub const FOLK_VICAR: u64 = 3
/// Bailiff | Goat
pub const FOLK_BAILIFF: u64 = 4
/// Big Anders | Through, not round
pub const FOLK_ANDERS: u64 = 5
/// The Postmistress | Ahead of you
pub const FOLK_POST: u64 = 6
/// Olaf | Musical
pub const FOLK_OLAF: u64 = 7
pub const FOLK_KINDS: u64 = 8

/// Vee | Everyone narrows the road to one deep wet line under the stone.
pub const FORM_VEE: u64 = 0
/// Line | Shoulder to shoulder on a wide road. A third more steering, and chains wait a quarter longer.
pub const FORM_LINE: u64 = 1
/// Fan | Strung out far ahead. A fifth less friction while the stone is fast, less water when it is slow.
pub const FORM_FAN: u64 = 2
/// Wall | Two files down the sides nudge the stone to the middle, and banks cost it no pace.
pub const FORM_WALL: u64 = 3
'''
open('src/catalogue.blood','w').write(s)
print(len(U),len(K))
