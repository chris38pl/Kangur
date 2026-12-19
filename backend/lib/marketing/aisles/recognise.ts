import { BRAND_MARK, type AisleWord } from "@/lib/marketing/aisles/dictionary";
import type { ShoppingCategory } from "@shared/shopping-categories";

/**
 * Finds the aisle of a product from its Polish name: a dictionary, a light stemmer and a few
 * rules, with no AI and no request. The site's aisle tool runs it in the browser and the app's
 * server runs it for a product typed by hand, so both give the same answer.
 *
 * "Inne" is better than a wrong aisle. When the name does not say enough, the answer is null:
 * "krem z dyni" is not a cosmetic and "otwieracz do wina" is not wine.
 */

const DIACRITICS: Record<string, string> = {
  ą: "a", ć: "c", ę: "e", ł: "l", ń: "n", ó: "o", ś: "s", ź: "z", ż: "z",
};

export const lower = (text: string) => text.toLocaleLowerCase("pl");
const plain = (text: string) => text.replace(/[ąćęłńóśźż]/g, (c) => DIACRITICS[c]);

/** What follows says what the product is for, or made of: "krem do rąk", "pierogi z mięsem". */
const LINKS: ReadonlySet<string> = new Set([
  "z", "ze", "do", "w", "we", "na", "dla", "bez", "od", "po", "pod", "o", "przy", "przed", "przeciw", "nad", "za",
]);

/** Another product follows: "chleb i masło". */
const JOINTS: ReadonlySet<string> = new Set(["i", "oraz", "lub", "albo", "plus", ",", ";", "/", "+"]);

/** Words that say nothing about the product. */
const FILLERS: ReadonlySet<string> = new Set([
  "jakieś", "jakiś", "jakąś", "jakies", "jakis", "kilka", "parę", "pare", "trochę", "troche",
  "może", "moze", "jeszcze", "też", "tez", "weź", "wez", "wziąć", "wziac", "kup", "kupić", "kupic",
  "dokupić", "dokupic", "zamówić", "zamowic", "proszę", "prosze", "najlepiej",
  "duże", "duży", "duża", "małe", "mały", "mała", "dobry", "dobra", "dobre",
  // A pack of something. "Paczki" is not here: without Polish letters it means doughnuts.
  "paczka", "paczkę", "paczke",
]);

/** Longest first, so "pomidorami" loses "ami" and not only "i". */
const ENDINGS = [
  "owymi", "owych", "owego", "owej", "ami", "ach", "ego", "emu", "ych", "ich", "ymi", "imi",
  "ów", "ow", "om", "em", "ią", "ię", "ie", "ia", "iu", "ii", "io", "ej", "ą", "ę",
  "a", "e", "i", "o", "u", "y",
];

/** Rough stem, enough to see that "pomidorów", "pomidory" and "pomidor" are one product. */
export function stem(word: string): string {
  let s = word;
  if (s.length > 3) {
    for (const ending of ENDINGS) {
      if (s.endsWith(ending) && s.length - ending.length >= 3) {
        s = s.slice(0, -ending.length);
        break;
      }
    }
  }
  // jajek → jajk, bułek → bułk, ogórek → ogórk: the "e" that disappears in other forms.
  if (s.length > 4) s = s.replace(/([^aeiouyąęó])e([kcń])$/, "$1$2");
  return s;
}

const plainStem = (word: string) => plain(stem(word));
const plainStems = (words: string) => new Set(words.split(", ").map(plainStem));

/**
 * The form of a product, not the product. Decides only when nothing else is said: "krem" is a
 * cosmetic, "krem z dyni" and "pasta gochujang" are something else.
 */
const FORMS = plainStems(
  "krem, pasta, płyn, proszek, tusz, tonik, odżywka, maska, pilnik, wkładki, maszynki, tabletki, " +
    "farba, taśma, klej, pędzel, nożyczki, rękawiczki, rękawice, węgiel, pianki, musy, syrop, guma",
);

/** Packaging and slices: "plastry boczku" and "worek ziemniaków" are the food in them. */
const CONTAINERS = plainStems(
  "plastry, plaster, plasterki, plasterek, worki, wiadro, wiaderko, kubek, miska, garnek, talerz, szklanki, kieliszki, łyżka, łyżeczki, lampka, pojemnik",
);

/** Say nothing about the aisle, so "krem 50 ml" and "pasta z Lidla" still say one word. */
const NEUTRAL: ReadonlySet<string> = new Set(
  ("x szt sztuk sztuka sztuki kg dag dkg deko g gr l ml litr litry op opak opakowanie opakowania paczka paczki " +
    "tani tania tanie zwykly zwykla zwykle nowy nowa nowe bialy biala biale czarny czarna czarne " +
    "maly mala male duzy duza duze sredni srednia srednie mini maxi wiekszy wieksza wieksze ten ta to te " +
    "biedronka biedronki biedronce lidl lidla lidlu dino rossmann rossmanna rossmannie kaufland kauflandu " +
    "auchan aldi netto carrefour zabka zabki hebe pepco promocja promocji").split(" "),
);

type Purpose = {
  /** Words it may follow. "Pasztet z królika" is meat, "siano dla królika" is not. */
  after: ReadonlySet<string>;
  word: RegExp;
  aisle: ShoppingCategory;
  /** Aisles that stay: "śruby do mebli" are for repairs, "ręczniki do rąk" for the house. */
  keeps?: ReadonlySet<ShoppingCategory>;
};

const EQUIPMENT: ReadonlySet<ShoppingCategory> = new Set(["household", "electronics", "diy"]);
/** "Frytki do piekarnika" are still chips. Salt and milk are not here: "sól do zmywarki", "mleczko do czyszczenia". */
const FOOD: readonly ShoppingCategory[] = ["frozen", "meat", "fish", "bakery", "vegetables", "fruit", "snacks"];
const USE = new Set(["do", "na", "pod", "po", "dla", "przed", "przy", "od", "przeciw"]);

/** "Masło do ciała" is not for bread and "szampon dla psa" is not for people. In plain letters. */
const PURPOSES: readonly Purpose[] = [
  {
    after: new Set(["dla"]),
    word: /^(?:ps(?:a|ow|iaka)|pies(?:ka|kow)|szczenia(?:ka|kow|t)|kot(?:a|ow|ka|kow)|koci(?:aka|akow|at)|krolik(?:a|ow)|chomik(?:a|ow)|swink(?:i|a)|papug(?:i)?|papuz(?:ki|ek)|ryb(?:ek)?|ptak(?:a|ow)|gryzoni(?:a)?|zwierzat|zwierzak(?:a|ow)|york(?:a|ow)|labradora|owczarka|jamnika|buldoga|mopsa)$/u,
    aisle: "pets",
  },
  { after: new Set(["dla"]), word: /^(?:niemowl|noworod|bobas|maluszk|wczesniak)/u, aisle: "baby" },
  { after: USE, word: /^(?:przewijani|karmieni|pokarm(?:u)?$)/u, aisle: "baby" },
  {
    after: USE,
    word: /^(?:kwiat(?:ow|y|ka|kow)|roslin|storczyk|trawnik|ogrod(?:u|ka)$|iglak|podlewani)/u,
    aisle: "garden",
    keeps: EQUIPMENT,
  },
  {
    after: USE,
    word: /^(?:wlos(?:y|ow)|twarz|cial(?:a|o)$|rak$|rece$|dloni|stop(?:y)?$|paznokc|ust(?:a)?$|demakijaz|makijaz|goleni|depilacj|kapiel|opalani|rzes|brwi|brod(?:y|e)$|zarost|higien|prysznic$|powiek|oczy$|zebow$|zeby$|cer(?:y|e)$|loki$|lokow$|piet(?:y)?$|pudru$|podkladu$)/u,
    aisle: "cosmetics",
    keeps: EQUIPMENT,
  },
  {
    after: USE,
    word: /^(?:prani(?:a|e)$|plukani|naczyn|podlog|szyb(?:y)?$|okien$|okna$|mebl|czyszczeni|sprzatani|wc$|toalet|zmywa(?:rk|rek|ni)|piekarnik|dywan|fug$|pralk|plam(?:y)?$|kurz|udrazniani|rur$|kamien|kafelk|parkiet|bialego$|kolor(?:u|ow|owych|owego)$|czarnego$|mop(?:a|ow)$|kibl|sedes|ubran|plesn|rdz(?:e|y)$|tluszcz|mrowk|karaluch|mole$|moli$|much(?:y)?$|osy$)/u,
    aisle: "cleaning",
    keeps: new Set([...EQUIPMENT, ...FOOD]),
  },
  { after: new Set(["do"]), word: /^(?:scian|sufit|elewacj|drewna$|metalu$|betonu$|glazur|terakot)/u, aisle: "diy", keeps: EQUIPMENT },
];

/** The same said with an adjective: "kuweta malarska", "nitka dentystyczna". In plain letters. */
const KINDS: readonly (readonly [RegExp, ShoppingCategory])[] = [
  [/^(?:malarsk|budowlan|umywalkow|prysznicow|zlewozmywakow)/u, "diy"],
  [/^ogrodow/u, "garden"],
  [/^(?:dentystyczn|kosmetyczn|zluszczajac)/u, "cosmetics"],
];

/** "Syrop na kaszel", "krople do nosa". Only when the product itself is not known: honey stays honey. */
const AILMENT =
  /^(?:kasz(?:el|lu)|katar|gardl|bol(?:e|u|i)?$|glow(?:y|e)$|goraczk|zgag|alergi|przeziebieni|odpornosc|sen$|uspokojeni|odcisk|opryszczk|oparzeni|siniak|stluczeni|hemoroid|grzybic|kac(?:a)?$|nos(?:a)?$|uszu$|oczu$|soczewek$|trawieni|zaparci|biegunk|zolad|ssani|komar|kleszcz|ran(?:y)?$|staw(?:y|ow)$|wzdeci|dezynfekcj)/u;
const REMEDY = /^przeciw(?:bol|kaszl|goracz|alerg|zapal|wirus|grzyb)/u;

/** "Olej silnikowy" and "płyn do spryskiwaczy": the app has no aisle for a car. */
const CAR = /^(?:aut(?:a|o|ka)$|samochod|silnik|spryskiwacz|chlodnic|opon|hamulc|felg)/u;

/** "Odebrać paczkę", "podlać kwiaty": a thing to do, not a product. In plain letters. */
const ERRAND =
  /^(?:odebrac|odbior|oddac|odda[jm]|zaniesc|zawiezc|zaplac|oplac|zadzwon|umow|wyrzuc|wysla|nadac|podlac|podlej|wyprowadz|posprzat|umyc|umyj|wyprac|zatank|naprawi|wymieni)/u;

/**
 * "cebulowe chipsy" are chips. A word that looks like an adjective decides only when no
 * noun in the phrase is known.
 */
const ADJECTIVE =
  /(?:ow(?:y|a|e|ych|ymi|ego|emu|ej|ą)|(?:n|cz|sk|ck)(?:ych|ymi|ego|emu)|ian(?:y|e|ych|ego|ej)|n(?:y|e|ej))$/u;
/** Never a noun, so on its own it says nothing: "serowych" may be chips, rolls or sauce. */
const ONLY_ADJECTIVE = /(?:ow(?:y|a|e|ych|ymi|ego|emu|ej|ą)|(?:n|cz|sk|ck)(?:ych|ymi|ego|emu))$|^(?:koci|psi)(?:a|e|ch|ego|ej|ą)?$/u;

/** What a brand comes in: "tymbark jabłko mięta" is a drink, "milka truskawkowa" a chocolate. */
const FLAVOURS: ReadonlySet<ShoppingCategory> = new Set(["fruit", "vegetables", "spices", "dairy"]);
/** Brands that also sell the thing itself: "krakus ogórki", "pudliszki kukurydza". */
const NOT_FLAVOURED: ReadonlySet<ShoppingCategory> = new Set(["meat", "fish", "frozen", "sauces"]);

type Entry = {
  phrase: string;
  stems: string[];
  plainStems: string[];
  aisle: ShoppingCategory;
};

export type AisleIndex = {
  exact: Map<string, ShoppingCategory>;
  plainExact: Map<string, ShoppingCategory>;
  /** By the first stem, so a long list does not read the whole dictionary for every word. */
  byStem: Map<string, Entry[]>;
  byPlainStem: Map<string, Entry[]>;
  /** Read letter by letter. "Płyn Ludwik": they decide when no product is named, and see brandWins. */
  brands: Map<string, ShoppingCategory>;
  /** Every longer word above by its first letter, to see through a typo. In plain letters. */
  words: Map<string, Set<string>>;
  stems: Set<string>;
};

type Phrase = {
  words: string[];
  /** The link in front of each word, null before the first one. */
  links: (string | null)[];
  /** How many words name the product itself: one in "krem do rąk". */
  head: number;
  /** Where the next product begins among them: "chleb i masło". */
  joints: number[];
  /** Every word, also the ones that are left out above. Plain letters. */
  all: string[];
};

function readPhrase(name: string): Phrase {
  const words: string[] = [];
  const links: (string | null)[] = [];
  const joints: number[] = [];
  const all: string[] = [];
  let link: string | null = null;
  let head: number | null = null;
  for (const [piece] of lower(name).matchAll(/[\p{L}\p{N}%]+|[,;/+(]/gu)) {
    if (piece === "(" || LINKS.has(piece)) {
      link = piece;
      // "do rosołu kurczak": nothing is named yet, so what follows is the product.
      if (words.length > 0) head ??= words.length;
    } else if (JOINTS.has(piece)) {
      if (head === null && words.length > 0) joints.push(words.length);
    } else {
      all.push(plain(piece));
      if (FILLERS.has(piece)) continue;
      words.push(piece);
      links.push(link);
    }
  }
  return { words, links, head: head ?? words.length, joints, all };
}

/** Shorter words are too close to each other to guess what somebody meant. */
const TYPO_LENGTH = 5;

/** Two neighbours swapped, or one letter missing, added or changed. */
function isOneSlip(typed: string, word: string): boolean {
  let i = 0;
  while (i < typed.length && typed[i] === word[i]) i += 1;
  if (typed[i] === word[i + 1] && typed[i + 1] === word[i] && typed.slice(i + 2) === word.slice(i + 2)) return true;
  // One other letter in a short word is another word: "guziki" are not "gaziki". Only "ó" and "u" are often mixed up.
  const sameSound = typed.length === word.length && ["ou", "uo"].includes(typed[i] + word[i]);
  if (Math.max(typed.length, word.length) < 7 && !sameSound) return false;
  return (
    typed.slice(i + 1) === word.slice(i + 1) || typed.slice(i + 1) === word.slice(i) || typed.slice(i) === word.slice(i + 1)
  );
}

/** "winogorna", "pieczrki": the name with its typos corrected, or null when there are none. */
function withoutTypos(index: AisleIndex, name: string): string | null {
  let changed = false;
  const corrected = plain(lower(name)).replace(/\p{L}+/gu, (word) => {
    if (word.length < TYPO_LENGTH || index.stems.has(word) || index.stems.has(plainStem(word))) return word;
    const close = [...(index.words.get(word[0]) ?? [])].filter((other) => isOneSlip(word, other));
    // Two different words are as close, so nobody knows which one it was.
    if (close.length === 0 || new Set(close.map(plainStem)).size > 1) return word;
    changed = true;
    return close[0];
  });
  return changed ? corrected : null;
}

export function buildAisleIndex(words: readonly AisleWord[]): AisleIndex {
  const index: AisleIndex = {
    exact: new Map(),
    plainExact: new Map(),
    byStem: new Map(),
    byPlainStem: new Map(),
    brands: new Map(),
    words: new Map(),
    stems: new Set(),
  };
  const learn = (text: string) => {
    for (const word of plain(text).match(/\p{L}+/gu) ?? []) {
      index.stems.add(plainStem(word)).add(word);
      if (word.length < TYPO_LENGTH) continue;
      const there = index.words.get(word[0]);
      if (there) there.add(word);
      else index.words.set(word[0], new Set([word]));
    }
  };
  const file = (map: Map<string, Entry[]>, key: string, entry: Entry) => {
    const there = map.get(key);
    if (there) there.push(entry);
    else map.set(key, [entry]);
  };
  for (const [word, aisle] of words) {
    if (word.startsWith(BRAND_MARK)) {
      const brand = plain(lower(word.slice(BRAND_MARK.length)));
      index.brands.set(brand, aisle);
      learn(brand);
      continue;
    }
    const phrase = lower(word);
    learn(phrase);
    if (!index.exact.has(phrase)) index.exact.set(phrase, aisle);
    const bare = plain(phrase);
    if (!index.plainExact.has(bare)) index.plainExact.set(bare, aisle);
    const stems = [...new Set(readPhrase(phrase).words.map(stem))];
    if (stems.length === 0) continue;
    const entry: Entry = { phrase, stems, plainStems: stems.map(plain), aisle };
    file(index.byStem, entry.stems[0], entry);
    file(index.byPlainStem, entry.plainStems[0], entry);
  }
  return index;
}

const isNeutral = (word: string) => /\d/.test(word) || NEUTRAL.has(plain(word));

function isHigher(a: readonly number[], b: readonly number[]): boolean {
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
}

type Match = { entry: Entry; score: readonly number[] };

/**
 * The entry that explains most of the phrase: more words win, then nouns, then the one whose
 * first word comes earliest ("ser żółty w plastrach" is cheese, not plasters). It has to begin
 * among the words `from`–`to`, so an ingredient or a purpose never names the product.
 */
function bestMatch(
  entries: Map<string, Entry[]>,
  key: "stems" | "plainStems",
  words: readonly string[],
  stems: readonly string[],
  from: number,
  to: number,
): Match | null {
  let best: Match | null = null;
  for (let at = from; at < to; at += 1) {
    const word = words[at];
    for (const entry of entries.get(stems[at]) ?? []) {
      const wanted = entry[key];
      const same = entry.phrase === word;
      let noun = 1;
      if (wanted.length > 1) {
        if (!wanted.every((s) => stems.includes(s))) continue;
      } else {
        const bare = entry.plainStems[0];
        if (FORMS.has(bare) && !words.every((other, i) => i === at || isNeutral(other))) continue;
        if (!same && ONLY_ADJECTIVE.test(word)) continue;
        if (CONTAINERS.has(bare) || ADJECTIVE.test(word)) noun = 0;
      }
      const score = [wanted.length, noun, -at, same ? 1 : 0, -entry.phrase.length];
      if (!best || isHigher(score, best.score)) best = { entry, score };
    }
  }
  return best;
}

type Brand = { aisle: ShoppingCategory; at: number };

function findBrand(index: AisleIndex, words: readonly string[]): Brand | null {
  const bare = words.map(plain);
  // "Kubusie" and "Persila" are brands in another form. Short ones are not: "pure" is not Pur.
  const inflected = (word: string) => {
    const bareStem = plainStem(word);
    return bareStem.length >= 5 ? index.brands.get(bareStem) : undefined;
  };
  for (let size = Math.min(3, bare.length); size > 0; size -= 1) {
    for (let at = 0; at + size <= bare.length; at += 1) {
      const written = bare.slice(at, at + size).join(" ");
      const aisle = index.brands.get(written) ?? (size === 1 ? inflected(written) : undefined);
      if (aisle) return { aisle, at };
    }
  }
  return null;
}

/** "Whiskas kurczak" is not a chicken and "mleko Bebilon" is not in the fridge. */
function brandWins(brand: Brand, product: ShoppingCategory): boolean {
  if (brand.aisle === "pets" || brand.aisle === "baby") return true;
  return brand.at === 0 && FLAVOURS.has(product) && !NOT_FLAVOURED.has(brand.aisle);
}

/** Tins, jars and dried herbs stand elsewhere than the fresh ones. */
function afterCare(aisle: ShoppingCategory | null, rest: readonly string[], ofChocolate: boolean): ShoppingCategory | null {
  const has = (pattern: RegExp) => rest.some((word) => pattern.test(word));
  // Frozen peas are frozen, iced tea is a drink.
  if (aisle !== "drinks" && has(/^mroz(?:on|ac)/u)) return "frozen";
  if (aisle === "fruit" || aisle === "vegetables") {
    if (has(/^(?:pusz(?:ce|ki|ka)|sloik|zalewie|syropie|occie|konserwow|marynowan)/u)) return "pantry";
    if (has(/^(?:suszon|mielon|granulowan|proszk)/u)) return aisle === "fruit" ? "pantry" : "spices";
  }
  if (aisle === "spices" && has(/^(?:swiez|donicz)/u)) return "vegetables";
  if (ofChocolate && (!aisle || aisle === "fruit" || aisle === "pantry" || aisle === "dairy")) return "snacks";
  return aisle;
}

/** Only a whole phrase of the dictionary, also typed without Polish letters. */
export function findExactAisle(index: AisleIndex, name: string): ShoppingCategory | null {
  const key = lower(name).trim().replace(/\s+/g, " ");
  return index.exact.get(key) ?? index.plainExact.get(plain(key)) ?? null;
}

export function findAisle(index: AisleIndex, name: string): ShoppingCategory | null {
  const aisle = findExactAisle(index, name) ?? findInPhrase(index, name);
  if (aisle) return aisle;
  const corrected = withoutTypos(index, name);
  return corrected ? findInPhrase(index, corrected) : null;
}

function findInPhrase(index: AisleIndex, name: string): ShoppingCategory | null {
  const { words, links, head, joints, all } = readPhrase(name);
  if (words.length === 0 || ERRAND.test(plain(words[0]))) return null;
  const stems = words.map(stem);
  const bareStems = stems.map(plain);
  const bareWords = words.map(plain);

  const match = (from: number, to: number): Match | null => {
    const written = bestMatch(index.byStem, "stems", words, stems, from, to);
    const bare = bestMatch(index.byPlainStem, "plainStems", words, bareStems, from, to);
    // "sloiczek dynia z indykiem": the first word counts also without its Polish letters.
    return bare && (!written || isHigher(bare.score.slice(0, 3), written.score)) ? bare : written;
  };

  const starts = [0, ...joints];
  const found = starts.flatMap((from, i) => match(from, starts[i + 1] ?? head) ?? []);
  // "chleb i masło" in one row stands in two aisles, so it belongs to neither.
  if (new Set(found.map(({ entry }) => entry.aisle)).size > 1) return null;
  const best = found.length > 0 ? found.reduce((a, b) => (isHigher(b.score, a.score) ? b : a)).entry : null;

  const told = new Set(best?.plainStems);
  const purpose = PURPOSES.find(({ after, word }) =>
    bareWords.some((bare, i) => links[i] !== null && after.has(links[i]) && !told.has(bareStems[i]) && word.test(bare)),
  );
  const rest = all.filter((bare) => !told.has(plainStem(bare)));
  const ofChocolate = bareWords.some(
    (bare, i) => (links[i] === "w" && bare === "czekoladzie") || (links[i] === "z" && bare === "czekolady"),
  );

  if (purpose && !(best && purpose.keeps?.has(best.aisle))) return purpose.aisle;
  const kind = KINDS.find(([word]) => bareWords.some((bare) => word.test(bare)));
  if (kind && !(best && best.stems.length > 1)) return kind[1];
  if (bareWords.some((bare) => CAR.test(bare))) {
    return best && (EQUIPMENT.has(best.aisle) || best.aisle === "cleaning") ? best.aisle : null;
  }
  const brand = findBrand(index, words);
  if (best && !(brand && brandWins(brand, best.aisle))) return afterCare(best.aisle, rest, ofChocolate);
  if (bareWords.some((bare, i) => REMEDY.test(bare) || (links[i] !== null && USE.has(links[i]) && AILMENT.test(bare)))) {
    return "pharmacy";
  }
  return afterCare(brand?.aisle ?? null, rest, ofChocolate);
}
