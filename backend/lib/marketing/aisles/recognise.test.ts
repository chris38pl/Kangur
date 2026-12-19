import assert from "node:assert/strict";
import test from "node:test";

import type { ShoppingCategory } from "@shared/shopping-categories";

import { BRAND_MARK, buildAisleWords, UNSHOWN } from "@/lib/marketing/aisles/dictionary";
import { buildAisleIndex, findAisle } from "@/lib/marketing/aisles/recognise";

const words = buildAisleWords();
const index = buildAisleIndex(words);

/** "dairy: mleko, ser żółty" and so on; "null" for a name that must stay in "Inne". */
function expectAisles(table: Partial<Record<ShoppingCategory | "null", string>>) {
  const wrong: string[] = [];
  for (const [aisle, names] of Object.entries(table)) {
    for (const name of names.split(", ")) {
      const got = String(findAisle(index, name));
      if (got !== aisle) wrong.push(`${name}: ${got}, should be ${aisle}`);
    }
  }
  assert.deepEqual(wrong, []);
}

test("names that used to land in Inne", () => {
  expectAisles({
    pantry: "olej roślinny, oliwa z oliwek, maka tortowa, makaron nitki, makaron ramen, mleczko kokosowe, aromat migdałowy, sol",
    vegetables: "brokuły bimi, pieczarki 1kg, pomidory koktajlowe, szpinak duży, wloszczyzna, cebulka",
    fruit: "cytryny 12szt, limonki 2 szt",
    snacks: "czekolada gorzka 60%, ciastka do sernika, coś słodkiego",
    dairy: "jogurt naturalny, mleko duze, mleko male, ser w wiaderku, śmietana 18",
    meat: "schab, szynka dojrzewająca",
    fish: "łosoś",
    bakery: "pieczywo",
    frozen: "zapiekanki, pizza wloska",
    sauces: "musztarda francuska",
    spices: "przyprawa curry, przyprawy paprykowe, pasta gochujang",
    drinks: "oshee, sprite",
    alcohol: "piwka, wodka, wódka, spirytus, piwo bezalkoholowe",
    cleaning: "gąbki do naczyń, ściereczki do auta jakieś",
    cosmetics: "szampon loreal czerwony, zmywacz do paznokci",
    pharmacy: "husteczki wyciągane, tena lady podpaski",
  });
});

test("an ingredient or a purpose is not the product", () => {
  expectAisles({
    household: "otwieracz do wina, kieliszki do wina, nóż do chleba, wałek do ciasta, filtry do kawy",
    frozen: "zapiekanka z kurczakiem, pierogi z mięsem, pizza z szynką",
    meat: "szynka z papryką czerwoną, pasztet z królika, kości na rosół, karkówka na grilla",
    bakery: "bułki do hamburgerów, pączki z różą, tort czekoladowy",
    fish: "śledzie w oleju, śledź w śmietanie, tuńczyk w puszce",
    dairy: "ser do pizzy, jogurt z owocami, śmietana do zupy",
    drinks: "herbata z cytryną, sok z czarnej porzeczki",
  });
});

test("what it is for says more than what it is", () => {
  expectAisles({
    cosmetics: "masło do ciała, olejek do włosów, sól do kąpieli, płyn do higieny intymnej, chusteczki do demakijażu",
    cleaning: "sól do zmywarki, mleczko do czyszczenia, ocet do czyszczenia, płyn do szyb",
    pets: "szampon dla psa, karma dla kota, siano dla królika, miska dla psa",
    baby: "mleko dla niemowląt, krem dla niemowląt",
    garden: "ziemia do kwiatów, nawóz do storczyków",
    pharmacy: "syrop na kaszel, krople do nosa, plastry na odciski",
    diy: "śruby do mebli, klej do płytek",
  });
});

test("the form of a product says nothing about another one", () => {
  expectAisles({
    cosmetics: "krem, krem 50 ml, pasta, pasta z lidla, odżywka, pasta do zębów",
    null: "krem z dyni, pasta pomidorowo-paprykowa, odżywka białkowa, płyn chłodniczy, tusz do tatuażu",
    pantry: "krem czekoladowy",
    meat: "plastry boczku",
    vegetables: "worek ziemniaków",
  });
});

test("tins, jars and dried or frozen products stand elsewhere", () => {
  expectAisles({
    pantry: "pomidory w puszce, brzoskwinie w syropie, suszone śliwki, czosnek w słoiku",
    spices: "papryka mielona, czosnek granulowany, suszona papryka",
    vegetables: "bazylia świeża, papryka",
    frozen: "mrożone truskawki, mrożony groszek",
    drinks: "herbata mrożona, mrożona kawa",
    snacks: "orzeszki w czekoladzie, śliwki w czekoladzie, mikołaj z czekolady, jajka z czekolady",
  });
  expectAisles({ drinks: "mięta w saszetkach", vegetables: "mięta", bakery: "rogalik z czekoladą" });
});

test("a brand counts only when no product is named", () => {
  expectAisles({
    cleaning: "ludwik, płyn ludwik, domestos, pur",
    snacks: "milka, milka oreo, lays, snickersy",
    drinks: "Kubusie",
    cosmetics: "pasta colgate, nivea",
    pets: "whiskas",
    pharmacy: "apap",
    dairy: "jogurt milka",
    // Not the washing powder Pur.
    null: "pure",
  });
  for (const [word] of words) {
    if (word.startsWith(BRAND_MARK)) assert.ok(UNSHOWN.has(word), `${word} would show on the page`);
  }
});

test("an oven is for chips too, a cat is not a blanket", () => {
  expectAisles({
    frozen: "frytki do piekarnika",
    cleaning: "płyn do piekarnika, sól do zmywarki, mleczko do czyszczenia, woda do żelazka, proszek do bialego",
    pets: "kocia karma, psie smaczki",
    household: "koc",
    baby: "podklady do przewijania, woreczki do mrozenia pokarmu",
    diy: "farba biala do sufitu",
  });
});

test("a brand in front of a flavour, a brand of pets and babies", () => {
  expectAisles({
    drinks: "tymbark jablko mieta, lipton cytryna",
    alcohol: "soplica wiśnia",
    snacks: "kinder jajko, milka truskawkowa",
    cosmetics: "ziaja kozie mleko",
    pets: "whiskas kurczak, karma whiskas z rybą",
    baby: "mleko bebilon 2, gerber marchewka",
    // These brands sell the thing itself.
    vegetables: "krakus ogórki",
    sauces: "winiary majonez",
  });
});

test("an adjective can say what a thing is for", () => {
  expectAisles({
    diy: "kuweta malarska, mydło malarskie, folia malarska, bateria umywalkowa",
    cosmetics: "nitka dentystyczna, skarpetki złuszczające, płatki kosmetyczne",
    garden: "wąż ogrodowy, rękawice ogrodowe",
    cleaning: "coś na pleśń w łazience, środek na mrówki",
    pharmacy: "wegiel na zoladek, paski do glukometru",
    household: "siano pod obrus, węgiel do grilla",
    snacks: "kocie języczki",
    pets: "szampon dla yorka",
  });
});

test("a typo does not send a product to Inne", () => {
  expectAisles({
    fruit: "winogorna bezpestkowe",
    vegetables: "zimniaki 5kg, pieczrki",
    bakery: "chelb razowy",
    drinks: "herbta czarna",
    dairy: "jogórt grecki",
    // The first word counts also without its Polish letters.
    baby: "sloiczek dynia z indykiem",
    cleaning: "plyn do nacyzn, proszek do pranai kolor",
    household: "papier toaletowt 8 rolek",
    pharmacy: "rutinoskorbin",
    // Short words are too close to each other: gaziki, kurki, pizza.
    null: "guziki, kurtki, pizama, korki",
  });
});

test("things to do are not products", () => {
  expectAisles({
    null: "odebrac paczke, podlać kwiaty, wyprowadzić psa, umyć okna, paczka z paczkomatu",
    other: "gaz",
    bakery: "zamówić tort, paczki 6 szt",
    snacks: "paczka czipsow",
    drinks: "woda gaz",
  });
});

test("better Inne than a wrong aisle", () => {
  expectAisles({
    null: "chleb i masło, mleko i chleb, olej silnikowy, płyn do spryskiwaczy, wihajster, prezent dla mamy, coś, fajki, 12, -, serowych",
    dairy: "mleko i jajka, mleko/śmietana",
    bakery: "1/2 chleba, chleb + bułki",
  });
});

test("every word of the dictionary finds its own aisle, also with an amount", () => {
  const wrong: string[] = [];
  for (const [word, aisle] of words) {
    const brand = word.startsWith(BRAND_MARK);
    const name = brand ? word.slice(BRAND_MARK.length) : word;
    for (const typed of brand ? [name, name.toUpperCase()] : [name, `${name} 2`, `2 x ${name}`, name.toUpperCase()]) {
      const got = findAisle(index, typed);
      if (got !== aisle) wrong.push(`${typed}: ${got}, should be ${aisle}`);
    }
  }
  // From a recipe on our site ("a roll for breadcrumbs"): right only as it is written there.
  assert.deepEqual(wrong.filter((line) => !line.includes("bułka na tartę bułkę")), []);
});
