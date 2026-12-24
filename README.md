# allfluencetrading.com

Source of the All Fluence Trading website, served by GitHub Pages from `main`.

- `/` — the home page, with a half for each product: the AFT Trading Bots (`/trading-bots/`) and the membership (`/master-trader/`).
- `/master-trader/` — landing page for the membership (MNQ Master Trader, MGC Master Trader, The All Fluence indicator, six-chapter course, premium Discord). Checkout on Whop.
- `/challenge/` — The AFT Challenge, the free paper-trading consistency program ("Never let a green day turn red").
- `/legal/` — risk disclosure, terms, privacy.

The runbook (how to edit copy, swap testimonials, change links or prices, read the tracking events) and the planning notes are kept outside this public repository; ask the site owner.

Facts for AI assistants and search engines live in `llms.txt`, `llms-full.txt` and `agents.md` (plus the JSON-LD in `index.html`, `master-trader/index.html` and `trading-bots/index.html`); change them with any price, trial or product change. The Whop rating is stated in `master-trader/index.html` in `#proof` only (the score and the review count with its "as of" date; the link under it, "All reviews on Whop", carries no count) and in the `Reviews:` line of `llms.txt` and `llms-full.txt`: change them together, date included. The page's JSON-LD carries no `aggregateRating`, and none is to be added: the ratings are collected on Whop, not on this site.

Quick edits: links and the Pixel ID are in `config.js`. The price and the trial terms are stated in full in `master-trader/index.html` (the pricing fine print, the FAQ and its JSON-LD, the Offer JSON-LD), `legal/index.html`, `welcome/index.html`, `llms.txt`, `llms-full.txt` and `agents.md`, and outside this repository in the Whop product page's description and FAQ and in the VSL; and in short lines in `master-trader/index.html`: the meta, OG and Twitter descriptions, the hero, every trial button (the top bar's and the sticky one say "14 days free, then $100/mo"), the two fine lines under the buttons (`.cta-fine`: "Free for 14 days. After that, $100 a month until you cancel."), the course section and the pricing card's billing line; and in `challenge/index.html`: the membership link's words and the fine line under that paragraph. Change them all together. The `plan` values in `config.js` feed Pixel event values only.

The bots' prices, trial length and FAQ are also stated in the JSON-LD in the `<head>` of `trading-bots/index.html` (a breadcrumb, a Product with one Offer each for Supreme, Ultimate and Lifetime, and an FAQPage). Change them all together with the page: an Offer's price and description with its plan card, the fine print under the cards and `bots-config.js` (`trialDays`); an FAQ pair with its `<details>` in `.bx-faq`, word for word, with the trial's days written as a number. Select has no Offer there while it holds no released strategy. The JSON-LD carries no `aggregateRating`, no review, no image and no backtest figure, and none is to be added. `trading-bots/leaderboard/index.html` and `trading-bots/strategies/index.html` carry a breadcrumb only.

## Cache token

Every local stylesheet and script is linked with the same `?v=<n>` on every page (`?v=67` today), `/style.css`, `/config.js` and `/tracking.js` included, so a page read fresh never pairs a new file with an older cached one. On every push that changes a `.css` or `.js` file, or `trading-bots/data/catalog.js`, raise the number everywhere in one find-and-replace over the `.html` files, `?v=N` to `?v=N+1`, and where a script loads a file itself: the `V` constant at the top of `trading-bots/setup/guide-tools.js`, and the `V` constant beside `data()` in `trading-bots/cart.js`. `trading-bots/bots.js`, `trading-bots/strategies/strategies.js`, `trading-bots/leaderboard/leaderboard.js` and `trading-bots/calculator/calc.js` ask for each strategy record with the token of their own script address (the `?v=` they were loaded with), so they hold no constant to raise and a record is never cached under two addresses. The publisher does not raise it yet: after a publish that rewrites `catalog.js`, raise it by hand in the same commit.

## Shared footer and skip link

Every page but the home and membership pages ends in the same footer (`<footer class="sf">`: three link columns, the page's own risk paragraph, the copyright line), copied by hand; only the Discord link's `data-name` and the risk paragraph differ from page to page (`404.html` and `legal/index.html` carry the footer without a risk paragraph, and the redirect stubs carry no footer), and the YouTube link is only in the footer of the pages that already linked the channel (plans and challenge). The home and membership pages keep their own footer with the same links. Every page starts with the same skip link (`<a class="skip" href="#main">`) and has one `<main id="main">`. The styles for both are one block, between `/* shared: begin` and `/* shared: end */`, kept byte for byte the same in `style.css`, `trading-bots/nav.css` (the setup pages do not load `style.css`) and the `<style>` of `challenge/index.html` (it loads neither). Change all three together.

## Anchor offsets

The sticky top bar is 65 px tall. `/style.css` keeps 76 px clear under it for every link target and every control that takes keyboard focus (`html{scroll-padding-top:76px}`), on every page that loads it, the bots pages included. A `scroll-margin-top` in `trading-bots/leaderboard/leaderboard.css` or `trading-bots/strategies/strategies.css` is therefore only what a target, or a control that takes focus, needs beyond those 76 px (the leaderboard's month picker, the Library's pinned search row and table head). The two setup pages do not load `style.css` and set their own `scroll-padding-top` in their `<style>`; `/legal/` keeps 84 px through an 8 px margin in `style.css`.

## Cart and thanks page

- An add from a page updates the count in the top bar and the bar at the bottom of the page. The cart panel opens by itself only when the add has something to read before checkout: an item that was replaced or came out of the cart, two items that take the same trades (with the buttons to remove one or keep both), or the Lifetime question. A plan that costs less than the items in the cart is one line in the bottom bar on the plans page and the Strategy Library, and stands in the panel with its Switch button when the panel is opened.
- `trading-bots/thanks/index.html` is neutral as written ("After checkout": the steps and a way back to the plans and the cart), which is what a visit with no status gets. Its script turns it into the thank-you ("You're in.") for a finished checkout, the bank wire block for a Lifetime order, or the retry block for a failed or canceled one.
- The sentence about access ("Access can take a while to appear after you submit your username.") is the same on the thanks page, in the setup guide (`#need-bot`) and in the cart's "After checkout" list. It names no way access is given and no time. Change the three together.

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

- The first Select strategy to be released: put the Select link back at the head of the two noscript checkout lines, in `trading-bots/index.html` and `trading-bots/strategies/index.html` ("Without JavaScript the cart does not open. Check out one plan on Whop: ..."). It was taken out while Select held no released strategy. Use the `select` checkout address from `trading-bots/bots-config.js` and `data-name="bots-noscript-select"`, in the same form as the Supreme link beside it.
- The Select card's note, the cart's warning and the closed state come from the catalog and clear themselves when a Select strategy is released. `sellUnreleasedTiers` in `trading-bots/bots-config.js` is the switch: true = a plan with no released strategy stays purchasable and carries its warning; false = it cannot be added to the cart until one is released.
- The first Select strategy to be released: delete the sentence "No Select strategy is released yet: its strategies are marked coming soon, with no release date." from `llms.txt`, `llms-full.txt` and `agents.md`.
- The first Select strategy to be released: put Select back in the sentences that name the open plans ("Supreme, Ultimate and every single strategy") in `trading-bots/index.html`: the trial answer and the cancel answer of the FAQ, their JSON-LD twins and the fine print under the plans. `master-trader/index.html`, `llms.txt`, `llms-full.txt` and `agents.md` say "every open monthly plan" and need no change.

## Calculator records

`trading-bots/calculator/calc.js` fills its pickers from `trading-bots/data/catalog.js` (names, markets and figures) and fetches only the chosen strategy's record, plus any the address names, before it draws the first result. The other records are fetched, four at a time, only when "Compare all" is opened; a Live account pick fetches its own record. Each request carries the `?v=` value `calc.js` was loaded with. A record that does not load, or has no usable `day_paths` and `day_paths_alt`, is listed as "<name> (no record)" and cannot be chosen.

Publisher follow-up, not done yet: each record carries two sets of day paths. `day_paths` is also read by the plans page's card charts and stays in the record. `day_paths_alt` is read by the calculator only (about 1.3 MB of the 6.4 MB in the 67 records on 2026-12-22). Moving it to `trading-bots/data/paths/<slug>.json` would halve the path bytes in every record. It needs both sides in one change: the publisher writes that file and drops `day_paths_alt` from the record, and `calc.js` requests the file for each strategy it replays (`fetchRec()`, `take()` and `usable()` read `day_paths_alt` from the record today). Done on one side only, the calculator marks every strategy "(no record)".

## Hero replay

The hero of `trading-bots/index.html` holds a replay panel (`figure#hero-sim`; `trading-bots/hero-sim.js` and `trading-bots/hero-sim.css`). For one released strategy at a time it draws the turning points of the running result on each of the latest five days in its record, joined from 0 in the record's order, stamps how the day closed ("Closed +$592.00 · winning day", "losing day" or "flat day"), fills that day's slot in the five-day strip, shows the five days together for about two seconds (their sum and how many were winning, losing or flat, worked out from those five days alone; the date line and the large readout carry the five days' dates and sum for that moment), then goes on to the next strategy and, after the last, back to the first. The line runs from one turning point to the next: the test does not record whether a trade's best or worst point came first, so it is not a recording of how the result moved between them, and the large readout shows only the last turning point reached, never a value between two. While the five days stand together the day's line and its scale are faded out, so the sum is not read over one day's picture. The label "Hypothetical backtest replay" is always in the panel, and the line under the hero (`#bx-hyp`) says the same and how the line is drawn.

- The data is `trading-bots/data/replay.js` (`window.AFT_REPLAY`). The publisher writes the whole file from the strategy records on every run: one entry per released strategy, in the Strategy Library's default order, each with the record's latest five days (the date, the day's `day_paths` entry unchanged, the day's total). Never edit it by hand. It is linked with the cache token like every other local file, so raise the token when a publish rewrites it.
- Every one of the latest five days in the record is shown whatever its result. No day is chosen, reordered or left out because it won or lost. A record does not list a day on which the strategy had no result, so for some strategies these are not the last five weekdays of the test; the panel's words say "the latest five days in each strategy's record" for that reason, and each slot shows its own date.
- On a narrow panel a day's slot shows its result rounded to whole dollars; the stamp, the readout, the five-day line and the caption always give it to the cent.
- Nothing in the panel marks a trade. The records carry no mark of where a trade begins or ends, and no time, price, direction, count or size, so the panel shows a day, its running result and how the day closed: no trade is marked, counted or scored, and the chart has no time axis.
- It starts by itself once the page is idle and the panel is on screen. It stops while the panel is off screen, the tab is hidden, or a strategy or the cart is open, and goes on from where it was. With reduced motion or Save-Data it does not start by itself: it shows the first strategy's latest day drawn and the five slots filled, and Play starts it. Without JavaScript, or with no data, the panel and the line about it are not shown and the hero is one column.
- Under 900 px the hero stands first on the page, above the Top strategies block that precedes it in the markup (`hero-sim.css`: `#main` is a column and the hero has `order:-1`), so the title and the whole panel are on a phone's first screen. Under 560 px the hero's own order is title, panel, the two buttons, the lead, then the line about the replay, so both buttons come before the bar pinned to the foot of the screen. From 900 px the page opens on the Top strategies block as before.
- The drawing is hidden from screen readers. The figure's caption gives the strategy and its five day results as text and changes only when the strategy does; Previous and Next also say the strategy's name once.
- The screen recordings the hero used before (`assets/video/bots-hero*.mp4` and their posters) are no longer linked from any page.

For education only. Trading futures involves substantial risk of loss and is not suitable for every investor. Nothing here is financial advice.
