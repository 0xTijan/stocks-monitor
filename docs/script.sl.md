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
- **Vaša lastna imena** so v narekovajih: `"Rast"`. Simboli, kot je `KRKG`, niso.
- **Števila** imajo decimalno piko in nobenih ločil tisočic: `0.5`, `1000000000`.
- **Presledki in nove vrstice** ne pomenijo nič. Uporabite jih za preglednost.

Skripto zaženete s `Shift` + `Enter`. Še več za začetek je v meniju **Primeri** ob skripti.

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

**Močno razprodana.** `RSI(14) > 0` izpusti podjetja s premalo cenami, glejte [zakaj](#premalo-cen-šteje-kot-0).

```dsl
FILTER(items=[stocks], conditions=[RSI(14) < 30 AND RSI(14) > 0])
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

**Današnji največji premiki.** Več kot 1 % v katerokoli smer.

```dsl
FILTER(items=[stocks], conditions=[change > 1 OR change < -1])
  & SORT(property=change, dir=desc)
```

### Razvrščanje podjetij

**Najdlje nad 200-dnevnim povprečjem.** `MA(1)` je povprečje enega dne, torej kar zadnja zaključna cena. 1,10 pomeni 10 % nad povprečjem.

```dsl
SORT(items=[stocks], property=MA(1) / MA(200), dir=desc, limit=10)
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

**Kaj bi to iskanje našlo takrat?** `to` ustavi uro: vsi indikatorji se izračunajo, kot da bi bil tisti dan. Namesto `price` uporabite `MA(1)`, ker je `price` vedno zadnja cena.

```dsl
FILTER(items=[stocks], conditions=[MA(1) > MA(200) AND RSI(14) > 60], to=2025-06-30)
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

Vsak indikator iz pogojev dobi svoj stolpec v rezultatih. Zaporedoma lahko uporabite več filtrov, kar je enako, kot če njihove pogoje povežete z `AND`.

### SORT
Razvrsti in po želji obdrži samo prvih nekaj.

| Nastavitev | Kaj je |
| --- | --- |
| `property` | Po čem razvrščate. Vedno potrebno |
| `dir` | `asc` začne z najnižjim in je privzeto. `desc` začne z najvišjim |
| `limit` | Koliko jih obdrži |

Razvrščate lahko po:
- podatku: `market_cap`, `price`, `change`, `quantity` (število delnic), `name`, `symbol`, `country`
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
| `from` | Prvi dan, na primer `2024-01-01` | 2015-01-01 |
| `to` | Zadnji dan ali `today` | Danes |
| `timeframe` | Dolžina ene sveče | `1d` |
| `rebase` | Vsaka črta se začne pri tem številu | Prave cene |

- **Ena stvar** je narisana s svečami. **Več** jih postane črte s spremembo v odstotkih od prvega prikazanega dne.
- **Indikatorji pripadajo temu, kar je pred njimi.** V `[KRKG, RSI(14), PETG]` dobi RSI samo Krka.
- **Indikator nečesa drugega** ima simbol na koncu: `RSI(14, SBITOP)`. Nariše se tudi ta simbol.

```dsl
CHART(items=[KRKG, MA(50), MA(200), RSI(14)], from=2023-01-01, timeframe=1w)
```

> [!WARNING]
> `from`, `to` in `timeframe` veljajo za **celo skripto**, tudi za filter pred grafom. Preden narišete kratko obdobje, preberite [Čas](#čas).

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

Pogoj primerja dve stvari. Vsaka je lahko število, indikator ali eden od teh podatkov:

| Beseda | Pomen |
| --- | --- |
| `price` | Zadnja cena v evrih ali vrednost indeksa |
| `change` | Sprememba od prejšnjega zaključka v %. `-2` je padec za 2 % |
| `market_cap` | Vrednost celotnega podjetja v evrih |
| `country` | `country = si` za Slovenijo, `country = hr` za Hrvaško |

Primerjate z `>`, `<`, `>=`, `<=`, `=` in `!=` (ni enako).

Pogoje povežete z `AND` (držati morata oba) in `OR` (dovolj je eden), z velikimi črkami.

> [!WARNING]
> `AND` in `OR` se bereta od leve proti desni in noben nima prednosti. Ko ju mešate, vedno uporabite oklepaje:
> `(RSI(14) < 30 OR RSI(14) > 70) AND country = si`

```dsl
FILTER(items=[stocks], conditions=[(RSI(14) < 30 OR RSI(14) > 70) AND country = si])
```

## Računanje

Seštevate s `+` in delite z `/`, v `items` in v `SORT`. Uporabite lahko tudi navadno število.

| Napišete | Kaj pove |
| --- | --- |
| `KRKG / SBITOP` | Kako gre podjetju v primerjavi s trgom |
| `GOLD / SILVER` | Kolikokrat dražje od srebra je zlato |
| `(KRKG + PETG) / 2` | Povprečje dveh cen |
| `MA(36) / MA(58)` | Moč trenda, v `SORT`. Nad 1 raste |

Tudi to se bere od leve proti desni, zato `KRKG + PETG / 2` deli celo vsoto. Z oklepaji je jasno.

Če na grafu računate z indikatorji, povejte, čigavi so: `MA(36, KRKG) / MA(58, KRKG)`.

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
SORT(items=[stocks], property=ATR(14) / MA(1), dir=desc, limit=10)
```

### Brez številk
Številke lahko izpustite: `RSI()` je `RSI(14)`, `BBWP()` je `BBWP(13, 252)`, druge funkcije pa uporabijo številke iz zgornjih tabel. Izjema so povprečja: `MA()`, `EMA()` in `WMA()` uporabijo 14. Z napisanimi številkami je jasneje.

## Čas

### Dolžina sveče
`timeframe` je številka s črko: `d` dan, `w` teden, `m` mesec, `y` leto. Delujejo torej `1d`, `1w`, `2w`, `1m`, `3m` in `1y`. Na dan je ena cena, zato krajših sveč ni.

Dolžina spremeni pomen indikatorjev. `MA(50)` je z `1d` 50 dni, z `1w` pa skoraj leto.

### Datum v preteklosti
S `to` vidite, kaj bi skripta našla tisti dan. `to`, `from` in `timeframe` spadajo v `CHART`, če ničesar ne rišete, pa v prvi ukaz.

Nazaj ne gredo `price`, `change`, `market_cap` in stolpci s ceno v rezultatih. Ti so vedno zadnji.

### Premalo cen šteje kot 0
Indikator lahko uporabi samo cene med `from` in `to`. Ko jih je premalo, je njegova vrednost v pogoju 0. To ima dve posledici:

- **Kratek graf lahko izprazni iskanje.** Tu zahtevamo 200-dnevno povprečje nekaj tednov, zato ni nič nikoli nad 0:

```text
FILTER(items=[stocks], conditions=[MA(200) > 0]) & CHART(from=<pred tremi tedni>)
```

  Raje začnite prej in graf povečajte. Za `MA(200)` potrebujete približno deset mesecev pred prvim dnem, ki vas zanima.

- **»Manj kot« najde podjetja brez odgovora.** Podjetje, ki je na borzi šele kratek čas, ima RSI 0 in zato ustreza pogoju `RSI(14) < 30`. Dodajte `AND RSI(14) > 0`.

## Ko gre kaj narobe

| Sporočilo | Kaj narediti |
| --- | --- |
| *Skripte ni mogoče prebrati pri: …* | Napaka je na začetku navedenega besedila ali tik pred njim. Morda manjka vejica, je `AND` z malimi črkami ali pa jezik tega nima |
| *Skripta se konča prezgodaj. Ali manjka oklepaj?* | Zaprite vsak `(` in `[` |
| *Prvi ukaz potrebuje items=[...]* | Povejte, kje začeti, na primer `items=[stocks]` |
| *CHART mora biti zadnji ukaz* | `CHART` premaknite na konec |
| *Cen ni bilo mogoče naložiti: X* | Tega simbola ni. Pravega najdete z iskanjem |
| *Neznana beseda v pogoju: X* | Poleg indikatorjev lahko uporabite samo `price`, `change`, `market_cap` in `country` |
| *Neznana funkcija: X* | Imena so pod [Indikatorji](#indikatorji). Navadno povprečje je `MA`, ne `SMA` |
| *No series found for function call …* | Indikator nečesa drugega, na primer `MA(36, SBITOP)`, deluje samo v `CHART` |
| *Ni podatkov za A/B* | Izračun nima cene ali tržne vrednosti. V pogojih uporabite indikatorje |

**Ni zadetkov?** Odstranjujte pogoje enega za drugim, dokler se kaj ne pokaže. S [kratkim `from`](#premalo-cen-šteje-kot-0) imajo indikatorji morda premalo cen.

**Preveč črt na grafu?** Pred `CHART` dodajte `SORT(..., limit=8)`. Po osmih črtah zmanjka barv.

## Česa ne zna

- **Preizkusiti strategije.** `BACKTEST` je v načrtu. Do takrat [poglejte nazaj s `to`](#datum-v-preteklosti).
- **Opaziti križanja.** Vprašate lahko, ali je `MA(50)` danes nad `MA(200)`, ne pa, ali se je to zgodilo ta teden.
- **Odštevati, množiti ali računati v pogoju.** `MA(36) / MA(58) > 1` ne deluje, `MA(36) > MA(58)` pa pove isto.
- **Uporabiti prometa, dividend ali dejavnosti.** Samo cene, tržna vrednost in država.

## Na eni strani

```text
FILTER(items=[...], conditions=[...])
SORT(property=..., dir=asc|desc, limit=10)
GROUP(conditions=[...], name="...")
CHART(items=[...], from=2024-01-01, to=today, timeframe=1d, rebase=100)
```

| | |
| --- | --- |
| Kaj izbrati | `stocks` `indexes` `all` `portfolio` `prev` `KRKG` `GOLD` `SILVER` `"Skupina"` `A / B` |
| Podatki | `price` `change` `market_cap` `country` |
| Primerjava | `>` `<` `>=` `<=` `=` `!=` `AND` `OR` `( )` |
| Računanje | `+` `/` |
| Trend | `MA` `EMA` `WMA` `MACD` `MACDSIGNAL` `MACDHIST` |
| Hitro ali počasi | `RSI` `RSIMA` `STOCHK` `STOCHD` |
| Volatilnost | `BBUP` `BBMID` `BBLOW` `BBWP` `BBWPMA` `ATR` |
| Sveče | `1d` `1w` `1m` `3m` `1y` |
