# Jezik za skripte

Skripte odgovorijo na vprašanja, kot je »katera slovenska podjetja so v rasti, a trenutno niso draga?«, v eni ali dveh vrsticah. Napišete, kaj želite videti, aplikacija pa pregleda vsa podjetja namesto vas.

<!-- figure: pipeline -->

## Vaša prva skripta

Pod grafom odprite **Skripta** ali pritisnite **Zaženi tukaj** pod katerimkoli primerom na tej strani. Začnemo z malim in dodajamo po eno stvar.

**1. Filtrirajte.** Katera podjetja imajo RSI nad 50? RSI gre od 0 do 100 in pove, kako močno cena v zadnjem času raste.

```dsl
FILTER(items=[stocks], conditions=[RSI(14) > 50])
```

**2. Razvrstite.** Dodajte `&` in naslednji ukaz. Ta dela s tem, kar je našel prvi: najmočnejši na vrhu in samo pet.

```dsl
FILTER(items=[stocks], conditions=[RSI(14) > 50])
  & SORT(property=RSI(14), dir=desc, limit=5)
```

**3. Narišite.** Teh pet narišite na en graf. Z `rebase=100` se vsaka črta začne pri 100, zato takoj vidite, kdo je pridobil največ.

```dsl
FILTER(items=[stocks], conditions=[RSI(14) > 50])
  & SORT(property=RSI(14), dir=desc, limit=5)
  & CHART(from=2025-01-01, rebase=100)
```

To je vse. Ostanek te strani je samo več stvari, ki jih lahko postavite na ista mesta.

## Kako napisati skripto

```text
UKAZ(ime=vrednost, ime=vrednost) & UKAZ(ime=vrednost)
```

- **Ukazi** so `FILTER`, `SORT`, `GROUP` in `CHART`, vedno z velikimi črkami in v angleščini. Povezuje jih `&`, vsak pa dela s tem, kar je pustil prejšnji.
- **Prvi ukaz potrebuje `items=[...]`**, da ima s čim delati. Drugi ga ne.
- **`CHART` je zadnji**, če ga uporabite. Brez njega dobite tabelo pod **Rezultati**.
- **Oglati oklepaji** obdajajo `items` in `conditions`, okrogli pa nastavitve ukaza ali indikatorja.
- **Imena skupin** so v narekovajih: `"Rast"`. Simboli, kot je `KRKG`, niso.
- **Števila** imajo decimalno piko in nobenih ločil tisočic: `0.5`, `1000000000`.
- **Presledki in nove vrstice** ne pomenijo nič. Uporabite jih za preglednost.

Urejevalnik med pisanjem pomaga:

- **Seznam tega, kar sem sodi,** se odpre sam: ukazi, nastavitve, simboli, indikatorji in vaša imena, vsako s kratko razlago. Izbirate z `↑` in `↓`, `Enter` ali `Tab` izbrano zapiše, `Esc` seznam zapre. Z `Ctrl` + `preslednica` ga odprete, kadar želite. Na telefonu se ga dotaknete.
- **Vrstica pod skripto** razloži besedo ob kazalcu.
- **Miško ustavite na simbolu,** na primer `KRKG`, in pokaže se kartica z imenom, ceno, spremembami in glavnimi števili. Klik nanjo odpre podjetje v novem zavihku. Brez miške postavite kazalec v simbol: povezava je v spodnji vrstici.
- **Napake so podčrtane** z rdečo kmalu po tem, ko nehate tipkati, še preden karkoli zaženete. Spodnja vrstica pove, kaj je narobe.

Če raje s svojimi besedami opišete, kaj želite, skripto napiše [UI](guide.sl.md#klepet-z-ui).

Skripto zaženete s `Shift` + `Enter`. V **Knjižnici skript** ob skripti jih je že pripravljenih približno 80, z iskanjem in razlago. **Shrani** tja doda tudi vašo skripto, pod **Moje skripte**. Lahko vam tudi [sporoči, ko se njen seznam spremeni](guide.sl.md#novice-iz-vaših-skript), polni [seznam podjetij](guide.sl.md#seznami-in-shranjeni-grafi) ali je [poročilo](guide.sl.md#kako-brati-stran) na strani portfelja.

> [!TIP]
> Tudi graf piše skripte. V menijih izberite podjetje, sveče in indikatorje, nato odprite **Skripta** in videli boste isti graf kot skripto. Spremenite jo in zaženite, meniji ji bodo sledili.

## Recepti

Kopirajte enega in spremenite številke.

### Iskanje podjetij

**Rast.** Kratko povprečje je nad dolgim, cena pa nad obema.

```dsl
FILTER(items=[stocks], conditions=[MA(36) > MA(58) AND price > MA(36)])
  & SORT(property=market_cap, dir=desc)
```

**Padec sredi rasti.** Dolgoročno raste, zadnji tedni pa so bili šibki.

```dsl
FILTER(items=[stocks], conditions=[MA(50) > MA(200) AND RSI(14) < 45])
  & SORT(property=RSI(14), dir=asc)
```

**Močno razprodana.** RSI je pod 30, najnižji so prvi.

```dsl
FILTER(items=[stocks], conditions=[RSI(14) < 30])
  & SORT(property=RSI(14), dir=asc)
```

**Mir pred premikom.** Volatilnost je v najnižji petini zadnjega leta. Veliki premiki se pogosto začnejo iz takega miru, v katerokoli smer.

```dsl
FILTER(items=[stocks], conditions=[BBWP(13, 252) < 20])
  & SORT(property=BBWP(13, 252), dir=asc)
```

**Velika in slovenska.** Tržna vrednost nad pol milijarde evrov.

```dsl
FILTER(items=[stocks], conditions=[country = si AND market_cap > 500000000])
  & SORT(property=market_cap, dir=desc)
```

**Poceni in z dobro dividendo.** Cena je manj kot dvanajstkratnik dobička, dividenda pa več kot 3 % cene. Glejte [Dividende in rezultati](#dividende-in-rezultati).

```dsl
FILTER(items=[stocks], conditions=[pe < 12 AND dividend_yield > 3])
  & SORT(property=dividend_yield, dir=desc)
```

**Današnji največji premiki.** Več kot 1 % v katerokoli smer.

```dsl
FILTER(items=[stocks], conditions=[change > 1 OR change < -1])
  & SORT(property=change, dir=desc)
```

### Razvrščanje podjetij

**Najdlje nad 200-dnevnim povprečjem.** 1,10 pomeni 10 % nad povprečjem.

```dsl
SORT(items=[stocks], property=close / MA(200), dir=desc, limit=10)
```

**Najšibkejša med največjimi.** Najprej 15 največjih podjetij, nato samo šibka med njimi. Vrstni red ukazov je pomemben.

```dsl
SORT(items=[stocks], property=market_cap, dir=desc, limit=15)
  & FILTER(conditions=[RSI(14) < 45])
```

**Razdelitev v skupine.** Vsa podjetja v rasti ali padanju, v dveh tabelah.

```dsl
FILTER(items=[stocks], conditions=[price > 0])
  & GROUP(conditions=[MA(36) > MA(58)], name="Rast")
  & GROUP(conditions=[MA(36) <= MA(58)], name="Padanje")
```

### Vaša podjetja

`portfolio` pomeni to, kar imate zdaj, s strani **Portfelj**.

**Kaj izgublja trend?**

```dsl
FILTER(items=[portfolio], conditions=[MA(36) < MA(58)])
  & SORT(property=change, dir=asc)
```

**Kako jim gre skupaj z indeksom?** `prev` pomeni »kar imamo do zdaj«.

```dsl
FILTER(items=[portfolio], conditions=[price > 0])
  & CHART(items=[prev, SBITOP], from=2025-01-01, rebase=100)
```

### Grafi

**Ali prehiteva trg?** Črta raste, ko gre Krki bolje kot indeksu, tudi ko oba padata. Na takem razmerju delujejo tudi indikatorji.

```dsl
CHART(items=[KRKG / SBITOP, MA(50)], timeframe=1w)
```

**Vaš lastni indeks.** Povprečje treh podjetij.

```dsl
CHART(items=[(KRKG + PETG + NLBR) / 3], from=2024-01-01)
```

**Delnice ali zlato?**

```dsl
CHART(items=[GOLD, SILVER, SBITOP], from=2024-01-01, rebase=100)
```

### Pogled v preteklost

**Kaj bi to iskanje našlo takrat?** `to` ustavi uro: vsi indikatorji se izračunajo, kot da bi bil tisti dan. Tudi `close` je cena tistega dne.

```dsl
FILTER(items=[stocks], conditions=[close > MA(200) AND RSI(14) > 60], to=2025-06-30)
  & SORT(property=RSI(14), dir=desc)
```

**Dolgoročno.** S tedenskimi svečami `RSI(14)` zajame 14 tednov, ne 14 dni.

```dsl
FILTER(items=[stocks], conditions=[RSI(14) > 60], timeframe=1w)
  & SORT(property=RSI(14), dir=desc)
```

## Ukazi

### FILTER
Obdrži tisto, kar ustreza pogojem.

| Nastavitev | Kaj je |
| --- | --- |
| `items` | Kje iskati. Potrebno, ko je to prvi ukaz |
| `conditions` | Kaj mora držati, glejte [Pogoji](#pogoji). Vedno potrebno |

Vse, kar pogoji primerjajo, dobi svoj stolpec v rezultatih. Zaporedoma lahko uporabite več filtrov, kar je enako, kot če njihove pogoje povežete z `AND`.

### SORT
Razvrsti in po želji obdrži samo prvih nekaj.

| Nastavitev | Kaj je |
| --- | --- |
| `property` | Po čem razvrščate. Vedno potrebno |
| `dir` | `asc` začne z najnižjim in je privzeto. `desc` začne z najvišjim |
| `limit` | Koliko jih obdrži |

Razvrščate lahko po:
- podatku: `market_cap`, `price`, `change`, `volume`, `gain` in vsem drugem, kar je pod [Pogoji](#pogoji)
- indikatorju: `RSI(14)`
- izračunu: `MA(36) / MA(58)`

### GROUP
Poimenuje tisto, kar ustreza pogojem. Ničesar ne odstrani.

| Nastavitev | Kaj je |
| --- | --- |
| `conditions` | Kdo spada v skupino. Vedno potrebno |
| `name` | Ime v narekovajih. Vedno potrebno |

Rezultati so prikazani po skupinah. Če želite narisati samo eno, njeno ime vpišite v graf:

```dsl
FILTER(items=[stocks], conditions=[country = si])
  & GROUP(conditions=[MA(36) > MA(58)], name="Rast")
  & CHART(items=["Rast"], from=2024-01-01, rebase=100)
```

Skupine naj se ne prekrivajo. Podjetje, ki ustreza dvema, je navedeno samo pri zadnji.

### CHART
Nariše graf. Vse nastavitve lahko izpustite.

| Nastavitev | Kaj je | Brez nje |
| --- | --- | --- |
| `items` | Kaj narisati, z indikatorji | Dosedanji rezultati |
| `from` | Prvi dan, na primer `2024-01-01`, ali kako daleč nazaj, na primer `3y` ali `6m` | 2015-01-01 |
| `to` | Zadnji dan ali `today` | Danes |
| `timeframe` | Dolžina ene sveče | `1d` |
| `rebase` | Vsaka črta se začne pri tem številu | Prave cene |

- **Ena stvar** je narisana s svečami. **Več** jih postane črte s spremembo v odstotkih od prvega prikazanega dne.
- **Indikatorji pripadajo temu, kar je pred njimi.** V `[KRKG, RSI(14), PETG]` dobi RSI samo Krka.
- **Indikator nečesa drugega** ima simbol na koncu: `RSI(14, SBITOP)`. Nariše se tudi ta simbol.
- **Narišete lahko tudi izračune:** `HIGHEST(high, 252)` leži na ceni, `close / MA(200)` dobi svoje okno.

```dsl
CHART(items=[KRKG, MA(50), MA(200), RSI(14)], from=2023-01-01, timeframe=1w)
```

> [!WARNING]
> `from`, `to` in `timeframe` veljajo za **celo skripto**, tudi za filter pred grafom.

### BACKTEST
Preizkusi strategijo na preteklosti. Ima [svoje poglavje](#preizkus-strategije).

## Kaj izbrati

Kaj lahko stoji v `items=[...]`, ločeno z vejicami:

| Napišete | Dobite |
| --- | --- |
| `stocks` | Vsa podjetja |
| `indexes` | Vse indekse |
| `all` | Podjetja in indekse |
| `portfolio` | Podjetja, zlato in srebro, ki jih imate zdaj |
| `KRKG`, `SBITOP` | Eno podjetje ali indeks. Simbol najdete z iskanjem |
| `GOLD`, `SILVER` | Zlato in srebro v evrih. Nista del `stocks` ali `all` |
| `KRKG / SBITOP` | Izračun, glejte [Računanje](#računanje) |
| `prev` | Dosedanje rezultate, da jim kaj dodate. Samo v `CHART` |
| `"Rast"` | Skupino. Samo v `CHART` |

## Pogoji

Pogoj primerja dve stvari. Vsaka je lahko število, indikator, [izračun](#računanje) ali eden od teh podatkov:

| Beseda | Pomen |
| --- | --- |
| `close`, `price` | Zadnja cena v evrih ali vrednost indeksa |
| `open`, `high`, `low` | Prva, najvišja in najnižja cena sveče |
| `volume`, `turnover` | Koliko delnic je zamenjalo lastnika in za koliko evrov |
| `change` | Sprememba zadnjega dne v %. `-2` je padec za 2 % |
| `market_cap` | Vrednost celotnega podjetja v evrih |
| `quantity` | Število njegovih delnic |
| `pe` | Cena, deljena z dobičkom na delnico |
| `eps` | Dobiček na delnico zadnjega objavljenega leta, v evrih |
| `dividend_yield` | Dividende enega leta, v % cene |
| `revenue`, `roe`, `debt`, `pb` … | Iz letnih poročil, glejte [Letna poročila](#letna-poročila) |
| `country` | `country = si` za Slovenijo, `country = hr` za Hrvaško |
| `symbol`, `name`, `sector` | Besedila, ki jih primerjate z besedilom v narekovajih: `symbol = "KRKG"` |
| `isin`, `mic`, `sector_id` | Oznake delnice, borze in dejavnosti, prav tako v narekovajih: `mic = "XLJU"` |

In iz vašega portfelja:

| Beseda | Pomen |
| --- | --- |
| `owned` | Koliko delnic imate, 0 pomeni nobene |
| `average_price` | Koliko ste v povprečju plačali za eno |
| `gain` | Vaš dobiček v %, glede na povprečno ceno |
| `share` | Koliko % portfelja je to |
| `days_held` | Koliko dni jo imate |

Primerjate z `>`, `<`, `>=`, `<=`, `=` in `!=` (ni enako).

Pogoje povežete z `AND` (držati morata oba) in `OR` (dovolj je eden). `NOT` pogoj obrne. Vejica med pogojema pomeni isto kot `AND`.

> [!WARNING]
> `AND` ima prednost pred `OR`, tako kot `*` pred `+`. Če mislite drugače, uporabite oklepaje:
> `(RSI(14) < 30 OR RSI(14) > 70) AND country = si`

```dsl
FILTER(items=[stocks], conditions=[(RSI(14) < 30 OR RSI(14) > 70) AND country = si])
```

**Kaj od mojega je izgubilo več kot 10 % in še pada?**

```dsl
FILTER(items=[portfolio], conditions=[gain < -10 AND MA(36) < MA(58)])
  & SORT(property=gain, dir=asc)
```

## Računanje

Računate s `+`, `-`, `*`, `/` in oklepaji, in to povsod: v pogojih, v `SORT`, v `items` in v imenih. Kot v šoli imata `*` in `/` prednost pred `+` in `-`.

| Napišete | Kaj pove |
| --- | --- |
| `KRKG / SBITOP` | Kako gre podjetju v primerjavi s trgom |
| `GOLD / SILVER` | Kolikokrat dražje od srebra je zlato |
| `(KRKG + PETG) / 2` | Povprečje dveh cen |
| `MA(36) / MA(58)` | Moč trenda. Nad 1 raste |
| `(close / MA(200) - 1) * 100` | Za koliko % je cena nad dolgim povprečjem |
| `MA(20) - 2 * ATR(14)` | Črta, ki leži dva običajna dnevna premika pod povprečjem |

S simboli dobite **nekaj novega**, kar lahko narišete ali preverite s pogoji: `KRKG / SBITOP`. Brez simbolov se račun izvede **za vsako podjetje posebej**, graf pa ga nariše kot črto ob tem, kar je pred njim.

### Prejšnje vrednosti
Število v oglatem oklepaju pogleda nazaj: `close[1]` je zaključek pred eno svečo, `MA(50)[20]` pa povprečje, kakršno je bilo pred 20 svečami.

**Tri dni zapored navzgor:**

```dsl
FILTER(items=[stocks], conditions=[close > close[1] AND close[1] > close[2] AND close[2] > close[3]])
```

### Zadnje sveče skupaj

| Funkcija | Kaj da |
| --- | --- |
| `AVG(volume, 20)` | Povprečje zadnjih 20 |
| `SUM(volume, 20)` | Vsoto zadnjih 20 |
| `HIGHEST(high, 252)` | Najvišjo od zadnjih 252, z današnjo vred |
| `LOWEST(low, 252)` | Najnižjo od zadnjih 252, z današnjo vred |
| `CHANGE(close, 20)` | Spremembo v 20 svečah, v % |
| `COUNT(close > open, 10)` | Pri koliko od zadnjih 10 je pogoj držal |
| `SINCE(close < MA(200))` | Pred koliko svečami je pogoj nazadnje držal, 0 je danes |
| `CROSSES_ABOVE(MA(50), MA(200))` | Drži na dan, ko se prvi dvigne nad drugega |
| `CROSSES_BELOW(close, MA(200))` | Drži na dan, ko prvi pade pod drugega |
| `MAX(open, close)`, `MIN(open, close)` | Večje ali manjše od obeh |
| `ABS(change)` | Isto število brez minusa |

Tudi drugi indikatorji lahko namesto zaključka uporabijo kaj drugega: `MA(volume, 50)`, `RSI(volume, 14)`. Samo `ATR`, `STOCHK` in `STOCHD` potrebujejo cele sveče.

**Nov vrh leta z vsaj dvakrat toliko prometa kot običajno.** `[1]` izpusti današnji dan, da je danes sploh lahko višje:

```dsl
FILTER(items=[stocks], conditions=[close > HIGHEST(high, 252)[1] AND volume > 2 * AVG(volume, 20)[1]])
```

**Zlati križ v zadnjem mesecu:**

```dsl
FILTER(items=[stocks], conditions=[SINCE(CROSSES_ABOVE(MA(50), MA(200))) <= 21 AND MA(50) > MA(200)])
```

### Dividende in rezultati

```math
\text{pe} = \frac{\text{close}}{\text{eps}}
\qquad
\text{dividend\_yield} = \frac{\text{dividende enega leta}}{\text{close}} \cdot 100
```

`pe` 10 pomeni, da je cena enaka desetim letom današnjega dobička. `dividend_yield` 4 pomeni 4 evre na leto za vsakih 100 evrov v delnicah, pred davkom.

**Vsako število šteje šele od dne, ko je bilo javno.** Skripta 1. marca 2024 vidi rezultate Krke za leto 2022, ker so tisti za 2023 izšli aprila. Prezgodaj jih zato ne pozna niti preizkus strategije. Dividenda šteje od prvega dne, ko je kupec ne dobi več (ex-date).

Podjetje primerjajte z njegovo preteklostjo:

```dsl
CHART(items=[KRKG, pe, dividend_yield], from=2020-01-01, timeframe=1w)
```

Včasih števila ni in takrat ne ustreza nobenemu pogoju:

- **`pe` po izgubi.** `eps` je takrat negativen, zato podjetja z izgubo najde `eps < 0`.
- **Pred prvim znanim številom** in pri podjetjih brez vira. Lahko jih [vpišete sami](guide.sl.md#dividende-in-rezultati-podjetij).
- **`eps` in `pe`, če so zadnji rezultati starejši od 18 mesecev.**

`dividend_yield` 0 je pravo število: podjetje v zadnjih 13 mesecih ni izplačalo ničesar.

> [!WARNING]
> Zelo nizek `pe` ali zelo visok donos je pogosto enkraten dogodek, na primer prodaja nepremičnine ali izredna dividenda. Poglejte še leta pred tem.

### Letna poročila

To so ista števila kot v oknu **Poslovanje**, za zadnje objavljeno leto:

| Beseda | Pomen |
| --- | --- |
| `pb`, `ps` | Tržna vrednost, deljena s kapitalom ali s prihodki |
| `ev_ebitda` | Tržna vrednost z neto dolgom, deljena z EBITDA |
| `fcf_yield` | Prosti denarni tok, v % tržne vrednosti |
| `payout` | Dividende enega leta, v % dobička |
| `revenue`, `ebitda`, `net_profit`, `free_cash_flow` | Prihodki, EBITDA, čisti dobiček in prosti denarni tok leta, v evrih |
| `revenue_growth`, `profit_growth` | Sprememba glede na leto prej, v % |
| `operating_margin`, `net_margin` | Dobiček iz poslovanja ali čisti dobiček, v % prihodkov |
| `roe`, `roa` | Čisti dobiček, v % kapitala ali vseh sredstev |
| `assets`, `equity`, `cash`, `debt`, `net_debt` | Sredstva, kapital, denar, dolg in neto dolg, v evrih |
| `net_debt_ebitda` | V koliko letih bi poslovanje odplačalo neto dolg |
| `equity_ratio` | Kapital, v % vseh sredstev |
| `current_ratio` | Kar se v enem letu spremeni v denar, deljeno s tem, kar je treba v njem plačati |

```math
\text{pb} = \frac{\text{close} \cdot \text{delnice}}{\text{equity}}
\qquad
\text{ev\_ebitda} = \frac{\text{close} \cdot \text{delnice} + \text{net\_debt} + \text{kapital drugih}}{\text{ebitda}}
\qquad
\text{roe} = \frac{\text{net\_profit}}{\text{equity}} \cdot 100
\qquad
\text{payout} = \frac{\text{dividende enega leta}}{\text{eps}} \cdot 100
```

```dsl
# donosna, ne draga in z malo dolga
FILTER(items=[stocks], conditions=[roe > 12 AND pe < 15 AND net_debt_ebitda < 2])
  & SORT(property=roe, dir=desc)
```

```dsl
# cena ob prodaji in dobičku
CHART(items=[KRKG, revenue, net_profit], from=2022-01-01, timeframe=1w)
```

- **Leto velja od dneva, ko je izšlo poročilo,** do naslednjega poročila, vendar največ 18 mesecev. Zato se črte na grafu premikajo v stopnicah, spomladi. Pri `pb` in drugih s ceno se cena še vedno spreminja vsak dan.
- **Prva poročila so iz leta 2022,** pri nekaj podjetjih iz leta 2019. Preizkus strategije, ki se začne prej, do takrat ne kupi ničesar.
- **Denar je v celih evrih:** `revenue > 100000000` je več kot 100 milijonov.
- **Banke in zavarovalnice** nimajo `debt`, `net_debt`, `ebitda`, `ps` in `free_cash_flow`, banke pa tudi `net_margin` ne. Primerjajte jih po `pe`, `pb`, `roe` in `equity_ratio`.
- **Če števila ni, pogoj ni izpolnjen.** Zato `net_debt_ebitda < 2` izpusti banke in podjetja brez poročila. Rast je prazna, če je bila v enem od obeh let izguba.
- **Štejejo tudi vaši popravki.** Leto, ki ste ga vpisali brez poročila, velja od dneva objave rezultatov ali od 30. aprila naslednjega leta.
- **Vaša imena imajo prednost.** Če je v skripti `debt = ...` ali ste shranili indikator s takim imenom, `debt` pomeni to.

## Imena

Nad ukazi dajte izračunu ime in ga spodaj uporabite. Skripta je krajša, vsaka številka je na enem mestu, rezultati pa dobijo stolpec z vašim imenom.

```dsl
# močna podjetja, ki počivajo
trend = MA(50) / MA(200)
padec = (close / HIGHEST(high, 20) - 1) * 100

FILTER(items=[stocks], conditions=[trend > 1 AND padec < -3])   # vsaj 3 % pod vrhom
  & SORT(property=trend, dir=desc)
```

- Ime lahko pomeni število (`n = 50`, nato `MA(n)`), izračun, cel pogoj (`mirno = BBWP(13, 252) < 20`), seznam (`moje = [KRKG, PETG]`) ali datum.
- Ime lahko uporabi imena nad seboj.
- Uporabite črke, številke in `_`. Besede, ki jih jezik že pozna, ne morejo biti imena, razen tistih iz [letnih poročil](#letna-poročila).
- Vse za znakom `#` je opomba za ljudi. Skripta je ne upošteva.

## Lastni indikatorji

Ime ima lahko v oklepaju tudi nastavitve. Potem deluje kot `RSI(14)`: isti izračun z različnimi števili.

```dsl
mirno(n) = BBWP(n, 252) < 20
moč(kratko, dolgo) = (MA(kratko) / MA(dolgo) - 1) * 100

FILTER(items=[stocks], conditions=[mirno(13) AND moč(50, 200) > 0])
  & SORT(property=moč(50, 200), dir=desc)
```

- **Običajno število** napišite za `=`, na primer `mirno(n=13) = ...`. Samo `mirno` potem pomeni `mirno(13)`.
- **Nastavitev je lahko karkoli,** ne samo število: `nad(kaj, n) = kaj > AVG(kaj, n)` uporabite kot `nad(volume, 20)`.
- **Eden lahko uporabi drugega,** ki stoji nad njim. Samega sebe ne more.
- **V izračunu** imajo nastavitve prednost. Če ima skripta svoj `n`, ta ostane, kakršen je.

### Shranjevanje
Shranjeni indikatorji delujejo v vsaki skripti, ne da bi jih znova pisali. Shranite jih lahko na dva načina:

- **Z grafa:** odprite meni indikatorjev in pritisnite **Nov indikator**. Napišite izračun in izberite **Shrani in dodaj na graf**.
- **Iz skripte:** nad skripto pritisnite **Shrani** in izberite *Shrani mirno kot indikator*.

V meniju so pod **Moji indikatorji**, z nastavitvami in barvo kot vsi drugi. S svinčnikom jih spremenite ali izbrišete. Sprememba velja takoj povsod: na grafu, v shranjenih grafih in v shranjenih skriptah.

> [!NOTE]
> Meni nariše samo tiste, ki imajo vrednost za vsako svečo in običajno število za vsako nastavitev. Pri drugih piše *samo v skriptah* in tam tudi delujejo.

Pogoj se nariše kot svoja črta: 1, kjer velja, in 0, kjer ne.

### Deljenje z drugimi
**Kopiraj** nad skripto kopira skripto skupaj z vašimi indikatorji, ki jih uporablja, zato deluje tudi pri nekom, ki jih nima. Prilepi jo v urejevalnik in zažene. Če želi indikator obdržati, uporabi **Shrani**.

Če skripta določi ime, ki ga imate shranjenega tudi vi, v njej velja njeno. Vaš indikator se ne spremeni.

## Indikatorji

Prva številka je običajno dolžina v svečah. Kratka se hitro odzove in da več lažnih signalov, dolga je mirna in pozna. Primeri spodaj so narisani z izmišljenimi cenami.

Indikator gleda v preteklost. Opiše, kaj je cena naredila, in ne ve, kaj še bo.

### Drseča povprečja
**MA, EMA, WMA.** Povprečna cena zadnjih sveč, ki skrije dnevno nihanje in pokaže trend.

<!-- figure: averages -->

- Cena nad povprečjem: trend gre navzgor. Pod njim: navzdol.
- Kratko povprečje nad dolgim trend potrdi, na primer `MA(50) > MA(200)`.
- `MA` vse dni šteje enako. `WMA` in `EMA` dajeta več teže zadnjim, zato se obrneta prej.

```math
\mathrm{MA}_n = \frac{C_1 + C_2 + \dots + C_n}{n} \qquad \mathrm{EMA}_{\text{danes}} = \alpha\, C_{\text{danes}} + (1-\alpha)\,\mathrm{EMA}_{\text{včeraj}}, \quad \alpha = \frac{2}{n+1}
```

| Funkcija | Številke | Potrebuje |
| --- | --- | --- |
| `MA(50)`, `EMA(50)`, `WMA(50)` | dolžina | 50 sveč |

```dsl
CHART(items=[KRKG, MA(50), MA(200)], from=2022-01-01)
```

### Bollingerjevi pasovi
**BBUP, BBMID, BBLOW.** Drseče povprečje s pasom nad in pod njim. V nemirnih časih sta pasova široka, v mirnih ozka.

<!-- figure: bollinger -->

- Blizu zgornjega pasu je cena visoka glede na zadnje tedne, blizu spodnjega nizka.
- Dotik pasu sam po sebi ni signal: v močnem trendu mu cena lahko sledi več tednov.
- Ko se pasova zbližata, je mirno, glejte [BBWP](#rang-volatilnosti).

```math
\text{pas} = \mathrm{MA}_n \pm d \cdot \sigma_n
```

| Funkcija | Številke | Potrebuje |
| --- | --- | --- |
| `BBUP(20, 2)`, `BBMID(20, 2)`, `BBLOW(20, 2)` | dolžina, širina v standardnih odklonih | 20 sveč |

**Pod spodnjim pasom:**

```dsl
FILTER(items=[stocks], conditions=[price < BBLOW(20, 2)])
```

### RSI
**RSI, RSIMA.** Primerja rasti zadnjih sveč s padci, na lestvici od 0 do 100.

<!-- figure: rsi -->

- Nad 70 je cena hitro zrasla (»prekupljeno«), pod 30 je hitro padla (»razprodano«).
- V močni rasti je RSI lahko več mesecev nad 50, zato je že padec na 40 ali 45 opazen.
- `RSIMA` je njegovo povprečje: bolj gladko je, in ko ga RSI prečka, se tempo spremeni.

```math
\mathrm{RSI} = 100 - \frac{100}{1 + \dfrac{\text{povprečna rast}}{\text{povprečni padec}}}
```

| Funkcija | Številke | Potrebuje |
| --- | --- | --- |
| `RSI(14)` | dolžina | 15 sveč |
| `RSIMA(14, 14)` | dolžina RSI, dolžina povprečja | 28 sveč |

```dsl
FILTER(items=[stocks], conditions=[RSI(14) > RSIMA(14, 14) AND RSI(14) < 50])
```

### MACD
**MACD, MACDSIGNAL, MACDHIST.** Razdalja med hitrim in počasnim povprečjem v evrih. Pokaže, ali trend dobiva ali izgublja moč.

<!-- figure: macd -->

- MACD nad 0: trend gre navzgor. MACD nad signalno črto: postaja močnejši.
- Histogram je razdalja med njima, zato je nad 0 v istih trenutkih.
- Podjetij z njim ne primerjajte: 1 € je veliko za poceni delnico in malo za drago.

```math
\mathrm{MACD} = \mathrm{EMA}_{12} - \mathrm{EMA}_{26} \qquad \mathrm{signal} = \mathrm{EMA}_{9}(\mathrm{MACD}) \qquad \mathrm{histogram} = \mathrm{MACD} - \mathrm{signal}
```

| Funkcija | Številke | Potrebuje |
| --- | --- | --- |
| `MACD(12, 26)` | hitro, počasno | 26 sveč |
| `MACDSIGNAL(12, 26, 9)`, `MACDHIST(12, 26, 9)` | hitro, počasno, signal | 34 sveč |

**Še pod ničlo, a se obrača navzgor:**

```dsl
FILTER(items=[stocks], conditions=[MACD(12, 26) < 0 AND MACDHIST(12, 26, 9) > 0])
```

### Stohastik
**STOCHK, STOCHD.** Kje je cena med najnižjo in najvišjo zadnjih sveč: 0 na dnu, 100 na vrhu.

<!-- figure: stochastic -->

- Nad 80 je blizu vrha zadnjega razpona, pod 20 blizu dna.
- Najbolje deluje, ko se cena giblje postrani. V trendu obstane na enem koncu.
- `STOCHD` je povprečje `STOCHK`.

```math
\%K = 100 \cdot \frac{C - L_n}{H_n - L_n}
```

| Funkcija | Številke | Potrebuje |
| --- | --- | --- |
| `STOCHK(14, 3)` | dolžina, glajenje | 16 sveč |
| `STOCHD(14, 3, 3)` | dolžina, glajenje, dolžina povprečja | 18 sveč |

```dsl
FILTER(items=[stocks], conditions=[STOCHK(14, 3) < 20 AND price > MA(200)])
```

### Rang volatilnosti
**BBWP, BBWPMA.** Kako nemirna je cena zdaj v primerjavi s svojo preteklostjo. 5 pomeni, da je bila tako mirna ali mirnejša samo na 5 % dni zadnjega leta.

<!-- figure: bbwp -->

- Pod 20: nenavaden mir, pogosto pred večjim premikom. Smeri ne pove.
- Nad 80: nevihta, ki se običajno umiri.
- Vsako podjetje se primerja samo s sabo, zato lahko mirno razvrstite ob divjem.

```math
\mathrm{BBWP} = 100 \cdot \frac{\text{dnevi z ožjimi ali enako širokimi pasovi}}{\text{vsi dnevi pogleda nazaj}}
```

| Funkcija | Številke | Potrebuje |
| --- | --- | --- |
| `BBWP(13, 252)` | dolžina pasov, pogled nazaj | 264 sveč za celoten pogled nazaj. Z manj uporabi, kar je na voljo |
| `BBWPMA(13, 252, 5)` | dolžina pasov, pogled nazaj, dolžina povprečja | 268 sveč |

```dsl
SORT(items=[stocks], property=BBWP(13, 252), dir=asc, limit=10)
```

### ATR
**ATR.** Koliko se cena običajno premakne v eni sveči, v evrih. Pomaga pri odločitvi, koliko prostora dati naložbi.

<!-- figure: atr -->

- ATR 2 pomeni, da se cena na dan premakne za približno 2 €.
- Za primerjavo podjetij ga delite s ceno, kot spodaj: 0,03 je običajen dnevni razpon 3 %.

```math
\text{razpon} = \max(H, C_{\text{včeraj}}) - \min(L, C_{\text{včeraj}}) \qquad \mathrm{ATR}_n = \text{glajeno povprečje zadnjih } n \text{ razponov}
```

| Funkcija | Številke | Potrebuje |
| --- | --- | --- |
| `ATR(14)` | dolžina | 15 sveč |

**Najbolj divja podjetja:**

```dsl
SORT(items=[stocks], property=ATR(14) / close, dir=desc, limit=10)
```

### Brez številk
Številke lahko izpustite: `RSI()` je `RSI(14)`, `BBWP()` je `BBWP(13, 252)`, druge funkcije pa uporabijo številke iz zgornjih tabel. Izjema so povprečja: `MA()`, `EMA()` in `WMA()` uporabijo 14. Z napisanimi številkami je jasneje.

## Čas

### Dolžina sveče
`timeframe` je številka s črko: `d` dan, `w` teden, `m` mesec, `y` leto. Delujejo torej `1d`, `1w`, `2w`, `1m`, `3m` in `1y`. Na dan je ena cena, zato krajših sveč ni.

Dolžina spremeni pomen indikatorjev. `MA(50)` je z `1d` 50 dni, z `1w` pa skoraj leto.

### Datum v preteklosti
S `to` vidite, kaj bi skripta našla tisti dan. `to`, `from` in `timeframe` spadajo v `CHART`, če ničesar ne rišete, pa v prvi ukaz.

Na tisti dan gre nazaj vse, kar ima ceno. Nazaj ne gredo število delnic v `market_cap`, vaš portfelj ter stolpca **Cena** in **Sprememba** v rezultatih, ki vedno kažeta zadnje podatke.

### Premalo cen
Indikator sam pogleda tudi pred `from`, zato ima `MA(200)` vrednost že prvi dan še tako kratkega grafa.

Podjetje, ki je na borzi šele mesec dni, `MA(200)` še nima. Takšna **manjkajoča vrednost nikoli ne ustreza pogoju**, ne `< 100`, ne `> 100` in ne `!= 100`. V rezultatih je prikazana kot –, `SORT` pa jo v obe smeri postavi na konec.

## Preizkus strategije

`BACKTEST` gre skozi preteklost dan za dnem, kupuje in prodaja po vaših pravilih ter pokaže, kaj bi se zgodilo z vašim denarjem. Vedno je edini ukaz v skripti, pred njim so lahko le imena.

Strategije so treh vrst.

### Najboljši na trgu
```dsl
BACKTEST(items=[stocks], rank=close / MA(200), hold=5, every=1m,
  from=2018-01-01, against=SBITOP)
```

Vsak mesec ima pet podjetij, ki so najbolj nad svojim 200-dnevnim povprečjem. Tista, ki izpadejo iz prve peterice, proda in s tem denarjem kupi nova.

### Signali
```dsl
BACKTEST(items=[stocks],
  buy=[CROSSES_ABOVE(MA(50), MA(200))],
  sell=[CROSSES_BELOW(MA(50), MA(200)) OR gain < -15],
  hold=5, from=2018-01-01, against=SBITOP)
```

Podjetje kupi, ko veljajo vsi pogoji v `buy`, in proda, ko veljajo vsi v `sell`. Zato sta konec trenda in 15-odstotna izguba tu povezana z `OR`. Pogoji se preverijo po vsaki sveči. Nakup, ki pride, ko so vsa mesta zasedena, se izpusti.

### Vsak mesec nekaj
```dsl
BACKTEST(items=[stocks], rank=RSI(14), dir=asc,
  add=300, every=1m, from=2021-01-01, against=SBITOP)
```

Vsak mesec gre 300 € v eno podjetje z najnižjim RSI. Nič se ne proda. Brez `rank` dobi denar podjetje, ki ga imate najmanj.

### Nastavitve

| Nastavitev | Kaj je | Brez nje |
| --- | --- | --- |
| `items` | Kaj se sme kupiti: podjetja, zlato in srebro | Mora biti |
| `conditions` | Kupiti se smejo samo podjetja, ki jih izpolnjujejo | Smejo se vsa |
| `rank` | Število, ki pove, katero podjetje je prvo | |
| `dir` | `desc`: najprej najvišje število, `asc`: najnižje | `desc` |
| `buy`, `sell` | Pogoji za nakup in prodajo. `sell` deluje pri vsaki strategiji | |
| `hold` | Koliko podjetij imeti hkrati | 5 |
| `every` | Kako pogosto znova izbrati in dodati denar: `1w`, `1m`, `3m`, `1y` | `1m` |
| `cash` | Evri na začetku | 10000, z `add` pa 0 |
| `add` | Evri, dodani vsakič | 0 |
| `against` | Indeks ali podjetje za primerjavo | Vsa podjetja preizkusa v enakih delih |
| `from`, `to` | Prvi in zadnji dan | Od prvega dne z rezultatom do danes |
| `timeframe` | Dolžina sveč za izračune | `1d` |

V `sell` se `gain` (v odstotkih), `days_held`, `average_price` in `owned` nanašajo na delnice preizkusa in ne na vaš portfelj.

### Kako trguje

- **Prihodnosti nikoli ne pozna.** Zjutraj se odloči po svečah, ki so se končale pred tem dnem, in trguje po začetni ceni tega dne.
- **Samo cele delnice** in samo, kadar se s podjetjem res trguje. Sicer naročilo čaka na naslednji dan s poslom. Podjetja, ki je brez posla več kot 30 dni, ne kupi.
- **Najprej prodaje,** da je njihov denar na voljo za nakupe isti dan. Denar se enako razdeli med prosta mesta.
- **Kar je kupljeno, ostane, kakršno je.** Podjetja, ki zelo zraste, ne zmanjša na enak delež.
- **Stroški posrednika** so iz **Nastavitev**: odstotek od posla, a vsaj najnižji znesek, in strošek vsak mesec. Brez njih so rezultati predobri.

### Kako brati rezultate

- **Donos** ne upošteva, kdaj je bil denar dodan, zato ga lahko primerjate z indeksom. **Letni donos vloženega denarja** je viden pri `add` in upošteva, kdaj je prišel.
- **Največji padec** je od vrha do najnižje točke za njim. Vprašajte se, ali bi vztrajali.
- **Delež dnevnega trgovanja** pokaže, ali je bil posel sploh mogoč. Če bi potrebovali več kot desetino vseh delnic, prodanih tisti dan, bi bila prava cena slabša.
- **Malo prodaj pove malo.** Pri manj kot 30 odloča sreča.

> [!WARNING]
> Podjetja, ki so zapustila borzo, manjkajo, in mnogim je šlo slabo. Zato je vsak preizkus videti boljši, kot bi bil. Manjkajo tudi dividende. Indeksi, ki se končajo s `TR`, jih vključujejo, zato je strategija ob njih videti slabša, kot je bila.

> [!TIP]
> Malo spremenite kakšno število, na primer `MA(200)` v `MA(180)`. Če se rezultat sesuje, strategija ustreza preteklosti le po naključju.

## Ko gre kaj narobe

Sporočilo pokaže vrstico z napako, napačni del pa je podčrtan. Kliknite ga in v skripti boste na pravem mestu. Najpogostejša sporočila:

| Sporočilo | Kaj narediti |
| --- | --- |
| *Skripte ni mogoče prebrati pri: …* | Napaka je na podčrtanem mestu ali tik pred njim. Morda manjka vejica |
| *Skripta se konča prezgodaj. Ali manjka oklepaj?* | Zaprite vsak `(` in `[` |
| *Prvi ukaz potrebuje items=[...]* | Povejte, kje začeti, na primer `items=[stocks]` |
| *Delnice ali indeksa s simbolom X ni* | Pravi simbol najdete z iskanjem |
| *Neznana beseda: X* | Zatipkali ste se ali pa imena še niste določili |
| *Neznana funkcija: X* | Imena so pod [Indikatorji](#indikatorji) in [Računanje](#računanje) |
| *X potrebuje v oklepaju druge podatke: X(a, b)* | Vaš indikator ima drugačne nastavitve. Sporočilo pokaže katere |
| *V vašem indikatorju X: …* | Napaka ni v tej skripti, temveč v shranjenem indikatorju. Odprite ga s svinčnikom v meniju indikatorjev |
| *To ni pogoj* | `RSI(14)` je samo število. `RSI(14) < 30` je pogoj |
| *X tu nima učinka* | Ni napaka, samo opozorilo: skripta je stekla, a brez te nastavitve |

**Ni zadetkov?** Odstranjujte pogoje enega za drugim, dokler se kaj ne pokaže.

**Preveč črt na grafu?** Pred `CHART` dodajte `SORT(..., limit=8)`. Po osmih črtah zmanjka barv.

### Skripte izpred različice 2
V prvi različici se je vse računalo od leve proti desni. `KRKG + PETG / 2` je delil celo vsoto, `AND` in `OR` pa sta bila enakovredna. Skriptam, ki so bile shranjene v aplikaciji, je ta dodala oklepaje, zato dajejo enake rezultate. Če imate skripte shranjene drugje in v njih mešate `+` in `/` ali `OR` in `AND`, oklepaje dodajte sami.

## Česa ne zna

- **Všteti dividend v dobiček preizkusa strategije.** Lahko so pravilo za nakup, denarja iz njih pa v rezultatu ni.
- **Uporabiti drugih podatkov o podjetju,** na primer dolga ali prihodkov. Shranjeni so samo dobiček na delnico in dividende.
- **Pogledati portfelja v preteklosti.** `owned`, `gain` in drugi poznajo samo današnji dan.

## Na eni strani

```text
ime = izračun                                     # najprej imena, če jih potrebujete
ime(a, b=20) = izračun                            # lasten indikator
FILTER(items=[...], conditions=[...])
SORT(property=..., dir=asc|desc, limit=10)
GROUP(conditions=[...], name="...")
CHART(items=[...], from=2024-01-01, to=today, timeframe=1d, rebase=100)

# ali samo preizkus strategije
BACKTEST(items=[...], rank=..., hold=5, every=1m, against=SBITOP)
```

| | |
| --- | --- |
| Kaj izbrati | `stocks` `indexes` `all` `portfolio` `prev` `KRKG` `GOLD` `SILVER` `"Skupina"` `A / B` |
| Sveča | `open` `high` `low` `close` `volume` `turnover` `change` |
| Podjetje | `market_cap` `pe` `eps` `dividend_yield` `quantity` `country` `sector` `symbol` `name` |
| Poročila | `revenue` `net_profit` `ebitda` `free_cash_flow` `revenue_growth` `profit_growth` `operating_margin` `net_margin` `roe` `roa` `assets` `equity` `cash` `debt` `net_debt` `net_debt_ebitda` `equity_ratio` `current_ratio` `pb` `ps` `ev_ebitda` `fcf_yield` `payout` |
| Portfelj | `owned` `average_price` `gain` `share` `days_held` |
| Primerjava | `>` `<` `>=` `<=` `=` `!=` `AND` `OR` `NOT` `( )` |
| Računanje | `+` `-` `*` `/` `( )` `ABS` `MIN` `MAX` |
| Pogled nazaj | `close[1]` `AVG` `SUM` `HIGHEST` `LOWEST` `CHANGE` `COUNT` `SINCE` `CROSSES_ABOVE` `CROSSES_BELOW` |
| Trend | `MA` `EMA` `WMA` `MACD` `MACDSIGNAL` `MACDHIST` |
| Hitro ali počasi | `RSI` `RSIMA` `STOCHK` `STOCHD` |
| Volatilnost | `BBUP` `BBMID` `BBLOW` `BBWP` `BBWPMA` `ATR` |
| Dolžina sveče | `1d` `1w` `1m` `3m` `1y` |
