/** Biến đổi từ tiếng Anh: đủ để tra từ trong câu và tìm từ đang học trong câu ví dụ. */

const IRREGULAR = `be am is are was were been being
have has had having
do does did done doing
go goes went gone going
get gets got gotten getting
make makes made making
take takes took taken taking
come comes came coming
see sees saw seen seeing
know knows knew known
give gives gave given giving
find finds found
think thinks thought
tell tells told
feel feels felt
leave leaves left leaving
bring brings brought
begin begins began begun beginning
keep keeps kept
hold holds held
write writes wrote written writing
stand stands stood
hear hears heard
let lets letting
mean means meant
set sets setting
meet meets met
run runs ran running
pay pays paid
sit sits sat sitting
speak speaks spoke spoken
lie lies lay lain lying
lead leads led
read reads reading
grow grows grew grown
lose loses lost losing
fall falls fell fallen
send sends sent
build builds built
understand understands understood
draw draws drew drawn
break breaks broke broken
spend spends spent
cut cuts cutting
rise rises rose risen rising
drive drives drove driven driving
buy buys bought
wear wears wore worn
choose chooses chose chosen choosing
eat eats ate eaten
sleep sleeps slept
sell sells sold
teach teaches taught
catch catches caught
win wins won winning
forget forgets forgot forgotten forgetting
fight fights fought
throw throws threw thrown
drink drinks drank drunk
sing sings sang sung
swim swims swam swum swimming
fly flies flew flown
ride rides rode ridden riding
shake shakes shook shaken shaking
hide hides hid hidden hiding
steal steals stole stolen
stick sticks stuck
wake wakes woke woken waking
spin spins spun spinning
swing swings swung
sting stings stung
cling clings clung
creep creeps crept
dwell dwells dwelt dwelled
weep weeps wept
sweep sweeps swept
slide slides slid sliding
sling slings slung
spit spits spat spitting
stride strides strode stridden striding
strike strikes struck striking
string strings strung
strive strives strove striven striving
swear swears swore sworn
tear tears tore torn
weave weaves wove woven weaving
wind winds wound
wring wrings wrung
arise arises arose arisen arising
bind binds bound
bleed bleeds bled
breed breeds bred
flee flees fled fleeing
forbid forbids forbade forbidden forbidding
foresee foresees foresaw foreseen foreseeing
grind grinds ground
kneel kneels knelt kneeled
lay lays laid laying
lean leans leant leaned
leap leaps leapt leaped
mislead misleads misled
overtake overtakes overtook overtaken overtaking
overthrow overthrows overthrew overthrown
rid rids ridding
shed sheds shedding
shine shines shone shining
shrink shrinks shrank shrunk
slay slays slew slain
sow sows sowed sown
speed speeds sped speeding
spill spills spilt spilled
spoil spoils spoilt spoiled
stink stinks stank stunk
tread treads trod trodden
undergo undergoes underwent undergone undergoing
undertake undertakes undertook undertaken undertaking
upset upsets upsetting
withdraw withdraws withdrew withdrawn withdrawing
withstand withstands withstood
bid bids bidding
burst bursts bursting
cast casts casting
thrust thrusts thrusting
bear bears bore borne bearing
spring springs sprang sprung springing
feed feeds fed
lend lends lent
hit hits hitting
hurt hurts
cost costs
put puts putting
shut shuts shutting
quit quits quitting
split splits splitting
spread spreads
bet bets betting
burn burns burnt burned
learn learns learnt learned
dream dreams dreamt dreamed
bend bends bent
dig digs dug digging
hang hangs hung
light lights lit
seek seeks sought
shoot shoots shot
sink sinks sank sunk
blow blows blew blown
freeze freezes froze frozen freezing
bite bites bit bitten biting
deal deals dealt
overcome overcomes overcame overcoming
become becomes became becoming
good better best
bad worse worst
far further furthest farther farthest
little less least
many more most
child children
man men
woman women
person people
foot feet
tooth teeth
mouse mice
life lives
wife wives
knife knives
leaf leaves
half halves
shelf shelves
thief thieves
loaf loaves
self selves
phenomenon phenomena
criterion criteria
analysis analyses
crisis crises
basis bases
hypothesis hypotheses
this these
that those
I me my mine myself
he him his himself
she her hers herself
we us our ours ourselves
they them their theirs themselves
you your yours yourself yourselves
it its itself
who whom whose
can could
will would
shall should
may might
a an`;

const FORM_TO_LEMMAS = new Map<string, string[]>();
const LEMMA_TO_FORMS = new Map<string, string[]>();
for (const row of IRREGULAR.split("\n")) {
  const forms = row.split(" ").map((f) => f.toLowerCase());
  LEMMA_TO_FORMS.set(forms[0]!, forms);
  for (const f of forms.slice(1)) {
    const known = FORM_TO_LEMMAS.get(f);
    if (known) known.push(forms[0]!);
    else FORM_TO_LEMMAS.set(f, [forms[0]!]);
  }
}

const VOWEL = /[aeiou]/;

/** Các dạng có thể gặp của một từ gốc. Có thể dư vài dạng không tồn tại, không ảnh hưởng khi tìm. */
export function inflections(lemma: string): string[] {
  const w = lemma.toLowerCase();
  // Từ ghép có gạch nối chia ở phần cuối: fine-tune, fine-tuned; pop-up, pop-ups.
  const hy = /^([a-z]+(?:-[a-z]+)*-)([a-z]{2,})$/.exec(w);
  if (hy) return [...new Set([w, ...inflections(hy[2]!).map((f) => hy[1] + f)])];
  const out = new Set<string>([w, ...(LEMMA_TO_FORMS.get(w) ?? [])]);
  if (!/^[a-z]+$/.test(w) || w.length < 2) return [...out];
  const last = w.at(-1)!;
  const prev = w.at(-2)!;
  if (/(?:s|x|z|ch|sh|o)$/.test(w)) out.add(`${w}es`);
  out.add(`${w}s`);
  if (last === "y" && !VOWEL.test(prev)) {
    const stem = w.slice(0, -1);
    ["ies", "ied", "ier", "iest"].forEach((e) => out.add(stem + e));
    out.add(`${w}ing`);
  } else if (last === "e") {
    ["d", "r", "st"].forEach((e) => out.add(w + e));
    out.add(w.endsWith("ie") ? `${w.slice(0, -2)}ying` : `${w.slice(0, -1)}ing`);
    if (w.endsWith("ee")) out.add(`${w}ing`);
  } else {
    ["ed", "ing", "er", "est"].forEach((e) => out.add(w + e));
    if (/[^aeiou][aeiou][bdfgklmnprtvz]$/.test(w) || /^[aeiou][bdgmnpt]$/.test(w)) {
      ["ed", "ing", "er", "est"].forEach((e) => out.add(w + last + e));
    }
  }
  return [...out];
}

/** Từ gốc có thể có của một dạng gặp trong câu, theo thứ tự khả năng. */
export function lemmaCandidates(form: string): string[] {
  const w = form.toLowerCase().replace(/[’]/g, "'").replace(/'s$|s'$/, (m) => (m === "s'" ? "s" : ""));
  const out: string[] = [w];
  const add = (s: string) => {
    if (s.length > 1 && !out.includes(s)) out.push(s);
  };
  (FORM_TO_LEMMAS.get(w) ?? []).forEach(add);
  if (w.endsWith("ies")) add(`${w.slice(0, -3)}y`);
  if (w.endsWith("ied")) add(`${w.slice(0, -3)}y`);
  if (w.endsWith("ier")) add(`${w.slice(0, -3)}y`);
  if (w.endsWith("iest")) add(`${w.slice(0, -4)}y`);
  if (w.endsWith("ily")) add(`${w.slice(0, -3)}y`);
  if (/(?:s|x|z|ch|sh|o)es$/.test(w)) add(w.slice(0, -2));
  if (w.endsWith("s") && !w.endsWith("ss")) add(w.slice(0, -1));
  for (const suffix of ["ed", "ing", "er", "est"]) {
    if (w.endsWith(suffix) && w.length > suffix.length + 2) {
      const stem = w.slice(0, -suffix.length);
      add(stem);
      add(`${stem}e`);
      if (stem.at(-1) === stem.at(-2)) add(stem.slice(0, -1));
      if (suffix === "ing" && stem.endsWith("y")) add(`${stem.slice(0, -1)}ie`);
    }
  }
  if (w.endsWith("ly") && w.length > 4) {
    add(w.slice(0, -2));
    if (w.endsWith("bly")) add(`${w.slice(0, -1)}e`);
  }
  return out;
}

const PLACEHOLDER = /^(?:someone|somebody|something|somewhere|one's|someone's|sb|sth|doing|do|-ing|\+|…|\.\.\.)$/i;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Tìm từ hoặc cụm đang học trong câu, kể cả khi đã chia dạng. Trả về vị trí đầu và cuối. */
export function findTarget(sentence: string, target: string): [number, number] | null {
  const text = sentence.replace(/[’]/g, "'");
  const tokens = target
    .replace(/\([^)]*\)/g, " ")
    .replace(/[’]/g, "'")
    .replace(/[?.!,]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  while (tokens.length > 1 && PLACEHOLDER.test(tokens.at(-1)!)) tokens.pop();
  // "do" đứng đầu là động từ thật (do up, do without), không phải chỗ trống như "doing" ở cuối.
  while (tokens.length > 1 && PLACEHOLDER.test(tokens[0]!) && !/^do$/i.test(tokens[0]!)) tokens.shift();
  if (tokens.length === 0) return null;
  const parts = tokens.map((t, i) => {
    if (PLACEHOLDER.test(t) && i > 0) return "[\\w']+(?: [\\w']+)?";
    if (/^(?:my|your|his|her|one's)$/i.test(t)) return "(?:my|your|his|her|our|their|one's)";
    const forms = inflections(t).sort((a, b) => b.length - a.length).map(escape);
    // "be" có thể nằm trong dạng rút gọn: I'm stuck, she's good at…
    return t.toLowerCase() === "be" ? `(?:${forms.join("|")}|'m|'s|'re)` : `(?:${forms.join("|")})`;
  });
  const attempt = (list: string[]) => {
    const body = list.map((p, i) => (i === 0 ? p : `(?:\\s+(?:\\w+ly|really|just|so|always|never|not))?\\s+${p}`)).join("");
    return new RegExp(`(?<![\\w])${body}(?![\\w])`, "i").exec(text) ?? new RegExp(`(?<=\\w)${body}(?![\\w])`, "i").exec(text);
  };
  const m = attempt(parts) ?? (tokens[0]!.toLowerCase() === "be" && parts.length > 1 ? attempt(parts.slice(1)) : null);
  return m ? [m.index, m.index + m[0].length] : null;
}
