# allfluencetrading.com

Source of the All Fluence Trading website, served by GitHub Pages from `main`.

- `/` — the home page, with a half for each product: the AFT Trading Bots (`/trading-bots/`) and the membership (`/master-trader/`).
- `/master-trader/` — landing page for the membership (MNQ Master Trader, MGC Master Trader, The All Fluence indicator, six-chapter course, premium Discord). Checkout on Whop.
- `/challenge/` — The AFT Challenge, the free paper-trading consistency program ("Never let a green day turn red").
- `/legal/` — risk disclosure, terms, privacy.

The runbook (how to edit copy, swap testimonials, change links or prices, read the tracking events) and the planning notes are kept outside this public repository; ask the site owner.

Facts for AI assistants and search engines live in `llms.txt`, `llms-full.txt` and `agents.md` (plus the JSON-LD in `index.html`, `master-trader/index.html` and `trading-bots/index.html`); change them with any price, trial or product change. The Whop rating is stated in `master-trader/index.html` in `#proof` only (the score, the review count with its "as of" date, and the count again in the link under it) and in the `Reviews:` line of `llms.txt` and `llms-full.txt`: change them together, date included. The page's JSON-LD carries no `aggregateRating`, and none is to be added: the ratings are collected on Whop, not on this site.

Quick edits: links and the Pixel ID are in `config.js`. The price and the trial terms are stated in full in `master-trader/index.html` (the pricing fine print, the FAQ and its JSON-LD, the Offer JSON-LD), `legal/index.html`, `welcome/index.html`, `llms.txt`, `llms-full.txt` and `agents.md`, and outside this repository in the Whop product page's description and FAQ and in the VSL; and in short lines in `master-trader/index.html`: the meta, OG and Twitter descriptions, the hero, every trial button (the sticky one too), the course section and the pricing card's billing line. Change them all together. The `plan` values in `config.js` feed Pixel event values only.

The bots' prices, trial length and FAQ are also stated in the JSON-LD in the `<head>` of `trading-bots/index.html` (a breadcrumb, a Product with one Offer each for Supreme, Ultimate and Lifetime, and an FAQPage). Change them all together with the page: an Offer's price and description with its plan card, the fine print under the cards and `bots-config.js` (`trialDays`); an FAQ pair with its `<details>` in `.bx-faq`, word for word, with the trial's days written as a number. Select has no Offer there while it holds no released strategy. The JSON-LD carries no `aggregateRating`, no review, no image and no backtest figure, and none is to be added. `trading-bots/leaderboard/index.html` and `trading-bots/strategies/index.html` carry a breadcrumb only.

## Cache token

Every local stylesheet and script is linked with the same `?v=<n>` on every page (`?v=64` today), `/style.css`, `/config.js` and `/tracking.js` included, so a page read fresh never pairs a new file with an older cached one. On every push that changes a `.css` or `.js` file, or `trading-bots/data/catalog.js`, raise the number everywhere in one find-and-replace over the `.html` files, `?v=64` to `?v=65`, and where a script loads a file itself: the `V` constant at the top of `trading-bots/setup/guide-tools.js`, and the `V` constant beside `data()` in `trading-bots/cart.js`. The publisher does not raise it yet: after a publish that rewrites `catalog.js`, raise it by hand in the same commit.

## Shared footer and skip link

Every page but the home and membership pages ends in the same footer (`<footer class="sf">`: three link columns, the page's own risk paragraph, the copyright line), copied by hand; only the Discord link's `data-name` and the risk paragraph differ from page to page, and the YouTube link is only in the footer of the pages that already linked the channel (plans and challenge). The home and membership pages keep their own footer with the same links. Every page starts with the same skip link (`<a class="skip" href="#main">`) and has one `<main id="main">`. The styles for both are one block, between `/* shared: begin` and `/* shared: end */`, kept byte for byte the same in `style.css`, `trading-bots/nav.css` (the setup pages do not load `style.css`) and the `<style>` of `challenge/index.html` (it loads neither). Change all three together.

## Publish checklist

Before every publish:

- No person's name and no internal work notes in a served file (who asked for a change, sales reasoning, row or ticket ids, tool names). Run this from the site root with the owner's first name in place of `NAME`; the name is not written in this repository. It must print nothing:

  ```
  grep -rniE "NAME|owner's ask|pitched|his phone|row E[0-9]" --include="*.html" --include="*.css" --include="*.js" --include="*.json" --include="*.txt" --include="*.xml" --include="agents.md" .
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

## Calculator records

`trading-bots/calculator/calc.js` fills its pickers from `trading-bots/data/catalog.js` (names, markets and figures) and fetches only the chosen strategy's record, plus any the address names, before it draws the first result. The other records follow in the background, four at a time; "Compare all" waits for them. A record that does not load, or has no usable `day_paths` and `day_paths_alt`, is listed as "<name> (no record)" and cannot be chosen.

Publisher follow-up, not done yet: each record carries two sets of day paths. `day_paths` is also read by the plans page's card charts and stays in the record. `day_paths_alt` is read by the calculator only (about 1.3 MB of the 6.4 MB in the 67 records on 2026-12-22). Moving it to `trading-bots/data/paths/<slug>.json` would halve the path bytes in every record. It needs both sides in one change: the publisher writes that file and drops `day_paths_alt` from the record, and `calc.js` requests the file for each strategy it replays (`fetchRec()`, `take()` and `usable()` read `day_paths_alt` from the record today). Done on one side only, the calculator marks every strategy "(no record)".

For education only. Trading futures involves substantial risk of loss and is not suitable for every investor. Nothing here is financial advice.
