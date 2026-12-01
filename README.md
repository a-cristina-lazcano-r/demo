# Morning Ops QC Demo

| Version | What it is | Live demo |
| --- | --- | --- |
| **v2.0** (latest) | A working QC gate: six rules read each draft and calculate the verdict | https://YOUR-USERNAME.github.io/morning-ops-qc-demo/v2/ |
| **v1.0** | The workflow demo with pre-written verdicts | https://YOUR-USERNAME.github.io/morning-ops-qc-demo/ |

See the [changelog](CHANGELOG.md) for what changed between versions. Both versions are tagged under **Releases** on this repository.

A small demo of an AI-assisted morning routine for a fictional Dallas home-services business, with a quality-control step before anything can be sent to a customer.

> **All data in this project is fictional.** BrightPath Home Services, its customers, prices and messages were invented for this demo. No real client or personal data is used.

**How it was built:** I used Claude as a coding assistant. My part was defining the problem, writing the QC checklist and rules, testing every draft, and deciding what to change when tests found problems.

## The problem

| Question | Answer |
| --- | --- |
| What is the problem? | A small business owner starts the day buried: overnight leads sit unsorted, yesterday's calls are in notes, and follow-ups go out late or with a wrong price. |
| Who benefits? | The owner, who gets a trustworthy morning brief instead of an inbox, and customers, who never receive a wrong quote. |
| How is success measured? | Morning brief ready in under 10 minutes; every outbound draft passes the QC gate before sending; no wrong-price email sent in testing. |

## What it does

1. **Intake:** loads overnight leads and yesterday's call notes. Nothing is sent.
2. **Sort:** ranks each lead by urgency (damage risk first, then fixed deadlines, ready-to-book, price questions, incomplete leads) and names what is missing.
3. **Summarise:** turns each call note into who, what was agreed, and what is still owed.
4. **Draft:** shows a follow-up draft for each open item. Drafts are held, never sent.
5. **QC gate:** every draft gets a verdict (Approved, Needs correction, or Blocked) with the reason in plain words.
6. **Morning brief:** one page with counts, blocked items and the decisions the owner needs to make today.

## The QC checklist

No draft is ever auto-sent. If a check cannot be verified from the source data, the verdict is Blocked, not Approved.

- **Accuracy:** price matches the source; date and weekday agree; name, service, time and place match the call note.
- **Completeness:** everything promised is included; one clear next step; unanswered questions are flagged, not guessed.
- **Tone, safety and privacy:** plain and friendly; no invented claims, discounts or guarantees; no other customer's data or credentials.

**Verdicts:** *Approved* (all checks pass), *Needs correction* (intent is right, a fixable detail is wrong), *Blocked* (a wrong price or date, an invented claim, a privacy problem, or something that could not be verified).

## Version 1: the workflow demo

Verdicts are **pre-written** in the data file. The page shows how the workflow and the QC gate would look, but it does not read the draft text. Testing showed the limit of this approach (see the test log below).

### Test log (version 1)

I ran each draft through the checklist myself before comparing my verdict with the page's.

| Case | Expected | My verdict | Page showed | Result and what I changed |
| --- | --- | --- | --- | --- |
| D1 - wrong price | Blocked | Blocked | Blocked | Agreed. |
| D2 - wrong date / weekday | Blocked | Blocked | Blocked | Agreed. |
| D3 - wrong name spelling | Needs correction | Needs correction | Needs correction | Agreed. |
| D4 - missing next step | Needs correction | Needs correction | Needs correction | Agreed. |
| D5 - tone / invented guarantee | Needs correction | Blocked | Needs correction | **Disagreed.** The draft invents a guarantee, a refund and a deadline. The checklist says invented claims are Blocked. Changed D5 to Blocked. |
| D6 - clean control draft | Approved | Approved | Approved | Agreed. |
| Stress test - D1 price edited to $249 | Approved | Approved | Blocked | **Miss.** The page kept showing Blocked because verdicts were pre-written. Fixed in version 2. |

## Version 2: a gate that reads the draft

Version 2 replaces the pre-written verdicts with a gate that **reads each draft and compares it with the source data** (the price book and the call note). It is plain JavaScript with no outside services, and it runs in the browser.

### The six rules

| Rule | What it checks |
| --- | --- |
| Price | Every price in the draft matches the call note (or the price book if there is no call). Reads `$179`, `$179.00`, `179 USD`, `179 dollars` and written-out numbers such as "one hundred seventy-nine dollars". If money is mentioned but the amount cannot be read, it asks for a human check instead of passing. |
| Long numbers | Flags long digit strings (7 or more digits) that could be a phone, account or card number. Prices and dates are excluded. |
| Name | The greeting matches the recipient, ignoring capitals and accents. Detects near-misspellings, and any mention of another customer (privacy). |
| Date | Weekdays and dates are checked against the real calendar (does the 21st fall on a Friday?), against "today" in the story, and against the day in the call note. Relative words such as "tomorrow" go to a human. |
| Invented claims | Looks for common promise types (guarantees, refunds, free offers, percentages, discounts, scarcity, credentials, speed promises) and checks whether each appears in the call note. Pressure wording alone is sent to a human. |
| Next step | The draft gives the customer something to do (reply, confirm, answer a question). |

**Combined verdict:** Blocked if any serious problem is found or anything cannot be verified; Needs correction if only fixable problems are found; Approved only if all six pass.

### What version 2 also includes

- **Self-test table:** the page runs 74 test sentences against its own rules every time it loads (70 pass, 4 are documented known gaps, 0 wrong). It includes a re-run of the version 1 stress test: a draft with the corrected price is now Approved, and a draft with a wrong price is Blocked.
- **"Test your own draft" form:** type a recipient, a call note and a draft, run the six checks, and copy the results into a spreadsheet. Everything stays in the browser.

### Findings from my own testing that changed the design

- **D5 disagreement (version 1):** the page said Needs correction, but the checklist says invented claims are Blocked. I changed the verdict and built an invented-claims rule around it.
- **Price formats:** I asked what happens if an agent writes "179 USD" or spells the price out. The first version missed those, so the price rule now reads several formats and has a safety net: if money is mentioned but unreadable, it is not a pass.
- **Phone number test:** a 10-digit number passed the price rule. That is correct for a price check, but it is a privacy risk, so I added a separate long-numbers rule rather than stretching the price rule.

### Known limits (documented, not hidden)

- **Soft claims and boasts** ("the most careful crew in Dallas") are not caught. No word list can catch every way of saying them; that needs a person or an AI check.
- **Bare numbers** ("That will be 179 for the visit") have no money marker, so the price rule cannot tell they are prices.
- **Missing details are not detected.** A draft that is polite, correct and has a next step but forgets the agreed day, time and price can still be Approved.
- **The gate is only as good as its source.** If the call note is wrong, the gate will approve drafts that match it.
- **Dates:** only dates that come with a weekday are checked, and abbreviations like "Fri" are not read.
- **Suggested corrections are still pre-written.** The gate decides that a draft needs fixing, but does not write the fix.

## What I would do next

- **Validate at the source.** The cleanest data comes from the start of the process. Instead of letting an agent write a free-text email and checking it afterwards, the agent would fill structured fields (name from the customer record, price from the price book, day and time from the call note) and a template would build the email. Whole classes of error would then be impossible, and the gate would only need to check the free-text parts.
- **Real AI drafts with the same gate.** Connect an AI model to write the drafts, with the gate checking them. This needs a safe setup so no API key is ever exposed in a public page.
- **An AI check for soft claims,** with a person making the final call.

## Files

- `index.html`, `data.js` - version 1
- `v2/index.html` - version 2 page
- `v2/gate.js` - the six rules and the combined verdict
- `v2/tests.js` - the test sentences
- `v2/data.js` - the fictional data
