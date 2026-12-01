# Changelog

All data in this project is fictional.

## v2.0.0 - the QC gate reads the draft

**Added**
- Six rules that read each draft and compare it with the source data: price, long numbers, customer name, date, invented claims and next step.
- A combined verdict (Approved, Needs correction, Blocked) calculated by the page, with the reason for each result.
- The price rule reads several formats ($179, $179.00, 179 USD, 179 dollars, written-out numbers) and asks for a human check when money is mentioned but the amount cannot be read.
- A self-test table: 74 test sentences, with 4 known gaps documented openly.
- A "Test your own draft" form, with a button to copy results into a spreadsheet.

**Changed**
- Verdicts are no longer pre-written. The version 1 stress test (correcting a price in a draft) now behaves correctly.
- Draft D5 is now Blocked, because it invents a guarantee, a refund and a deadline.

**Known limits**
- Soft claims and boasts, bare numbers without a money marker, and missing details are not detected. See the README.

## v1.0.0 - the workflow demo

**Added**
- Overnight leads sorted by priority, with the reason for each.
- Call summaries (who, what was agreed, what is still owed).
- Six draft emails with Approved, Needs correction or Blocked verdicts, shown as held and never sent.
- A morning brief with counts and the decisions the owner needs to make.
- A test log comparing my own checks with the page.

**Known limits**
- Verdicts were pre-written, so the page did not read the draft text. This was fixed in v2.0.0.
