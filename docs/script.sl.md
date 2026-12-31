# Jezik za skripte

## Pregled
S tem jezikom podatke o delnicah iščete, filtrirate, razvrščate in rišete. Skripta je zaporedje **ukazov**, povezanih z znakom `&`. Vsak ukaz naredi eno stvar in rezultat preda naslednjemu. Imena ukazov in podatkov so vedno angleška.

---

## 1. Zgradba skripte

```dsl
ukaz & ukaz & ukaz
```

Na primer:

```dsl
FILTER(items=[stocks], conditions=[MA(36) > MA(58)]) & SORT(property=RSI(14), dir=asc, limit=10)
```

1. Med vsemi delnicami izbere tiste, pri katerih je drseče povprečje 36 dni nad povprečjem 58 dni.
2. Razvrsti jih po RSI(14) od najnižjega navzgor in vrne prvih 10.

---

## 2. Ukazi

### 2.1 FILTER
Izbere podjetja, ki ustrezajo pogojem.

```dsl
FILTER(items=[seznam], conditions=[pogoj])
```

- `items` (**obvezno**) – med čim iščete, npr. `[stocks]` ali `[KRKG, PETG]`.
- `conditions` (**obvezno**) – pogoj.

```dsl
FILTER(items=[stocks], conditions=[MA(36) > MA(58)])
FILTER(items=[stocks], conditions=[market_cap <= 50000000])
FILTER(items=[stocks], conditions=[RSI(14) < 30 AND MA(50) > MA(200)])
```

### 2.2 SORT
Razvrsti rezultat ukaza `FILTER`. Uporabite ga lahko samo za njim.

```dsl
SORT(property=izraz, dir=asc|desc, limit=število)
```

- `property` (**obvezno**) – po čem razvrščate, npr. `RSI(14)` ali `market_cap`.
- `dir` – smer: `asc` (naraščajoče) ali `desc` (padajoče).
- `limit` – koliko rezultatov vrne.

```dsl
FILTER(items=[stocks], conditions=[market_cap > 100000000]) & SORT(property=market_cap, dir=desc, limit=5)
```

### 2.3 CHART
Nariše graf. Biti mora zadnji ukaz.

```dsl
CHART(items=[seznam], from=datum, to=datum, timeframe=dolžina, rebase=število)
```

- `items` – simboli ali izrazi. Brez njih nariše dosedanje rezultate.
- `from` – začetni datum (`LLLL-MM-DD`), sicer prvi, ki je na voljo.
- `to` – končni datum, sicer danes.
- `timeframe` – dolžina ene sveče: `1d`, `1w`, `1m` (mesec), `3m`, `1y`. Cene so dnevne, zato krajših ni. Velja za celo skripto: `FILTER(...) & CHART(timeframe=1w)` tudi filtrira po tedenskih indikatorjih.
- `rebase` – vse začne pri tej vrednosti, npr. `rebase=100`, za lažjo primerjavo.

```dsl
CHART(items=[KRKG, PETG], from=2020-01-01, to=today, timeframe=1d)
CHART(items=[(KRKG + PETG) / 2], from=2015-01-01, timeframe=1w)
CHART(items=[KRKG / SBITOP, RSI(14, SBITOP)])
```

### 2.4 BACKTEST
> **Še ni na voljo.** To je načrtovan zapis.

Preizkusil bo strategijo trgovanja na preteklih cenah.

```dsl
BACKTEST(items=[seznam], entry=[pogoj], exit=[pogoj], size=število, fee=število)
```

- `items`, `entry`, `exit` (**obvezno**) – kaj preizkušate, pogoj za nakup in pogoj za prodajo.
- `size` – velikost posla, `fee` – strošek v odstotkih.

### 2.5 GROUP
Rezultate, ki ustrezajo pogoju, združi v poimenovano skupino.

```dsl
GROUP(conditions=[pogoj], name="ime")
```

- `conditions` (**obvezno**) – pogoj za članstvo v skupini.
- `name` (**obvezno**) – ime, ki ga lahko uporabijo naslednji ukazi.

```dsl
FILTER(items=[stocks], conditions=[country = si AND market_cap <= 1000000000])
    & SORT(property=BBWP(), dir=asc)
    & GROUP(conditions=[MA(36) > MA(58)], name="rast")
    & GROUP(conditions=[MA(36) < MA(58)], name="padec")
    & CHART(items=["rast"], from=2024-01-01, to=today)
```

Poišče slovenske delnice s tržno vrednostjo do milijarde evrov, jih razvrsti po volatilnosti, razdeli v dve skupini in nariše samo skupino *rast*.

---

## 3. Izrazi

### 3.1 Pogoji
```dsl
MA(36) > MA(58) AND market_cap <= 50000000
RSI(14) < 30 OR change > 2
```

- Povezava: `AND` (in), `OR` (ali)
- Primerjava: `>`, `<`, `>=`, `<=`, `=`, `!=`
- Oklepaji združujejo: `( ... )`

### 3.2 Računanje
```dsl
(KRKG + PETG + NLBR) / 3
KRKG / SBITOP
```

Na voljo sta `+` (seštevanje) in `/` (deljenje).

### 3.3 Vrste podatkov
- **Števila:** `100`, `0.05` (z decimalno piko)
- **Besedila:** `"rast"`
- **Datumi:** `2020-05-01`
- **Dolžine sveč:** `1d`, `1w`, `1m`
- **Seznami:** `[KRKG, PETG, NLBR]`

### 3.4 Ključne besede
| Beseda | Pomen |
|---------|---------|
| `stocks`, `indexes`, `all` | Vse delnice, vsi indeksi ali oboje |
| `GOLD`, `SILVER` | Zlato in srebro v evrih; nista del `stocks` ali `all` |
| `portfolio` | Podjetja, ki jih imate zdaj, s strani Portfelj. Samo znotraj `items=[...]` |
| `today` | Današnji datum |
| `asc`, `desc` | Smer razvrščanja |
| `price`, `change` | Zadnja cena in sprememba od prejšnjega zaključka v % |
| `market_cap`, `quantity` | Vrednost podjetja v evrih in število delnic |
| `country` | `si`, `hr` ali `at` |

### 3.5 Funkcije
Številke v oklepaju so privzete. Za izračun na drugem simbolu ga dodajte na konec, npr. `MA(36, SBITOP)`.

| Funkcija | Ime |
| -------- | ---- |
| `MA(36)`, `EMA(20)`, `WMA(20)` | Navadno, eksponentno in tehtano drseče povprečje |
| `BBUP(20, 2)`, `BBMID(20, 2)`, `BBLOW(20, 2)` | Bollingerjevi pasovi: dolžina in širina v odklonih |
| `RSI(14)` | Indeks relativne moči |
| `RSIMA(14, 14)` | Drseče povprečje RSI |
| `MACD(12, 26)` | Črta MACD: hitro, počasno |
| `MACDSIGNAL(12, 26, 9)`, `MACDHIST(12, 26, 9)` | Signalna črta in histogram MACD |
| `STOCHK(14, 3)`, `STOCHD(14, 3, 3)` | Stohastik %K in %D |
| `ATR(14)` | Povprečni dejanski razpon |
| `BBWP(13, 252)` | Percentil širine Bollingerjevih pasov: dolžina, pogled nazaj |
| `BBWPMA(13, 252, 5)` | Drseče povprečje BBWP |

---

## 4. Privzete vrednosti
```
to = danes
from = prva razpoložljiva cena
rebase = brez
timeframe = 1d
```

---

## 5. Celotni primeri

### Iskanje in razvrščanje
```dsl
FILTER(items=[stocks], conditions=[MA(36) > MA(58) AND market_cap <= 50000000])
  & SORT(property=RSI(14), dir=asc, limit=10)
```

### Iskanje, razvrščanje in graf
```dsl
FILTER(items=[stocks], conditions=[RSI(14) < 50])
  & SORT(property=market_cap, dir=desc, limit=5)
  & CHART(from=2018-01-01, to=today, timeframe=1d)
```

### Graf razmerja
```dsl
CHART(items=[KRKG / SBITOP, RSI(14, SBITOP)], from=2010-01-01, to=today, timeframe=1d)
```

---

## 6. Nasveti
- Preverite, ali ima vsak oklepaj svoj par.
- Začnite preprosto in vsak ukaz preizkusite, preden dodate naslednjega.
- Vrstni red je vedno `FILTER → SORT → GROUP → CHART`.
