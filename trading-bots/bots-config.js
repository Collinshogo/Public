// AFT Trading Bots: the page's switches and checkout links. Edit values here; nothing else needs to change.
// Loaded by /trading-bots/ and /trading-bots/strategies/, and by cart.js on the other Trading Bots pages. The site-wide /config.js is separate and is not touched by this page.
window.AFT_BOTS_CONFIG = {
  // The one-time Lifetime plan. false = it is not on the page at all.
  lifetime: true,

  // The free trial's length in days. Every monthly plan and
  // every released single strategy starts with this many days free; Lifetime has none. The plan cards, the Strategy
  // Library's lines, the open strategy and the cart write their trial lines from it, and the pages' own sentences carry
  // it in a <span data-trial-days> that cart.js sets from it. 0 = no trial lines on the cards, the lines or the cart (the
  // pages' sentences are then changed by hand).
  trialDays: 14,

  // The link to the set-up guide. false = no link to it anywhere on the page.
  setupGuide: true,
  setupGuideUrl: "/trading-bots/setup/",

  // A monthly plan with no released strategy (every strategy it holds is still coming soon).
  // true = a plan with no released strategy stays purchasable and carries its warning; false = it cannot be added to
  // the cart until one is released. The pages work it out from data/catalog.js, so nothing here changes on a release.
  sellUnreleasedTiers: false,

  // How much of the plans page shows at first. Each line is one switch; the short page is cardsShown: 9, foldSoon: true and
  // closedPlanRow: true.
  // cardsShown: how many strategy cards stand on the page, in the grid's own order. The other released ones open with the
  // button under them, the coming-soon ones are in the Strategy Library, and the questions stand under the cards.
  // 0 = every card, the coming-soon ones too, with the questions before them.
  cardsShown: 9,
  // foldSoon: a plan card's coming-soon strategies stand behind one line at the end of its list. false = in the list.
  foldSoon: true,
  // closedPlanRow: a plan that is not open yet is one thin row under the open plans. false = a card in the plans' order.
  closedPlanRow: true,

  // What the other companies charge for what a bot needs, in US dollars a month, read from their own price pages on the
  // day in checked: TradingView Essential billed monthly, TradingView's real-time CME Group data for a non-professional,
  // CrossTrade Standard, and CrossTrade Pro, which its trade copier needs. The box "What it costs to run" on the plans
  // page and the costs page (/trading-bots/costs/) write their amounts from here. Read the three companies' pages again
  // every few months and change the amounts and the day together.
  otherCosts: { tradingview: 14.95, data: 7, crosstrade: 29, crosstradePro: 49, checked: "December 24, 2026" },

  // Each tier's Whop checkout link, https://whop.com/checkout/<plan id>. The cart (cart.js) adds the tier and pays its plan id,
  // the last part of the link, in Whop's embedded checkout; the link itself is the fallback when that does not load.
  // Empty = the tier has no Add to cart, and the bar's button reads "Opening soon" and does nothing.
  checkout: {
    select: "https://whop.com/checkout/plan_kPldynvOihuRy",
    supreme: "https://whop.com/checkout/plan_YE62Ksh1O6DTV",
    ultimate: "https://whop.com/checkout/plan_5R6oGBr425hQF",
    lifetime: "https://whop.com/checkout/plan_XqIUXNHPBERdw"
  },

  // Each strategy's own Whop checkout link, by its slug in data/catalog.js ("slug": "https://whop.com/checkout/<plan id>"),
  // used by the cart as the tiers' links are. None listed, or a strategy with no price yet = no Add to cart for it.
  strategyCheckout: {
    "continuum": "https://whop.com/checkout/plan_xL4ZPnS70DB2P",
    "midas": "https://whop.com/checkout/plan_eU8ffzIr3yuSF",
    "slipstream": "https://whop.com/checkout/plan_A0Szterl5P2zz",
    "aftershock": "https://whop.com/checkout/plan_I0hyUMaUhQ1DP",
    "lantern": "https://whop.com/checkout/plan_OWbr5WvEqOKJS",
    "the-press": "https://whop.com/checkout/plan_NtpuvXMo7mPme",
    "meridian": "https://whop.com/checkout/plan_74xeEkAVzza2h",
    "prime-meridian": "https://whop.com/checkout/plan_jbRY9EWVlWGSH",
    "golden-meridian": "https://whop.com/checkout/plan_DEN4YZza190i2",
    "hallmark": "https://whop.com/checkout/plan_IahXagsZJcfRA",
    "the-alloy": "https://whop.com/checkout/plan_8821BgABlYxVf",
    "the-assay": "https://whop.com/checkout/plan_Y3xJlZBXd0zwF",
    "the-fix": "https://whop.com/checkout/plan_bR8PrCJzJ169m",
    "the-ingot": "https://whop.com/checkout/plan_r73qgrN3XufO4",
    "the-print": "https://whop.com/checkout/plan_2Jfn3cs2VfYdR",
    "night-watch": "https://whop.com/checkout/plan_EJsEmnpQRdCN2",
    "moontide": "https://whop.com/checkout/plan_8pOHkYy2BVTkA",
    "polaris": "https://whop.com/checkout/plan_2afCmwfdXqbLz",
    "causeway": "https://whop.com/checkout/plan_DtB16AQPFcCJc",
    "nightjar": "https://whop.com/checkout/plan_axUEJRaZaALSV",
    "floodgate": "https://whop.com/checkout/plan_obteaIgbaVjsL",
    "keystone": "https://whop.com/checkout/plan_6elUGAlPuQhg9",
    "capstone": "https://whop.com/checkout/plan_laB3s4JdsFsZS",
    "grand-junction": "https://whop.com/checkout/plan_vWjp2Us89CxYq",
    "crossbeam": "https://whop.com/checkout/plan_VWDPer3Rt47oK",
    "highline": "https://whop.com/checkout/plan_JUezTVfzi5ThR",
    "hemlock": "https://whop.com/checkout/plan_stssMMs3ewtek",
    "junction": "https://whop.com/checkout/plan_7wYLW1XhAVzdL",
    "slate": "https://whop.com/checkout/plan_dvcj9tfaqij4K",
    "sextant": "https://whop.com/checkout/plan_hlZEOa4bNBSbp"
  },

  // The cart's checkout (Whop charges several monthly plans together as one payment). true = the cart
  // holds any number of items and pays them in one checkout; false = one item at a time, and the cart says so.
  // Lifetime is always checked out alone: Whop takes it by bank payment only, which cannot share a checkout with a card.
  multiCart: true
};
