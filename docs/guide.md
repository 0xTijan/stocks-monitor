# Guide

## Two page layouts
Choose one in **Settings** (the gear).

- **Market:** all companies on one line at the top, and the chart described as a sentence.
- **Classic:** the chart first, with a toolbar above it, drawing tools on the left and the companies on the right. Its buttons and panels have straight sides.

Both show the same charts, lists and drawings, so you can switch at any time.

## Language
Choose English or Slovenian in **Settings**. Numbers, dates and this documentation change too. The descriptions of the companies are only in English. Every device remembers its own language.

## Themes
**Settings** has nine light themes and ten dark ones. The quiet ones are Adriatic, Paper, Karst, Lavender, Night sea, Black, Graphite, Pine and Teran. The loud ones have a pattern behind the page: Soča, Honeycomb, Riso, Spritz, Blueprint, Phosphor, Neon, Licitar, White gold and Black gold. Paper, Black and Graphite use green for rising and red for falling prices. "Same as my computer" switches between Adriatic and Black.

**Glass bubbles** makes the Market layout see-through, rounder and shinier, in the colors of the chosen theme.

## On your phone
Choose **Settings > Open on your phone** and scan the code with the phone's camera. The phone must be on the same Wi-Fi, and the computer must stay on. Away from home, use Tailscale on both devices.

## Sizes
Drag any line between two parts of the page to resize them: the market, the companies, the company details, the chart, its indicator panels and history strip, the script and its help. In the Classic layout, drag the drawing tools wider to see their names.

- Double-click a line for the normal size. The lines between the price and the indicators have no double-click.
- With the keyboard, move to a line with `Tab` and use the arrow keys.
- **Settings > Reset sizes** puts everything back.

## The market line
Every logo is a company. Its place shows how it is doing, by the order you choose after "The market by": the day's change, a year, the distance from the all-time high, low volatility, RSI, or your own formula such as `EMA(20) / EMA(100)`.

- Click a logo to open its chart.
- The all-time high is the highest close of all prices saved in the app. A fall to a third, a quarter and so on in one day counts as a stock split, so older prices are divided to match.
- Low volatility uses `BBWP(13, 252)`, from 0 to 100. The quietest companies are on the right, and first in the list.
- Companies outside the chosen list fade. After a screen, only the matches stay in color.
- A few extreme values wait at the edge of the line. Point at a logo for its exact value.
- The small marks below the line show how the main indexes, gold and silver are doing.

## The chart
In the Market layout, every underlined word of the sentence opens a menu. In the Classic layout the same choices are in the toolbar.

- Hollow candles rise, solid candles fall. Their colors depend on the theme.
- Drag the window in the strip below the chart to move through the years. Drag its edges to zoom.
- **Compare** draws the companies as lines, with the change in percent since the first visible day. Your indicators and chart style are hidden meanwhile, and return when you remove the comparison.
- For a ratio, search for two symbols with a slash: `KRKG / SBITOP`.
- **Draw** has lines, rectangles, Fibonacci levels, text and a measuring tool. Drawings are saved per symbol.

## Gold and silver
Both have daily prices in euros since 2015. Find them with the search, in the list "Gold and silver", or as `GOLD` and `SILVER` in scripts. Charts, indicators, comparisons and ratios such as `GOLD / SILVER` work as for a company, but there is no volume.

- **Settings > Weight of gold and silver** switches between troy ounces (31.1 g) and grams. Prices, your purchases and your drawings all change with it.
- The price comes from the futures traded in New York, in dollars, turned into euros at the rate of the same day. It can differ a little from the prices you see elsewhere, and coins and small bars cost more in a shop.
- The prices come from Yahoo Finance, a free source without a guarantee. If it stops working, everything already saved stays.
- Older candles of silver, from before about two years ago, are less exact: some days have only one price.
- They are not among the companies, so a screen of all `stocks` leaves them out.

## Portfolio
Open it with the **Portfolio** button. Type in what you bought, sold and received, and the app follows the value with the saved prices.

- **Several portfolios:** make one for each broker or family member. "All portfolios" adds them together.
- **The chart:** choose an area, a line or candles, and open it full screen. A candle covers a day, a week or a month of the value at the end of each day. Deposits and withdrawals show as a gap between candles, so a candle is what you really gained or lost.
- **Cash:** with **Track cash** on, enter deposits and withdrawals too. The app tells you when a deposit seems to be missing. With it off, only the companies count.
- **How it is split:** the pie shows companies, sectors or countries. With more than eight, the smallest share one slice, and the list still has each of them.
- **Average price:** every purchase and its fees go into one average. The profit of a sale is measured against it.
- **Free shares:** enter them as a purchase with the price 0. They count as profit in euros, but do not lift the percentage.
- **Gold and silver:** enter them as a purchase, with the weight and the price of one ounce or gram. Choose **Ounces** or **Grams** in the window, whatever the setting is. The history shows each entry as you typed it.
- **Return:** the percentage leaves out the effect of money you add or take out, so you can compare it with an index. The yearly return on your money does count when and how much you put in.
- **Before 2023** you can type Croatian prices in kuna. They become euros at the official rate, 7.5345.
- **Share splits:** the app finds most of them and corrects your number of shares, shown in the history. Add the others yourself with **Share split**, such as when ten shares become one.
- **On the charts:** purchases, sales, dividends and your average price are marked. Turn this off in **Settings**. Companies you own have a dot on the market line, and their own list, "My holdings".
- **In scripts:** `portfolio` means the companies you own, as in `FILTER(items=[portfolio], conditions=[RSI(14) > 70])`.
- The eye next to the total hides all amounts. **Export** saves all entries as a file for Excel.

The portfolio always counts everything you own, also when `SHOW_ONLY` hides one country from the rest of the app.

## Lists and saved charts
- Create your own lists from the menu above the companies.
- **Layouts** saves the current chart: symbol, candles, indicators and visible dates.

## Keyboard
| Key | What it does |
| --- | --- |
| Any letter | Find a company |
| `1` to `5` | Daily, weekly, monthly, quarterly, yearly candles |
| `Delete` | Remove the selected drawing |
| `Escape` | Stop drawing |
| `Shift` + `Enter` | Run the script |

## Prices
New prices are downloaded when you start the app, every hour while it is open, and with the refresh button. Everything is stored in the database on your computer.
