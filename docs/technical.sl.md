# Kako aplikacija deluje

Za inženirje in za vse, ki bi aplikacijo radi spremenili: iz katerih delov je, od kod pridejo podatki in kako se izračuna vsaka številka.

<!-- figure: architecture -->

## Pregled

Na enem računalniku tečejo trije programi. V oblaku ni ničesar.

| Del | Kaj je | Naslov |
| --- | --- | --- |
| Baza | PostgreSQL, zažene se zunaj aplikacije | `localhost:5432` |
| Zaledje | Node.js z Express 5, TypeScript poganja `ts-node` | `127.0.0.1:3001`, samo za ta računalnik |
| Spletna stran | Next.js 15 z React 19 in Tailwind 4 | vrata `3000`, tudi za domače omrežje |

Večino kode pojasnijo štiri odločitve:

- **Brskalnik računa, zaledje hrani.** Zaledje podatke prenese, očisti in pošlje. Indikatorji, filtri in portfelj se izračunajo v brskalniku.
- **Shranijo se samo vhodni podatki.** V bazi so cene in vneseni posli, rezultatov v njej ni. Popravljen izračun zato popravi tudi preteklost.
- **En jezik za vse izračune.** Meniji grafa napišejo skripto, pogon pa jo izvede. Druge poti do indikatorja ni.
- **Brskalnik pozna en sam naslov.** `next.config.ts` posreduje `/api/*` in `/daily-update` z vrat 3000 zaledju.

## Kje je kaj

| Mapa | Kaj je v njej |
| --- | --- |
| `backend/src/services` | Glavno delo: priprava baze, prenosi, kovine, portfelj, logotipi |
| `backend/src/routes` | Naslovi API-ja |
| `frontend/src/lib` | Izračuni in podatki, večinoma brez Reacta |
| `frontend/src/components` | `terminal` je stran, `chart` graf, `portfolio` in `docs` ostalo |
| `frontend/public/wasm` | Zgrajen pogon za skripte. Je v gitu, zato za zagon ni treba imeti Rusta |
| `parser/parser_core` | Bere skripte |
| `parser/evaluator_core` | Jih preveri in izračuna |
| `scripts` | Zgodovina cen za prvi zagon v obliki JSON in orodja, ki so jo pripravila |
| `scripts/reported.json` | Pretekle dividende in dobički na delnico z viri |
| `scripts/fundamentals.json` | Pretekli letni izkazi z viri |
| `sql/schema.sql` | Vse tabele |
| `docs`, `parser/docs.md` | Ta dokumentacija |

Mape `analysis`, `cli` in `test` so starejši poskusi, ki jih aplikacija ne uporablja.

## Od zagona do grafa

1. `start.sh` z `git pull --ff-only` prenese najnovejšo različico. Če je ta kaj spremenila, se zažene znova.
2. `npm start` najprej zažene `scripts/install_packages.js`. Ta primerja SHA-256 datotek s paketi z zadnjim in `npm install` požene samo po spremembi.
3. `concurrently` zažene zaledje in spletno stran. Ko se ustavi eno, se ustavi tudi drugo.
4. Zaledje ustvari bazo in tabele, če jih še ni, ter uvozi vsako podjetje iz `scripts/data_stocks`, ki še ni shranjeno. Vsako se uvozi v svoji transakciji, zato se prekinjen uvoz naslednjič samo nadaljuje.
5. Šele zdaj sprejema zahteve. Prenos cen in logotipov teče v ozadju.
6. Stran naloži shranjene nastavitve in seznam podjetij, iz nastavitev grafa naredi skripto in jo izvede.

## Baza

`sql/schema.sql` se izvede ob vsakem zagonu. Vsak stavek ima `IF NOT EXISTS`, zato spremembe tabel spadajo prav tja.

| Tabela | Ena vrstica je | Ključ |
| --- | --- | --- |
| `stocks` | Podjetje ali zlato in srebro (`mic = 'METAL'`) | `isin` |
| `indexes` | Indeks | `isin` |
| `index_members` | Podjetje v indeksu in njegova utež. Uvoženo, a še ni v uporabi | oba `isin` |
| `daily_prices` | En dan podjetja | `stock_isin`, `date` |
| `index_values` | En dan indeksa | `index_isin`, `date` |
| `sync_state` | Do kod so prenesene cene | `isin` |
| `announcements` | Naslovi in povezave objav podjetij | `stock_isin`, `language`, `id` |
| `articles` | Naslov, kratko besedilo in povezava članka. `business` pomeni, da je iz gospodarske rubrike | `id`, tudi `url` |
| `article_stocks` | Podjetje, o katerem govori članek | `article_id`, `stock_isin` |
| `news_marks` | Kaj je bilo shranjeno za pozneje ali odprto: `a` in id članka ali `e` z ISIN, jezikom in številko objave | `id` |
| `news_sources` | Kdaj je bil vir nazadnje prebran in kaj je šlo zadnjič narobe | `source` |
| `dividends` | Dividenda na eno delnico | `id` |
| `results` | Dobiček na delnico enega leta | `stock_isin`, `year` |
| `fundamentals` | Izkazi enega letnega poročila: v `main` so glavna števila, v `lines` vsa | `stock_isin`, `year` |
| `fundamental_fixes` | Glavno število, ki ga je vpisal uporabnik | `stock_isin`, `year`, `name` |
| `portfolios` | Portfelj | `id` |
| `portfolio_entries` | Nakup, prodaja, dividenda, delitev, polog, dvig, obresti ali strošek | `id` |
| `user_data` | Ena nastavitev strani kot JSON | `key` |
| `ai_chats` | Pogovor z UI: `place`, `title` in `messages` | `id` |
| `logos` | Logotip v bajtih | `isin` |

- `DATE` se prebere kot besedilo `LLLL-MM-DD`. Kot `Date` v JavaScriptu bi se zaradi časovnega pasu premaknil za en dan.
- `NUMERIC` pride kot besedilo, v število ga pretvori stran ali pogon.
- Cene so shranjene na dve decimalki.
- `stocks.last_price` je kopija najnovejše vrstice iz `daily_prices` in se obnovi ob vsakem shranjevanju.

### Kaj je v `user_data`

| Ključ | Vrednost |
| --- | --- |
| `workspace` | Trenutni graf: simbol, sveče, indikatorji, skripta, obdobje. Pri `SHOW_ONLY` je to `workspace:si` ali `workspace:hr` |
| `panels` | Poudarek strani (`focus`, za poslovanje še `businessLens` in `table`), postavitev strani (`page`, za zaslone pod 768 pikslov pa `phonePage`), velikosti delov, izbrani seznam (`watchlist`), vrstni red na črti trga (`lens`) in stolpci seznamov (`columns`) |
| `measures` | Lastne mere: `name`, `code` z izračunom, `unit`, `middle` in `lowFirst` |
| `indicators` | Lastni indikatorji: `name`, `code` v jeziku za skripte, `params` in `drawable`, če jih lahko pokaže meni |
| `scripts` | Lastne skripte v knjižnici: `name`, `about`, `code` in kje se rezultati uporabljajo: `watch` (`in` ali `both`) za novice, `list` za seznam podjetij, `report` za stran portfelja |
| `news` | `items`: kaj se je v skripti spremenilo na neki dan. `scripts`: kaj je vsaka skripta nazadnje našla |
| `newsVisit` | Kdaj je bila stran z novicami nazadnje odprta |
| `seenNews` | Oznake tega, kar je bilo v oknu Kaj je novega že videno |
| `watchlists`, `layouts` | Seznami in shranjeni grafi |
| `drawings:KRKG` | Risbe enega simbola. Točke so datum in cena, ne piksli |
| `metal-unit` | `oz` ali `g` |
| `fees` | Stroški posrednika za preizkuse strategij: `percent`, `minimum`, `monthly` |
| `script_version` | Različica jezika, v kateri je vse shranjeno |

Barvna tema je v `localStorage`. Jezik in postavitev sta v piškotkih, ker ju strežnik potrebuje za izris dokumentacije. Vsaka naprava ima torej svoje.

## Cene

### Od kod pridejo

| Kaj | Vir |
| --- | --- |
| Podjetja in indeksi | Storitev z zgodovino ljubljanske in zagrebške borze, kot JSON |
| Zlato in srebro | Yahoo Finance: terminski pogodbi `GC=F` in `SI=F` ter tečaj `EURUSD=X` |
| Logotipi | Spletna stran podjetja, sicer borza |
| Novice | Viri RSS medijev Forbes Slovenija, Delo, N1, Siol.net, tportal in BBC ter Evropske centralne banke. Strani rubrik revije Lider in strani z novicami Krke in NLB |

V kodi je tudi prenos z Dunaja, a avstrijskih podjetij v bazi ni.

### Kdaj se prenesejo
`syncPrices` se zažene ob zagonu zaledja, vsako uro, ko se odpre stran in z gumbom za osvežitev. Hkratni klici si delijo en prenos. Simbol se preveri, če velja nekaj od tega:

- še nima nobene cene,
- nazadnje je bil preverjen pred zadnjim zaprtjem, ki je ob 18. uri na delovni dan,
- je delovni dan med 9. in 18. uro, od zadnjega preverjanja pa je minila vsaj ena ura.

Velja ura računalnika. Praznikov aplikacija ne pozna, zato takrat vpraša in ne dobi ničesar novega.

### Kaj se prenese
Po štirje simboli hkrati. Vsak se začne pri `synced_through`, **vključno s tem dnem**, ker je bil morda shranjen še pred zaprtjem trga. Vrstice se shranijo z `INSERT … ON CONFLICT DO UPDATE`, zato dvojni prenos ne spremeni ničesar.

Simbol brez cen se prenaša leto za letom od 2015, ker borzi dolga obdobja zavrneta. Status 400 pomeni »za te dni ni ničesar« in ni napaka. Če prenos ne uspe, `sync_state` ostane, kakršen je bil, in naslednji poskus vpraša za iste dni.

### Kako se očistijo
Vse to je v `priceStore.ts`, še pred shranjevanjem:

- **Več vrstic v enem dnevu:** posli zunaj knjige naročil (`BLOCK`, `OTC`) se izpustijo, če obstaja redna vrstica.
- **Kune:** cene pred letom 2023 se delijo s 7,5. To ni uradni tečaj 7,5345, zato ga portfelj popravi, kadar potrebuje ceno, ki je bila res plačana.
- **Delitve delnic:** seznam `SPLITS` ima datum in faktor. Starejše cene se delijo z njim, starejši promet se množi. Faktor pod 1 je obratno, združitev več delnic v eno. Cene, shranjene, preden je bila delitev na seznamu, se popravijo enkrat ob naslednjem zagonu (`correctSplits` v `initDatabase.ts`). To si zapomni `stocks.corrected_split`.

Nekatera podjetja ob delitvi dobijo tudi **nov ISIN**, borza pa pod starim cen ne daje več. `NEW_ISINS` v `priceStore.ts` pove, za katerega je treba vprašati. V bazi podjetje obdrži stari ISIN, zato posli, seznami in risbe ostanejo povezani.

Delitve, ki jih na seznamu ni, se najdejo pozneje na dveh mestih: pri najvišji vrednosti vseh časov in v portfelju. Padec v enem dnevu na tretjino ali manj velja za delitev, če je razmerje največ 3 % od celega števila. Delitev 1 : 2 se ne najde, ker je lahko videti enako kot pravi padec.

### Zlato in srebro
Shranjena sta kot podjetji, vedno v evrih za eno trojsko unčo. Vsaka cena je terminska pogodba v dolarjih, deljena s tečajem evra istega dne:

```math
P_{\text{EUR}} = \frac{P_{\text{USD}}}{\text{EURUSD}}
```

Dnevne cene srebra pri viru sledijo pogodbi, s katero se skoraj ne trguje več. Zadnjih 700 dni je zato sestavljenih iz urnih cen, trgovalni dan pa se začne ob 18. uri po newyorškem času prejšnji večer. Grami se izračunajo ob branju, z 31,1034768 g v unči.

## Dividende in rezultati

### Viri dividend in rezultatov

| Kaj | Ljubljana | Zagreb |
| --- | --- | --- |
| Pretekla števila | `scripts/reported.json`, sestavljen iz objav na SEOnetu | ista datoteka, iz objav na EHO |
| Nove dividende | Stran delnice, vsakih 20 ur. Pokaže samo zadnjo | Sklepi skupščin na EHO, vsakih 72 ur |
| Novi rezultati | Letna poročila na SEOnetu, od februarja, vsakih 72 ur | Revidirana letna poročila na EHO, enako |

`syncReported.ts` se zažene ob zagonu in vsako uro, podjetje za podjetjem.

Letna poročila so datoteke ESEF: zip s spletno stranjo, v kateri so števila označena. `esef.ts` poišče `ifrs-full:BasicEarningsLossPerShare` za celo leto brez drugih razsežnosti. Za varnost število primerja z dobičkom lastnikov, deljenim s številom delnic, in ga shrani samo, če sta si blizu. Poročilo brez oznake ali z nenavadnim številom preskoči. Njegov `id` ostane v `sync_state.results_tried`, da se velika datoteka ne prenese dvakrat.

### Kaj se shrani
Zneski so shranjeni tako, kot so bili objavljeni. Ob branju `reported.ts` kune pretvori v evre po uradnem tečaju 7,5345, vse izpred delitve s seznama `SPLITS` pa deli z njenim faktorjem.

- **`origin`** je `list` (datoteka), `web` ali `user`. Ob vsakem zagonu se vrstice iz datoteke zapišejo znova, zato popravki v novi različici pridejo sami.
- **`hidden`** označuje, kar je uporabnik izbrisal ali zamenjal. Vrstica ostane, da se isto število ne doda znova.
- **Isto dividendo** aplikacija prepozna po znesku in datumu, ki je oddaljen največ 10 dni.
- **`stocks.yield_from`** je dan, od katerega so znane vse dividende predhodnega leta. Pred njim donos manjka in ni 0.

### V skriptah
Pogon naloži `/api/reported` samo, kadar skripta vsebuje `pe`, `eps` ali `dividend_yield`. Za dan *t* z zaključno ceno *P*:

- *E* je rezultat z najnovejšim dnem objave, ki ni po *t*. Šteje 550 dni.
- *s* je najnovejši ex-date, ki ni po *t*. Če je starejši od 400 dni, je donos 0.
- Dividende se seštejejo za 300 dni pred *s* in ne za leto pred *t*. Sicer bi dve letni dividendi šteli hkrati, kadar ena pride nekaj tednov prej kot lani.

```math
\text{pe}_t = \frac{P_t}{E_t} \;\text{ za } E_t > 0
\qquad
\text{dividend\_yield}_t = \frac{100}{P_t} \sum_{s - 300 < d \le s} D_d
```

Letna števila, kot sta `revenue` in `roe`, delujejo enako, iz `/api/fundamentals`. Naloži se samo, kadar je v skripti katera od besed v `YEARLY` (`words.rs`).

- `allFundamentals` pošlje glavna števila vsakega leta z dnevom poročila in številom delnic. Uporablja isto funkcijo `withFixes` kot okno, zato so popravki, kune in delnice enaki.
- `year_on` izbere najnovejše leto, ki je bilo objavljeno do dne *t*, za največ 550 dni. Formule so v `Year::number` v `market.rs` in so enake tistim v `fundamentals.ts`.
- Leto, ki je bilo vpisano brez poročila, dobi dan objave rezultatov ali 30. april naslednjega leta.
- Te besede so prišle, ko so ljudje že imeli svoje skripte. Zato `check.rs` dovoli, da so imena, ime pa ima vedno prednost pred besedo.
- `lib/reportWords.ts` jih za spletno stran našteje enkrat: za predloge, stolpce rezultatov, meni grafa in UI.

## Letni izkazi

Izkaz poslovnega izida, bilanca stanja in izkaz denarnih tokov vsakega podjetja, za vsako leto ena vrstica v `fundamentals`. Števila veljajo za celo skupino.

### Kako se prebere poročilo
Poročila ESEF vsako število označijo z imenom iz skupnega slovarja, na primer `ifrs-full:Revenue`. Obvezna so od rezultatov za leto 2021.

1. `esef.ts` odpre zip, tudi zip v njem, in vzame spletne strani ter datoteki, ki povesta vrstni red vrstic (`_pre.xml`) in njihova imena (`_lab-en.xml`).
2. `statements.ts` prebere vsako označeno število s predznakom, merilom in letom. Števila za del podjetja izpusti. Kadar ima poročilo skupino in matično podjetje drugo ob drugem, šteje skupina.
3. `fundamentals.ts` v `helpers` poišče 18 glavnih števil, na primer `revenue`, `equity` in `operating_cash`. Podjetja isto stvar imenujejo različno, zato ima vsako število seznam imen, dolg pa je vsota vseh posojil in obveznic brez najemov.

Napake v poročilih, ki se popravijo ob branju:

- **Kune po letu 2022.** Število je v evrih, napačna je samo oznaka.
- **Tisočice, ki jih poročilo ne omeni.** Dobiček je takrat tisočkrat premajhen za dobiček na delnico, zato se vsi zneski pomnožijo.

### Kaj lahko manjka
- **`kind`** je `company`, `bank` ali `insurer`. Banke imajo za `revenue` čiste obresti in čiste opravnine, zavarovalnice prihodke iz zavarovanj, pred letom 2023 pa čiste prihodke od premij. Oboje so brez `debt`, ker je izposojen denar njihov posel.
- **Število, ki ga poročilo ne pove, manjka in ni 0.** Dolg je 0 samo, kadar v bilanci ni posojil in denarni tok ne pokaže novih.
- **`liabilities`** se izračuna iz sredstev in kapitala, kadar ni zapisan, delež lastnikov pa iz celote brez manjšinskih lastnikov.

### Od kod so leta
`scripts/fundamentals.json` ima leta do 2025, sestavljena z isto kodo in preverjena. Cinkarna in Equinox objavljata poročila brez oznak, zato so njuna števila prepisana ročno. Leto pred prvim poročilom je iz njegovega stolpca za primerjavo. Leto ostane, kot je bilo prvič objavljeno, tudi če ga podjetje čez eno leto spremeni.

Novejša leta prebere `syncReported.ts` iz iste datoteke kot dobiček na delnico. Vrstice so `list` ali `web` kot pri dividendah, seznam pa ima prednost.

Tabela v poudarku na poslovanju (`CompanyTable.tsx`) dobi vse z enim zahtevkom, `/api/fundamentals/companies`: za vsako podjetje isto, kot naloži njegovo okno, brez vrstic izkazov. Njeni stolpci so v `companyTable.ts` in uporabljajo iste vrstice ter ista `numbersOf` in `score` kot okno, zato se ne moreta razlikovati. V tem poudarku `Terminal.tsx` skripte grafa ne požene, `pickSymbol` pa odpre stran podjetja. To je isti `CompanyWindow.tsx` s parametrom `page`, na naslovu `#company/` in simbol. `PriceLine.tsx` nariše ceno iz `/api/general/:symbol/closes`, kjer so samo dnevi in zadnje cene. Kaj v njem stoji drugo ob drugem, je odvisno od širine dela strani (container queries) in ne zaslona.

Zneski so shranjeni v valuti poročila. `/api/fundamentals` kune pretvori v evre. Števila, ki jih vpiše uporabnik, so v `fundamental_fixes`, ki se ga noben uvoz ne dotakne, odgovor pa jih našteje v `typed`.

### Okno
V `frontend/src/lib/fundamentals.ts` je vsaka vrstica okna z razlago in formulo. Vse razen 18 glavnih števil se izračuna v brskalniku, rezultat, ki mu manjka katero od števil, pa manjka. S ceno *P* in številom delnic *N*:

```math
\text{P/B} = \frac{P \cdot N}{\text{kapital lastnikov}}
\qquad
\text{neto dolg} = \text{dolg} + \text{najemi} - \text{denar}
\qquad
\text{EV/EBITDA} = \frac{P \cdot N + \text{neto dolg} + \text{manjšinski}}{\text{dobiček iz poslovanja} + \text{amortizacija}}
```

- **Danes** je najnovejša cena z najnovejšim letom in dividendami zadnjih 365 dni. Preteklo leto ima svojo zadnjo ceno in svoja števila.
- **Število delnic** je današnje, brez tistih v lasti podjetja samega. Izhaja iz dobička lastnikov, deljenega z dobičkom na delnico. Kadar za starejše leto ni znano, P/B in druge vrednosti, ki ga potrebujejo, manjkajo, ker je bilo delnic morda več ali manj.
- **Ocena** in stavki pod *Kaj izstopa* so stalna pravila v `score.ts`. Pravilo je izpolnjeno, neizpolnjeno ali neznano, neznana pa ne štejejo. Stavki imajo težo in pokaže se sedem najtežjih.
- **Običajno** je mediana preteklih let, vsaj treh. **Rast na leto** je letna stopnja v največ petih in vsaj treh letih, na obeh koncih pa mora biti dobiček.
- **Poštena cena** v `fairValue.ts` diskontira ceno po *n* letih. *g* je rast, *r* pa donos, ki ga želi uporabnik:

```math
V = \frac{\text{EPS} \cdot (1+g)^n \cdot \text{PE}}{(1+r)^n}
\qquad
g_{\text{pričakovana}} = \left(\frac{P}{\text{EPS} \cdot \text{PE}}\right)^{1/n} (1+r) - 1
```

- **Slovenska imena** vrstic v `lineNames.json` so večinoma uradna, iz poročil. Vrstice hrvaških podjetij, ki ga nimajo, ostanejo v angleščini.
- **Poročila in objave** prebere `companyNews.ts` s SEOneta in EHO, ko odprete zavihek. Zapomni si jih za tri ure in jih ne shrani.
- **Kaj je novega** bere tabelo `announcements`, ki jo polni `announcements.ts` kot del `syncReported.ts`. Ljubljano vpraša vsake tri ure za vsako podjetje, v obeh jezikih. V Zagrebu ima stran enega podjetja 1 MB, zato se njene vrstice shranijo takrat, ko se naloži zaradi dividend, vsakih 72 ur. Vmes je ena majhna stran z najnovejšimi objavami vseh podjetij. Dividende, poročila in ugodne cene nimajo tabele: `companyNews.ts` na strani jih izračuna iz `/api/fundamentals/companies`, `reachedOn` pa poišče dan ugodne cene v shranjenih cenah. Kaj je bilo videno, je v `seenNews` v `user_data`.

### Novice

`syncNews` v `services/news.ts` teče ob zagonu in vsako uro, po cenah. Vsi viri se berejo hkrati. Če kateri ne deluje, se to zapiše v `news_sources`, drugih pa ne ustavi.

- **Viri** so v `config/newsSources.ts`. Vsak ima naslov, državo (za `SHOW_ONLY`) in vzorca za gospodarsko rubriko (`business`) ter za to, kar se nikoli ne bere (`skip`), na primer šport in plačani članki. Na seznamu so le strani, ki ponujajo vir RSS ali katerih `robots.txt` programom dovoli branje.
- **Shrani se,** kar je iz gospodarske rubrike ali govori o podjetju: naslov, do 400 znakov kratkega besedila, povezava in čas. Celoten članek se nikoli ne shrani. Nič se ne briše. Vir RSS ima le najnovejše članke, zato po daljšem času brez aplikacije nastane vrzel.
- **Lider** nima vira RSS. Strani njegovih rubrik imajo naslove brez datumov, zato se vsak nov članek enkrat odpre zaradi datuma, največ 60 naenkrat.
- **Podjetja** najde `helpers/companyNames.ts` v naslovu, kratkem besedilu in ključnih besedah. Vsako ima zanesljiva imena (`sure`), na primer `Luka Koper` z vsemi končnicami. Imena pod `maybe` so tudi reka, gora ali navadna beseda, zato mora biti v besedilu še ustrezna beseda, na primer »dividenda«. `not` izreže druge pomene, na primer košarkarski klub. Novo podjetje brez pravila se išče po točnem imenu. Po vsakem zagonu se vsi shranjeni članki pregledajo znova, zato boljše pravilo velja tudi za nazaj.
- **Seznam** sestavi `readNews` iz tabel `articles` in `announcements`. `next` v odgovoru je mesto, kjer se začne naslednja stran.
- **Novo** je, kar je bilo shranjeno po času `since`, ki ga pošlje spletna stran. `useArticles.ts` ga hrani v `newsVisit` tabele `user_data`. Vrnitev v 30 minutah ga ne spremeni. Članki, starejši od 14 dni, niso nikoli novi, tudi če so bili najdeni šele zdaj.
- **Stran** je `components/news/NewsPage.tsx`, na naslovu `/#news`. Naenkrat zahteva 50 novic, vsak filter pa je del zahteve. Če med branjem kaj pride, ponudi novo nalaganje in seznama ne premakne sama.
- **Oznake na grafu** (`chart/NewsMarks.tsx`) so gumbi nad platnom. Novica pripada zadnji sveči, ki se začne na njen dan ali pred njim. Oznake, ki so si bliže od 20 pik, se združijo, začenši z najnovejšo. Skupine se zato spremenijo ob povečavi in ne ob premikanju grafa.
- **Zvonček** vsakih pet minut vpraša za najnovejših 100 novic o podjetjih v portfelju in na uporabnikovih seznamih (`useMyArticles.ts`). Kar je bilo že videno, je v `seenNews`, za oba poudarka. Objava ima v obeh jezikih isti ključ, zato se po menjavi jezika ne vrne.

## API zaledja

Vse je pod `/api` v obliki JSON. Datumi so `LLLL-MM-DD`, pri cenah lahko dodate `?from=` in `?until=`.

| Naslov | Kaj da |
| --- | --- |
| `GET /stocks`, `/indexes` | Vsa podjetja ali indekse, brez cen |
| `GET /stocks/prices`, `/indexes/prices` | Cene vseh, po `isin` |
| `GET /general/:symbol` | En simbol s cenami, tudi zlato in srebro |
| `GET /market` | Spremembe v več obdobjih, vrh in majhno črto za vsak simbol |
| `GET /market/days` | Zadnjih dvanajst trgovalnih dni in čas, ko je zaledje nazadnje preneslo cene |
| `GET /metals`, `PUT /metals/unit` | Zlato in srebro ter njuno enoto |
| `GET /portfolios` | Portfelje, vnose in cene, potrebne za izračun |
| `POST`, `PUT`, `DELETE /portfolios…` | Spremeni portfelje in `/portfolios/entries` |
| `GET /portfolios/close/:symbol/:date` | Ceno na izbrani dan, za obrazec |
| `GET /reported`, `/reported/:isin` | Dividende in dobičke na delnico: vseh podjetij za pogon ali enega z viri |
| `POST`, `PUT`, `DELETE /reported/:isin/dividends…` | Jih spremeni, tudi z `/results` |
| `GET /fundamentals` | Glavna števila vseh podjetij in let, za pogon |
| `GET /fundamentals/:isin` | Letni izkazi enega podjetja v evrih, najnovejše leto najprej |
| `GET /market/last-day` | S čim se je trgovalo zadnji dan, z običajnim prometom |
| `GET /fundamentals/:isin/news` | Povezave do poročil in objav, `?language=sl` |
| `GET /news` | Članki in objave, najnovejši najprej. `?language=`, `topic=companies` ali `economy`, `isins=`, `sources=`, `search=`, `from=`, `until=`, `since=`, `new=1`, `saved=1`, `limit=` in `after=` za naslednjo stran |
| `GET /news/overview` | Koliko je novih po času `since=`, podjetja tedna ter viri s časom in napako zadnjega poskusa |
| `GET /news/titles/:isin` | Dan in naslov do 2.000 novic o enem podjetju, za oznake na njegovem grafu |
| `POST /news/check` | Takoj prebere vse vire in odgovori, ko konča |
| `PUT /news/marks/:id` | `{ saved, opened }`, samo kar se spremeni |
| `PUT`, `DELETE /fundamentals/:isin/:year/:name` | Popravi eno glavno število ali popravek razveljavi |
| `GET /user-data`, `PUT` ali `DELETE /user-data/:key` | Nastavitve strani |
| `GET /logos`, `/logos/:isin` | Kateri logotipi obstajajo in enega od njih |
| `GET /ai`, `/ai/models` | Model in ali je dosegljiv, ter vse nameščene |
| `POST /ai/chat` | Odgovor modela, medtem ko nastaja |
| `GET`, `POST`, `PUT`, `DELETE /ai/chats…` | Shranjene pogovore |
| `GET /branding`, `/phone` | Vaše ime in kodi QR |
| `GET /daily-update` (brez `/api`) | Prenese nove cene in odgovori, ko konča |

Napaka v tem, kar je bilo vpisano, da status 400 z `{ "error": "…" }`. Sporočila so v angleščini, na strani jih prevede `tError`.

`FOCUS` pošlje `/api/start`. Dokler je nastavljen, prevlada nad shranjenim `panels.focus` in stikala ni. Shranjena izbira ostane in brez te vrstice spet velja.

`SHOW_ONLY` postane v `config/country.ts` pogoj SQL z imenom `VISIBLE`. Uporablja ga samo branje. Prenosi in portfelj ga ne upoštevajo.

## Spletna stran

`Terminal.tsx` je celotna stran in hrani njeno stanje. Knjižnice za stanje ni. Vredno je vedeti štiri stvari:

- **Vse narisano pride iz skripte.** `buildScript` iz menijev naredi `CHART(...)`, `parseScript` pa jo prebere nazaj. Če skripta naredi več, kot znajo pokazati meniji, graf obdrži kar skripto.
- **Šteje samo najnovejši odgovor.** Vsaka izvedba ima številko. Odgovor s starejšo številko se zavrže, zato počasna skripta ne more prepisati novejše.
- **Shranjevanje počaka 400 ms** po zadnji spremembi. Če se shranjene nastavitve niso naložile, se tudi nič ne shrani, da jih prazna stran ne prepiše.
- **Graf** je `lightweight-charts`. `chartModel.ts` iz odgovora pogona naredi črte, `PriceChart.tsx` pa jih nariše. Risbe so lastna plast, `DrawingLayer.ts`, ki ob vsakem izrisu pretvori datume in cene v piksle.

### Urejevalnik
`CodeField.tsx` je navaden `<textarea>` s prosojnimi črkami. Pod njim ležita dve plasti z enakim besedilom: ena z barvami, ki jih doda `highlight.tsx` (uporablja ga tudi dokumentacija), druga podčrta napake in ve, kje je kazalec. Vse tri potrebujejo povsem enako pisavo in odmike. `highlight.tsx` simbole označi z `data-symbol`. Besedilno polje leži na vrhu, zato `useSymbolCard` mesto miške primerja z njihovim in pokaže `SymbolCard.tsx`. Brez miške je povezava v vrstici pod poljem.

- **Predlogi** pridejo iz `suggest.ts`, brez pogona. Ta iz odprtih oklepajev pred kazalcem ugotovi, v katerem ukazu in nastavitvi je. Pomen besed je v `words.ts` in se mora ujemati z `words.rs`.
- **Napake** najde pogon, 400 ms po zadnji tipki. `check_script_wasm` naredi samo spodnja koraka 1 in 2 ter primerja simbole s tistimi, ki jih stran že ima. Nič se ne prenese.
- **Lastni indikatorji** so v `own.ts`, zunaj Reacta, ker jih lahko potrebuje vsaka skripta. V meniju imajo ključ `own:` in svoj id, zato novo ime ne odstrani indikatorja z grafa.

Besedila so v kodi angleška, slovenska so v `sl.ts`. Tip `Text` nastane iz njegovih ključev, zato je manjkajoči prevod napaka v TypeScriptu.

Teme so objekti v `theme.ts`. Strežnik jih zapiše kot spremenljivke CSS, majhna skripta v `<head>` pa eno izbere še pred prvim izrisom.

### Mere, seznami in poročila
Pripravljene in lastne mere so istega tipa, `Lens` v `market.ts`. Lastna mera ima `id` iz `own:` in svoje oznake, zato ob novem imenu ostane na črti trga in v stolpcih. Mera je samo izraz. `lensScript` ga vstavi v `FILTER(…) & SORT(property=…)`, `lensValues` pa pri vsakem elementu prebere zadnje izračunano število. Med tipkanjem `useCheck` preverja enako sestavljeno skripto, `check` pa mesta napak premakne nazaj za dolžino dodanega začetka.

- **`useLensValues`** izračuna črto trga in vse stolpce, vsakega s svojo skripto. Vrednosti so shranjene po oznaki in skripti, zato pod novim izračunom nikoli niso vidna stara števila.
- **`useScript`** zažene shranjeno skripto za odprti seznam ali poročilo. Seznami, ki niso odprti, se ne zaženejo. Oba se zaženeta znova ob novih cenah ter spremembi portfelja ali lastnega indikatorja, prepozne odgovore pa prezreta.
- **Skripte s portfeljem** počakajo, da se ta naloži. Seznami upoštevajo vse portfelje skupaj, poročila samo odprtega.
- **Skriti zneski:** če poročilo računa z `owned`, se skrijejo tudi vsa njegova števila, ker bi lahko izdala, koliko denarja je v njem.

### Novice iz skript
`lib/news.ts` zažene vsako spremljano skripto in primerja rezultate, `useNews.ts` pa odloča, kdaj: ko stran preveri nove cene, po vsakem poznejšem prenosu in ob spremembi skripte. Stran vsakih pet minut in vsakič, ko postane vidna, na `/market/days` preveri, ali je zaledje samo kaj preneslo.

- **Dan proti prejšnjemu dnevu.** Pogon sprejme `today` in potem ne pozna poznejših cen. Zato se zamujeni dnevi lahko nadoknadijo, ponovni zagon istega dne pa da iste novice.
- **Zadnji dan se vedno zažene znova,** ker morda še ni bil končan. Njegov vnos se zamenja in je neprebran samo, če je drugačen.
- **Ključ** iz skripte, definicij v njej, `SHOW_ONLY` in enote za zlato se shrani z rezultati. Če se spremeni, skripta začne znova, sicer bi bilo spremenjeno pravilo videti kot sprememba trga.
- **Skripte s portfeljem** se primerjajo samo z zadnjim zagonom na prejšnji dan.
- **Trgovalni dnevi** so dnevi, ko ima neko podjetje ceno. Z zlatom se trguje tudi ob praznikih.

### UI
Model teče v Ollami. Zaledje (`services/ai.ts`) sporočila samo posreduje, zato Ollama ni odprta v omrežje, uporablja pa jo lahko tudi telefon. Vse drugo se zgodi v brskalniku.

- **Kaj model prebere,** nastane v `lib/ai.ts`. `rules` opiše ves jezik: funkcije in besede iz `words.ts`, podjetja, lastne indikatorje, iskanje podatkov in primere, skupaj približno 4.500 žetonov. Med pogovorom se ne spreminja, zato ga Ollama prebere samo enkrat. Skripta iz urejevalnika in njena napaka gresta v najnovejše vprašanje, skupaj z jezikom odgovora, ker majhni modeli jezike mešajo.
- **Odgovor** prihaja v vrsticah JSON: `{ text }`, `{ thinking }` ter `{ done }` ali `{ error }`. Prazna vrstica vsakih pet sekund ohranja povezavo, medtem ko se model nalaga. Ko brskalnik odide, zaledje ustavi model.
- **Iskanje podatkov.** Model ne pozna nobenega števila. Kadar jih potrebuje, je ves njegov odgovor blok `lookup` z vrsticami, kot je `prices KRKG, SBITOP from=2023-01-01`, ali s skripto. `look` v `lib/facts.ts` jih naloži in izračuna, model pa z njimi odgovori, po največ treh krogih. To deluje z vsakim modelom, tudi s tistimi, ki ne znajo klicati orodij. Besede so `company`, `prices`, `market`, `portfolio`, `today`, `risks`, `entries` in `results`.
- **En rezultat, dve obliki.** `Facts` so celice s številom in enoto. `factsText` jih za model zapiše po angleško, `AiFacts.tsx` pa pokaže v jeziku strani. Shranijo se skupaj z odgovorom.
- **Vprašanje vedno dobi odgovor.** Majhni modeli na »Katero podjetje je najcenejše?« pogosto samo napišejo skripto. Če je sporočilo vprašanje in skripta ni graf, jo `ask` izvede kot iskanje podatkov.
- **Števila se preverijo.** `strangeNumbers` vsako število v odgovoru primerja s podatki in pogovorom, tudi zaokroženo in v obeh načinih zapisa. Ne more pa vedeti, ali je pravo število uporabljeno na napačnem mestu.
- **Tveganja** najdejo pravila v `risks` in ne model. Ta dobi samo seznam in ga ubesedi.
- **Vnosi z besedilom** pridejo kot blok `entry`, z vrsticami, kot je `buy KRKG shares=10 price=182.5 date=2026-12-30`. `lib/entryText.ts` jih prebere, izračuna, kar je treba (`total=`, `each=`, `shares=all`), in vsako število primerja s tem, kar je napisal uporabnik. Pokaže jih `AiEntries.tsx`, njihov gumb pa odpre izpolnjen `EntryDialog`. Shrani samo ta obrazec. Vnos z isto vrsto, podjetjem, datumom in številom velja za shranjenega.
- **Trg na kratko** uporablja isti `useSummary.ts` s podatki iz `lookAtMarket` in se shrani pod `marketSummary`. `GET /market/last-day` vrne le tisto, s čimer se je zadnji dan trgovalo, ker je shranjena sprememba drugih podjetij od starejšega dne. Počaka, da je dan na kratko končan, zato model nikoli ne piše obojega hkrati.
- **Dan na kratko** napiše `useSummary.ts`. Počaka na cene in novice skript, naloži podatke `today` in z `writeSummary` prosi za nekaj stavkov. Rezultat se shrani v `user_data` pod `summary`, z dnevom, uro, jezikom in vrednostjo portfelja. Znova se napiše za nov trgovalni dan, za drug jezik ali po 17. uri, če dan še ni bil končan in se je vrednost spremenila. Vprašanje v klepetu ga ustavi, po odgovoru pa se začne znova.
- **Razloži** v oknu podjetja (`Explain.tsx`) z `writeSummary` pošlje podatke funkcije `business` iz `lib/facts.ts`: letno tabelo, koliko podjetje stane, oceno in kaj izstopa. Iste podatke ima iskanje `company`. Nič se ne shrani. Oba povzetka počakata, da je razlaga končana.
- **Klepet o podjetju** (`CompanyChat.tsx`) je isti `useChat`, kraj pa je `company:` in ISIN. Prvo vprašanje nosi podatke okna (`lookAtCompany`), zato modelu ni treba prositi zanje. Znova se pošljejo, ko to vprašanje ne gre več v spomin.
- **Trije klepeti, ista pravila.** Klepeti ob skripti, na strani portfelja in o podjetju imajo ista `rules`, zato Ollama ohrani, kar je že prebrala. Razlikujejo se le stavek o strani in podatki, ki se pregledajo.
- **Preverjanje in popravljanje.** `ask` v odgovoru poišče skripte in jih da funkciji `check`, tako kot urejevalnik. Ob napaki dobi model sporočilo pogona in skripto napiše znova, največ dvakrat. Zamenja se samo skripta, besedilo okoli nje ostane.
- **Nič v odgovoru ni HTML.** `AiText.tsx` iz nekaj znakov Markdowna naredi elemente Reacta. Skripta se izvede šele po kliku.
- **Primerjava modelov:** `lib/aiTest.ts` ima 48 prošenj, 34 od njih z našo skripto. Odgovor je pravilen, če najde isto, in v istem vrstnem redu, če je naša razvrščena. Filtri se izvedejo za štiri različne dni, ker bi dva različna lahko po naključju našla isto. Grafi se primerjajo po črtah, preizkusi strategij pa po končni vrednosti in številu poslov. Pri vprašanjih o podatkih in pri vnosih vzorec pove, kaj je treba poiskati ali zapisati.

`temperature` je 0,2, ker naj bo skripta pravilna in ne izvirna.

## Pogon za skripte

Približno 4.500 vrstic Rusta, prevedenih v WebAssembly. Knjižnice za razčlenjevanje nima. Kaj jezik zna, je opisano v poglavju [Jezik za skripte](script.sl.md). Tukaj je, kako to naredi.

<!-- figure: engine -->

### Pet korakov

1. **Branje** (`parser_core`). `lexer.rs` razreže besedilo na besede, `parser.rs` iz njih z rekurzivnim spustom zgradi drevo. Vsako vozlišče ohrani `Span`, svoje mesto v besedilu.
2. **Preverjanje** (`check.rs`). Za vsak izračun ugotovi, kaj je, kje se lahko nariše, katere simbole potrebuje in ali gleda nazaj. Rezultat je `Plan`. Skoraj vse napake se najdejo tukaj, še preden se karkoli prenese.
3. **Nalaganje** (`load.rs`). Dobi, kar načrt potrebuje. Če kaj gleda nazaj, se cene začnejo leta 2015 in ne pri `from`, da je 200-dnevno povprečje pravilno že prvi dan grafa.
4. **Računanje** (`calc.rs`, `indicators.rs`). Vsak izraz da eno število za vsako svečo.
5. **Izvedba** (`run.rs`). Po vrsti izvede ukaze ter pripravi rezultate in grafe.

Brskalnik potrebuje samo tretji korak, zato testi vse drugo poženejo z izmišljenimi cenami.

### Vrednosti
Simbol je skupina enako dolgih seznamov: datumi, open, high, low, close, volume, turnover in change. Izraz da enako dolg seznam ali eno samo število.

- **Pogoji so 1 in 0,** manjkajoča vrednost je `NaN`. Filter obdrži simbol samo, če je zadnja vrednost natanko 1, zato manjkajoča nikoli ne ustreza.
- **AND in OR poznata tri stanja.** Ne AND manjkajoče je ne, da OR manjkajoče je da. Vse drugo z manjkajočim delom manjka.
- **Deljenje z nič** da manjkajočo vrednost.
- **Indikatorji preskočijo manjkajoče vrednosti:** izračunajo se iz tistih, ki obstajajo, vsak rezultat pa se vrne na svoje mesto.

### Imena z nastavitvami
`mirno(n=13) = BBWP(n, 252) < 20` ni funkcija, ki bi se izvajala. Pri preverjanju se v `mirno(20)` nastavitev vstavi na svoje mesto, rezultat pa je navadno ime z besedilom `mirno(20)`. Koraki od 3 do 5 zato nastavitev ne poznajo, ista uporaba pa se za vsak simbol izračuna samo enkrat.

- **Shranjeni indikatorji** se zapišejo pred skripto (`saved.rs`), samo tisti, ki jih uporablja, v vrstnem redu, v katerem potrebujejo drug drugega. Imena, ki jih skripta določi sama, imajo prednost. Mesta napak se premaknejo nazaj, napaka pred skripto pa se javi kot *V vašem indikatorju …*.
- **Omejitve** varujejo pred imeni, ki bi rasla brez konca: 1.000 uporab z različnimi nastavitvami, 300 znakov v eni, 40 ene v drugi.

### Sveče
Vir je dnevni. Daljša sveča ima prvi open, najvišji high, najnižji low, zadnji close in sešteti volume. Njen datum je prvi dan **koledarskega obdobja**, ne prvi trgovalni dan. Tedni dveh borz se zato ujemajo, tudi če je bila ena v ponedeljek zaprta.

### Več simbolov hkrati
- **Formula, kot je `KRKG / SBITOP`,** obdrži samo dneve, ki jih imata oba. Open, high, low in close se izračunajo vsak zase, high in low pa se nato razširita, da sta open in close med njima. Vrh takega razmerja je zato ocena, ker vrhova dneva ne nastaneta v istem trenutku.
- **Simbol v pogoju,** kot je `close > MA(50, SBITOP)`, uporabi svojo najnovejšo vrednost do tistega datuma. Iz prihodnosti ne pride nič.

### Kako se izračunajo indikatorji
*P* je zaključna cena, *t* sveča, *n* dolžina. Vsi so v `indicators.rs`.

**MA in AVG** sta navadno povprečje, **WMA** pa da najnovejši sveči utež *n* in najstarejši 1:

```math
\text{MA}_t = \frac{1}{n}\sum_{i=0}^{n-1} P_{t-i} \qquad \text{WMA}_t = \frac{2}{n(n+1)}\sum_{i=0}^{n-1} (n-i)\,P_{t-i}
```

**EMA** se začne s povprečjem prvih *n* cen, nato pa:

```math
\text{EMA}_t = \alpha P_t + (1-\alpha)\,\text{EMA}_{t-1}, \qquad \alpha = \frac{2}{n+1}
```

**Bollingerjeva pasova** ležita *k* standardnih odklonov od povprečja. Odklon se deli z *n*, ne z *n* − 1:

```math
\text{BB}_t = \text{MA}_t \pm k\,\sigma_t, \qquad \sigma_t = \sqrt{\frac{1}{n}\sum_{i=0}^{n-1}\left(P_{t-i}-\text{MA}_t\right)^2}
```

**BBWP** je delež zadnjih *L* širin pasov, ki niso bile večje od današnje:

```math
w_t = \frac{2\sigma_t}{\text{MA}_t}, \qquad \text{BBWP}_t = 100 \cdot \frac{\#\{\,i < L : w_{t-i} \le w_t\,\}}{L}
```

Če je zgodovina krajša od *L*, uporabi, kar je na voljo.

**RSI** zgladi dobičke *G* in izgube *V* po Wilderju, torej kot EMA z utežjo 1/*n*. Brez izgub je 100:

```math
\text{RSI}_t = 100 - \frac{100}{1 + G_t / V_t}
```

**MACD** je razlika dveh EMA. Signal je njegova EMA, histogram pa razlika med njima:

```math
\text{MACD}_t = \text{EMA}^{f}_t - \text{EMA}^{s}_t
```

**Stohastik.** *H* in *L* sta najvišji high in najnižji low zadnjih *n* sveč. K je povprečje te vrednosti, D povprečje K:

```math
\text{raw}_t = 100 \cdot \frac{P_t - L_t}{H_t - L_t}
```

**ATR** je pravi razpon z Wilderjevim glajenjem:

```math
\text{TR}_t = \max(\text{high}_t, P_{t-1}) - \min(\text{low}_t, P_{t-1})
```

EMA, RSI, MACD in ATR so odvisni od vseh prejšnjih cen, zato se lahko malo razlikujejo od drugih spletnih strani, ki začnejo na drug dan. Po nekajkrat *n* svečah razlika izgine.

### Kaj dobi stran
`evaluate_script_wasm` vrne `matching_items` s stolpci, `charts`, `notes` in `backtest`, ki je tam samo po preizkusu strategije. `check_script_wasm` vrne `error`, `notes` in `definitions` skripte, `complete_script_wasm` pa skripto s shranjenimi indikatorji, ki jih potrebuje.

- **Oznake imajo stalno obliko:** `KRKG` je cena, `RSI_14_KRKG` črta, `KRKG_volume` promet, `mirno(13)_KRKG` lasten indikator. Po njih stran najde črte.
- **Okna:** 0 je cena, 1 RSI, 2 BBWP, 3 MACD, 4 stohastik, 5 ATR, 6 volume, 7 turnover. Od 8 naprej so vaši izračuni.
- **Napaka** ima `message`, `start`, `end` in `line`. Mesta štejejo enote UTF-16, tako kot JavaScript.

### Preizkusi strategij
`backtest.rs` gre skozi vse dni, ko se je trgovalo vsaj z enim podjetjem. Vsak dan ima enak vrstni red: pride denar, preberejo se signali in izbira obdobja, prodaje, nakupi, vrednost zvečer.

- **Prihodnost ne more zraven.** Vsako podjetje ima mesto svoje zadnje *končane* sveče in odločitve berejo samo to. Test preveri, da sprememba cen po nekem dnevu pred njim ne spremeni ničesar.
- **Izračunano enkrat.** `rank`, `buy`, `sell` in `conditions` so seznami za vse sveče, narejeni pred prvim dnem. Le `sell` z `gain` in podobnimi se izračuna znova, po vsakem nakupu tega podjetja.
- **Veliki skoki** podjetja, ki ga preizkus ima, pod 0,4- ali nad 2,5-krat v enem dnevu, se vrnejo kot `jumps`. Običajno so to napake v cenah.
- **Primerjava** dobi enak denar na iste dni, brez stroškov.

Preostalo izračuna stran (`BacktestResult.tsx`) iz dnevnih vrednosti *V* in vplačil *F*. Donos ni odvisen od vplačil:

```math
R = \prod_{t} \frac{V_t}{V_{t-1} + F_t} - 1
```

### V brskalniku
Pogon teče v delavcu (Web Worker), zato počasna skripta ne zamrzne strani. Delavec odgovore API-ja hrani 5 minut, da nov indikator ne naloži cen še enkrat. Nove cene ga izpraznijo. Pogon dobi shranjeno besedilo samo in ne kopije, ker bi kopije pri veliko skriptah napolnile pomnilnik zavihka.

Če se pogon sesuje, njegovemu pomnilniku ni več mogoče zaupati. Delavca zato zamenja nov, ki izvede skripte, ki so čakale.

### Različice jezika
Do različice 2 se je vse računalo od leve proti desni. `upgrade.ts` shranjene skripte spremeni enkrat: razčlenjevalnik jih prebere po starih pravilih in doda oklepaje, ki jih potrebujejo danes. `script_version` se shrani zadnja, zato se prekinjena sprememba začne znova in ne naredi škode.

## Portfelj

Vse je v `frontend/src/lib/portfolio.ts`, ki ni odvisen ne od Reacta ne od baze. `track` gre po dnevih od prvega vnosa naprej in si zapomni vrednost, denar, ki je prišel, ter število delnic in strošek vsakega podjetja.

V enem dnevu so najprej na vrsti delitve, pologi in obresti, nato nakupi, dividende, prodaje, stroški in dvigi. Na dan brez cene velja zadnja.

### Strošek in dobiček
Metoda povprečne cene. Nakup poveča strošek *C*, prodaja *m* od *N* delnic pa odvzame enak delež:

```math
C' = C \cdot \left(1 - \frac{m}{N}\right), \qquad \text{dobiček} = m \cdot p - \text{stroški} - C \cdot \frac{m}{N}
```

### Donos v odstotkih
Časovno tehtan, da pologi ne štejejo. Dobiček dneva brez novega denarja *F* je:

```math
g_t = V_t - V_{t-1} - F_t
```

Razdeli se na dobiček tega, kar ste imeli zjutraj, in dobiček tega, kar ste kupili ta dan, *b*. Sicer bi velik nakup popačil dan:

```math
R = \prod_t \left(1 + \frac{g_t - b_t}{V_{t-1}}\right)\left(1 + \frac{b_t}{V_{t-1} + (g_t - b_t) + \max(0, F_t)}\right) - 1
```

Če zjutraj ni bilo skoraj ničesar, manj kot 1 % novega denarja, se dobiček deli kar z vsem, kar je prišlo. Brezplačno prejete delnice veljajo za denar od zunaj. Povečajo vrednost, odstotka pa ne.

### Letni donos vašega denarja
Denarno tehtan. To je stopnja *r*, pri kateri bi vsi pologi zrasli na današnjo vrednost, *y* pa so leta do danes. Poišče se s stokratnim razpolavljanjem intervala od −99,99 % do 1000 %:

```math
\sum_i F_i\,(1+r)^{y_i} = V_{\text{danes}}
```

### Nihanje
Standardni odklon dnevnih logaritemskih donosov za 252 trgovalnih dni. Potrebuje vsaj 20 dni:

```math
\sigma_{\text{leto}} = \sqrt{252} \cdot \text{sd}\left(\ln\frac{1+R_t}{1+R_{t-1}}\right)
```

### Lastniki
`scripts/owners.json` vsebuje lastnike vsakega podjetja, ročno prepisane iz letnega poročila, ker jih vsako poročilo zapiše drugače. Vsak vnos ima datum, vir in vrsto, na primer `state` ali `account`. `services/owners.ts` prebere datoteko in doda objave o glasovalnih pravicah po tem datumu. `lib/owners.ts` izračuna ostanek do 100 %, vsote po vrstah in kdo odloča:

```math
\text{glasovi}_i = \frac{\text{delež}_i}{100\,\% - \text{lastne delnice}}
```

Klepet podjetja in poizvedba `company` dobita isti seznam.

### Poslovanje portfelja
`portfolioBusiness.ts` deluje samo v poudarku na poslovanju, s številkami, ki jih je `useCompanyNews` že naložil. Delež uporabnika v znesku, na primer v dolgu ali prihodkih, je število njegovih delnic, deljeno z vsemi delnicami brez lastnih. Vsako razmerje sešteje obe strani samo za podjetja, pri katerih sta obe znani.

`expected` sestavi seznam dividend. Napovedana dividenda, pri kateri je prvi dan brez nje že mimo, velja za delnice, ki jih je imel uporabnik dan prej, tudi če jih je pozneje prodal. Dividenda iz zadnjih 365 dni se ponovi leto pozneje, razen če je napovedana od nje oddaljena največ 120 dni. Klepet portfelja dobi iste številke iz `facts.ts`, brez zneskov, kadar so skriti.

## Varnost

Aplikacija je narejena za eno osebo v domačem omrežju in **nima prijave**. Kdor doseže vrata 3000, lahko vse prebere in spremeni.

- Zaledje posluša samo na `127.0.0.1`. Druge naprave ga dosežejo le prek spletne strani.
- Glav CORS ne pošilja, zato druge spletne strani v vašem brskalniku podatkov ne morejo brati.
- Vse vrednosti v SQL so parametri.
- Logotipi pridejo z drugih strani, zato se pošljejo s `Content-Security-Policy`, ki v njih ne dovoli izvajanja.
- Skripta lahko samo računa. Datotek ne more brati in ničesar ne more poslati.
- UI samo piše besedilo. Ničesar ne more izvesti in vidi le vaša sporočila, skripto v urejevalniku in podatke, ki jih poišče, tudi iz portfelja. Če model Ollame teče v njenem oblaku, klepet to pove.
- Osebni podatki ne gredo nikamor. Zahteve borzama in Yahooju vsebujejo samo simbol in datume, logotipi pa se prenesejo kot vsaka spletna stran.

## Spreminjanje aplikacije

Spletna stran spremembe pokaže sama. Zaledje je treba zagnati znova. Če je po spremembi v `globals.css` stran še vedno stara, izbrišite `frontend/.next`.

### Preverjanje

```text
cd frontend && npx tsc --noEmit
cd backend && npx tsc --noEmit
cd parser/parser_core && cargo test
cd parser/evaluator_core && cargo test
```

Samodejne teste ima samo pogon. Spletna stran in zaledje imata le preverjanje tipov.

### Gradnja pogona
Po spremembi v mapi `parser` ga zgradite in rezultat dodajte v git:

```text
cd parser/evaluator_core
wasm-pack build --target web --out-dir ../../frontend/public/wasm
git checkout ../../frontend/public/wasm/package.json
```

### Pogoste spremembe

| Kaj | Kje |
| --- | --- |
| Novo podjetje | ISIN v `scripts/config.js`, nato `node sync.js` v mapi `scripts`. Uvozi ga naslednji zagon |
| Delitev delnic | `SPLITS` v `priceStore.ts`. Že shranjene cene popravi naslednji zagon |
| Nov ISIN po delitvi | `NEW_ISINS` v `priceStore.ts` in novo število delnic v `scripts/metadata_stocks` |
| Pretekla dividenda ali rezultat | `scripts/reported.json`. Prevzame ga naslednji zagon |
| Pretekli letni izkaz | `scripts/fundamentals.json`, enako |
| Ime, pod katerim podjetje skriva glavno število | `FIRST`, `REVENUE` ali `DEBT` v `helpers/fundamentals.ts` |
| Indikator | `indicators.rs`, `FUNCTIONS` v `words.rs`, `indicator()` v `calc.rs`. Za meni še `INDICATORS` v `script.ts` |
| Beseda, kot je `volume` | `FIELDS` v `words.rs`, `field()` v `calc.rs` |
| Kaj urejevalnik predlaga za besedo | `words.ts`, slovensko besedilo v `sl.ts` |
| Sporočilo pogona | Prevod v `SL_ERRORS` v `sl.ts` |
| Besedilo na strani | `sl.ts`, angleško in slovensko |
| Tema | `THEMES` v `theme.ts` |
| Tabela ali stolpec | `sql/schema.sql`, z `IF NOT EXISTS` |
| Kaj UI ve o jeziku | `rules` v `lib/ai.ts`. Nove funkcije in besede pridejo same iz `words.ts` |
| Kaj lahko UI poišče | `look` v `lib/facts.ts` in vrstica v `rules` |
| Skripta v knjižnici | `library.ts`, slovenska besedila v `sl.ts` |
| Te strani | `docs` in `parser/docs.md`. Iz naslovov nastane meni |

## Znane omejitve

- **UI lahko narobe razume** vprašanje ali število. Manjši ko je model, pogosteje se to zgodi.
- **Manjkajo podjetja, ki so zapustila borzo.** Filtri v preteklosti vidijo samo tista, ki kotirajo danes, zato so rezultati videti boljši, kot so bili v resnici.
- **Preizkusi strategij trgujejo po začetni ceni,** kot da je naročilo nikoli ne premakne. Opozorijo le, kadar je za tisti dan veliko.
- **Dividend v cenah ni,** zato graf na ex-date pade, preizkusi strategij pa jih ne štejejo v dobiček.
- **Vsa podjetja nimajo dividend in rezultatov.** Nekatera ne objavijo berljivega poročila, na ljubljanski strani pa se lahko dividenda izgubi, če prideta dve med dvema preverjanjema.
- **Popravljenih poročil aplikacija ne opazi.** Ostane prvo objavljeno število.
- **Letni izkazi se začnejo med letoma 2019 in 2021.** Starejša poročila nimajo oznak. Od 34 podjetij v Zagrebu jih 14 ne objavi nobenega, ki bi ga aplikacija znala prebrati.
- **Število delnic je današnje,** zato je `market_cap` v preteklosti ocena.
- **Cene so samo dnevne.** Kaj se je dogajalo med dnevom, ni znano.
- **Samo ena oseba hkrati.** Dve odprti strani si prepisujeta nastavitve, obvelja zadnja.
- **Viri ničesar ne jamčijo.** Spremenijo se lahko brez opozorila. Kar je shranjeno, ostane.
