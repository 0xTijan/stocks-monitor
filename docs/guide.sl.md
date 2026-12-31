# Vodnik

## Dve postavitvi strani
Izberete jo v **Nastavitvah** (zobnik).

- **Trg:** vsa podjetja na eni črti na vrhu, graf pa je opisan s stavkom.
- **Klasična:** najprej graf z orodno vrstico, levo orodja za risanje, desno podjetja. Gumbi in polja imajo ravne robove.

Obe prikazujeta iste grafe, sezname in risbe, zato ju lahko kadarkoli zamenjate.

## Jezik
V **Nastavitvah** izberite angleščino ali slovenščino. Spremenijo se tudi zapis številk in datumov ter ta dokumentacija. Opisi podjetij so na voljo samo v angleščini. Vsaka naprava si zapomni svoj jezik.

## Teme
V **Nastavitvah** je devet svetlih in deset temnih tem. Umirjene so Jadran, Papir, Kras, Sivka, Nočno morje, Črna, Grafit, Bor in Teran. Žive imajo za stranjo vzorec: Soča, Satovje, Riso, Spritz, Načrt, Fosfor, Neon, Licitar, Zlato na belem in Zlato na črnem. Papir, Črna in Grafit rast kažejo zeleno, padec pa rdeče. »Enako kot računalnik« preklaplja med temama Jadran in Črna.

**Stekleni mehurčki** naredijo postavitev Trg prosojno, bolj okroglo in sijočo, v barvah izbrane teme.

## Na telefonu
Izberite **Nastavitve > Odpri na telefonu** in s kamero telefona skenirajte kodo. Telefon mora biti v istem omrežju Wi-Fi, računalnik pa mora ostati prižgan. Zdoma na obeh napravah uporabite Tailscale.

## Velikosti
Povlecite katerokoli črto med dvema deloma strani: trg, podjetja, podatke o podjetju, graf z okni indikatorjev in trakom zgodovine, skripto in njeno pomoč. V klasični postavitvi razširite orodja za risanje, da vidite njihova imena.

- Dvojni klik na črto vrne običajno velikost. Črte med ceno in indikatorji dvojnega klika nimajo.
- S tipkovnico se na črto premaknete s `Tab`, nato uporabite puščice.
- **Nastavitve > Ponastavi velikosti** vse vrne na začetek.

## Črta trga
Vsak logotip je podjetje. Njegovo mesto pove, kako mu gre, glede na izbiro ob besedi »Trg«: dnevna sprememba, sprememba v enem letu, oddaljenost od najvišje cene doslej, nizka volatilnost, RSI ali lastna formula, na primer `EMA(20) / EMA(100)`.

- Kliknite logotip in odpre se graf podjetja.
- Najvišja cena doslej je najvišja zaključna cena med vsemi, ki so shranjene v aplikaciji. Padec na tretjino, četrtino in podobno v enem dnevu šteje kot delitev delnic, zato se starejše cene ustrezno delijo.
- Nizka volatilnost uporablja `BBWP(13, 252)`, od 0 do 100. Najmirnejša podjetja so desno in prva na seznamu.
- Podjetja zunaj izbranega seznama zbledijo. Po iskanju s skripto ostanejo obarvani samo zadetki.
- Nekaj skrajnih vrednosti počaka na robu črte. Natančno vrednost vidite, ko pokažete na logotip.
- Oznake pod črto kažejo glavne indekse, zlato in srebro.

## Graf
V postavitvi Trg vsaka podčrtana beseda stavka odpre meni. V klasični postavitvi so iste izbire v orodni vrstici.

- Votle sveče rastejo, polne padajo. Barve so odvisne od teme.
- Po letih se premikate z vlečenjem okna v traku pod grafom. Robove okna povlecite za povečavo.
- **Primerjaj** nariše podjetja s črtami in spremembo v odstotkih od prvega prikazanega dne. Indikatorji in vrsta grafa so medtem skriti in se vrnejo, ko primerjavo odstranite.
- Za razmerje poiščite dva simbola s poševnico: `KRKG / SBITOP`.
- **Riši** ponuja črte, pravokotnike, Fibonaccijeve nivoje, besedilo in meritev. Risbe se shranijo za vsak simbol posebej.

## Zlato in srebro
Oba imata dnevne cene v evrih od leta 2015. Najdete ju z iskanjem, na seznamu »Zlato in srebro« ali v skriptah kot `GOLD` in `SILVER`. Grafi, indikatorji, primerjave in razmerja, na primer `GOLD / SILVER`, delujejo kot pri podjetjih, le prometa ni.

- **Nastavitve > Teža zlata in srebra** preklaplja med unčami (31,1 g) in grami. Z njo se spremenijo cene, vaši nakupi in risbe.
- Cena izhaja iz terminskih pogodb v New Yorku, v dolarjih, in je v evre preračunana po tečaju istega dne. Lahko se malo razlikuje od cen drugje, kovanci in majhne palice pa so v trgovini dražji.
- Cene prihajajo s strani Yahoo Finance, ki je brezplačen vir brez jamstva. Če preneha delovati, vse že shranjeno ostane.
- Starejše sveče srebra, izpred približno dveh let, so manj natančne: nekateri dnevi imajo samo eno ceno.
- Nista med podjetji, zato ju iskanje med vsemi `stocks` izpusti.

## Portfelj
Odprete ga z gumbom **Portfelj**. Vpišete, kaj ste kupili, prodali in prejeli, aplikacija pa s shranjenimi cenami spremlja vrednost.

- **Več portfeljev:** naredite po enega za vsakega posrednika ali družinskega člana. »Vsi portfelji« jih sešteje.
- **Graf:** izberite ploskev, črto ali sveče in ga odprite čez cel zaslon. Sveča zajame en dan, teden ali mesec vrednosti ob koncu vsakega dne. Pologi in dvigi so vidni kot presledek med svečami, zato sveča kaže, kaj ste zares pridobili ali izgubili.
- **Denar:** z vključeno možnostjo **Spremljaj denar** vpisujte tudi pologe in dvige. Aplikacija vas opozori, če kakšen polog verjetno manjka. Brez te možnosti štejejo samo podjetja.
- **Razdelitev:** tortni diagram kaže podjetja, dejavnosti ali države. Če jih je več kot osem, si najmanjši delijo en kos, na seznamu pa so še vedno vsi.
- **Povprečna cena:** vsi nakupi s stroški tvorijo eno povprečje. Dobiček prodaje se meri glede nanj.
- **Brezplačne delnice:** vpišite jih kot nakup s ceno 0. V evrih štejejo kot dobiček, odstotka pa ne dvignejo.
- **Zlato in srebro:** vpišite ju kot nakup, s težo in ceno ene unče ali grama. V oknu izberite **Unčah** ali **Gramih**, ne glede na nastavitev. Zgodovina pokaže vsak vnos tako, kot ste ga vpisali.
- **Donos:** odstotek ne upošteva denarja, ki ga dodate ali dvignete, zato ga lahko primerjate z indeksom. Letni donos vašega denarja pa upošteva, kdaj in koliko ste vložili.
- **Pred letom 2023** lahko hrvaške cene vpišete v kunah. V evre se pretvorijo po uradnem tečaju 7,5345.
- **Delitve delnic:** večino najde aplikacija in popravi število delnic, kar vidite v zgodovini. Druge dodajte sami z vnosom **Delitev delnic**, na primer ko iz desetih delnic nastane ena.
- **Na grafih** so označeni nakupi, prodaje, dividende in vaša povprečna cena. Izklopite jih v **Nastavitvah**. Podjetja, ki jih imate, imajo na črti trga piko in svoj seznam »Moje delnice«.
- **V skriptah** beseda `portfolio` pomeni vaša podjetja, na primer `FILTER(items=[portfolio], conditions=[RSI(14) > 70])`.
- Oko ob skupnem znesku skrije vse zneske. **Izvozi** shrani vse vnose v datoteko za Excel.

Portfelj vedno upošteva vse, kar imate, tudi kadar `SHOW_ONLY` v preostali aplikaciji skrije eno državo.

## Seznami in shranjeni grafi
- Lastne sezname ustvarite v meniju nad podjetji.
- **Postavitve** shranijo trenutni graf: simbol, sveče, indikatorje in prikazano obdobje.

## Tipkovnica
| Tipka | Kaj naredi |
| --- | --- |
| Katerakoli črka | Poišče podjetje |
| `1` do `5` | Dnevne, tedenske, mesečne, četrtletne in letne sveče |
| `Delete` | Odstrani izbrano risbo |
| `Escape` | Konča risanje |
| `Shift` + `Enter` | Zažene skripto |

## Cene
Nove cene se prenesejo ob zagonu aplikacije, vsako uro, ko je odprta, in z gumbom za osvežitev. Vse je shranjeno v bazi na vašem računalniku.
