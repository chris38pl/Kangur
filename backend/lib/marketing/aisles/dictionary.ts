import { CATALOG_PRODUCTS } from "@shared/product-catalog";
import type { ShoppingCategory } from "@shared/shopping-categories";

/** [phrase, aisle]. Sent to the browser, so it stays small: Polish only, no slugs. */
export type AisleWord = readonly [phrase: string, aisle: ShoppingCategory];

/**
 * Everyday words the app's catalogue does not need, because AI reads whole sentences
 * there. The web tool only looks words up, so it has to know them. A few brands that became
 * everyday words are here too, because that is how people write; they are never shown.
 */
const EXTRA: Partial<Record<ShoppingCategory, string>> = {
  fruit:
    "owoce, gruszki, winogrono, jagody, borówki amerykańskie, daktyle świeże, suszone śliwki świeże, banany bio, clementynki, klementynki, pigwa, nektaryny, brzoskwinie",
  vegetables:
    "warzywa, pietruszka korzeń, seler, marchewki, papryka czerwona, papryka żółta, pomidor, ogórek szklarniowy, ogórki gruntowe, ziemniaczki, pieczarki brązowe, groszek cukrowy, fasola szparagowa, kapusta biała, kapusta młoda, młoda kapusta, sałata masłowa, bazylia świeża, świeża bazylia, świeże zioła, mięta, kolendra, rozmaryn świeży, tymianek świeży, por, buraczki, czosnek niedźwiedzi, tofu, hummus, kimchi, ogórki małosolne, kurki, grzyby świeże, oliwki świeże, zakwas buraczany, zakwas na barszcz, barszcz kiszony, jarmuż świeży, topinambur, patison, kukurydza kolba, kolby kukurydzy",
  dairy:
    "mleko owsiane, mleko sojowe, mleko migdałowe, napój owsiany, mleko bez laktozy, śmietana 18, śmietana 12, śmietanka 30, śmietanka 36, śmietanka do kawy, jogurt naturalny, jogurt owocowy, skyr, ser biały, biały ser, ser w plastrach, ser tarty, ser mozzarella, ser kozi, ser owczy, oscypek, camembert, brie, gouda, cheddar, ricotta, halloumi, twarożek, serek, serek kanapkowy, serek do smarowania, jajka z wolnego wybiegu, masło klarowane, masło ekstra, smalec, deser mleczny, budyń gotowy, masło roślinne, zsiadłe mleko",
  meat:
    "mięso, filet z kurczaka, filet z indyka, pierś z indyka, udka, skrzydełka, kurczak cały, wędlina, wędliny, kiełbasa biała, biała kiełbasa, kiełbasa śląska, frankfurterki, kaszanka, polędwica, polędwiczki, łopatka, golonka, wątróbka, gulasz, mięso na gulasz, mięso na rosół, porcja rosołowa, kości na rosół, kaczka, gęś, królik, cielęcina, baranina, mięso mielone wołowe, szynka parmeńska, szynka konserwowa, boczek wędzony, bekon, słonina, mortadela, żebro",
  fish:
    "ryba, ryby, karp, filet z karpia, dzwonka karpia, filet z dorsza, filet z mintaja, mintaj, morszczuk, sola, halibut, sandacz, szczupak, płaty śledziowe, śledź w oleju, śledzie w oleju, śledź matjas, matjasy, łosoś wędzony, makrela wędzona, tuńczyk w puszce, sardynki, szprotki, paluszki krabowe, owoce morza, kawior, ryba wędzona",
  bakery:
    "pieczywo, bułeczki, kajzerki, grahamki, bochenek, chleb żytni, chleb na zakwasie, chleb krojony, rogale, rogaliki, ciabatta, pita, chałka, bajgle, wrapy, lawasz, ciasto drożdżowe, ciasto, makowiec, sernik, szarlotka, piernik, babka, tort, pączki, ciasto francuskie świeże, tosty, bułki do burgerów, bułki do hot dogów, opłatek, opłatki, podpłomyki",
  frozen:
    "mrożonka, mrożony szpinak, szpinak mrożony, mrożone pierogi, kopytka, pyzy, knedle, uszka, pierogi ruskie, pierogi z mięsem, pierogi z kapustą, ryba mrożona, mrożony filet, lód, kostki lodu, ciasto francuskie, ciasto filo, krokiety, kluski śląskie, warzywa na patelnię, mrożona włoszczyzna, mieszanka chińska, lody na patyku, pizza",
  drinks:
    "napoje, 7 up, 7up, sok, soki, nektar, woda niegazowana, woda mineralna, zgrzewka wody, herbata zielona, herbata owocowa, herbata czarna, zioła do picia, melisa, kawa mielona, kawa ziarnista, kawa rozpuszczalna, kapsułki do kawy, kakao do picia, lemoniada, oranżada, tonik, izotonik, syrop malinowy, syrop, kompot, kefir do picia, kawa zbożowa, kubuś soczek, soczki, soczki dla dzieci",
  alcohol:
    "wino czerwone, wino białe, wino musujące, szampan, prosecco, wódka, whisky, rum, gin, likier, nalewka, piwo bezalkoholowe, cydr, grzaniec",
  snacks:
    "słodycze, ciastka, cukierki, batony, batonik, czekoladki, bombonierka, ptasie mleczko, galaretki, chrupki, chrupki kukurydziane, prażynki, nachos, orzeszki, orzeszki ziemne, pistacje, orzechy włoskie, orzechy laskowe, orzechy nerkowca, mieszanka studencka, pestki dyni, słonecznik, suszone owoce, daktyle, guma do żucia, lizaki, chałwa, nugat, pierniczki, delicje, sezamki, precelki, pianki, wafle",
  pantry:
    "mąka pszenna, mąka tortowa, mąka żytnia, mąka krupczatka, makaron świderki, makaron penne, makaron nitki, łazanki, nitki, ryż basmati, ryż jaśminowy, ryż na risotto, kasza, kasza pęczak, pęczak, kasza bulgur, płatki, płatki śniadaniowe, granola, otręby, fasola, fasola biała, fasola czerwona, groch, groch łuskany, groszek ptysiowy, mak, masa makowa, susz, susz wigilijny, susz owocowy, suszone śliwki, śliwki suszone, suszone jabłka, pszenica na kutię, pszenica, morele suszone, żurawina suszona, skórka pomarańczowa, bakalie, sezam, siemię lniane, nasiona chia, cukier brązowy, cukier trzcinowy, cukier wanilinowy, cukier waniliowy, budyń, kisiel, galaretka, żelatyna, proszek budyniowy, soda, soda oczyszczona, bulion, rosół w kostce, rosołki, kostka rosołowa, bulion w kostce, zupka, zupa w proszku, barszcz czerwony, barszcz w kartonie, koncentrat barszczu, konserwa, konserwy, pasztet w puszce, powidła, krem orzechowy, masło z orzechów, syrop klonowy, ksylitol, słodzik, pomidory krojone, pulpa pomidorowa, kapary, papier ryżowy, makaron ryżowy, chleb chrupki, sucharki, bułka na tartę bułkę, panierka, sól himalajska, ocet winny, ocet jabłkowy, migdały płatki, kukurydza, orzechy do ciasta, polewa czekoladowa, posypka, kaszka manna, zacierki",
  spices:
    "przyprawy, sól i pieprz, pieprz czarny, pieprz ziołowy, papryka słodka, papryka ostra, papryka wędzona, czosnek granulowany, cebula suszona, curry, zioła prowansalskie, przyprawa do kurczaka, przyprawa do piernika, przyprawa do grilla, przyprawa do gyrosa, goździki, gałka muszkatołowa, kardamon, anyż, wanilia, laska wanilii, estragon, lubczyk, rozmaryn, natka suszona, koper suszony, jałowiec, kolendra mielona, chili w płatkach, vegeta, przyprawa uniwersalna, imbir mielony",
  sauces:
    "sos, sosy, sos pomidorowy, sos do makaronu, sos ostry, sos barbecue, sos bbq, sos teriyaki, sos rybny, sos sałatkowy, sos tatarski, sos tysiąca wysp, sos słodko kwaśny, sriracha, tahini, ćwikła, chrzan tarty, keczup, pesto zielone, dressing",
  household:
    "papier do pieczenia, folia spożywcza, folia, woreczki, woreczki na lód, worki, worki do odkurzacza, ręcznik papierowy, serwetki, świeczki, świece, zapałki, zapalniczka, żarówka, żarówki, słomki, kubeczki jednorazowe, talerzyki, pojemniki na żywność, pojemniki na wynos, pudełka na jedzenie, torby na zakupy, reklamówki, filtry do kawy, wykałaczki, patyczki do szaszłyków, spinacze do bielizny, znicze, wkłady do zniczy, sianko, papier do pakowania, wstążka, taśma klejąca, torebki prezentowe, podpałka, brykiet, węgiel drzewny, tacki",
  cleaning:
    "płyn, płyn do podłóg, płyn do szyb, płyn do mycia naczyń, płyn do prania, kapsułki do prania, proszek, odplamiacz, odkamieniacz, kret, domestos, wybielacz, mleczko do czyszczenia, sól do zmywarki, nabłyszczacz, ściereczki, ścierki, druciak, zmywak, mop, miotła, rękawice gumowe, rękawiczki, kostki do toalety, odświeżacz powietrza, odświeżacz do wc, zawieszka do wc, środek do czyszczenia, pasta do zmywarki, kapsułki do zmywarki",
  baby:
    "pieluchy, pampersy, pieluchomajtki, mleko modyfikowane, kaszka dla dziecka, kaszka, słoiczki, słoiczek, obiadek, deserek dla dziecka, mokre chusteczki dla dzieci, chusteczki nawilżane, smoczek, butelka dla dziecka, soczek dla dziecka, krem na odparzenia, mus owocowy, musy",
  pets:
    "karma, karma dla pieska, karma dla kotka, karma sucha, karma mokra, saszetki dla kota, puszki dla psa, żwirek, żwirek dla kota, przysmaki dla psa, przysmaki dla kota, smaczki, kość dla psa, pokarm dla ryb, ziarno dla ptaków, siano dla królika, podkłady dla psa",
  pharmacy:
    "chusteczki higieniczne, leki, kończące się leki, tabletki przeciwbólowe, tabletki na ból głowy, aspiryna, ibuprofen, paracetamol, witamina c, witamina d, witaminy, magnez, syrop na kaszel, krople do nosa, tabletki na gardło, termometr, bandaż, woda utleniona, plastry opatrunkowe, tampony, wkładki, elektrolity, probiotyk, maść",
  cosmetics:
    "mydło, żel do mycia, odżywka do włosów, odżywka, lakier do włosów, pianka do golenia, maszynka do golenia, maszynki, żyletki, krem, krem do rąk, krem do twarzy, balsam, balsam do ciała, pasta, szczoteczka do zębów, szczoteczka, szczoteczki, nić dentystyczna, płyn do płukania ust, waciki, płatki kosmetyczne, patyczki do uszu, patyczki higieniczne, perfumy, pomadka, zmywacz do paznokci, tusz, antyperspirant, płyn do kąpieli, gąbka do kąpieli, szampon dla dzieci",
  electronics: "baterie aaa, baterie aa, bateria, ładowarka, kabel, przedłużacz, słuchawki, pendrive",
  office:
    "zeszyt, zeszyty, długopis, długopisy, ołówek, kredki, farby, plastelina, klej, nożyczki, blok rysunkowy, papier ksero, kartki świąteczne, koperty, znaczki, taśma",
  garden: "ziemia do kwiatów, ziemia, doniczka, nawóz, nasiona, kwiaty, kwiaty cięte, bukiet, choinka, jemioła, stroik, trawa",
  diy: "gwoździe, śruby, kołki, wkręty, silikon, farba, pędzel, wałek malarski, taśma malarska, klej montażowy, wiertło",
  other: "bilety, gazeta, karta podarunkowa",
};

/**
 * What else people type in the app and paste on the site, also pet names and common
 * misspellings. Found, never shown: the page lists the words above.
 */
const TYPED: Partial<Record<ShoppingCategory, string>> = {
  fruit: "marakuja, liczi, pitaja, mirabelki, poziomki, klementyny, cytrusy, avocado, jabłuszka, bananki, malinki, truskaweczki, jagódki",
  vegetables:
    "szczypior, bimi, karczochy, endywia, pak choi, pasternak, kabaczek, papryczki, jalapeno, edamame, trawa cytrynowa, surówka, " +
    "kiszonki, shiitake, podgrzybki, borowiki, maślaki, fasolka, zielenina, warzywka, marcheweczka, pietrucha, ogóreczki, cebulka, " +
    "kartofelki, pyry, pyrki, roszpunka, brokół, brokoły, marchwi",
  dairy:
    "burrata, gorgonzola, roquefort, ementaler, emmentaler, edam, pecorino, grana padano, gruyere, bryndza, bundz, pudding, " +
    "jaja przepiórcze, ghee, mleczko do kawy, napój sojowy, napój migdałowy, napój ryżowy, jogurty, masełko, jajeczka, serki, " +
    "mozarella, mozarela, mozzarela",
  meat:
    "stek, antrykot, rostbef, żołądki, serca drobiowe, flaki, szponder, burgery, kotlety, udko, udziec, skrzydła, skrzydło, " +
    "noga z kurczaka, ćwiartka z kurczaka, korpus z kurczaka, pierś z kaczki, pasztetowa, leberka, salceson, metka, tatar, baleron, " +
    "ogonówka, pepperoni, chorizo, prosciutto, pancetta, jagnięcina, dziczyzna, drób, karczek, skwarki, mielonka, mięsko, szyneczka, " +
    "kiełbaska, kura, piwoszki, kości na zupę, kość wołowa, kości wołowe, kości schabowe, udek, pałki, pałeczki, podudzia",
  fish:
    "filet z ryby, filet z łososia, filety rybne, węgorz, tilapia, miruna, flądra, sum, okoń, anchois, szproty, kalmary, ośmiornica, " +
    "małże, mule, ostrygi, surimi, ikra, sałatka śledziowa, śledzik, rybka",
  bakery:
    "tost, pumpernikiel, jagodzianka, faworki, donut, babeczki, muffinki, muffiny, eklerki, ptysie, jabłecznik, brownie, keks, " +
    "strucla, biszkopt, spód do pizzy, obwarzanek, precel, naan, focaccia, panettone, paszteciki, placek, grzanki, chlebek, bułeczka, " +
    "ciasteczko z kremem, placuszki, kruasan, kruasanty",
  frozen:
    "zapiekanka, nuggetsy, krążki cebulowe, placki ziemniaczane, pampuchy, kluski na parze, kartacze, gyoza, pierożki, pielmieni, " +
    "sorbet, ryba w panierce, lodziki, nuggets, pałeczki rybne",
  drinks:
    "napój, mrożona herbata, yerba mate, yerba, matcha, rooibos, rumianek, cappuccino, latte, kwas chlebowy, kombucha, smoothie, " +
    "koktajl, czekolada do picia, gorąca czekolada, kapsułki nespresso, kapsułki dolce gusto, kapsułki do ekspresu, syrop do wody, " +
    "syrop owocowy, syrop truskawkowy, syrop wiśniowy, syrop z malin, syrop do kawy, szampan dla dzieci, piccolo, kawka, herbatka, " +
    "icetea, ice tea, gazowana, niegazowana, mineralna, energole, " +
    "tonic, tonik do ginu, mięta w saszetkach, mięta w torebkach, mięta do picia, herbata miętowa",
  alcohol:
    "spirytus, browar, brandy, koniak, tequila, wermut, sangria, ajerkoniak, miód pitny, radler, porter, piwko, winko, wódeczka, " +
    "browarki",
  snacks:
    "baton, landrynki, michałki, krówki, miętówki, guma, petitki, biszkopty, precle, nerkowce, fistaszki, pestki, trufle, praliny, " +
    "pralinki, marcepan, marshmallow, wata cukrowa, grissini, wafel, draże, rurki z kremem, markizy, jajko niespodzianka, " +
    "jajka czekoladowe, mikołaj czekoladowy, kalendarz adwentowy, coś słodkiego, przekąski, ciasteczka, cukiereczki, gumy, czipsy, " +
    "chipsiki, kukurydza do popcornu, kocie języczki",
  pantry:
    "nudle, ramen, zupki chińskie, skrobia, semolina, quinoa, komosa ryżowa, owsianka, corn flakes, cieciorka, fasolka po bretońsku, " +
    "soja, paprykarz, paprykarz szczeciński, gulasz angielski, leczo, bigos, żurek, barszcz biały, barszcz instant, rosół, bulionetka, " +
    "marmolada, krem pistacjowy, syrop z agawy, melasa, stewia, erytrytol, erytrol, aromat, aromat waniliowy, ekstrakt waniliowy, " +
    "ekstrakt z wanilii, olejek waniliowy, olejek do ciasta, barwnik spożywczy, lukier, pisaki cukrowe, masa marcepanowa, " +
    "masa cukrowa, masa krówkowa, kajmak, mleko w proszku, mleko zagęszczone, mleko skondensowane, mleko kondensowane, agar, " +
    "przecier pomidorowy, przecier, pelati, mleczko kokosowe, nori, wodorosty, panko, płatki drożdżowe, kwasek cytrynowy, jagody goji, " +
    "grzyby mun, borowiki suszone, podgrzybki suszone, zupa instant, śmietan fix, fix, kotlety sojowe, krem do karpatki, krem do tortu",
  spices:
    "zioła, kumin, czarnuszka, gorczyca, szafran, sumak, garam masala, cayenne, chilli, liście laurowe, pasta curry, pasta miso, miso, " +
    "pasta gochujang, gochujang, pasta tom yum, marynata, cebula prażona, cebulka prażona",
  sauces:
    "tabasco, salsa, guacamole, tzatziki, dip, sambal, harissa, wasabi, tahina, ajwar, chutney, krem balsamiczny, glazura balsamiczna, " +
    "kechup, ketczup",
  household:
    "papier do wc, papier kuchenny, ręcznik kuchenny, ręcznik, torebki śniadaniowe, torebki strunowe, tealighty, podgrzewacze, kubek, " +
    "kubki, kubki jednorazowe, talerz, talerze, sztućce, widelce, nóż, noże, łyżka, łyżeczki, szklanki, kieliszki, miska, garnek, " +
    "patelnia, deska do krojenia, tarka, otwieracz, korkociąg, sitko, durszlak, wałek do ciasta, forma do ciasta, forma do pieczenia, " +
    "blacha do pieczenia, foremki, papilotki, papierki do muffinek, pojemnik, lunchbox, bidon, termos, dzbanek, filtr do wody, obrus, " +
    "wieszaki, kosz na śmieci, koc, poduszka, pościel, sznurek, gumki recepturki, klamerki, patyczki zapachowe, kadzidełka, bombki, " +
    "lampki choinkowe, lampki na choinkę, ozdoby świąteczne, ozdoby choinkowe, łańcuch na choinkę, papier prezentowy, papier ozdobny, " +
    "balony, rozpałka, węgiel, węgiel do grilla, zatyczka do odpływu, korek do wanny, suszarka na pranie, " +
    "papier śniadaniowy, rękaw do pieczenia, rękawy do pieczenia, filtr do dzbanka, wkład do dzbanka, " +
    "siano pod obrus, sianko wigilijne, siano wigilijne, papier do prezentów, papier na prezenty, torba prezentowa, torebka prezentowa, " +
    "torebka na prezent",
  cleaning:
    "zmiotka, szufelka, szczotka do zamiatania, wiadro, wiaderko, mikrofibra, odświeżacz, udrażniacz, krochmal, płyn do łazienki, " +
    "płyn do kuchni, kulki na mole, środek na mole, lep na muchy, rękawiczki jednorazowe, rękawiczki lateksowe, rękawiczki gumowe, " +
    "rękawiczki nitrylowe, rękawice, ściereczka, chusteczki wyłapujące kolor, woda destylowana, woda demineralizowana, " +
    "woda do żelazka, pasta do butów, impregnat do butów, szczotka do butów, szczotka do butelek",
  baby:
    "mleko następne, mleko początkowe, mleko dla dziecka, kaszki, deserki, butelka ze smoczkiem, laktator, wkładki laktacyjne, " +
    "krem do pupy, oliwka dla dzieci, oliwka dla dziecka, zasypka, śliniak, gryzak, grzechotka, chusteczki dla dzieci, " +
    "chusteczki dla dziecka, mokre chusteczki, nocnik, zabawki do kąpieli, krem dla dzieci, krem dla dziecka",
  pets:
    "smycz, obroża, kuweta, drapak, siano, trociny, kocimiętka, kocia karma, kocie jedzenie, kocie puszki, kocie saszetki, " +
    "kocie chrupki, kocie smaczki, kocie przysmaki, psia karma, psie jedzenie, psie puszki, psie chrupki, psie smaczki, pasta odkłaczająca",
  pharmacy:
    "tabletki, lekarstwa, lekarstwo, kwas foliowy, omega 3, tran, kolagen, melatonina, cynk, potas, żelazo, test ciążowy, " +
    "prezerwatywy, inhalator, soczewki kontaktowe, soczewki, stopery, gaza, gaziki, opatrunki, opatrunek, strzykawka, " +
    "sól fizjologiczna, węgiel aktywny, węgiel leczniczy, spirytus salicylowy, wkładki higieniczne, maseczki ochronne, " +
    "maseczki chirurgiczne, maseczki jednorazowe, husteczki, husteczki higieniczne, chusteczki do nosa, plasterki, krople żołądkowe, " +
    "pieluchy dla dorosłych, pieluchomajtki dla dorosłych, gruszka do nosa, paski do glukometru, glukometr, ciśnieniomierz",
  cosmetics:
    "maseczka, maska, maska w płachcie, peeling, serum, mgiełka, szminka, błyszczyk, maskara, eyeliner, podkład, puder, róż, bronzer, " +
    "rozświetlacz, cienie, cienie do powiek, kredka do oczu, konturówka, pilnik, obcinaczka, cążki, pęseta, patyczki kosmetyczne, " +
    "maszynki jednorazowe, grzebień, spinki, wsuwki, samoopalacz, henna, talk, płyn micelarny, woda micelarna, żel micelarny, " +
    "woda toaletowa, woda perfumowana, woda kolońska, perfum, żel intymny, płyn intymny, żel antybakteryjny, krem nawilżający, " +
    "krem na noc, krem na dzień, krem bb, krem z filtrem, krem przeciwsłoneczny, krem przeciwzmarszczkowy, krem spf, wazelina, pilniczek, nitka dentystyczna, masło shea, " +
    "filtr przeciwsłoneczny, olejek arganowy, olejek rycynowy, olej rycynowy, kosmetyki, mydełko, perfumki, gliss kur",
  electronics:
    "akumulatorki, powerbank, karta pamięci, myszka, klawiatura, głośnik, etui na telefon, szkło hartowane, latarka, lampka, toner, " +
    "listwa zasilająca, czajnik, toster, mikser, blender, żelazko, odkurzacz, suszarka do włosów, lokówka, prostownica",
  office:
    "flamastry, mazaki, pisaki, marker, zakreślacz, gumka do mazania, gumka do ścierania, temperówka, linijka, ekierka, cyrkiel, " +
    "klej w sztyfcie, klej magic, taśma dwustronna, papier a4, kartki a4, blok techniczny, bibuła, brystol, segregator, teczka, " +
    "koszulki na dokumenty, ryza papieru, notes, notatnik, karteczki samoprzylepne, spinacze, zszywacz, zszywki, dziurkacz, kalendarz, " +
    "farby plakatowe, farbki, pędzelek, modelina, piórnik, naklejki, okładki na zeszyty, folia bąbelkowa",
  garden:
    "kwiatek, róże, tulipany, storczyk, sadzonki, kora, torf, konewka, sekator, grabie, łopata, wąż ogrodowy, wieniec, " +
    "gwiazda betlejemska, poinsecja, wrzosy, chryzantemy, cebulki kwiatowe, cebulki tulipanów",
  diy:
    "rękawice robocze, rękawiczki robocze, śrubki, nakrętki, haczyki, pianka montażowa, gips, gładź, cement, zaprawa, fuga, klej do płytek, klej do drewna, klej do tapet, " +
    "pędzel do malowania, pędzel do farby, farba do ścian, farba emulsyjna, farba do drewna, farba do metalu, lakier do drewna, bejca, impregnat, rozpuszczalnik, " +
    "wałek do malowania, taśma izolacyjna, folia malarska, papier ścierny, młotek, śrubokręt, wkrętak, kombinerki, miarka, poziomica, " +
    "piła, nożyk do tapet, nożyk tapetowy, uszczelka, kran, syfon, opaski zaciskowe, trytytki, wkładka zamka, wkładka do zamka, " +
    "zamek do drzwi, kłódka, gniazdko, włącznik, wd40, drabina, drabinka, listwa, panele, płytki, tapeta, akryl",
  // Without it "gaz" would be gauze.
  other: "gaz",
};

/**
 * Brands, because people write "płyn Ludwik" and "Milka". Only to find the aisle of what
 * somebody typed: never shown, matched letter by letter and only when no product is named.
 */
const BRANDS: Partial<Record<ShoppingCategory, string>> = {
  dairy:
    "danio, monte, danonki, danonek, actimel, activia, jogobella, almette, philadelphia, hochland, łaciate, mlekovita, piątnica, rama, delma, masmix, alpro",
  meat: "sokołów, krakus, morliny, tarczyński, berlinki",
  fish: "lisner, graal",
  frozen: "ristorante, feliciana, grycan, magnum, big milk, aviko",
  drinks:
    "cisowianka, nałęczowianka, muszynianka, żywiec zdrój, kropla beskidu, ustronianka, sprite, fanta, pepsi, coca cola, mirinda, schweppes, " +
    "kinley, tymbark, hortex, kubuś, cappy, tiger, red bull, redbull, monster, oshee, powerade, isostar, lipton, tetley, saga, dilmah, loyd, " +
    "inka, nescafe, jacobs, lavazza, tchibo, woseba, herbapol, nesquik, nestea, costa, " +
    "nespresso, dolce gusto, tassimo",
  alcohol:
    "tyskie, tyskiego, żywiec, żywca, żubr, żubra, lech, lecha, warka, okocim, perła, heineken, carlsberg, corona, desperados, harnaś, tatra, książęce, kasztelan, łomża, " +
    "somersby, martini, aperol, campari, jagermeister, soplica, żubrówka, żołądkowa, finlandia, absolut, wyborowa, bols, baileys, malibu, " +
    "jack daniels, ballantines, jim beam, carlo rossi, kadarka",
  snacks:
    "lays, laysy, crunchips, pringles, pringlesy, doritos, cheetos, lajkonik, prince polo, princessa, grześki, knoppers, kinder, kinder bueno, " +
    "snickers, mars, twix, bounty, milky way, lion, kitkat, kit kat, milka, wedel, lindt, merci, raffaello, ferrero rocher, toffifee, oreo, " +
    "jeżyki, haribo, nimm2, mentos, tic tac, tictac, orbit, winterfresh, skittles, m ms, goplana, wawel, ritter sport",
  pantry:
    "nutella, lubella, barilla, knorr, winiary, vifon, chocapic, cini minis, cheerios, dr oetker, kujawski, kupiec, sonko, łowicz",
  spices: "kamis, prymat, kucharek, maggi, jarzynka",
  sauces: "heinz, pudliszki, dawtona, kielecki, włocławek, tarsmak",
  household: "regina, velvet, foxy, jan niezbędny, brita, paclan",
  cleaning:
    "ludwik, fairy, pur, cif, ajax, mr proper, mister proper, sidolux, pronto, cilit, cilit bang, viakal, clin, vanish, ace, persil, vizir, " +
    "ariel, bryza, dosia, perwoll, lenor, silan, softlan, coccolino, calgon, calgonit, finish, somat, bref, duck, air wick, airwick, ambi pur, glade",
  baby: "pampers, dada, bebilon, bebiko, hipp, gerber, bobovita, enfamil, sudocrem, linomag, lovela",
  pets: "whiskas, felix, sheba, kitekat, pedigree, chappi, friskies, royal canin, purina, dreamies, benek, butcher, dolina noteci",
  pharmacy:
    "always, bella, naturella, tena, tena lady, seni, tampax, apap, ibuprom, ibum, nurofen, panadol, polopiryna, gripex, theraflu, fervex, " +
    "rutinoscorbin, cholinex, strepsils, septolete, tantum verde, otrivin, xylometazolin, flegamina, nospa, no spa, espumisan, rennie, smecta, " +
    "stoperan, octenisept, voltaren, altacet, durex",
  cosmetics:
    "nivea, dove, garnier, loreal, l oreal, rexona, schauma, head shoulders, head and shoulders, pantene, elseve, syoss, isana, ziaja, bielenda, " +
    "eveline, lirene, tołpa, neutrogena, eucerin, cerave, bioderma, axe, old spice, palmolive, luksja, colgate, sensodyne, elmex, blend a med, " +
    "oral b, listerine, gillette, wilkinson, lactacyd, carmex, maybelline, rimmel",
  office: "post it, bic, pentel",
};

/** In front of a brand in the list of words, so one list still travels to the browser. */
export const BRAND_MARK = "*";

const split = (list: string) => list.split(",").map((phrase) => phrase.trim());

/** Words nobody should read on our page, only find. */
export const UNSHOWN: ReadonlySet<string> = new Set([
  "pampersy", "domestos", "kret", "vegeta", "delicje", "ptasie mleczko", "kubuś soczek", "sriracha",
  // The same thing in another form.
  "bateria", "zeszyty", "długopisy", "słoiczek", "kaszka", "musy", "ziemia", "karma",
  ...Object.values(TYPED).flatMap(split),
  ...Object.values(BRANDS).flatMap((list) => split(list).map((brand) => BRAND_MARK + brand)),
]);

/**
 * Oil in the forms people write it. In a shop it stands next to the flour, and so it does in
 * the app since 1.0.9: the catalogue and the rule after AI (shared/category-corrections.ts).
 * The catalogue lists only two oils, so the rest are here.
 */
const OILS: Readonly<Record<string, ShoppingCategory>> = Object.fromEntries(
  ["oliwa z oliwek", "oliwa", "olej roślinny", "olej", "olej rzepakowy", "olej lniany", "olej słonecznikowy", "olej kokosowy", "olej albo oliwa"].map(
    (word) => [word, "pantry" as const],
  ),
);

export function buildAisleWords(): AisleWord[] {
  const words: AisleWord[] = [];
  const seen = new Set<string>();
  const add = (phrase: string, aisle: ShoppingCategory) => {
    const key = phrase.trim().toLocaleLowerCase("pl");
    if (!key || seen.has(key)) return;
    seen.add(key);
    words.push([key, aisle]);
  };

  for (const [phrase, aisle] of Object.entries(OILS)) add(phrase, aisle);
  // Then the app's own catalogue, so the tool and Kangur agree.
  for (const product of CATALOG_PRODUCTS) {
    add(product.labels.pl, product.category);
    for (const alias of product.aliases?.pl ?? []) add(alias, product.category);
  }
  for (const lists of [EXTRA, TYPED]) {
    for (const [aisle, list] of Object.entries(lists)) {
      for (const phrase of split(list)) add(phrase, aisle as ShoppingCategory);
    }
  }
  for (const [aisle, list] of Object.entries(BRANDS)) {
    for (const brand of split(list)) add(BRAND_MARK + brand, aisle as ShoppingCategory);
  }
  return words;
}
