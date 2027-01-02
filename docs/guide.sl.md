# Vodnik

Grafi, iskanje in vaš portfelj za ljubljansko in zagrebško borzo, skupaj z zlatom in srebrom. Vse teče in ostane na vašem računalniku. Kako deluje znotraj, piše na [tehnični strani](technical.sl.md).

<!-- figure: layouts -->

## Prvi koraki

1. **Odprite podjetje.** Pritisnite katerokoli črko in ga izberite s seznama ali kliknite logotip na črti trga.
2. **Spremenite graf.** S tipkami od `1` do `5` izberete dnevne do letne sveče, nato dodajte še indikator.
3. **Uredite po svoje.** V **Nastavitvah** (zobnik) izberete postavitev, barve in jezik.
4. **Vpišite, kaj imate.** Odprite **Portfelj** in dodajte prvi nakup.
5. **Vprašajte ves trg.** Pod grafom odprite **Skripta** in izberite kaj iz **Knjižnice skript**.

## Kaj želite narediti?

| Želim … | Kako |
| --- | --- |
| videti, kdo se je danes premaknil | [Črta trga](#črta-trga) po dnevni spremembi |
| vedeti, ali podjetje prehiteva trg | Poiščite `KRKG / SBITOP`. Črta raste, ko gre Krki bolje |
| primerjati več podjetij | **Primerjaj** na grafu, glejte [Primerjave](#primerjave-in-razmerja) |
| prebrati, kaj pišejo o mojih podjetjih | [Novice](#novice) in izberite **Moje delnice** |
| najti podjetja po svojih pravilih | [Jezik za skripte](script.sl.md) ali pripravljena skripta iz **Knjižnice skript** |
| vedeti, ali je podjetje poceni in koliko izplača | [Dividende in rezultati podjetij](#dividende-in-rezultati-podjetij) |
| prebrati prihodke, dobiček, dolg in poročila | [Poslovanje podjetja](#poslovanje-podjetja) |
| vedeti, ali bi strategija delovala | [Preizkus strategije](script.sl.md#preizkus-strategije) |
| vedeti, kako gre mojim naložbam | [Portfelj](#portfelj) |
| izvedeti, ko podjetje začne ustrezati mojim pravilom | [Novice iz vaših skript](#novice-iz-vaših-skript) |
| spremljati nekaj podjetij | [Svoj seznam](#seznami-in-shranjeni-grafi) |
| vedno videti, kdo ustreza mojim pravilom | [Seznam, ki se polni sam](#seznami-in-shranjeni-grafi) |
| razvrstiti trg po svojem številu | [Lastne mere](#lastne-mere) |
| imeti svoje poročilo v portfelju | **Dodaj poročilo**, glejte [Kako brati stran](#kako-brati-stran) |
| kaj vprašati ali prepustiti pisanje skripte UI | [Klepet z UI](#klepet-z-ui) |
| narediti svoj indikator | [Lastni indikatorji](script.sl.md#lastni-indikatorji) |
| obdržati svojo skripto | **Shrani** nad skripto. Potem je v **Knjižnici skript** |
| shraniti graf z indikatorji | **Postavitve**, glejte [Shranjeni grafi](#seznami-in-shranjeni-grafi) |
| vpisati nakup z enim stavkom | [Vprašajte o portfelju](#na-strani-portfelja) |
| vse gledati na telefonu | [Na telefonu](#na-telefonu) |
| vse preseliti na drug računalnik | [Varnostna kopija](#varnostna-kopija-in-selitev-na-drug-računalnik) |

## Črta trga

Vsak logotip je podjetje. Njegovo mesto pove, kako mu gre: levo so tista, ki padajo, desno tista, ki rastejo.

<!-- figure: market-line -->

Kaj pomeni vrstni red, izberete v meniju ob besedi »Trg«:

| Vrstni red | Kaj pokaže |
| --- | --- |
| Dnevna sprememba, eno leto | Spremembo cene v odstotkih |
| Oddaljenost od najvišje cene doslej | Koliko pod svojo najvišjo zaključno ceno je podjetje. 0 % je na vrhu |
| Nizka volatilnost | Desno so najmirnejša podjetja v primerjavi s svojim zadnjim letom |
| RSI | Kako močno cena v zadnjem času raste, od 0 do 100 |
| Cena glede na dobiček (P/E) | Desno so podjetja, ki so glede na svoj dobiček najcenejša. Podjetja z izgubo nimajo P/E |
| Dividendni donos | Dividende zadnjega leta v odstotkih cene |
| P/B, EV/EBITDA | Desno so najcenejša podjetja glede na kapital ali glede na to, kar poslovanje zasluži |
| ROE, čista marža, rast, izplačan delež dobička | Števila iz [zadnjega letnega poročila](#poslovanje-podjetja) |
| Neto dolg glede na EBITDA | Desno so podjetja z malo dolga. Bank in zavarovalnic ni |
| Lastna mera | Glejte spodaj |

- Kliknite logotip in odpre se graf. Ko pokažete nanj, vidite natančno vrednost.
- Male oznake pod črto so glavni indeksi, zlato in srebro.
- Po iskanju s skripto ostanejo obarvana samo najdena podjetja. Zbledijo tudi tista zunaj izbranega seznama.
- Nekaj skrajnih vrednosti počaka na robu, da imajo druge dovolj prostora.

Najvišja cena doslej je najvišja zaključna cena, ki je shranjena v aplikaciji. Če cena v enem dnevu pade na tretjino, četrtino in podobno, aplikacija to šteje kot delitev delnic.

### Lastne mere
Mera je izračun, ki vsakemu podjetju da eno število. V meniju trga izberite **Nova mera** in napišite samo izračun, brez ukazov:

```text
CHANGE(close, 120)
```

To je sprememba v pol leta. Uporabite lahko vse [izračune](script.sl.md#računanje) in [lastne indikatorje](script.sl.md#lastni-indikatorji), tudi tiste o portfelju, na primer `gain`. Pod izračunom takoj vidite, katera podjetja so prva in katero je zadnje.

- **Boljše je** visoko ali nizko število. Boljša podjetja so na črti desno in na seznamih prva.
- **Prikaži kot** število ali odstotek. To spremeni samo videz, števila pa ne.
- **Sredina** je število, ki loči dobro od slabega, na primer 0 pri spremembi ali 50 pri RSI. Po njej vrednosti dobijo barve. Če je ni, polje pustite prazno.

Shranjene mere so v istem meniju, kjer jih lahko tudi spremenite ali izbrišete. Lahko so tudi [stolpci seznamov](#seznami-in-shranjeni-grafi).

## Graf

<!-- figure: candles -->

Ena sveča pokaže en dan ali daljši čas, če ga izberete. Barve so odvisne od teme.

- **Premikanje po času:** povlecite okno v traku pod grafom. Če povlečete njegova robova, graf povečate.
- **Spreminjanje:** v postavitvi Trg vsaka podčrtana beseda stavka odpre meni. V klasični postavitvi so iste izbire v orodni vrstici.
- **Indikatorji:** [kaj pove vsak od njih](script.sl.md#indikatorji), je razloženo s slikami. [Svojega naredite](script.sl.md#lastni-indikatorji) z gumbom **Nov indikator** v istem meniju.
- **Števila podjetja:** v istem meniju so tudi P/E, P/B, prihodki, dobiček, dolg in druga, vsako v svojem oknu pod ceno. Spremenijo se na dan novega poročila, zato vidite, kaj je bilo takrat znano. Indeksi in kovine jih nimajo.

### Primerjave in razmerja
**Primerjaj** nariše podjetja s črtami in spremembo v odstotkih od prvega prikazanega dne. Ko graf premaknete, se primerjava začne z novim prvim dnem. Indikatorji so medtem skriti in se vrnejo, ko primerjavo odstranite.

**Razmerje** deli eno ceno z drugo. V iskanje vpišite dva simbola s poševnico: `KRKG / SBITOP`. Tako vidite, kako gre podjetju v primerjavi s trgom, brez nihanja samega trga.

### Risanje
**Riši** ponuja črte, pravokotnike, Fibonaccijeve nivoje, besedilo in meritev. Risbe se shranijo za vsak simbol in ostanejo, ko zamenjate dolžino sveč. Risbo izberete s klikom in odstranite s tipko `Delete`.

### Seznami in shranjeni grafi
- **Svoje sezname** ustvarite v meniju nad podjetji in nanje sami dodate podjetja.
- **Seznam, ki se polni sam:** o tem, kdo je na njem, odloča skripta. Izberete ga v istem meniju in vzamete eno od svojih skript ali že pripravljeno. Zažene se ob vsaki posodobitvi cen in ohrani vrstni red skripte. Druga podjetja na črti trga zbledijo. Če želite spremeniti, kdo je na seznamu, skripto znova shranite z istim imenom.
- **Moje delnice** je seznam, ki ga aplikacija ureja sama po vašem portfelju.
- **Stolpci:** gumb ob imenu seznama ponuja **Izberi stolpce**. Ob vsakem podjetju so lahko do tri vrednosti, na primer P/E, dividendni donos in vaša mera. Če kliknete ime stolpca, se seznam razvrsti po njem, ob ponovnem kliku pa se vrstni red obrne. Pri več stolpcih je prikazan samo simbol, dokler seznama ne razširite.
- **Postavitve** shranijo cel graf: simbol, sveče, indikatorje in prikazane datume.

## Novice

**Novice** zgoraj, na telefonu pa spodaj, združijo članke o podjetjih in uradne objave obeh borz v en seznam. Aplikacija jih poišče ob zagonu in vsako uro. Pika na gumbu pomeni, da je prišlo kaj novega.

- **Podjetja** imajo vse o podjetjih v aplikaciji. **Gospodarstvo** ima druge poslovne novice, na primer o obrestnih merah in cenah energije. **Shranjeno** je to, kar si prihranite.
- **Iščete** po besedi, podjetju, viru ali času. Pod **Vsa podjetja** so tudi vaše delnice in vaši seznami. Na desni so podjetja, ki so bila ta teden največkrat v novicah. Klik na katero pokaže samo njene novice.
- **Klik na naslov** odpre članek na spletni strani vira. Aplikacija shrani le naslov, kratko besedilo in povezavo. Za nekatere članke potrebujete naročnino.
- **Pika ob članku** pomeni, da je prišel po vašem zadnjem obisku. Če se vrnete v pol ure, šteje za isti obisk. Naslovi, ki ste jih odprli, so sivi.
- **Zvezdica** shrani članek za pozneje.
- **Poišči novice** takoj prebere vse vire, vendar največ enkrat na minuto.

**Viri:** Forbes Slovenija, Delo, N1, Siol.net, Lider, tportal, BBC Business, Evropska centralna banka, Krka in NLB. Na desni vidite, kdaj je bil kateri nazadnje prebran in ali ga ni bilo mogoče prebrati.

> [!NOTE]
> Viri ponujajo le svoje najnovejše članke. Novice izpred namestitve in iz daljšega časa, ko je bila aplikacija izklopljena, manjkajo. Aplikacija podjetja najde po imenih, zato kdaj katero spregleda ali poveže napačno.

### Eno podjetje

- **Na grafu** oznake **N** na dnu cene pokažejo, kdaj so bile novice o podjetju. Pokažite na oznako in prebrali boste naslove, klik pa odpre novice tistih dni. Oznake, ki bi bile preblizu, se združijo v eno. Skrijete jih v **Nastavitvah** pod **Novice na grafu**.
- **V oknu podjetja** ima zavihek **Novice** vse o njem. Neposredno ga odpre gumb **Novice** na kartici podjetja.

### Zvonček

Število na **zvončku** šteje, kaj je novega o vaših podjetjih in v vaših skriptah. Vaša podjetja so tista v portfelju in na vaših seznamih. Seznami, ki jih polni skripta, ne štejejo.

Ko odprete okno, so novice označene kot prebrane. Kar je starejše od 14 dni, ne šteje za novo. V [poudarku na poslovanju](#kaj-je-novega) so v istem oknu še dividende, letna poročila in ugodne cene.

## Novice iz vaših skript

Aplikacija lahko spremlja trg namesto vas. Po vsaki posodobitvi cen zažene vaše shranjene skripte in pove, kaj se je na njihovih seznamih spremenilo.

1. Napišite skripto, ki išče podjetja, torej s `FILTER` ali `SORT`, ali odprite eno iz **Knjižnice skript**.
2. Pritisnite **Shrani** in izberite, kaj želite izvedeti: samo kaj je novo na seznamu ali tudi, česa ni več na njem.
3. **Zvonec** na vrhu kaže, koliko novic še niste prebrali.

V oknu zvončka odprite **Vaše skripte**. Kliknite podjetje, da odprete njegov graf, ali **Ves seznam**, da zaženete skripto. Na dnu izberete, katere skripte spremljate.

- **Vsak trgovalni dan se primerja s prejšnjim.** Prve novice zato pridejo takoj, o zadnjem trgovalnem dnevu.
- **Aplikacija mora biti odprta.** Če je bila zaprta, ob naslednjem odprtju pregleda zamujene dni, največ deset trgovalnih dni.
- **Dokler je borza odprta, dan še ni končan.** Podjetje lahko opoldne ustreza, zvečer pa ne več. Novice tega dne se takrat popravijo.
- **Skripte s portfeljem,** na primer `gain < -10`, primerjajo samo zadnja dva zagona, ker aplikacija portfelja ne računa za prejšnje dni.
- **Če skripto spremenite,** začne znova. Njene stare novice ostanejo.
- Shranjenih je zadnjih 200 novic. Če skripto izbrišete ali izberete **Brez novic**, se izbrišejo tudi njene novice.

## Klepet z UI

Lokalna umetna inteligenca (UI) odgovarja na vprašanja o podjetjih, cenah, vašem portfelju in rezultatih skript ter za vas piše skripte, po slovensko ali angleško. Deluje na vašem računalniku, zato nič, kar napišete, ne gre drugam.

### Kako jo vklopite
1. Namestite [Ollamo](https://ollama.com), program, ki poganja UI, in prenesite model. V terminalu: `ollama pull gemma4:12b`. Potrebuje grafično kartico s približno 12 GB pomnilnika. Če ga imate manj, poskusite manjšega, na primer `gemma4:e4b`.
2. V `backend/.env` vpišite `AI_MODEL=` in ime modela natanko tako, kot ga pokaže `ollama list`.
3. Aplikacijo zaženite znova. **Klepet z UI** je zdaj ob **Rezultatih**, na telefonu pa spodaj.

Brez `AI_MODEL` v aplikaciji ni nobene UI.

### Vprašanja

| Vprašate | Aplikacija poišče |
| --- | --- |
| *Kako je šlo Krki letos? Je draga?* | Ceno, spremembe, povprečja, P/E, dividende ter letna števila z oceno |
| *Ima Petrol veliko dolga? Mu dobiček raste?* | Isto: prihodke, dobiček, dolg in drugo za zadnjih pet let |
| *Koliko sta od leta 2023 zrasla Krka in indeks?* | Obe ceni v istih dneh, tudi z dividendami |
| *Kakšna je bila cena zlata 3. marca 2025?* | Ceno na ta dan |
| *Kaj se je zgodilo na trgu?* | Indekse ter najboljša in najslabša podjetja zadnjega dne |
| *Katero podjetje ima najvišji dividendni donos?* | Najde ga skripta |
| *Kako gre mojemu portfelju? Kdaj sem kupil Krko?* | Vaše naložbe, donose in vnose |
| *Kaj se je zadnji dan zgodilo z mojim portfeljem?* | Dan v primerjavi z indeksom in kaj ga je premaknilo |
| *Kakšna so tveganja v mojem portfelju?* | Kaj izstopa po stalnih pravilih, glejte spodaj |
| *Kaj mi povedo ti rezultati?* | Rezultate ali preizkus strategije na strani |

- **Števil ne pozna UI, ampak aplikacija.** UI pove, kaj potrebuje, aplikacija to poišče in izračuna, UI pa ubesedi.
- **Od kod so podatki** pod odgovorom pokaže vse, kar je bilo najdeno. Majhni modeli lahko kakšno število narobe preberejo, zato poglejte tja, preden se nanj zanesete.
- **Števila, ki niso bila najdena,** so našteta v opombi pod odgovorom. UI jih je izračunala ali si jih izmislila.
- **Ne odloča namesto vas.** Če vprašate, ali naj kaj kupite, dobite razloge za in proti iz podatkov aplikacije. O novicah, dolgovih in prihodnosti ne ve ničesar.
- **Skriti zneski ostanejo skriti.** Če v portfelju skrijete zneske, dobi UI samo odstotke.

### Na strani portfelja
**Vprašajte o portfelju** je pod grafom. Govori o portfelju, ki ste ga izbrali zgoraj, ali o vseh skupaj.

**Trg na kratko.** Po vsakem trgovalnem dnevu UI na glavni strani napiše še nekaj stavkov o celotnem trgu: indeksi, koliko podjetij je zraslo in padlo, največji premiki, kje je bilo največ prometa ter dividende in rezultati tistega dne. Štejejo le podjetja, s katerimi se je res trgovalo, zato se števila lahko razlikujejo od tistih ob črti trga. Kliknite naslov in povzetek se skrije do naslednjega trgovalnega dne. Izklopite ga v **Nastavitvah** s stikalom **Trg na kratko**.

**Dan na kratko.** Po vsakem trgovalnem dnevu UI nad grafom napiše nekaj stavkov: kako je šlo vašemu portfelju v primerjavi z indeksom, kaj ga je najbolj premaknilo in kaj je še novega, na primer dividenda v naslednjih 30 dneh, najvišja ali najnižja cena leta ali novice vaših skript.

- Napiše se, ko je aplikacija prvič odprta z novimi cenami, in se shrani, zato je naslednjič takoj na voljo. Vsi vaši portfelji štejejo skupaj.
- Če aplikacijo odprete, medtem ko borza še dela, se napiše znova po 17. uri, ko so cene dokončne.
- Če se cene ali vnosi pozneje spremenijo, to piše pod povzetkom. Puščica ga napiše znova.
- V njem ni zneskov iz vašega portfelja, samo odstotki.
- Napiše se tudi, če ste na strani z grafi. Izklopite ga v **Nastavitvah**.

**Tveganja.** Aplikacija jih preveri po stalnih pravilih, UI pa razloži, kaj je našla: ena naložba nad 25 %, tri največje nad 60 %, manj kot osem naložb, sektor nad 40 %, država nad 80 %, cena 20 % pod najvišjo v letu, portfelj, ki niha bolj kot indeks, veliko denarja in delnice, s katerimi se trguje tako malo, da bi prodaja trajala več kot pet dni. Pri tem aplikacija predpostavlja, da lahko prodate petino običajnega dnevnega prometa.

**Dodajanje vnosov z besedilom.** Napišite, kaj se je zgodilo: *včeraj sem kupil 10 Krk po 250 €, stroški 4 €, in nakazal 2.500 €*. Za vsak vnos dobite eno vrstico.

1. Poglejte vrstico. Pod njo piše, kaj manjka in česa niste napisali sami.
2. **Preveri in shrani** odpre običajen obrazec, ki je že izpolnjen.
3. Popravite, kar je narobe, in pritisnite **Shrani**. Pred tem se ne shrani nič.

Naenkrat jih lahko napišete več. Delujejo tudi *prodal sem vse Petrole po 61*, *dividenda 9,10 na vsako Krko* in *30 delnic za skupaj 1.825 €*, ker računa aplikacija. Vnose spremenite ali izbrišete v zgodovini na dnu strani.

### Skripte
Opišite, kaj želite: *podjetja z dobro dividendo, ki so blizu najvišji ceni zadnjega leta*. UI zna tudi popraviti in razložiti skripto, ki je odprta v urejevalniku.

- **Vstavi** da skripto v urejevalnik, **Razveljavi** pa vrne prejšnjo. **Zaženi** jo tudi izvede.
- **Aplikacija preveri vsako skripto.** Če najde napako, jo lahko UI popravi, največ dvakrat. Ko napak ni, piše *Preverjeno*.
- **Preverjeno ne pomeni pravilno.** Skripta deluje, morda pa ne naredi tega, kar ste mislili. Preberite jo, preden zaupate rezultatom.
- **Pogovor lahko nadaljujete.** »Samo tista s P/E pod 10« spremeni zadnjo skripto.
- **Če je napaka v vaši skripti,** v sporočilu pritisnite **Naj jo popravi UI**.
- **Pogovori se shranijo.** Najdete jih pod uro, kjer jih lahko tudi izbrišete.

### Kateri model je najboljši?
**Nastavitve > Primerjaj modele** da vsakemu od vaših modelov istih 43 prošenj, polovico v slovenščini. Aplikacija zažene njihove skripte in primerja, ali najdejo to, kar bi morale. Pri vprašanjih preveri, ali model poišče prave podatke. Za vsak model traja nekaj minut. Zmagovalca nato vpišite v `backend/.env`.

Prvi odgovor je počasen, ker mora Ollama naložiti model. Po pol ure brez vprašanj pomnilnik grafične kartice spet sprosti.

## Portfelj

Vpišete, kaj ste kupili, prodali in prejeli, aplikacija pa s shranjenimi cenami spremlja vrednost.

### Kako začeti
1. Ustvarite portfelj. Naredite po enega za vsakega posrednika ali družinskega člana. **Vsi portfelji** jih sešteje.
2. Odločite se o možnosti **Spremljaj denar**. Če je vključena, vpisujete tudi pologe in dvige, aplikacija pa ve, koliko denarja čaka. Brez nje šteje samo to, kar imate.
3. Z gumbom **Dodaj vnos** vpišite nakupe, najprej najstarejše. **Shrani in dodaj še enega** pusti okno odprto.
4. Dodajte prodaje in dividende. Dividenda je celoten prejeti znesek, ne znesek na delnico.

| Poseben primer | Kaj vpišete |
| --- | --- |
| Brezplačne delnice | Nakup s ceno 0. V evrih štejejo kot dobiček, odstotka pa ne dvignejo |
| Hrvaške delnice pred letom 2023 | Izberite, da so cene v **kunah**. Aplikacija uporabi uradni tečaj 7,5345 |
| Zlato in srebro | Nakup s težo in ceno, v unčah ali gramih |
| Delitev delnic | Nič, večino najde aplikacija in jih pokaže v zgodovini. Manjkajočo dodajte z vnosom **Delitev delnic** |
| Strošek računa | **Strošek**. Stroški nakupa spadajo k nakupu |

### Kako se računajo številke

**Povprečna cena.** Vsi nakupi s stroški tvorijo eno povprečje. Prodaja ga ne spremeni.

```math
\text{povprečna cena} = \frac{\text{plačano za delnice, ki jih imate, s stroški}}{\text{število delnic, ki jih imate}}
```

**Dobiček pri prodanih delnicah.** Kar ste dobili, minus to, kar so vas te delnice v povprečju stale.

```math
\text{dobiček} = \text{prodane delnice} \cdot (\text{prodajna cena} - \text{povprečna cena}) - \text{stroški}
```

**Donos v odstotkih.** Dnevi se množijo med seboj, denar, ki ga dodate ali dvignete, pa se ne upošteva. Zato polog ni videti kot dobiček in rezultat lahko primerjate z indeksom.

```math
\text{donos} = \left(1 + \frac{g_1}{V_0}\right)\left(1 + \frac{g_2}{V_1}\right) \cdots \left(1 + \frac{g_n}{V_{n-1}}\right) - 1
```

Pri tem je *g* dobiček dneva, *V* pa vrednost prejšnji večer.

**Letni donos vašega denarja.** Ta upošteva, kdaj in koliko ste vložili. To so letne obresti, s katerimi bi za enake pologe enak rezultat dobili na banki. Potrebuje vsaj eno leto.

**Letno nihanje.** Koliko se vrednost spreminja. Večje je, bolj je nemirna.

```math
\text{letna volatilnost} = \text{standardni odklon dnevnih donosov} \cdot \sqrt{252}
```

> [!NOTE]
> Odstotek in znesek v evrih imata lahko različen predznak. Če ste večino denarja vložili tik pred padcem, ste lahko v evrih v izgubi, čeprav je odstotek nad ničlo.

### Primerjava z indeksom
Vaš donos vključuje dividende. SBITOP in CBX jih ne, zato sta videti malo slabša, kot sta v resnici. SBITR in CBXTR jih vključujeta, zato je primerjava z njima bolj poštena.

### Kako brati stran
- **Sveče** vrednosti zajamejo dan, teden ali mesec. Pologi so vidni kot presledek med svečami, zato sveča kaže, kaj ste zares pridobili ali izgubili.
- **Razdelitev** pokaže podjetja, dejavnosti ali države. Če jih je več kot osem, si najmanjši delijo en kos.
- **Na grafih** so označeni nakupi, prodaje, dividende in vaša povprečna cena. Izklopite jih v **Nastavitvah**.
- **Dodaj poročilo** pod vašimi delnicami pokaže rezultate skripte kar na strani, na primer katera vaša podjetja padajo. Vzemite eno od svojih skript ali že pripravljeno. Poročila upoštevajo odprti portfelj in se znova zaženejo ob vsaki posodobitvi cen. Pri skriptah z grafom je tu njihov seznam, **Pokaži graf** pa odpre graf.
- **Oko** ob skupnem znesku skrije vse zneske, tudi v poročilih, ki računajo z `owned`. **Izvozi** shrani vse vnose v datoteko za Excel.

Davki se ne računajo. Portfelj vedno upošteva vse, kar imate, tudi kadar `SHOW_ONLY` v preostali aplikaciji skrije eno državo.

## Poudarek na poslovanju

Aplikacija se lahko vrti okrog cen ali okrog podjetij. To spremenite s **Tehnično | Poslovanje** na vrhu strani ali z **Nastavitve > Poudarek**. Na telefonu je to en gumb na vrhu. Če je v [datoteki z nastavitvami](#nastavitve-v-datoteki) vrstica `FOCUS`, aplikacija ostane v enem od njiju in stikala ni.

Spremeni se le prikaz. Grafi, risbe, indikatorji in skripte vas počakajo v drugem poudarku.

| | Tehnično | Poslovanje |
| --- | --- | --- |
| **Sredina strani** | Graf | Tabela vseh podjetij |
| **Črta trga** | Spremembe cene, RSI, nihanje in števila o poslovanju | Samo števila o poslovanju |
| **Klik na podjetje** | Pokaže njegov graf | Odpre [njegovo stran](#stran-podjetja) |
| **Portfelj** | Vrednost, donos in nihanja | Tudi [koliko zaslužijo vaša podjetja](#vaša-podjetja-kot-eno), brez nihanj |
| **Skripte** | Knjižnica in predlogi v običajnem vrstnem redu | Tiste o poslovanju so prve |
| **UI** | Enako | Enako. V portfelju dobi tudi poslovne številke. |

### Tabela
- **Kliknite naslov stolpca** in podjetja se razvrstijo po njem, najboljša najprej. To pomeni najnižji P/E, a najvišjo donosnost. Še en klik vrstni red obrne.
- **Stolpci** ponudijo 23 števil. Z miško počakajte na naslovu in preberite, kaj pomeni.
- **Ime seznama** levo zgoraj odpre vaše sezname, vaše naložbe in sezname skript.
- **Skripta, ki išče podjetja,** v tabeli pusti samo najdena.
- **Na telefonu** ima vsako podjetje tri števila: tisto, po katerem je seznam razvrščen, in prvi dve od drugih.

Črtica pomeni, da število ni znano ali ne bi nič povedalo, na primer P/E ob izgubi. Taka podjetja so na koncu. [Ocena](#ocena) potrebuje tu vsaj 10 znanih pravil.

**P/E glede na običajnega** današnji P/E primerja s srednjim iz preteklih let istega podjetja: −20 % pomeni, da stane petino manj kot običajno. To je lahko dobra cena ali pa znak, da gre poslu slabše. Zato poglejte še rast dobička.

### Stran podjetja
Klik odpre podjetje na sredini strani, z istimi zavihki kot [njegovo okno](#poslovanje-podjetja). Ob njem je seznam podjetij. Ko kliknete drugo podjetje, ostane odprt isti zavihek, zato lahko po vrsti pregledate rezultate vseh.

- **Cena** je tu preprosta črta. Izberite 1, 3 ali 5 let ali vse. Sprememba se šteje od začetka črte.
- **D** označuje prvi dan brez dividende, **P** pa dan letnega poročila. Z miško počakajte na oznaki in preberite znesek. Klik odpre zavihek, kjer je več.
- **Število na seznamu** je tisto, po katerem je urejena črta trga. Druga izberete z gumbom za vrstni red in **Izberi stolpce …**. Ta poudarek si zapomni svoja.
- **Nazaj** v brskalniku, gumb **Vsa podjetja** ali `Esc` vas vrnejo. Vsako podjetje ima svoj naslov, zato ga lahko shranite med zaznamke.
- **Zlato, srebro in indeksi** nimajo poslovanja, zato je na njihovi strani samo cena. Najdete jih z iskanjem ali na seznamu ob podjetju.

### Kaj je novega
V tem poudarku zvonček odpre en seznam z vsem novim o podjetjih. Število na njem pove, česa še niste videli, klik na podjetje pa odpre njegovo stran.

| Vrsta | Kaj pokaže |
| --- | --- |
| **V medijih** | Članki o podjetjih iz vašega portfelja in vaših seznamov |
| **Objave** | Kaj so podjetja v zadnjih štirih mesecih poslala borzama. Klik odpre uradno stran. |
| **Dividende** | Na vrhu so prihajajoče, s številom dni do prvega dne brez dividende ali do izplačila. Pod njimi so tiste iz zadnjega leta. |
| **Letna poročila** | Zadnje poročilo vsakega podjetja s spremembo prihodkov in dobička |
| **Ugodna cena** | Podjetja, ki so poceni glede na svojo zgodovino, in od kdaj |
| **Vaše skripte** | [Novice iz vaših skript](#novice-iz-vaših-skript) |

Cena podjetja je **ugodna**, ko je njegov P/E dovolj nizek v primerjavi z običajnim, torej s srednjim med preteklimi leti:

```math
\frac{\text{današnji P/E}}{\text{običajni P/E}} \le 0{,}8
```

Mejo lahko spremenite v nastavitvah pod **Poudarek**. Tam je zapisana v odstotkih, torej 80.

- **Dan** ob podjetju pove, kdaj je cena padla na ugodno raven ali kdaj je podjetje zaradi poročila postalo poceni. Cena, ki gre le do 5 % čez mejo in se vrne, ni nova novica.
- **Poglejte dobiček**, ki je zapisan spodaj. Če pada, ima nizka cena lahko dober razlog. Po enkratnem skoku dobička je P/E videti prenizek.
- **Tedenska obvestila**, na primer podjetij, ki kupujejo lastne delnice, so na seznamu enkrat in ne sprožijo zvončka.
- **Nove objave** aplikacija išče vsake tri ure, ko teče. Objave iz Zagreba brez priloženega dokumenta lahko zamujajo do tri dni.


### Vaša podjetja kot eno
V tem poudarku se stran portfelja začne s poslovanjem vsega, kar imate, kot da bi bilo eno samo podjetje.

- **Vaš delež letnega dobička** je to, kar so vaše delnice zaslužile po zadnjih letnih rezultatih, ne glede na to, ali je bilo izplačano. Pod njim je, koliko so iste delnice zaslužile v prejšnjih letih.

```math
\text{vaš dobiček} = \sum_i \text{delnice}_i \cdot \text{dobiček na delnico}_i
```

- **P/E** je vrednost vaših delnic, deljena s tem dobičkom. Ni povprečje posameznih P/E. Podjetje z izgubo ga zviša, kot je prav.

```math
\text{P/E} = \frac{\sum_i \text{delnice}_i \cdot \text{cena}_i}{\sum_i \text{delnice}_i \cdot \text{dobiček na delnico}_i}
```

- **Dolg** je vaš delež neto dolga vseh podjetij, deljen z vašim deležem njihovega EBITDA. Banke in zavarovalnice tu niso vštete.
- **Pričakovane dividende** naštejejo naslednjih 12 mesecev. Napovedane so zapisane take, kot so. Vse drugo ima znak **≈** in je samo ocena: kar je podjetje izplačalo leto prej, za delnice, ki jih imate zdaj. Vse je pred davkom in stroški.
- **Vaš delež v vsakem podjetju** pokaže, kdo za vas zasluži največ. Klik na naslov stolpca uredi tabelo, klik na podjetje odpre njegovo stran.

Podjetja brez poslovnih številk ter zlato in srebro niso všteti. Našteti so pod številkami. Če skrijete zneske, so skriti tudi tukaj.

## Dividende in rezultati podjetij

Kartica podjetja poleg tržne vrednosti pokaže dve števili:

- **P/E** je cena, deljena z letnim dobičkom na delnico. Pri 10 je cena enaka desetim letom dobička. Po izgubi ga ni.
- **Dividendni donos** je, koliko je podjetje izplačalo v enem letu, v odstotkih cene in pred davkom.

Gumb **Poslovanje** odpre [okno s števili za njima](#poslovanje-podjetja). P/E, dobiček in donos lahko uporabite tudi v [skriptah](script.sl.md#dividende-in-rezultati), za iskanje podjetij ali preizkus strategije.

### Poslovanje podjetja
Odprete ga z gumbom **Poslovanje** na kartici podjetja ali v podrobnostih delnice v portfelju, z malimi stolpci ob simbolu v rezultatih skripte ali s tipko `0` za podjetje na grafu.

| Zavihek | Kaj pokaže |
| --- | --- |
| **Pregled** | Najpomembnejša števila danes in kako je podjetje raslo |
| **Vrednotenje** | P/E, P/B, EV/EBITDA in donose: danes in ob koncu vsakega preteklega leta |
| **Rezultati** | Prihodke, dobiček, marže in denar |
| **Bilanca** | Kaj podjetje ima, koliko dolguje in kako varno je |
| **Dividende** | Po letih, delež dobička in vsako posebej |
| **Primerjava** | Podjetje ob svoji preteklosti in ob največ štirih drugih |
| **Poštena cena** | Računalo za ceno, ki bi bila danes prava |
| **Lastniki** | [Kdo so lastniki podjetja](#lastniki) in kdo odloča |
| **Novice** | [Članki in objave](#novice) o podjetju |
| **O podjetju** | Opis, poročila v obliki PDF in zadnje objave |

- **Kliknite vrstico** in videli boste, kaj število pomeni, ter njegov graf po letih.
- **Kliknite leto** in odprlo se bo letno poročilo, iz katerega so števila.
- **Pokaži celoten izkaz** našteje vse vrstice poročila.
- **Popravi števila** omogoči, da kliknete katero koli število in vpišete drugega. Dobi zvezdico, aplikacija pa ga nikoli ne spremeni. **Nazaj na število iz poročila** popravek prekliče. Tu lahko dodate tudi leto.

Števila veljajo za celo skupino in za cela leta, iz uradnih letnih poročil, večinoma od leta 2019 ali 2020. Četrtletna poročila so samo povezave. Banke in zavarovalnice imajo druge vrstice, ker je dolg njihov posel. Za 14 podjetij v Zagrebu ni poročila, ki bi ga računalnik znal prebrati, zato lahko njihova števila le vpišete.

#### Ocena
**Pregled** se začne z oceno v štirih delih: cena, rast, varnost in dividende. Vsak ima pet pravil, izpolnjeno pravilo pa prinese točko. Kliknite del in prebrali boste njegova pravila s številom, ki je odločilo.

| Del | Pravila |
| --- | --- |
| **Cena** | P/E pod 15, P/E nižji kot običajno, P/B pod 1,5, EV/EBITDA pod 8, prosti denarni tok vsaj 5 % cene |
| **Rast** | Prihodki in čisti dobiček so v zadnjem letu zrasli, prihodki so rasli za vsaj 3 % in čisti dobiček za vsaj 5 % na leto, donosnost kapitala vsaj 10 % |
| **Varnost** | Kapital vsaj 40 % vsega premoženja, neto dolg pod 3-letno EBITDA, kratkoročni količnik nad 1, nobeno leto z izgubo, prosti denarni tok nad ničlo |
| **Dividende** | Donos vsaj 3 %, donos vsaj 5 %, izplačana v vsakem od zadnjih 5 let, višja kot 3 leta prej, največ 75 % dobička |

Banke in zavarovalnice imajo svoja pravila za ceno in varnost. Banka na primer potrebuje 8 % kapitala in ne 40 %.

Pravilo, za katero manjka število, ne šteje, zato je ocena lahko 12 od 17. Del z manj kot tremi znanimi pravili nima ocene. Pravila so enaka za zelo različna podjetja, zato naj bo ocena začetek iskanja in ne odločitev.

**Kaj izstopa** v stavkih pove najpomembnejše, na primer da je dolg visok ali da je bila dividenda znižana. Tudi to sledi iz stalnih pravil in ne iz UI. Kliknite stavek in videli boste njegova števila.

#### Razloži
Z [modelom UI](#klepet-z-ui) je na strani **Pregled** gumb **Razloži**. UI na vašem računalniku v nekaj stavkih pove, kako gre podjetju, kako varno je in ali je cena glede na preteklost visoka ali nizka. Pod **Od kod so podatki** so števila, ki jih je dobila. Aplikacija označi vsako število, ki ga ni med njimi. To je razlaga in ne nasvet.

#### Vprašajte o podjetju
Z modelom UI je v tem oknu ob številih tudi klepet. Gumb **Vprašaj UI** ga skrije in pokaže. Na telefonu ga **Vprašaj** odpre namesto števil, s katerim koli zavihkom pa se vrnete nanje.

- **Števila že ima:** zadnjih pet let, koliko podjetje stane, oceno in kaj izstopa. Zato lahko kar vprašate *»Je drago?«* ali *»Lahko dividendo še naprej izplačuje?«*
- **Poišče lahko še več:** *»Kaj pa v primerjavi s Petrolom?«*, cene ali kaj imate v portfelju.
- **Vsako podjetje ima svoje pogovore.** Starejši so za uro.
- **Skripte in nakupi** delujejo kot v [drugih klepetih](#klepet-z-ui). **Zaženi** zapre okno in pokaže rezultat.

#### Moja naložba
Če imate podjetje v portfelju, **Pregled** pokaže tudi vaš del letnega dobička ter P/E in dividendni donos pri ceni, ki ste jo plačali. Zneski ostanejo skriti, če ste jih skrili v portfelju.

#### Lastniki
Zavihek **Lastniki** pokaže tortni graf lastnikov ter seznam z deležem in današnjo vrednostjo vsakega. Pokažite na kos ali vrstico in označen bo tudi v drugem. Najmanjši lastniki so skupaj v enem kosu. **Pregled** ima isti graf s prvimi petimi. Seznam je iz najnovejšega letnega poročila, ki jih navaja. Nad njim sta datum in povezava do poročila.

- **Kdo odloča** pove, ali ima en lastnik ali država z vsem, kar ima v lasti, več kot polovico glasov. Delnice, ki jih je podjetje odkupilo, nimajo glasu, zato tu ne štejejo.
- **Po vrsti lastnika** sešteje državo, pokojninske sklade, podjetja, ljudi in druge.
- **Račun banke za stranke** pomeni, da ima delnice banka ali borznoposredniška hiša za druge. Kdo so, ni javno.
- **Vsi drugi** je del, ki ga poročilo ne pojasni.
- **Vaš delež** se pokaže, če imate delnice podjetja.
- **Objavljeno pozneje** ima povezave do poznejših objav o spremembah glasovalnih pravic. Seznam ostane tak, kot je bil v poročilu.

Seznami so del aplikacije, zato novi pridejo z njeno posodobitvijo in ne sami. Imajo ga vsa slovenska podjetja. Nekatera hrvaška ga nimajo, ker nimajo novejšega poročila, ki bi ga računalnik lahko prebral. Pri hrvaških podjetjih povezava odpre hrvaški register delnic, ki pokaže deset največjih računov danes.

#### Primerjava
Izberite podjetje s seznama ali eno iz istega sektorja. Aplikacija si izbiro zapomni za vsako podjetje posebej. Stolpec **običajno** je srednja vrednost preteklih let podjetja, kljukica pa označi najboljše število v vrstici. Pod **Vrednotenje** isto pokaže črtkana črta na grafu.

#### Poštena cena
Vpišite, kako hitro bo po vašem rasel dobiček, koliko let, kakšen P/E bo podjetje takrat imelo in kakšen donos želite. Aplikacija začne s previdnimi števili iz preteklosti. Dobite ceno za danes, rast, ki jo pričakuje prava cena, in tabelo, kaj se zgodi, če se motite. Dividende niso vštete.

### Dividende in dobiček na delnico
**Aplikacija že ima pretekle dividende in dobičke na delnico** za 36 podjetij: za slovenska večinoma od let 2014 do 2018, za hrvaška od leta 2021. Nove dividende in letne rezultate poišče sama na straneh borz.

**Dodate ali popravite jih** v zavihkih Dividende in Rezultati. Pomembne so tri stvari:

1. Vpišite dobiček **na delnico** za celotno skupino. V letnih poročilih je to »osnovni dobiček na delnico«.
2. Dan objave določa, od kdaj smejo skripte poznati število.
3. Vpišite ga tako, kot je bilo zapisano takrat. Po delitvi delnic ga aplikacija preračuna.

Kar ste vpisali, spremenili ali izbrisali, tako tudi ostane.

> [!NOTE]
> Te dividende se ne dodajo v vaš portfelj, ker aplikacija ne ve, koliko ste po davku res prejeli. Tam jih vpišite kot vnos.

## Zlato in srebro

Dnevne cene v evrih od leta 2015. Poiščite ju, odprite seznam »Zlato in srebro« ali v skriptah uporabite `GOLD` in `SILVER`. Prometa nimata, iskanje med vsemi `stocks` pa ju izpusti.

- **Unča ali gram:** izberete v **Nastavitve > Teža zlata in srebra**. Ena unča je 31,1 grama. V portfelju lahko izberete pri vsakem vnosu, zgodovina pa ga pokaže tako, kot ste ga vpisali.
- **Od kod je cena:** iz terminskih pogodb v New Yorku, iz dolarjev v evre po tečaju istega dne. Kovanci in majhne palice so v trgovini dražji.
- **Starejše srebro je manj natančno.** Nekateri dnevi izpred približno dveh let imajo samo eno ceno.
- Vir je Yahoo Finance, ki je brezplačen in brez jamstva. Če preneha delovati, vse že shranjeno ostane.

## Na telefonu

1. Zaženite aplikacijo na računalniku in ga pustite prižganega.
2. Telefon povežite z istim omrežjem Wi-Fi.
3. Odprite **Nastavitve > Odpri na telefonu** in kodo skenirajte s kamero.

Zdoma na obe napravi namestite [Tailscale](https://tailscale.com).

> [!WARNING]
> Aplikacija nima gesla. Njenih vrat ne odpirajte na internet.

## Videz in jezik

- **Postavitvi:** Trg graf opiše s stavkom in na vrhu pokaže vsa podjetja. Klasična ima orodno vrstico in ravne robove. Obe uporabljata iste grafe, sezname in risbe. Telefoni začnejo s Klasično in imajo svojo izbiro.
- **Poudarek:** najprej grafi ali najprej [poslovanje podjetij](#poudarek-na-poslovanju).
- **Teme:** devet svetlih in deset temnih, od umirjenih do živih. Papir, Črna in Grafit imajo za cene zeleno in rdečo. »Enako kot računalnik« preklaplja med temama Jadran in Črna.
- **Stekleni mehurčki** naredijo postavitev Trg prosojno in sijočo, v barvah katerekoli teme.
- **Stroški posrednika** v **Nastavitvah** so za preizkuse strategij. Portfelja ne spremenijo.
- **Jezik:** slovenščina ali angleščina, za vsako napravo posebej. Opisi podjetij so samo v angleščini.
- **Velikosti:** povlecite katerokoli črto med dvema deloma strani. Dvojni klik vrne običajno velikost, **Nastavitve > Ponastavi velikosti** pa vse.

## Tipkovnica

| Tipka | Kaj naredi |
| --- | --- |
| Katerakoli črka | Poišče podjetje |
| Od `1` do `5` | Dnevne, tedenske, mesečne, četrtletne, letne sveče |
| `0` | Poslovanje podjetja na grafu |
| `Shift` + `Enter` | Zažene skripto |
| `Ctrl` + `preslednica` | Pokaže, kaj lahko napišete v skripto |
| `Delete` | Odstrani izbrano risbo |
| `Escape` | Konča risanje ali s strani podjetja pelje nazaj na tabelo |
| `Tab`, nato puščice | Premakne črto med dvema deloma strani |

## Cene in vaši podatki

Nove cene se prenesejo ob zagonu aplikacije, vsako uro, ko je odprta, in z gumbom za osvežitev. Brez interneta aplikacija deluje s tem, kar že ima.

Cene, portfelji, seznami in risbe so v podatkovni bazi na vašem računalniku. Nihče drug jih ne vidi.

### Varnostna kopija in selitev na drug računalnik
Koda je na GitHubu, vaš portfelj pa ne. Občasno shranite kopijo. V terminalu:

```text
pg_dump stocks_monitor > stocks-backup.sql
```

Na novem računalniku, preden prvič zaženete aplikacijo:

```text
createdb stocks_monitor
psql stocks_monitor < stocks-backup.sql
```

Če PostgreSQL zahteva prijavo, vsakemu ukazu dodajte `-h localhost -U` in svoje uporabniško ime, na primer `pg_dump -h localhost -U postgres stocks_monitor > stocks-backup.sql`.

### Nastavitve v datoteki
Te spadajo v `backend/.env`. Po spremembi aplikacijo zaženite znova.

| Vrstica | Kaj naredi |
| --- | --- |
| `SHOW_ONLY=si` | Pokaže samo Slovenijo (`hr` za Hrvaško). Cene obeh se še vedno shranjujejo |
| `FOCUS=fundamentals` | Aplikacija ostane v [poudarku na poslovanju](#poudarek-na-poslovanju) (`technical` za tistega z grafi). Stikalo na strani in v nastavitvah je takrat skrito. Brez te vrstice je tam |
| `SHOW_BRANDING=true` in `BRANDING_NAME=Moje delnice` | Na straneh pokaže vaše ime |
| `AI_MODEL=gemma4:12b` | Vklopi [UI](#klepet-z-ui) s tem modelom |
| `AI_THINK=true` | UI pred odgovorom razmisli. Počasneje in pogosto bolje |
| `AI_URL=http://192.168.1.20:11434` | Samo če Ollama deluje na drugem računalniku |
| `AI_CONTEXT=16384` | Koliko lahko UI prebere naenkrat. Več potrebuje več pomnilnika grafične kartice |
| `DB_USER=...` in `DB_PASSWORD=...` | Prijava v PostgreSQL |

## Težave in odgovori

**Cena je včerajšnja ali starejša.** Ob koncih tedna in praznikih se ne trguje, z nekaterimi podjetji pa se trguje samo nekatere dni. Sicer pritisnite gumb za osvežitev. Kar se ni preneslo, aplikacija v eni uri poskusi znova.

**Podjetje ima kratko zgodovino.** Aplikacija lahko pokaže samo to, kar objavi borza. Podjetja, ki so na borzi kratek čas, imajo malo cen, zato dolgi indikatorji še nimajo česa narisati.

**Podjetje nima P/E ali dividendnega donosa.** Imelo je izgubo ali pa aplikacija zanj nima vira. Na kartici odprite **Poslovanje** in pod **Rezultati** dodajte dobiček na delnico ali pod **Dividende** dividendo.

**Portfelj pravi, da manjka nakup.** Prodali ste več delnic, kot ste jih tisti dan imeli. Poiščite manjkajoči nakup, napačen datum ali delitev delnic.

**Portfelj pravi, da manjka polog.** Z vključeno možnostjo **Spremljaj denar** ste porabili več, kot ste vložili. Dodajte polog ali možnost izklopite.

**Telefon ne odpre strani.** Preverite, ali sta obe napravi v istem omrežju Wi-Fi, ne v omrežju za goste, in ali računalnik ne spi. Morda mora požarni zid na računalniku dovoliti vrata 3000.

**»Ollama ne deluje«.** Zaženite program Ollama in v klepetu pritisnite **Poskusi znova**.

**UI je zelo počasna.** Model je verjetno prevelik za vašo grafično kartico, zato ga del teče na procesorju. To pokaže `ollama ps` v terminalu. Izberite manjši model.

**»PostgreSQL is not running«.** Zaženite ga in nato znova aplikacijo. V Linuxu: `sudo systemctl start postgresql`.

**Skripta ne najde ničesar ali najde preveč.** Glejte [Ko gre kaj narobe](script.sl.md#ko-gre-kaj-narobe).
