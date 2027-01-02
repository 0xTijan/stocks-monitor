# Guide

Charts, screens and your portfolio for the Ljubljana and Zagreb stock exchanges, with gold and silver. Everything runs and stays on your computer. How it works inside is on the [technical page](technical.md).

<!-- figure: layouts -->

## First steps

1. **Open a company.** Type any letter and pick it from the list, or click a logo on the market line.
2. **Change the chart.** Press `1` to `5` for daily to yearly candles, and add an indicator.
3. **Make it yours.** Open **Settings** (the gear) for the layout, the colors and the language.
4. **Record what you own.** Open **Portfolio** and add your first purchase.
5. **Ask the whole market a question.** Open **Script** below the chart and pick something from the **Script library**.

## What do you want to do?

| I want to… | How |
| --- | --- |
| see who moved today | [Market line](#the-market-line), by the day's change |
| know if a company beats the market | Search for `KRKG / SBITOP`. The line rises when Krka does better |
| compare several companies | **Compare** on the chart, see [Comparing](#comparing-and-ratios) |
| read what is written about my companies | [News](#news), and choose **My holdings** |
| find companies by my own rules | [Script language](../parser/docs.md), or a ready one from the **Script library** |
| know if a company is cheap, and what it pays | [Dividends and company results](#dividends-and-company-results) |
| read its revenue, profit, debt and reports | [The business of a company](#the-business-of-a-company) |
| know if a strategy would have worked | [Strategy test](../parser/docs.md#testing-a-strategy) |
| know how my investments are doing | [Portfolio](#portfolio) |
| hear when a company starts to match my rules | [News from your scripts](#news-from-your-scripts) |
| keep an eye on a few companies | [Your own list](#lists-and-saved-charts) |
| always see who matches my rules | [A list that fills itself](#lists-and-saved-charts) |
| order the market by my own number | [Your own measures](#your-own-measures) |
| see my own report in the portfolio | **Add a report**, see [Reading the page](#reading-the-page) |
| ask questions, or have a script written for me | [AI chat](#ai-chat) |
| make my own indicator | [Your own indicators](../parser/docs.md#your-own-indicators) |
| keep my own script | **Save** above the script. It is then in the **Script library** |
| save a chart with its indicators | **Layouts**, see [Saved charts](#lists-and-saved-charts) |
| type in a purchase with one sentence | [Ask about your portfolio](#on-the-portfolio-page) |
| look at it on my phone | [On your phone](#on-your-phone) |
| move everything to another computer | [Backup](#backup-and-moving-to-another-computer) |

## The market line

Every logo is a company. Its place shows how it is doing: falling ones on the left, rising ones on the right.

<!-- figure: market-line -->

Choose what the order means in the menu after "The market by":

| Order | What it shows |
| --- | --- |
| The day's change, a year | Change of the price in percent |
| Distance from the all-time high | How far below its highest close a company is. 0% is at the top |
| Low volatility | The calmest companies, compared with their own last year, are on the right |
| RSI | How strongly the price has been rising lately, from 0 to 100 |
| Price against earnings (P/E) | The cheapest for what they earn are on the right. Companies with a loss have no P/E |
| Dividend yield | Dividends of the past year, in percent of the price |
| P/B, EV/EBITDA | The cheapest compared with their equity, or with what the business earns, are on the right |
| ROE, net margin, growth, share of the profit paid out | Numbers of the [last yearly report](#the-business-of-a-company) |
| Net debt against EBITDA | Companies with little debt are on the right. Banks and insurers are left out |
| Your own measure | See below |

- Click a logo to open its chart. Point at it for the exact value.
- The small marks below the line are the main indexes, gold and silver.
- After a screen, only the companies it found stay in color. Companies outside the chosen list fade as well.
- A few extreme values wait at the edge, so that the others have room.

The all-time high is the highest close saved in the app. When a price falls to a third, a quarter and so on in one day, the app takes it as a share split.

### Your own measures
A measure is a calculation that gives every company one number. Choose **New measure** in the menu of the market line, and write only the calculation, without commands:

```text
CHANGE(close, 120)
```

This is the change in half a year. All [calculations](../parser/docs.md#calculations) and [your own indicators](../parser/docs.md#your-own-indicators) work, also those about your portfolio, such as `gain`. Below the calculation you see right away which companies come first and last.

- **Better is** a high or a low number. The better ones are on the right of the line and first in the lists.
- **Show it as** a number or in percent. This changes only how it looks, not the number.
- **Middle** is the number that separates good from bad, such as 0 for a change or 50 for the RSI. It gives the values their colors. Leave it empty if there is none.

Saved measures are in the same menu, where you can also change or delete them. They can be [columns in the lists](#lists-and-saved-charts) too.

## The chart

<!-- figure: candles -->

One candle shows a day, or a longer time if you choose so. The colors depend on the theme.

- **Move through time:** drag the window in the strip below the chart. Drag its edges to zoom.
- **Change something:** in the Market layout, every underlined word of the sentence opens a menu. In the Classic layout the same choices are in the toolbar.
- **Indicators:** [what each of them tells](../parser/docs.md#indicators) is explained with pictures. [Make your own](../parser/docs.md#your-own-indicators) with **New indicator** in the same menu.
- **Numbers of the company:** the same menu has P/E, P/B, revenue, profit, debt and others, each in its own panel under the price. They change on the day of a new report, so you see what was known at the time. Indexes and metals don't have them.

### Comparing and ratios
**Compare** draws companies as lines, with the change in percent since the first visible day. Move the chart, and the comparison starts from the new first day. Your indicators are hidden meanwhile, and return when you remove the comparison.

A **ratio** divides one price by another. Type two symbols with a slash in the search: `KRKG / SBITOP`. This shows the performance against the market, without its ups and downs.

### Drawing
**Draw** has lines, rectangles, Fibonacci levels, text and a measuring tool. Drawings are saved for every symbol and stay when you change the candles. Click one to select it, and press `Delete` to remove it.

### Lists and saved charts
- **Your own lists:** create them in the menu above the companies, and add the companies yourself.
- **A list that fills itself:** a script decides who is on it. Choose it in the same menu, and take one of your scripts or a ready one. It runs again with every price update and keeps the order of the script. On the market line, the other companies fade. To change who is on the list, save the script again under the same name.
- **My holdings** is a list that the app keeps for you, from your portfolio.
- **Columns:** the button next to the name of the list has **Choose columns**. Up to three values can stand next to every company, such as the P/E, the dividend yield and your own measure. Click the name of a column to sort by it, and again to turn the order around. With several columns only the symbol is shown, until you make the list wider.
- **Layouts** saves the whole chart: symbol, candles, indicators and the visible dates.

## News

**News** at the top, or at the bottom on a phone, has articles about the companies in one list, together with the official announcements of both exchanges. The app looks for them at the start and every hour. A dot on the button means that something new has come.

- **Companies** has everything about the companies in the app. **Economy** has the other business news, such as interest rates and prices of energy. **Saved** is what you keep.
- **Find something** with a word, a company, a source or a time. **All companies** also has your holdings and your own lists. On the right are the companies that were in the news the most this week, and a click on one shows only its news.
- **A click on the title** opens the article on the website of the source. The app only keeps the title, the short text and the link. Some articles need a subscription there.
- **A dot next to an article** means that it came after your last visit. If you come back within half an hour, it counts as the same visit. Titles that you have opened are gray.
- **The star** saves an article for later.
- **Look for news** reads all sources right away, but not more than once a minute.

**Sources:** Forbes Slovenija, Delo, N1, Siol.net, Lider, tportal, BBC Business, the European Central Bank, Krka and NLB. On the right you see when each was last read, and if one could not be read.

> [!NOTE]
> The sources only offer their newest articles. News from before you installed this, or from a longer time when the app was off, are missing. The app finds the companies by their names, so sometimes it misses one or connects the wrong one.

### One company

- **On the chart,** marks with **N** at the bottom of the price show when there was news about the company. Point at one to read the titles, and click it to open the news of those days. Marks that would be too close become one. You can hide them in **Settings**, under **News on the chart**.
- **In its window,** the tab **News** has everything about it. The button **News** on the card of the company opens it directly.

### The bell

The number on the **bell** counts what is new about your companies and in your scripts. Your companies are those in your portfolio and in your own lists. Lists that a script fills don't count.

Opening the window marks the news as read. What is older than 14 days doesn't count as new. In the [fundamentals focus](#whats-new) the same window also has dividends, yearly reports and good prices.

## News from your scripts

The app can watch the market for you. It runs your saved scripts after every price update and tells you what changed on their lists.

1. Write a script that finds companies, with `FILTER` or `SORT`, or open one from the **Script library**.
2. Press **Save** and choose what you want to hear about: only what is new on the list, or also what is no longer on it.
3. The **bell** at the top shows how many news you haven't read.

In the window of the bell, open **Your scripts**. Click a company to open its chart, or **Whole list** to run the script. At the bottom you choose which scripts you follow.

- **Every trading day is compared with the one before.** The first news therefore come at once, about the last trading day.
- **The app must be open.** If it was closed, it looks at the days you missed the next time you open it, up to ten trading days.
- **While the exchange is open, the day isn't over.** A company can match at noon and no longer in the evening. The news of that day are corrected then.
- **Scripts with your portfolio,** such as `gain < -10`, compare only the last two times they ran, because the app doesn't calculate your portfolio for earlier days.
- **If you change a script,** it starts anew. Its old news stay.
- The last 200 news are kept. Deleting a script, or choosing **No news**, deletes its news too.

## AI chat

A local AI answers questions about companies, prices, your portfolio and the results of your scripts, and writes scripts for you, in English or Slovenian. It runs on your own computer, so nothing you write leaves it.

### Turning it on
1. Install [Ollama](https://ollama.com), the program that runs the AI, and download a model. In a terminal: `ollama pull gemma4:12b`. It needs a graphics card with about 12 GB of memory. With less, try a smaller one, such as `gemma4:e4b`.
2. In `backend/.env`, write `AI_MODEL=` and the name of the model exactly as `ollama list` shows it.
3. Start the app again. **AI chat** is now next to **Results**, and on a phone at the bottom.

Without `AI_MODEL` there is no AI in the app.

### Asking questions

| You ask | The app looks up |
| --- | --- |
| *How has Krka done this year? Is it expensive?* | Price, changes, averages, P/E, dividends, and the yearly numbers with their score |
| *Does Petrol have a lot of debt? Is its profit growing?* | The same: revenue, profit, debt and others of the last five years |
| *How much did Krka and the index grow since 2023?* | Both prices over the same days, also with dividends |
| *What was the price of gold on 3 March 2025?* | The price on that day |
| *What happened on the market?* | Indexes, and the best and worst companies of the last day |
| *Which company has the highest dividend yield?* | A script finds it |
| *How is my portfolio doing? When did I buy Krka?* | Your holdings, returns and entries |
| *What happened to my portfolio on the last day?* | The day against the index, and what moved it |
| *What are the risks in my portfolio?* | What stands out by fixed rules, see below |
| *What do these results tell me?* | The results or the strategy test on the page |

- **The AI doesn't know the numbers, the app does.** The AI says what it needs, the app looks it up and calculates it, and the AI puts it in words.
- **Where this comes from** under an answer shows everything that was looked up. Small models can misread a number, so look there before you rely on one.
- **Numbers that were not looked up** are listed in a note under the answer. The AI then calculated them, or made them up.
- **It doesn't decide for you.** Ask if you should buy something, and you get what speaks for it and what against it, from the data of the app. It knows nothing of news, debts or the future.
- **Hidden amounts stay hidden.** If you hide the amounts in the portfolio, the AI gets only percentages.

### On the portfolio page
**Ask about your portfolio** is under the chart. It talks about the portfolio that you have chosen above, or about all of them together.

**The market in short.** After each trading day, the AI also writes a few sentences about the whole market, on the main page: the indexes, how many companies went up and down, the biggest moves, where the most was traded, and dividends or results of that day. Only companies that were really traded count, so the numbers can differ from those next to the market line. Click the title to fold it until the next trading day. To turn it off, open **Settings** and switch off **The market in short**.

**The day in short.** After each trading day, the AI writes a few sentences above the chart: how your portfolio did against the index, what moved it the most, and what else there is, such as a dividend in the next 30 days, a highest or lowest price of a year, or news from your scripts.

- It is written the first time the app is open with the new prices, and then saved, so it is there at once the next time. All your portfolios count together.
- If you open the app while the exchange is open, it is written again after 17:00, when the prices are final.
- If prices or entries change later, a note says so. The arrow writes it again.
- It has no amounts in euros from your portfolio, only percentages.
- It also works when you are on the page with the charts. You can turn it off in **Settings**.

**Risks.** The app checks them by fixed rules, and the AI explains what it found: one investment over 25%, the three largest over 60%, fewer than eight, a sector over 40%, a country over 80%, a price 20% below its high of the year, a portfolio that swings more than the index, a lot of cash, and shares that are traded so little that selling them would take more than five days. For that, the app assumes that you can sell a fifth of the usual trading of a day.

**Adding entries by text.** Write what happened: *yesterday I bought 10 Krka at 250 €, fees 4 €, and paid in 2,500 €*. You get one line for each entry.

1. Look at the line. What is missing, or what you didn't write yourself, stands under it.
2. **Check and save** opens the usual form, filled in.
3. Correct what is wrong and press **Save**. Before that, nothing is saved.

You can write several at once. *Sold all my Petrol at 61*, *9.10 dividend for each Krka share* and *30 shares for 1,825 € together* work too, because the app does the calculation. To change or delete an entry, use the history at the bottom of the page.

### Scripts
Describe what you want: *companies with a good dividend that are close to their yearly high*. It can also correct and explain the script that is open in the editor.

- **Insert** puts the script in the editor, and **Undo** brings the old one back. **Run** also runs it.
- **The app checks every script.** If there is a mistake in it, the AI gets to correct it, up to two times. You see *Checked* when the app finds none.
- **Checked doesn't mean right.** The script works, but it may not do what you meant. Read it before you trust its results.
- **Keep talking.** "Only those with a P/E under 10" changes the last script.
- **When your own script has a mistake,** press **Let the AI correct it** in the message.
- **Conversations are saved.** You find them under the clock, and can delete them there.

### Which model is the best?
**Settings > Compare models** gives each of your models the same 43 requests, half of them in Slovenian. The app runs their scripts and compares what they find with what they should. For questions, it checks if the model looks up the right thing. It takes a few minutes for each model. Then write the winner in `backend/.env`.

The first answer is slow, because Ollama has to load the model. After half an hour without questions it frees the memory of the graphics card again.

## Portfolio

Type in what you bought, sold and received. The app then follows the value with the saved prices.

### Setting it up
1. Create a portfolio. Make one for each broker or family member. **All portfolios** adds them together.
2. Decide about **Track cash**. With it on, you also enter deposits and withdrawals, and the app knows how much money is waiting. With it off, only what you own counts.
3. Add your purchases, oldest first, with **Add an entry**. **Save and add another** keeps the window open.
4. Add sales and dividends. The dividend is the whole amount you received, not the one per share.

| Special case | What to enter |
| --- | --- |
| Free shares | A purchase with the price 0. They count as profit in euros, but don't lift the percentage |
| Croatian shares before 2023 | Choose **Kuna**. The app uses the official rate, 7.5345 |
| Gold and silver | A purchase with the weight and the price, in ounces or grams |
| Share split | Nothing, the app finds most of them and shows them in the history. Add a missing one with **Share split** |
| A fee for the account | **Fee**. The fees of a purchase belong to the purchase |

### How the numbers are calculated

**Average price.** All purchases with their fees go into one average. A sale doesn't change it.

```math
\text{average price} = \frac{\text{paid for the shares you own, with fees}}{\text{number of shares you own}}
```

**Gain on sold shares.** What you got, minus what those shares cost you on average.

```math
\text{gain} = \text{shares sold} \cdot (\text{sale price} - \text{average price}) - \text{fees}
```

**Return in percent.** The days are multiplied together, and money you add or take out is left out. So a deposit doesn't look like a gain, and you can compare the result with an index.

```math
\text{return} = \left(1 + \frac{g_1}{V_0}\right)\left(1 + \frac{g_2}{V_1}\right) \cdots \left(1 + \frac{g_n}{V_{n-1}}\right) - 1
```

Here *g* is the gain of a day and *V* the value on the evening before.

**Yearly return on your money.** This one does count when and how much you put in. It is the yearly interest at which a bank would have given you the same result for the same deposits. It needs at least a year.

**Yearly ups and downs.** How much the value swings. The larger, the more restless.

```math
\text{yearly volatility} = \text{standard deviation of daily returns} \cdot \sqrt{252}
```

> [!NOTE]
> The percentage and the amount in euros can have different signs. If you put in most of your money just before a fall, you can lose euros although the percentage is above zero.

### Against an index
Your return includes dividends. SBITOP and CBX don't, so they look a little worse than they are. SBITR and CBXTR include them, which makes them the fairer comparison.

### Reading the page
- **Candles** of the value cover a day, a week or a month. Deposits show as a gap between candles, so a candle is what you really gained or lost.
- **How it is split** shows companies, sectors or countries. With more than eight, the smallest share one slice.
- **On the charts**, your purchases, sales, dividends and average price are marked. Turn this off in **Settings**.
- **Add a report** below your holdings shows the results of a script right on the page, such as what you own with a falling trend. Take one of your scripts or a ready one. Reports use the portfolio that is open, and run again with every price update. Scripts that draw a chart show their list here, and **Show the chart** opens the chart.
- **The eye** next to the total hides all amounts, also in reports that calculate with `owned`. **Export** saves every entry as a file for Excel.

Taxes are not calculated. The portfolio counts everything you own, also when `SHOW_ONLY` hides one country from the rest of the app.

## The fundamentals focus

The app can be about prices or about businesses. **Technical | Fundamentals** at the top of the page changes it, and so does **Settings > Focus**. On a phone it is one button at the top. With `FOCUS` in [the file with settings](#settings-in-a-file), the app stays in one of them and there is no switch.

Only the view changes. Your charts, drawings, indicators and scripts wait for you in the other focus.

| | Technical | Fundamentals |
| --- | --- | --- |
| **Middle of the page** | The chart | A table with all companies |
| **Market line** | Changes of the price, RSI, volatility and business numbers | Only business numbers |
| **A click on a company** | Shows its chart | Opens [its page](#the-page-of-a-company) |
| **Portfolio** | Value, return and ups and downs | Also [what your companies earn](#your-companies-as-one), without the ups and downs |
| **Scripts** | Library and suggestions in their usual order | Those about the business come first |
| **AI** | The same | The same. In the portfolio it also gets the business numbers. |

### The table
- **Click a heading** to order the companies by it, with the best ones first. That is the lowest P/E, but the highest return. Click again to turn it around.
- **Columns** chooses from 23 numbers. Rest the mouse on a heading to read what it means.
- **The name of the list** at the top left opens your own lists, your holdings and the lists of scripts.
- **A script that finds companies** leaves only those in the table.
- **On a phone** every company shows three numbers: the one that the list is ordered by, and the first two others.

A dash means that the number isn't known or would mean nothing, such as P/E with a loss. Those companies stand at the end. The [score](#the-score) needs at least 10 known rules here.

**P/E against usual** compares the P/E of today with the middle one of past years of the same company: −20% means that it costs a fifth less than usual. That can be a good price, or a sign that the business is getting worse. So look at the growth of its profit too.

### The page of a company
A click opens the company in the middle of the page, with the same tabs as [its window](#the-business-of-a-company). Next to it stands a list of companies. Click another one, and the same tab stays open, so you can go through the results of all of them.

- **The price** is a simple line here. Choose 1, 3 or 5 years, or everything. The change is counted from the start of the line.
- **D** marks the first day without a dividend, and **R** the day of a yearly report. Rest the mouse on one to read the amount. A click opens the tab with more.
- **The number in the list** is the one that orders the market line. The button for the order has **Choose columns…** for others. This focus remembers its own.
- **Back** in the browser, the button **All companies** or `Esc` leads back. Every company has its own address, so you can bookmark it.
- **Gold, silver and the indexes** have no business, so their page has only the price. Find them with the search, or in the list next to a company.

### What’s new
In this focus the bell opens one list with everything new about the companies. The number on it counts what you haven't seen, and a click on a company opens its page.

| Kind | What it shows |
| --- | --- |
| **In the media** | Articles about the companies in your portfolio and in your own lists |
| **Announcements** | What companies sent to the exchanges in the last four months. A click opens the official page. |
| **Dividends** | Those ahead stand on top, with the days until the first day without the dividend or until the payment. Below are those of the last year. |
| **Yearly reports** | The newest report of each company, with the change of sales and profit |
| **Good value** | Companies that are cheap for their own history, and since when |
| **Your scripts** | The [news from your scripts](#news-from-your-scripts) |

A company is a **good value** when its P/E is low enough compared with its usual one, the middle one of past years:

```math
\frac{\text{P/E today}}{\text{usual P/E}} \le 0.8
```

You can change the limit in the settings, under **Focus**. It is written there in percent, so 80.

- **The day** next to it is when the price came down to a good one, or when a report made the company cheap. A price that only goes up to 5% over the limit and comes back is not news again.
- **Look at the profit** that stands below it. A falling profit can be a good reason for a low price. After a jump that happens only once, the P/E looks too low.
- **Weekly notices**, such as those of companies that buy their own shares, appear once and don't ring the bell.
- **New announcements** are looked for every three hours while the app runs. Companies in Zagreb without an attached document can take up to three days.


### Your companies as one
In this focus the portfolio page starts with the business of everything you own, as if it were a single company.

- **Your share of the yearly profit** is what your shares earned in the newest yearly results, whether it was paid out or not. Below it is what the same shares earned in earlier years.

```math
\text{your profit} = \sum_i \text{shares}_i \cdot \text{earnings per share}_i
```

- **P/E** is the value of your shares divided by this profit. It is not the average of the single P/Es. A company with a loss makes it higher, as it should.

```math
\text{P/E} = \frac{\sum_i \text{shares}_i \cdot \text{price}_i}{\sum_i \text{shares}_i \cdot \text{earnings per share}_i}
```

- **Debt** is your part of the net debt of all companies, divided by your part of their EBITDA. Banks and insurers don't count here.
- **Expected dividends** lists the next 12 months. What is announced is written as it is. Everything else is marked with **≈** and is only an estimate: what the company paid a year before, for the shares you own now. All of it is before tax and fees.
- **Your part of each company** shows who earns the most for you. Click a heading to order it, and a company to open its page.

Companies without business numbers, and gold and silver, are not counted. They are named below the numbers. If you hide the amounts, all euros that are yours are hidden here too.

## Dividends and company results

The card of a company shows two numbers next to its market cap:

- **P/E** is the price divided by the yearly earnings for one share. At 10, the price is ten years of earnings. It is missing after a loss.
- **Dividend yield** is what the company paid in a year, in percent of the price, before tax.

The button **Fundamentals** opens [a window with the numbers behind them](#the-business-of-a-company). Use P/E, earnings and the yield in [scripts](../parser/docs.md#dividends-and-results) too, to find companies or to test a strategy.

### The business of a company
Open it with **Fundamentals** on the card of a company, in the details of a holding in the portfolio, with the small bars next to a symbol in the results of a script, or with the key `0` for the company on the chart.

| Tab | What it shows |
| --- | --- |
| **Overview** | The most important numbers of today, and how the business has grown |
| **Valuation** | P/E, P/B, EV/EBITDA, yields: today and at the end of each past year |
| **Results** | Revenue, profit, margins and cash |
| **Balance sheet** | What the company has, what it owes, and how safe that is |
| **Dividends** | By year, the share of the profit, and every single one |
| **Comparison** | The company next to its own past, and next to up to four others |
| **Fair value** | A calculator for the price that would be right today |
| **Owners** | [Who owns the company](#owners) and who decides |
| **News** | [Articles and announcements](#news) about the company |
| **About the company** | A description, its reports as PDF and its latest announcements |

- **Click a row** to see what the number means, and a chart of it over the years.
- **Click a year** to open the yearly report that the numbers come from.
- **Show the whole statement** lists every line of the report.
- **Correct the numbers** lets you click any number and type in another one. It gets a star, and the app never changes it. **Back to the number of the report** takes it back. Here you can also add a year.

The numbers are for the whole group and for whole years, from the official yearly reports, mostly since 2019 or 2020. Reports of quarters are only linked. Banks and insurers have other rows, because debt is their business. Of 14 companies in Zagreb there is no report that a computer can read, so you can only type their numbers in.

#### The score
**Overview** starts with a score in four parts: price, growth, safety and dividends. Each has five rules, and a rule that is met gives a point. Click a part to read its rules, with the number that decided each one.

| Part | Rules |
| --- | --- |
| **Price** | P/E below 15, P/E lower than usual, P/B below 1.5, EV/EBITDA below 8, free cash flow at least 5% of the price |
| **Growth** | Revenue and net profit grew in the last year, revenue grew by at least 3% and net profit by at least 5% a year, return on equity at least 10% |
| **Safety** | Equity at least 40% of everything, net debt below 3 years of EBITDA, current ratio above 1, no year with a loss, free cash flow above zero |
| **Dividends** | Yield at least 3%, yield at least 5%, paid in each of the last 5 years, higher than 3 years before, at most 75% of the profit |

Banks and insurers have their own rules for price and safety. For example, a bank needs equity of 8% and not 40%.

A rule whose number is missing doesn't count, so a score can be 12 of 17. A part with fewer than three known rules has no score. The rules are the same for very different companies, so use the score to start looking, not to decide.

**What stands out** says the most important things in sentences, such as a debt that is high or a dividend that was lowered. These follow from fixed rules too, not from the AI. Click one to see its numbers.

#### Explain it
With an [AI model](#ai-chat) the page **Overview** has the button **Explain it**. The AI on your computer then says in a few sentences how the business is doing, how safe it is, and whether the price is high or low compared with its past. Under **Where this comes from** are the numbers it got. The app marks every number that isn't among them. It is an explanation and no advice.

#### Ask about the company
With an AI model there is also a chat in this window, next to the numbers. **Ask the AI** hides and shows it. On a phone, **Ask** opens it in place of the numbers, and any tab brings them back.

- **It already has the numbers:** the last five years, what the company costs, its score and what stands out. So you can just ask *"Is it expensive?"* or *"Can it keep paying its dividend?"*
- **It can look up more:** *"And compared with Petrol?"*, prices, or what you own.
- **Every company has its own conversations.** The older ones are behind the clock.
- **Scripts and purchases** work as in the [other chats](#ai-chat). **Run** closes the window and shows the result.

#### My position
If you own the company, **Overview** also shows your part of its yearly profit, and P/E and the dividend yield at the price that you paid. Amounts stay hidden if you hid them in the portfolio.

#### Owners
The tab **Owners** shows a pie chart of the owners, and a list with the part of each and what it is worth today. Point at a slice or a line to find it in the other. The smallest owners share one slice. **Overview** has the same chart with the first five. The list comes from the newest yearly report that names them, and its date and a link to the report are above it.

- **Who decides** says whether one owner, or the state with everything it owns, has more than half of the votes. Shares that the company bought back have no vote, so they don't count here.
- **By kind of owner** adds up the state, pension funds, companies, people and others.
- **Bank account for clients** means that a bank or broker holds the shares for others. Who they are isn't public.
- **Everyone else** is the part that the report doesn't explain.
- **Your part** appears if you own shares of it.
- **Announced since then** has links to later announcements about changed voting rights. The list itself stays as it was in the report.

The lists come with the app, so new ones arrive with an update of the app and not by themselves. All Slovenian companies have one. Some Croatian companies have none, because they have no recent report that a computer can read. For Croatian companies, a link opens the Croatian share register, which shows the ten largest accounts of today.

#### Comparison
Choose a company from the list, or one of the same sector. The app remembers your choice for each company. The column **usually** is the middle value of the company's past years, and a tick marks the best number of a row. Under **Valuation**, a dashed line in the chart shows the same.

#### Fair value
Type in how fast you think earnings will grow, for how many years, which P/E the company will have then, and what return you want. The app starts with careful numbers from the past. You get a price for today, the growth that the real price expects, and a table of what happens if you are wrong. Dividends are not counted.

### Dividends and earnings per share
**The app comes with past dividends and earnings per share** of 36 companies: for Slovenian ones mostly since 2014 to 2018, for Croatian ones since 2021. It looks for new dividends and yearly results by itself, on the websites of the exchanges.

**Add or correct one** in the tabs Dividends and Results. Three things matter:

1. Type the earnings **per share**, of the whole group. Yearly reports call it "basic earnings per share".
2. The day of publishing decides from when scripts may know the number.
3. Type it as it was written at the time. The app converts it after a share split.

What you typed in, changed or deleted stays as you left it.

> [!NOTE]
> These dividends are not added to your portfolio, because the app doesn't know what you really got after tax. Type those in as an entry.

## Gold and silver

Daily prices in euros since 2015. Search for them, open the list "Gold and silver", or use `GOLD` and `SILVER` in scripts. They have no volume, and a screen of all `stocks` leaves them out.

- **Ounce or gram:** choose it in **Settings > Weight of gold and silver**. One troy ounce is 31.1 grams. In the portfolio you can choose for every entry, and the history shows it as you typed it.
- **Where the price comes from:** futures traded in New York, turned from dollars into euros at the rate of the same day. Coins and small bars cost more in a shop.
- **Older silver is less exact.** Some days from before about two years ago have only one price.
- The source is Yahoo Finance, which is free and without a guarantee. If it stops working, everything already saved stays.

## On your phone

1. Start the app on your computer, and leave it on.
2. Connect the phone to the same Wi-Fi.
3. Open **Settings > Open on your phone** and scan the code with the camera.

Away from home, install [Tailscale](https://tailscale.com) on both devices.

> [!WARNING]
> The app has no password. Don't open its port to the internet.

## Look and language

- **Layouts:** Market describes the chart with a sentence and shows all companies on top. Classic has a toolbar and straight sides. Both use the same charts, lists and drawings. Phones start with Classic and keep their own choice.
- **Focus:** charts first, or [the business of the companies](#the-fundamentals-focus) first.
- **Themes:** nine light and ten dark ones, from quiet to loud. Paper, Black and Graphite use green and red for prices. "Same as my computer" switches between Adriatic and Black.
- **Glass bubbles** make the Market layout see-through and shiny, in the colors of any theme.
- **Broker fees** in **Settings** are for strategy tests. They don't change your portfolio.
- **Language:** English or Slovenian, for every device separately. Descriptions of companies are only in English.
- **Sizes:** drag any line between two parts of the page. Double-click it for the normal size, or use **Settings > Reset sizes**.

## Keyboard

| Key | What it does |
| --- | --- |
| Any letter | Find a company |
| `1` to `5` | Daily, weekly, monthly, quarterly, yearly candles |
| `0` | Fundamentals of the company on the chart |
| `Shift` + `Enter` | Run the script |
| `Ctrl` + `Space` | Show what can be written in the script |
| `Delete` | Remove the selected drawing |
| `Escape` | Stop drawing, or go back from the page of a company to the table |
| `Tab`, then arrows | Move a line between two parts of the page |

## Prices and your data

New prices are downloaded when you start the app, every hour while it is open, and with the refresh button. Without internet, the app works with what it has.

Prices, portfolios, lists and drawings are in a database on your computer. Nobody else sees them.

### Backup and moving to another computer
The code is on GitHub, but your portfolio is not. Save a copy now and then. In a terminal:

```text
pg_dump stocks_monitor > stocks-backup.sql
```

On the new computer, before you start the app for the first time:

```text
createdb stocks_monitor
psql stocks_monitor < stocks-backup.sql
```

If PostgreSQL asks for a login, add `-h localhost -U` and your user name to each command, as in `pg_dump -h localhost -U postgres stocks_monitor > stocks-backup.sql`.

### Settings in a file
These go in `backend/.env`. Start the app again after a change.

| Line | What it does |
| --- | --- |
| `SHOW_ONLY=si` | Shows only Slovenia (`hr` for Croatia). Prices of both are still saved |
| `FOCUS=fundamentals` | Keeps the app in the [fundamentals focus](#the-fundamentals-focus) (`technical` for the one with charts). The switch on the page and in the settings is then hidden. Without this line it is there |
| `SHOW_BRANDING=true` and `BRANDING_NAME=My Stocks` | Shows your own name on the pages |
| `AI_MODEL=gemma4:12b` | Turns on [the AI](#ai-chat), with this model |
| `AI_THINK=true` | Lets the AI think before it answers. Slower, and often better |
| `AI_URL=http://192.168.1.20:11434` | Only if Ollama runs on another computer |
| `AI_CONTEXT=16384` | How much the AI can read at once. More needs more memory of the graphics card |
| `DB_USER=...` and `DB_PASSWORD=...` | The login for PostgreSQL |

## Problems and answers

**A price is from yesterday or older.** On weekends and holidays nothing is traded, and some companies trade only on some days. Otherwise press the refresh button. What failed to download is tried again within an hour.

**A company has a short history.** The app can only show what the exchange publishes. Companies that were listed recently have few prices, and the long indicators have nothing to draw yet.

**A company has no P/E or dividend yield.** It had a loss, or the app has no source for it. Open **Fundamentals** on its card, and add the earnings per share under **Results** or the dividend under **Dividends**.

**The portfolio says that a purchase is missing.** You sold more shares than you had on that day. Look for a missing purchase, a wrong date or a share split.

**The portfolio says that a deposit is missing.** With **Track cash** on, you spent more than you put in. Add the deposit, or turn off **Track cash**.

**The phone can't open the page.** Check that both are on the same Wi-Fi, not on a guest network, and that the computer isn't asleep. A firewall on the computer may have to allow port 3000.

**"Ollama is not running".** Start the Ollama program, then press **Try again** in the chat.

**The AI is very slow.** The model is probably too large for your graphics card, so a part of it runs on the processor. `ollama ps` in a terminal shows it. Take a smaller model.

**"PostgreSQL is not running".** Start it and run the app again. On Linux: `sudo systemctl start postgresql`.

**A script finds nothing, or too much.** See [When something goes wrong](../parser/docs.md#when-something-goes-wrong).
