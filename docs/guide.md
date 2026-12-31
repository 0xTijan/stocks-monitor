# Guide

## Two page layouts
Choose one in **Settings** (the gear).

- **Market:** all companies on one line at the top, and the chart described as a sentence.
- **Classic:** the chart first, with a toolbar above it, drawing tools on the left and the companies on the right.

Both show the same charts, lists and drawings, so you can switch at any time.

## Themes
**Settings** has four light themes (Adriatic, Paper, Karst, Lavender) and four dark ones (Night sea, Graphite, Pine, Teran). Paper and Graphite use green for rising and red for falling prices. "Same as my computer" switches between Adriatic and Night sea.

**Glass bubbles** makes the Market layout see-through, rounder and shinier, in the colors of the chosen theme.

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
- The small marks below the line show how the main indexes are doing.

## The chart
In the Market layout, every underlined word of the sentence opens a menu. In the Classic layout the same choices are in the toolbar.

- Hollow candles rise, solid candles fall. Their colors depend on the theme.
- Drag the window in the strip below the chart to move through the years. Drag its edges to zoom.
- **Compare** draws the companies as lines, with the change in percent since the first visible day. Your indicators and chart style are hidden meanwhile, and return when you remove the comparison.
- For a ratio, search for two symbols with a slash: `KRKG / SBITOP`.
- **Draw** has lines, rectangles, Fibonacci levels, text and a measuring tool. Drawings are saved per symbol.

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
