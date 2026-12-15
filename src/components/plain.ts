/** Beginner-friendly titles for the checks, shared by the token page and the research page. */

export const RULE_PLAIN: Record<string, { title: string; why: string }> = {
  roe: { title: "Makes good profit on shareholders’ money", why: "For every $100 owners have in the business, it earns $15 or more a year (5-year average)." },
  fcf: { title: "Brings in real cash, year after year", why: "After paying for equipment and buildings, cash was left over in at least 8 of every 10 years." },
  margin: { title: "Keeps a healthy slice of each sale", why: "At least $10 of every $100 in sales ends up as profit." },
  retained: { title: "Built mostly from its own profits", why: "More than half of what owners have in the business came from profits it kept, not new money raised." },
  eps: { title: "Profit per share keeps growing", why: "Earnings for each share grew at least 7% a year on average, over up to 10 years." },
  pe: { title: "Not expensive compared with its own past", why: "The share price is lower, relative to profits, than its typical level over the last 5 years." },
};

export const BUFFETT_PLAIN: Record<string, string> = {
  "b-gross": "Can charge well above its costs",
  "b-sga": "Doesn’t need huge overhead to sell",
  "b-rnd": "Doesn’t depend on constant new inventions",
  "b-dep": "Doesn’t need constant new equipment",
  "b-int": "Pays little in interest on loans",
  "b-net": "Keeps $20+ of every $100 in sales as profit",
  "b-eps": "Profit per share rises steadily",
  "b-ltd": "Could pay off long-term debt in 4 years of profit",
  "b-de": "Owes little compared with what owners have in it",
  "b-cash": "Has more cash than debt",
  "b-capex": "Spends little of its profit on equipment",
};
