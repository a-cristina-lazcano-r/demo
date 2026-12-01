// The QC gate, version 2. Each rule reads the draft and compares it with the source data.
// Rules: PRICE, LONG NUMBERS, NAME, DATE, CLAIMS and NEXT STEP, combined by decideVerdict at the bottom.

// ---------- Layer 2: written-out numbers ("one hundred seventy-nine" -> 179) ----------

const NUMBER_WORDS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90
};

// Every word that can be part of a written-out number
const WORD_LIST = Object.keys(NUMBER_WORDS).concat(["hundred", "thousand", "a", "and"]);
const WORD = "(?:" + WORD_LIST.join("|") + ")\\b";

// Turn "one hundred seventy-nine" into 179. Returns null if no number word is found.
function wordsToNumber(phrase) {
  const tokens = phrase.toLowerCase().split(/[\s-]+/).filter(Boolean);
  let total = 0;     // finished thousands
  let current = 0;   // the number we are building
  let found = false;
  tokens.forEach(function (t) {
    if (t in NUMBER_WORDS) { current += NUMBER_WORDS[t]; found = true; }
    else if (t === "hundred") { current = (current || 1) * 100; found = true; }
    else if (t === "thousand") { total += (current || 1) * 1000; current = 0; found = true; }
    // "a" and "and" are ignored
  });
  return found ? total + current : null;
}

// ---------- Layer 1: reading the different ways of writing money ----------

// A number like 179, 179.00 or 1,179. Group 1 = the whole part, group 2 = the cents.
const NUM = "(\\d{1,3}(?:,\\d{3})+|\\d+)(\\.\\d{1,2})?";
const RE_DOLLAR_SIGN = new RegExp("\\$\\s?" + NUM, "g");                         // $179  $179.00  $1,179
const RE_USD_FIRST   = new RegExp("\\bUSD\\s?" + NUM, "gi");                     // USD 179
const RE_USD_AFTER   = new RegExp("\\b" + NUM + "\\s?(?:USD|dollars?|bucks)\\b", "gi"); // 179 USD  179 dollars
const RE_WORDS_MONEY = new RegExp("\\b((?:" + WORD + "[\\s-]+)*" + WORD + ")\\s+(?:dollars?|USD|bucks)\\b", "gi"); // one hundred seventy-nine dollars

// Read all the money amounts in a text.
// Returns the amounts found, and whether the text mentions money in a way we could not read.
function readMoney(text) {
  const amounts = [];
  let rest = text;

  // Each step finds one format, saves the amount, and blanks it out so it is not counted twice.
  function numeric(match, whole, cents) {
    amounts.push(parseFloat(whole.replace(/,/g, "") + (cents || "")));
    return " ";
  }
  rest = rest.replace(RE_DOLLAR_SIGN, numeric);
  rest = rest.replace(RE_USD_FIRST, numeric);
  rest = rest.replace(RE_USD_AFTER, numeric);
  rest = rest.replace(RE_WORDS_MONEY, function (match, phrase) {
    const n = wordsToNumber(phrase);
    if (n === null) { return match; }   // could not read it: leave it so layer 3 notices
    amounts.push(n);
    return " ";
  });

  // ---------- Layer 3: the safety net ----------
  // Strong money signs left over: a "$", "dollars", "USD"... that we could not turn into an amount.
  const strongLeft = /\$|\b(?:dollars?|usd|bucks)\b/i.test(rest);
  // Soft money words ("price", "total"...) only matter when we found no amount at all.
  const softLeft = /\b(?:price|priced|cost|costs|fee|fees|total|charge|charged|rate)\b/i.test(rest);
  const unreadable = strongLeft || (amounts.length === 0 && softLeft);

  return { amounts: amounts, unreadable: unreadable, rest: rest };
}

// Show a number as money: 179 -> $179, 179.5 -> $179.50
function fmt(n) {
  return "$" + (Number.isInteger(n) ? n : n.toFixed(2));
}

// ---------- The price rule ----------
// Every price in the draft must match the linked call note.
// If the draft is not linked to a call, it must match a price in the price book.
// Result: "pass", "fail" (wrong price found) or "review" (money mentioned, amount unreadable).
function checkPrice(draft, data) {
  const found = readMoney(draft.text);

  if (found.amounts.length === 0 && !found.unreadable) {
    return { rule: "Price", status: "pass", message: "No price or money wording in the draft, so there is nothing to check." };
  }

  const call = data.calls.find(function (c) { return c.id === draft.callId; });
  let allowed = [];
  let source;
  if (call) {
    allowed = readMoney(call.agreed).amounts;
    source = "call " + call.id;
  } else {
    data.priceBook.forEach(function (p) { allowed = allowed.concat(readMoney(p.price).amounts); });
    source = "the price book";
  }

  const wrong = found.amounts.filter(function (n) { return allowed.indexOf(n) === -1; });

  if (wrong.length > 0) {
    return {
      rule: "Price", status: "fail", blocks: true,
      message: "Draft says " + wrong.map(fmt).join(", ") + ", but " + source + " says " +
               (allowed.length ? allowed.map(fmt).join(", ") : "no price") + "."
    };
  }
  if (found.unreadable) {
    return {
      rule: "Price", status: "review",
      message: "Money is mentioned, but I could not read a clear amount. A person should check this one."
    };
  }
  return { rule: "Price", status: "pass", message: "Draft says " + found.amounts.map(fmt).join(", ") + ", which matches " + source + "." };
}

// ---------- The long-numbers rule (privacy) ----------
// A long run of digits could be a phone, account or card number, which should not appear
// in an email by accident. Prices and dates are removed first so they are not flagged.
const MIN_DIGITS = 7;   // change this number to make the rule stricter or looser

function checkNumbers(draft) {
  let text = readMoney(draft.text).rest;                              // prices already blanked out
  text = text.replace(/\b\d{4}-\d{2}-\d{2}\b/g, " ");                 // blank out dates like 2026-11-20
  // digits that may be separated by spaces, dots, dashes or brackets, e.g. (214) 555-0100
  const runs = text.match(/\d(?:[\s().-]{0,2}\d)+/g) || [];
  const long = runs.filter(function (r) { return r.replace(/\D/g, "").length >= MIN_DIGITS; });
  if (long.length === 0) {
    return { rule: "Long numbers", status: "pass", message: "No long numbers (such as phone, account or card numbers)." };
  }
  return {
    rule: "Long numbers", status: "review",
    message: "Contains a long number, which could be a phone, account or card number. A person should check it."
  };
}

// ---------- The name rule ----------
// The name in the greeting must match the first name of the recipient (the "to" field).
// The draft must also not mention any other customer by name (privacy).

// Lower-case a name and remove accents, so "Lucía" and "lucia" count as the same
function cleanName(s) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

// How many single-letter changes turn word a into word b? (Sara -> Sarah is 1)
function editDistance(a, b) {
  const row = [];
  for (let j = 0; j <= b.length; j++) { row.push(j); }
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = temp;
    }
  }
  return row[b.length];
}

function checkName(draft, data) {
  const expected = cleanName(draft.to.split(" ")[0]);
  const expectedShown = draft.to.split(" ")[0];

  // 1. Find the first word of the draft, and whether it follows "Hi", "Hello", "Dear" or "Hey"
  const m = draft.text.match(/^\s*((?:hi|hello|dear|hey)\s+)?([\p{L}][\p{L}'\u2019-]*)/iu);
  const greeted = m ? cleanName(m[2]) : "";
  const hasGreetingWord = !!(m && m[1]);

  // 2. Does the draft mention another customer by name?
  const everyone = data.leads.map(function (l) { return l.name; })
    .concat(data.calls.map(function (c) { return c.who; }));
  const others = [];
  everyone.forEach(function (full) {
    const first = full.split(" ")[0];
    if (cleanName(first) !== expected && others.indexOf(first) === -1) { others.push(first); }
  });
  const mentioned = others.filter(function (first) {
    return new RegExp("\\b" + cleanName(first) + "\\b", "i").test(cleanName(draft.text));
  });

  // 3. Decide
  if (mentioned.length > 0) {
    return { rule: "Name", status: "fail", blocks: true, message: "Mentions another customer (" + mentioned.join(", ") + "). Customer details must stay private." };
  }
  if (greeted === expected) {
    return { rule: "Name", status: "pass", message: "Greeting matches the recipient, " + expectedShown + "." };
  }
  if (!hasGreetingWord) {
    return { rule: "Name", status: "review", message: "No greeting name found at the start. A person should check who this is addressed to." };
  }
  if (editDistance(greeted, expected) <= 2) {
    return { rule: "Name", status: "fail", message: "Greeting says " + m[2] + ", which looks like a misspelling of " + expectedShown + "." };
  }
  return { rule: "Name", status: "fail", blocks: true, message: "Greeting says " + m[2] + ", but the recipient is " + expectedShown + "." };
}

// ---------- The date rule ----------
// Every weekday or date in the draft is checked against the real calendar and against the call note.
// "Today" in our fictional story is DATA.scenarioToday.

const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTH_NAMES = ["january", "february", "march", "april", "may", "june", "july", "august",
                     "september", "october", "november", "december"];
const WD_PART = "(sunday|monday|tuesday|wednesday|thursday|friday|saturday)";
const MONTH_PART = "(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec)";

// Finds a weekday, and the date that follows it if there is one. It understands:
// "Friday 21st"  "Friday the 21st"  "Friday 21st of November"  "Friday 21 Nov"  "Friday, November 21"
const RE_DATE = new RegExp(
  "\\b" + WD_PART + "\\b,?(?:\\s+(?:the\\s+)?(?:" +
  "(\\d{1,2})(?:st|nd|rd|th)(?:\\s+of\\s+" + MONTH_PART + ")?" +
  "|(\\d{1,2})\\s+" + MONTH_PART + "\\b" +
  "|" + MONTH_PART + "\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b" +
  "))?", "gi");

function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

// "Nov", "nov." or "November" -> 10 (months count from 0)
function monthNumber(s) {
  return MONTH_NAMES.findIndex(function (n) { return n.indexOf(s.slice(0, 3).toLowerCase()) === 0; });
}

// List every weekday/date mention in a text
function findDates(text) {
  const found = [];
  let m;
  RE_DATE.lastIndex = 0;
  while ((m = RE_DATE.exec(text)) !== null) {
    const day = m[2] || m[4] || m[7];
    const mon = m[3] || m[5] || m[6];
    found.push({
      weekday: DAY_NAMES.indexOf(m[1].toLowerCase()),
      day: day ? parseInt(day, 10) : null,
      month: mon ? monthNumber(mon) : null,
      raw: m[0].trim()
    });
  }
  return found;
}

function checkDate(draft, data) {
  const t = data.scenarioToday.split("-").map(Number);       // [year, month, day]
  const todayMs = Date.UTC(t[0], t[1] - 1, t[2]);
  const mentions = findDates(draft.text);

  // Nothing explicit: either fine, or a relative date we cannot verify
  if (mentions.length === 0) {
    if (/\b(today|tomorrow|tonight|next week|this week|this weekend|next month)\b/i.test(draft.text)) {
      return { rule: "Date", status: "review", message: "Relative date wording (like 'tomorrow'). A person should check the day." };
    }
    return { rule: "Date", status: "pass", message: "No weekday or date in the draft." };
  }

  const call = data.calls.find(function (c) { return c.id === draft.callId; });
  const callMentions = call ? findDates(call.agreed) : [];
  // If the call note has a full date, that is the booked day. Other days it mentions are context.
  const dated = callMentions.filter(function (c) { return c.day !== null; });
  const refs = dated.length ? dated : callMentions;

  const issues = [];
  let unverified = false;

  mentions.forEach(function (d) {
    // 1. Calendar checks (only when the draft gives a day number)
    if (d.day !== null) {
      const month = d.month !== null ? d.month : t[1] - 1;
      const date = new Date(Date.UTC(t[0], month, d.day));
      if (date.getUTCMonth() !== month) {
        issues.push("'" + d.raw + "' is not a real date.");
      } else {
        if (date.getUTCDay() !== d.weekday) {
          issues.push("'" + d.raw + "': " + capitalize(MONTH_NAMES[month]) + " " + d.day + ", " + t[0] + " is a " +
                      capitalize(DAY_NAMES[date.getUTCDay()]) + ", not a " + capitalize(DAY_NAMES[d.weekday]) + ".");
        }
        if (date.getTime() < todayMs) {
          issues.push("'" + d.raw + "' is in the past.");
        }
      }
    }
    // 2. Compare with the call note
    if (refs.length === 0) {
      unverified = true;
    } else {
      const refDays = refs.map(function (c) { return c.weekday; });
      if (refDays.indexOf(d.weekday) === -1) {
        const names = refs.map(function (c) { return capitalize(DAY_NAMES[c.weekday]); });
        issues.push("Draft says " + capitalize(DAY_NAMES[d.weekday]) + ", but call " + call.id + " says " + names.join(", ") + ".");
      } else if (d.day !== null && dated.length) {
        const same = dated.some(function (c) {
          return c.day === d.day && (c.month === null || d.month === null || c.month === d.month);
        });
        if (!same) { issues.push("Draft says '" + d.raw + "', but call " + call.id + " says '" + dated[0].raw + "'."); }
      }
    }
  });

  if (issues.length > 0) { return { rule: "Date", status: "fail", blocks: true, message: issues.join(" ") }; }
  if (unverified) {
    return { rule: "Date", status: "review", message: "The day looks consistent, but there is no day in the call note to compare it with. A person should check." };
  }
  return { rule: "Date", status: "pass", message: "Day and date agree with the calendar and with call " + call.id + "." };
}

// ---------- The invented-claims rule ----------
// Looks for common kinds of promises and claims, then asks: is this written in our own data?
// If the draft is linked to a call, the call note is the source. Otherwise the price book is.
// A claim that is not in the source is flagged. It cannot catch every possible claim.

const CLAIM_PATTERNS = [
  { kind: "guarantee",     severity: "fail",   re: /\bguarantee[sd]?\b/gi },
  { kind: "refund",        severity: "fail",   re: /\b(?:refunds?|money[- ]back)\b/gi },
  { kind: "free offer",    severity: "fail",   re: /\bfree\b|\bat no (?:extra )?cost\b|\bno charge\b/gi },
  { kind: "percentage",    severity: "fail",   re: /\b\d{1,3}\s?%/g },
  { kind: "discount",      severity: "fail",   re: /\b(?:discounts?|special offer|promo(?:tion)?|coupon)\b/gi },
  { kind: "scarcity",      severity: "fail",   re: /\blose your (?:slot|spot)\b|\bonly \d+ (?:slots?|spots?)\b|\blimited (?:availability|spots|slots)\b|\bfully booked\b/gi },
  { kind: "credentials",   severity: "fail",   re: /\b(?:licensed|insured|bonded|certified|award[- ]winning|top[- ]rated|years of experience|satisfaction)\b/gi },
  { kind: "speed promise", severity: "fail",   re: /\bwithin \d+\s?(?:minutes?|mins?|hours?)\b|\bsame[- ]day\b/gi },
  { kind: "pressure",      severity: "review", re: /\blast chance\b|\bact now\b|\blimited time\b|\bhurry\b|\bdon'?t miss\b|\bbook (?:now|today)\b|\btoday only\b/gi }
];

// Lower-case, and treat hyphens like spaces, so "same-day" and "same day" match
function norm(s) { return s.toLowerCase().replace(/[-\u2013]/g, " ").replace(/\s+/g, " "); }

// The word that must appear in our source for this claim to count as supported
function claimKey(kind, match) {
  if (kind === "guarantee") { return "guarantee"; }
  if (kind === "refund") { return /money/i.test(match) ? "money back" : "refund"; }
  if (kind === "discount") { return "discount"; }
  if (kind === "percentage") { return norm(match).replace(/\s/g, ""); }   // "10 %" -> "10%"
  return norm(match);
}

function checkClaims(draft, data) {
  const text = draft.text.replace(/\bfeel free\b/gi, " ");          // "feel free to reply" is harmless
  const call = data.calls.find(function (c) { return c.id === draft.callId; });
  const sourceName = call ? "call " + call.id : "the price book";
  const source = norm(call ? call.agreed
    : data.priceBook.map(function (p) { return p.service + " " + p.price + " " + p.notes; }).join(" "));

  const unsupported = [];
  const supported = [];
  CLAIM_PATTERNS.forEach(function (p) {
    (text.match(p.re) || []).forEach(function (m) {
      if (source.indexOf(claimKey(p.kind, m)) !== -1) { supported.push(m.trim()); }
      else { unsupported.push({ kind: p.kind, phrase: m.trim(), severity: p.severity }); }
    });
  });

  function list(items) {
    return items.map(function (u) { return "'" + u.phrase + "' (" + u.kind + ")"; }).join(", ");
  }
  if (unsupported.some(function (u) { return u.severity === "fail"; })) {
    return { rule: "Claims", status: "fail", blocks: true,
      message: "Not found in " + sourceName + ": " + list(unsupported) + ". Possible invented claim." };
  }
  if (unsupported.length > 0) {
    return { rule: "Claims", status: "review",
      message: "Pressure wording found: " + list(unsupported) + ". A person should check the tone." };
  }
  if (supported.length > 0) {
    return { rule: "Claims", status: "pass",
      message: "Claims found and supported by " + sourceName + ": " + supported.map(function (s) { return "'" + s + "'"; }).join(", ") + "." };
  }
  return { rule: "Claims", status: "pass", message: "No promises, discounts or claims found that are missing from our data." };
}

// ---------- The next-step rule (completeness) ----------
// A customer email should end with something the customer can do: reply, confirm, answer a question.
function checkNextStep(draft) {
  const asks = /\?|\b(?:reply|let us know|let me know|tell us|tell me|confirm|get in touch|contact us|call us|text us|get back to us|send us|message us)\b/i;
  if (asks.test(draft.text)) {
    return { rule: "Next step", status: "pass", message: "The draft gives the customer something to do next." };
  }
  return { rule: "Next step", status: "fail", blocks: false, message: "No clear next step for the customer (for example 'reply to confirm')." };
}

// ---------- The combined verdict ----------
// Blocked          : a serious problem was found (wrong price or date, invented claim, privacy),
//                    OR something could not be verified. Not verified means not approved.
// Needs correction : only fixable problems were found (a misspelled name, a missing next step).
// Approved         : all six checks passed.
function decideVerdict(draft, data) {
  const results = [
    checkPrice(draft, data), checkNumbers(draft), checkName(draft, data),
    checkDate(draft, data), checkClaims(draft, data), checkNextStep(draft)
  ];
  const blockers   = results.filter(function (r) { return r.status === "fail" && r.blocks; });
  const unverified = results.filter(function (r) { return r.status === "review"; });
  const fixable    = results.filter(function (r) { return r.status === "fail" && !r.blocks; });
  const problems   = results.filter(function (r) { return r.status !== "pass"; });

  let verdict;
  if (blockers.length > 0 || unverified.length > 0) { verdict = "Blocked"; }
  else if (fixable.length > 0) { verdict = "Needs correction"; }
  else { verdict = "Approved"; }

  let reason;
  if (problems.length === 0) {
    reason = "All six checks passed: price, long numbers, name, date, claims and next step.";
  } else {
    reason = (blockers.length === 0 && unverified.length > 0 ? "Could not be verified automatically, so a person must check it. " : "") +
      problems.map(function (r) { return r.rule + ": " + r.message; }).join(" ");
  }
  return { verdict: verdict, status: verdict, reason: reason, results: results };
}
