# allfluencetrading.com

Source of the All Fluence Trading website, served by GitHub Pages from `main`.

- `/` — the home page, with a half for each product: the AFT Trading Bots (`/trading-bots/`) and the membership (`/master-trader/`).
- `/master-trader/` — landing page for the membership (MNQ Master Trader, MGC Master Trader, The All Fluence indicator, six-chapter course, premium Discord). Checkout on Whop.
- `/trading-bots/costs/` — "What it really costs": the first 90 days of a plan or a strategy, month by month, and beside the sum the account balance its backtest needed.
- `/trading-bots/billing/` — "Billing, access and canceling" for the bots.
- `/trading-bots/strategies/<slug>/` — one generated page for each released strategy (see Strategy pages).
- `/challenge/` — The AFT Challenge, the free paper-trading consistency program ("Never let a green day turn red"); `/challenge/tracker/` is its tracker, one page to print or save (`noindex`).
- `/legal/` — risk disclosure, terms, privacy.

The runbook (how to edit copy, swap testimonials, change links or prices, read the tracking events) and the planning notes are kept outside this public repository; ask the site owner.

Facts for AI assistants and search engines live in `llms.txt`, `llms-full.txt` and `agents.md` (plus the JSON-LD in `index.html`, `master-trader/index.html` and `trading-bots/index.html`); change them with any price, trial or product change. The Whop rating is stated in `master-trader/index.html` in `#proof` only (the score and the review count with its "as of" date; the link under it, "All reviews on Whop", carries no count) and in the `Reviews:` line of `llms.txt` and `llms-full.txt`: change them together, date included. The page's JSON-LD carries no `aggregateRating`, and none is to be added: the ratings are collected on Whop, not on this site.

Quick edits: links and the Pixel ID are in `config.js`. The price and the trial terms are stated in full in `master-trader/index.html` (the pricing fine print, the FAQ and its JSON-LD, the Offer JSON-LD), `legal/index.html`, `welcome/index.html`, `llms.txt`, `llms-full.txt` and `agents.md`, and outside this repository in the Whop product page's description and FAQ and in the VSL; and in short lines in `master-trader/index.html`: the meta, OG and Twitter descriptions, the hero, every trial button (the top bar's and the sticky one say "14 days free, then $100/mo"), the two fine lines under the buttons (`.cta-fine`: "Free for 14 days. After that, $100 a month until you cancel."), the course section and the pricing card's billing line; and in `challenge/index.html`: the membership link's words and the fine line under that paragraph. Change them all together. The `plan` values in `config.js` feed Pixel event values only.

The bots' prices, trial length and FAQ are also stated in the JSON-LD in the `<head>` of `trading-bots/index.html` (a breadcrumb, a Product with one Offer each for Supreme, Ultimate and Lifetime, and an FAQPage). Change them all together with the page: an Offer's price and description with its plan card, the fine print under the cards and `bots-config.js` (`trialDays`); an FAQ pair with its `<details>` in `.bx-faq`, word for word, with the trial's days written as a number. Select has no Offer there while it holds no released strategy. The JSON-LD carries no `aggregateRating`, no review, no image and no backtest figure, and none is to be added. `trading-bots/leaderboard/index.html` and `trading-bots/strategies/index.html` carry a breadcrumb only.

## Cache token

Every local stylesheet and script is linked with the same `?v=<n>` on every page (`?v=85` today), `/style.css`, `/config.js` and `/tracking.js` included, so a page read fresh never pairs a new file with an older cached one. On every push that changes a `.css` or `.js` file, or `trading-bots/data/catalog.js`, raise the number everywhere in one find-and-replace over the `.html` files, `?v=N` to `?v=N+1`, and where a script loads a file itself: the `V` constant at the top of `trading-bots/setup/guide-tools.js`, and the `V` constant beside `data()` in `trading-bots/cart.js`. `trading-bots/bots.js`, `trading-bots/strategies/strategies.js`, `trading-bots/costs/index.html` and `trading-bots/calculator/calc.js` ask for each strategy record with the token of their own script address (the `?v=` they were loaded with), so they hold no constant to raise and a record is never cached under two addresses. The publisher does not raise it yet: after a publish that rewrites `catalog.js`, raise it by hand in the same commit.

## Shared footer and skip link

Every page but the home and membership pages ends in the same footer (`<footer class="sf">`: three link columns, the page's own risk paragraph, the copyright line), copied by hand; only the Discord link's `data-name` and the risk paragraph differ from page to page (the first column has "What it really costs" after Risk calculator, the third "Billing, access and canceling" after the bots terms; `404.html` and `legal/index.html` carry the footer without a risk paragraph, and the redirect stubs carry no footer), and the YouTube link is only in the footer of the pages that already linked the channel (plans and challenge). The home and membership pages keep their own footer with the same links. Every page starts with the same skip link (`<a class="skip" href="#main">`) and has one `<main id="main">`. The styles for both are one block, between `/* shared: begin` and `/* shared: end */`, kept byte for byte the same in `style.css`, `trading-bots/nav.css` (the setup pages do not load `style.css`) and the `<style>` of `challenge/index.html` (it loads neither). Change all three together.

## Anchor offsets

The sticky top bar is 65 px tall. `/style.css` keeps 76 px clear under it for every link target and every control that takes keyboard focus (`html{scroll-padding-top:76px}`), on every page that loads it, the bots pages included. A `scroll-margin-top` in `trading-bots/leaderboard/leaderboard.css` or `trading-bots/strategies/strategies.css` is therefore only what a target, or a control that takes focus, needs beyond those 76 px (the leaderboard's month picker, the Library's pinned search row and table head). The two setup pages do not load `style.css` and set their own `scroll-padding-top` in their `<style>`; `/legal/` keeps 84 px through an 8 px margin in `style.css`.

## Cart and thanks page

- An add from a page updates the count in the top bar and the bar at the bottom of the page. The cart panel opens by itself only when the add has something to read before checkout: an item that was replaced or came out of the cart, two items that take the same trades (with the buttons to remove one or keep both), or the Lifetime question. A plan that costs less than the items in the cart is one line in the bottom bar on the plans page and the Strategy Library, and stands in the panel with its Switch button when the panel is opened.
- `/trading-bots/?add=<plan id or strategy slug>` puts that item in the cart by the same rules as its button, and `#cart` opens the panel: `/trading-bots/?add=supreme#cart`. Only what is on sale is added; both parts leave the address once used. A link in the panel to a part of the page it stands on closes the panel.
- The bar at the bottom of the plans page is on screen while the cart holds something, while a strategy is open, and once the visitor has scrolled past the plans. Otherwise it is out of the way (`is-away`, set by `cart.js`).
- When to start the other companies' free trials is said the same way in the cart (above Checkout), on the thanks page and in the setup guide: on the day the strategy appears, not before. Change the three together.
- `trading-bots/thanks/index.html` is neutral as written ("After checkout": four steps (claim, find, a first look, set up) and a way back to the plans and the cart), which is what a visit with no status gets. Its script turns it into the thank-you ("You're in.") for a finished checkout, the bank wire block for a Lifetime order, or the retry block for a failed or canceled one.
- The sentence about access ("Access can take a while to appear after you submit your username.") is the same on the thanks page, in the setup guide (`#need-bot`), in the cart's "After checkout" list and on the billing page. It names no way access is given and no time. Change the four together.

## Accounts: one rule, the same words

"Run one strategy per market in an account. At a prop firm, run only one index strategy (MNQ, MES, MYM or M2K): several can accidentally hedge each other. A gold or Bitcoin strategy can run beside it." and "Follow the firm's own rules, and run only one index strategy (MNQ, MES, MYM or M2K) per prop firm: ..." stand in: the plans page (`#faq-prop` with its JSON-LD twin, and "How the plans fit together"), the setup guide (`#several`), the thanks page, the costs page, every strategy page ("Running it"), the Library's comparison (`ONE_EACH` in `strategies.js`) and, in other words, the calculator (`GROUPS` in `calc.js` and the hint under its pickers). A combined script counts as one strategy.

## Plans page: what shows at first

Four switches, each on its own:

- `cardsShown` in `trading-bots/bots-config.js`: how many strategy cards stand on the plans page, in the grid's own order. `0` (today) = every card, coming soon included. With a number, the other released ones open with a button under the grid, coming-soon strategies are in the Strategy Library only, and the questions (`.bx-faq`) stand under the cards in a section of their own (`bots.js`).
- `foldSoon`: `true` = a plan card's coming-soon strategies stand behind one line at the end of its list; `false` (today) = in the list, each with its asterisk.
- `closedPlanRow`: `true` = a plan that is not open yet (no released strategy, with `sellUnreleasedTiers: false`) is one thin row under the open plans; `false` (today) = a card in the plans' order.
- The class `tops-first` on `<main>` in `trading-bots/index.html` (there today) puts the Top strategies block over the hero from 900 px (one rule in `bots.css`). Without it the hero with the replay stands first at every width, as it does in the markup.

The other companies' prices in "What it costs to run" and on `/trading-bots/costs/` are `otherCosts` in `bots-config.js`, with the day they were read. The costs page prints them to the cent; the plans page rounds one with cents to whole dollars and says "about". Read TradingView's, its CME data's and CrossTrade's price pages again every few months, and change the amounts and the day together.

"Tell me when it opens" (a closed plan, a coming-soon strategy) is an email link with its subject written (`tellLink()` in `bots.js`). There is no form.

A combined strategy's chip gives the number of strategies the catalog lists for it. `NO_COUNT` in `bots.js` names the scripts whose chip, comparison line and replay say "several" in place of a number; the strategy pages follow the same list.

After new data, read these typed sentences again: "most trades opened outside 9:30 to 16:00" (FAQ, and its JSON-LD twin), "2 ticks on almost all" and "$0.75 per contract, each way" (`#limits`, the costs box), "the released strategies tell the test to fill them only when price goes at least one tick past that price", and "Almost every month in these tests is positive".

## Records: How it trades, the months and the week

- `trading-bots/data/extras.js` (`window.AFT_BOTS_EXTRA`) fills "How it trades" in every full record, on the plans page, in the Library and on the strategy pages. Each entry names the trade list it was counted from (`r`, the first letters of its SHA-256). It shows only when the record's own `source.trade_list_sha256` starts with it, and never on a low drawdown record.
- `trading-bots/data/months.js` (`window.AFT_BOTS_MONTHS`) is what the leaderboard reads, with `catalog.js`: the ranking, the count in profit and the worst day are worked out on the page, and a strategy with no entry is not on the boards. It also fills "Worst of the week" under the latest-week board of the plans page, only when every record there has an entry with the catalog's last day and run date.
- Both are generated and go up in the same push as new records. A page that does not load a file itself gets it through `lib()` in `bots.js`, with the script's own cache token.

## Strategy Library

- Compare: `/trading-bots/strategies/?vs=<slug>#<slug>` opens the strategy after the # with the one in `vs` beside it. With `mode=low` both columns are the low drawdown records, and the long and short split and the hours of the day are left out.
- Search: every typed word has to begin a word of a strategy's name, market, plan or type, or of the market's other names (`ALSO` in `strategies.js`). A price or a limit ("697", "under 700") also works. Words that are no strategy's name lead somewhere through the list `DOORS` in `strategies.js`. An empty list always offers one step besides "Clear all".
- "Every released strategy by name" under the table is generated with the strategy pages, between `<!-- strategy list -->` and `<!-- /strategy list -->`; never edit it by hand. A record shows the link to its strategy's own page only when that list links to the page.

## Strategy pages

Every released strategy has its own page, `/trading-bots/strategies/<slug>/`, unless it is held back: then it has no page, and every link goes to its record in the Strategy Library. A page of the site that links to a strategy therefore uses `/trading-bots/strategies/#<slug>`. The pages are generated from `trading-bots/data/` (`catalog.js`, `<slug>.json`, `extras.js`, `lowdd.js`, `replay.js`) and `trading-bots/bots-config.js`; never edit one by hand. New records remake them all, and the page of a strategy that is no longer released is taken away. The same run writes the pages' entries in `sitemap.xml`, whose `lastmod` is the record's run date.

- The head, the top bar, the skip link, the footer, the full hypothetical-performance statement, the link picture and the cache token are copied from `trading-bots/strategies/index.html`. After any change to those parts there, make the pages again. That page must keep one top bar, one footer with its year script right after it, one `#hypo` paragraph, one JSON-LD block and one cache token, or the pages are not made.
- Their own styles are in `trading-bots/strategies/page.css` (every rule starts `sp-`); everything else comes from `style.css`, `bots.css`, `nav.css` and `cart.css`. They load no `bots.js`.
- "Hypothetical backtest" stands first and large, over every figure. The JSON-LD is a breadcrumb only and carries no figure, and none is to be added. The page's description says backtest and holds no dollar figure.
- The hard days are worked out by the same steps as `hardDays()` in `bots.js`: change the two together. The wording of the commission and of "How it trades" follows `bots.js` too.
- "Watch its trades" is shown only when the chart replay holds the strategy. Low drawdown mode shows figures and no curve.
- Under 1000 px the site's bar at the foot of the screen offers the strategy through `cart.js` (`AFT_CART.bar(slug)`) and rests while the price card's button is on screen. From 1000 px the price card stays beside the record and there is no bar.

## Costs page and billing page

`trading-bots/costs/index.html` holds no typed AFT price and no figure from a record. The list, the names and AFT's prices come from `trading-bots/data/catalog.js`; what is on sale, the trial's length and the other companies' prices come from `trading-bots/bots-config.js`. CrossTrade's Pro plan (`crosstradePro`) is counted when more than one account is chosen, because its trade copier needs it. The balance is the calculator's "starting balance needed" for that strategy alone, at 1×, from its first day: its max drawdown plus the margin for its most contracts (`need()` in the page; `liveRun()` and `liveMargin()` in `trading-bots/calculator/calc.js`). Change the two together, and `MARGIN` with `MPM` (the margin per micro contract). A record that does not load shows "Not available". No contract count is shown. The address keeps the choice: `#s=<slug>` for a strategy, `#p=<plan>&s=<slug>` for a plan and the strategy run first, and `&n=<accounts>` (1 to 5).

`trading-bots/billing/index.html` only repeats what `/legal/#bots-terms`, the plans page's FAQ, the cart, the thanks page and the setup guide's `#cancel` say. Change it with them.

## Setup guides

- `trading-bots/setup/calendar.js` writes every calendar file (`window.AFT_CAL`): the two reminders in the setup guide (`guide-tools.js`) and the trial reminder on the thanks page, for the day two days before the end that `trialDays` gives. The files are made in the browser and nothing is sent.
- Kept by hand in the setup guide, to be checked against the scripts at every new version: the date in the banner, in "Updates" and in `#new-version`; the start rule in `#alert-start`; the names of the settings in step 5; the two messages of the red box in `#ts-redbox`; the early-close times and the last year they cover in `#holidays`.
- The note above the videos (`#video-gaps`) lists what the recordings leave out; under 700 px it is one closed line. Take it away when new recordings are up.
- Links from other pages use `#several`, `#daily`, `#stop`, `#ts-quiet`, `#need-tv`, `#need-broker`, `#get-these`, `#step-2`, `#step-4`, `#step-5`, `#move`, `#cancel`, `#ts-mismatch`, `#watch` and, in the copy trading guide, `#monitor-1`: keep these ids. A tick is stored as the list's place and the line's number (`step-5:3`), so add a line to a tick list at its end only.

## Share pictures

`/` uses `assets/og-home.png` and `/challenge/` uses `assets/og-challenge.png`; the calculator uses `trading-bots/calculator/share-three-rules.png`. The three are fixed pictures with no figure on them, so new records never change them.

## Publish checklist

Before every publish:

- No person's name and no internal work notes in a served file (who asked for a change, sales reasoning, row or ticket ids, tool names). Run this from the site root with the owner's first name in place of `NAME`; the name is not written in this repository. It must print nothing:

  ```
  grep -rniE "NAME|owner's (ask|word)|at the owner|pitched|his phone|row E[0-9]" --include="*.html" --include="*.css" --include="*.js" --include="*.json" --include="*.txt" --include="*.xml" --include="agents.md" .
  ```

  The handle `shogotrades` is used on purpose and stays.
- `trading-bots/data/catalog.js`: the block of figures is generated and never edited by hand. The header comment above it is hand-kept: no row ids, tool names or names in it.
- `llms.txt`, `llms-full.txt` and `agents.md`: the publisher rewrites one line in each, the one that starts `- AFT Strategy Library (`. Every other line is kept by hand and is left alone by a publish. The leaderboard sentence in each (ranked by return on drawdown, with each month's profit shown) is one of the hand-kept lines: keep it in step with `trading-bots/leaderboard/index.html`. If the publisher is ever given more of these files to write, the same wording has to go into its template first, or a publish will overwrite it.
- `sitemap.xml` holds `loc` and `lastmod` only. The publisher stamps the `/trading-bots/` and `/trading-bots/strategies/` entries with its run date each time it changes a file. `/trading-bots/leaderboard/` is stamped with them. Any hand edit to a page updates that page's `lastmod`.
- `legal/index.html`: set "Last updated" to the publish date whenever the page changes.
- `trading-bots/data/lowdd.js` is generated; its two header lines come from the generator, so change them there.

## Release checklist

When a strategy loses `coming_soon` in the catalog:

- The Select card opens by itself (its thin row, with `closedPlanRow` on, turns into a plan card), and the line "On sale today" names Select.
- The first Select strategy to be released: put the Select link back at the head of the two noscript checkout lines, in `trading-bots/index.html` and `trading-bots/strategies/index.html` ("Without JavaScript the cart does not open. Check out one plan on Whop: ..."). It was taken out while Select held no released strategy. Use the `select` checkout address from `trading-bots/bots-config.js` and `data-name="bots-noscript-select"`, in the same form as the Supreme link beside it.
- The Select card's note, the cart's warning and the closed state come from the catalog and clear themselves when a Select strategy is released. `sellUnreleasedTiers` in `trading-bots/bots-config.js` is the switch: true = a plan with no released strategy stays purchasable and carries its warning; false = it cannot be added to the cart until one is released.
- The first Select strategy to be released: delete the sentence "No Select strategy is released yet: its strategies are marked coming soon, with no release date." from `llms.txt`, `llms-full.txt` and `agents.md`.
- The first Select strategy to be released: put Select back in the sentences that name the open plans ("Supreme, Ultimate and every single strategy") in `trading-bots/index.html`: the trial answer and the cancel answer of the FAQ, their JSON-LD twins and the fine print under the plans. `master-trader/index.html`, `llms.txt`, `llms-full.txt` and `agents.md` say "every open monthly plan" and need no change.

## Calculator records

`trading-bots/calculator/calc.js` fills its pickers from `trading-bots/data/catalog.js` (names, markets, figures, parts and prices) and `trading-bots/data/lowdd.js` (the list of low drawdown records), and fetches only the chosen strategy's record, plus any the address names, before it draws the first result. The other records are fetched, four at a time, only when "Compare all" is opened; a Live account pick fetches its own record. Each request carries the `?v=` value `calc.js` was loaded with. A record that does not load, or has no usable `day_paths` and `day_paths_alt`, is listed as "<name> (no record)" and cannot be chosen. No figure is typed in the page: new data files are enough to change every result.

- The size control beside every strategy picker offers "Low drawdown", 1×, 2×, 3×, 4× and 5×. 1× is the tested size. Low drawdown replays `trading-bots/data/lowdd/<slug>.json` instead; it cannot be chosen for a strategy that is not in `lowdd.js`. The calculator draws its charts for it as for any size; the plan cards, the Library and the strategy pages show its figures only. With no strategy in `lowdd.js` the choice is not offered.
- Address keys, which keep their meaning for good because addresses are shared. Prop firm account: `s` strategy, `m=low` low drawdown mode, `k` kind of loss limit, `t` target, `l` loss limit, `dl` daily loss limit, `c` the consistency rule that stops the day at a share of the target, `cb` the best day's largest share of the total profit, `md` required days, `mc` most micros the account allows, `x` multiplier, `v=compare`, `w` the strategies of the other groups and `wx` their sizes in the same order (`low`, or 1 to 5; without `wx` they take the first strategy's size). Live account: `a=live`, `ls` the strategies, `lx` their sizes in the same order, `ld` start date, `lb` starting balance, `x` plus a market's code (older links: the multiplier of that market's strategy), `mm` margin per micro, `oc` other monthly costs.
- Several strategies in one account. Prop firm account: a picker for each group in `GROUPS` (`calc.js`), index (MNQ, MES, MYM, M2K), gold (MGC) and Bitcoin (MBT), each with None (`syncWith()`, `setWith()`). Live account: a picker for each market, all shown from the start (`slots()`, `drawLegs()`), so all four index markets, gold and Bitcoin can be in one account; two strategies on one market can close each other's trades.
- The Live account's figures: net profit, max drawdown, return on drawdown (above or below the best of its strategies alone, `roddStat()`), the average day, week and month, the best and worst day and month, and how even the months are ("Weakest vs typical month": how far the lowest full month is below the middle one, so one very large month does not count against an account; shown from three full months on), and the trading year as a calendar with every day in dollars (`drawYear()`).
- One max drawdown figure in the Live account: the largest fall from the highest day close to a later lowest point, open trades included. It is never above TradingView's own figure in any record, so one strategy over its whole test shows TradingView's figure. A Trailing drawdown in the Prop firm account still counts from the highest open profit, as such firms do, and can be larger.
- "Compare all" opens on the smallest fall first, the released strategies before the coming-soon ones; a sort by any heading takes them together.
- "The same days in random order, 1,000 times" uses a fixed seed (`SHUF_SEED`), so the same rules always give the same answer. "Room left", the first limit that fails, the most micros (`figures.max_contracts`) and the months of the plan's price are worked out in the page.

Publisher follow-up, not done yet: each record carries two sets of day paths. `day_paths` is also read by the plans page's card charts and stays in the record. `day_paths_alt` is read by the calculator only (about 1.3 MB of the 6.4 MB in the 67 records on 2026-12-22). Moving it to `trading-bots/data/paths/<slug>.json` would halve the path bytes in every record (the same applies to `data/lowdd/`). It needs both sides in one change: the publisher writes that file and drops `day_paths_alt` from the record, and `calc.js` requests the file for each strategy it replays (`fetchRec()`, `take()` and `usable()` read `day_paths_alt` from the record today). Done on one side only, the calculator marks every strategy "(no record)".

## Short links and share pictures

- `trading-bots/calculator/short.js` turns a calculator address into a short one (`/c/#2S3F5p7F094X`) and back. Its list `SLUGS` is only ever added to **at the end**: links are shared, so a strategy keeps its place for good. A new strategy goes to the end of the list when it gets a record; without a place it is shared with the long address.
- The calculator's buttons "Copy short link" and "Copy picture" (on a phone "Share picture and link") share a result. The picture is drawn in the page (`drawPic()` in `calc.js`), always with the words "hypothetical backtest" and the risk line, and not for an account that stopped.
- The copy buttons give `https://go.allfluencetrading.com/2S3F5p7F094X`. That address is a small server of its own (publisher's repository, `tools/aft_share_server/`; host: Netlify, project `aft-links`; DNS: the CNAME record `go`). It opens this calculator's own page and scripts, lets them draw the picture, and answers with a page whose title, words and picture are that result, which is what a chat program shows; a person is sent on to the calculator. It reads the live site, so a push reaches it within ten minutes and nothing has to be made again after a change of a record.
- `/c/#2S3F5p7F094X` is the older form of the same link. A chat program never sees what stands after `#`, so it shows one general preview (`c/any.jpg`); such links keep working.

## Chart replay

`trading-bots/hero-sim.js` and `trading-bots/hero-sim.css` draw a strategy's backtest trades on the market's own 5-minute candles, in the look of the strategy on a TradingView chart. The panel stands in three places:

- the hero of `trading-bots/index.html` (`figure#hero-sim`), where it goes through the released strategies one after the other, then through those that are coming soon, each with that tag;
- the report of every strategy in the list, coming-soon ones included, on the plans page and in the Strategy Library (`replayPart()` and `replayFill()` in `bots.js`), kept on that strategy;
- every strategy page (`trading-bots/strategies/<slug>/`, "Watch its trades").

Any element with `data-replay="<slug>"` is filled by `window.AFT_REPLAY_FILL()`. In a report the panel waits: it shows the latest day whole, and a day's button plays that day.

What a trade looks like: a teal box to its target ("TP") and a red one to its stop ("Stop"), each with its price and its worth in dollars; a blue arrow under a buy and a red one over a short sale with the name, the side and the contracts; a purple arrow at the exit with "Target", "Stop" or "Exit"; a green "W" or red "L" label with the result; and the box "Today" with the day's result so far. In a book the name is the leg's, as the site lists the book's parts; a part the site does not list has no name. The dollars at a target or a stop are the distance times the contracts, before commission (`v` in the data: what a tick is worth); a result is the trade list's own, after commission.

- The data is `trading-bots/data/replay.js` (`window.AFT_REPLAY`: every strategy with a record, those that were up in the latest week first, as the line over the replay says, each with its days, their totals and their number of trades) and one `trading-bots/data/replay-<market>.js` for each market (`window.AFT_REPLAY_M`: its candles and its strategies' trades), loaded when a strategy of that market comes up, with the cache token `hero-sim.js` was loaded with. All of them are generated; never edit them by hand. Each file's header says what its numbers are.
- The days are those of the record's last calendar week and the week before. A switch picks the week, a button the day. Only when a trade of the last day has no stop and target on file do they end up to three days earlier (Keystone on 2026-12-26). Every day is shown whatever its result, and no trade is left out. A day on which the strategy had no result has no button.
- The publisher takes an entry off the list when its days or totals no longer equal those two weeks of the record, so a publish of new records needs the chart data rebuilt in the same push. With no entry left the panel is taken away.
- The date beside the clock is the calendar's date in New York: a trading day starts at 6 PM the evening before, so Monday's session opens on a Sunday date. The day's button keeps the session's own day.
- A combined strategy says how many it holds ("7 in one", the catalog's own count, as in the Strategy Library), and the corner of the chart says how many trades are open and which way.
- `/trading-bots/?replay=<slug>` opens the replay on that strategy.
- The candles are adjusted for contract changes, as on a TradingView chart set to B-ADJ; the fold under the hero says so.
- A candle is drawn when it has closed, with what happened inside it; nothing between two known prices is drawn.
- A trade's dollars are the trade list's own, after commission: a day's trades add up to its total, and the tool that writes the files refuses a day that does not. The replay and the calculator are the only places that show contracts; cards and records show none.
- On a narrow panel a day's slot shows its result rounded to whole dollars; the readout and the caption always give it to the cent. A slot is a button: it plays that day; in the hero, while the replay is paused, it shows the day whole.
- It starts by itself once the page is idle and the panel is on screen. It stops while the panel is off screen, the tab is hidden, or a strategy or the cart is open, and goes on from where it was. With reduced motion or Save-Data it does not start by itself: it shows the first strategy's latest day whole, and Play starts it. Without JavaScript, or with no data, the panel and the line about it are not shown and the hero is one column.
- The hero stands first in the markup, and under 900 px it is always the first thing on the page, so the title and the whole panel are on a phone's first screen. Under 560 px the hero's own order is title, panel, the two buttons, the lead, then the line about the replay, so on most phones both buttons come before the bar pinned to the foot of the screen; on a short screen the chart is lower. From 900 px the class `tops-first` on `<main>` puts the Top strategies block before it (see "Plans page: what shows at first").
- The drawing is hidden from screen readers. The figure's caption gives the strategy and its days as text (the trades, the result) and changes only when the strategy does; Previous and Next also say the strategy's name once.
- The screen recordings the hero used before (`assets/video/bots-hero*.mp4` and their posters) are no longer linked from any page.

For education only. Trading futures involves substantial risk of loss and is not suitable for every investor. Nothing here is financial advice.
