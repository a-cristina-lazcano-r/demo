// Self-test for the price rule. "expected" is what a careful human would say.
// callId "C1" means the call note says $179. callId "" means compare with the price book.
// knownGap: true marks a case the rule cannot handle yet (shown honestly on the page).
const PRICE_TESTS = [
  { text: "Your clean is $179 on Thursday.",                            callId: "C1", expected: "pass" },
  { text: "Your clean is $179.00 on Thursday.",                         callId: "C1", expected: "pass" },
  { text: "Your clean is 179 USD on Thursday.",                         callId: "C1", expected: "pass" },
  { text: "Your clean is USD 179 on Thursday.",                         callId: "C1", expected: "pass" },
  { text: "Your clean is 179 dollars on Thursday.",                     callId: "C1", expected: "pass" },
  { text: "Your clean is one hundred seventy-nine dollars.",            callId: "C1", expected: "pass" },
  { text: "Your clean is one hundred and seventy-nine dollars.",        callId: "C1", expected: "pass" },
  { text: "Your clean is a hundred seventy nine dollars.",              callId: "C1", expected: "pass" },
  { text: "See you Thursday at 11 a.m.",                                callId: "C1", expected: "pass" },
  { text: "Your clean is $159 on Thursday.",                            callId: "C1", expected: "fail" },
  { text: "Your clean is 159 USD on Thursday.",                         callId: "C1", expected: "fail" },
  { text: "Your clean is one hundred fifty-nine dollars.",              callId: "C1", expected: "fail" },
  { text: "Your clean is $179 plus a $20 fee.",                         callId: "C1", expected: "fail" },
  { text: "The total will be around one seventy-nine.",                 callId: "C1", expected: "review" },
  { text: "That will be 179 for the visit.",                            callId: "C1", expected: "review", knownGap: true },
  { text: "A deep clean is $249.",                                      callId: "",   expected: "pass" },
  { text: "A deep clean is $250.",                                      callId: "",   expected: "fail" }
];

// Tests for the long-numbers rule
const NUMBER_TESTS = [
  { text: "Call me on 5551234567 if you need anything.",              expected: "review" },
  { text: "You can reach us at (214) 555-0100.",                      expected: "review" },
  { text: "Account number 98765432 is on file.",                      expected: "review" },
  { text: "Card 4111 1111 1111 1111 will be charged.",                expected: "review" },
  { text: "Your clean is $179.00 on 2026-11-20.",                     expected: "pass" },
  { text: "The price is $1,179 and the ZIP code is 75001.",           expected: "pass" },
  { text: "See you Thursday at 11 a.m.",                              expected: "pass" }
];

// Tests for the name rule. "to" is the recipient from the customer record.
const NAME_TESTS = [
  { to: "Sarah Mitchell", text: "Hi Sarah, confirming your clean on Thursday.",           expected: "pass" },
  { to: "Sarah Mitchell", text: "hi sarah, confirming your clean on Thursday.",           expected: "pass" },
  { to: "Sarah Mitchell", text: "Hello Sarah Mitchell, confirming your clean.",           expected: "pass" },
  { to: "Sarah Mitchell", text: "Sarah, confirming your clean on Thursday.",              expected: "pass" },
  { to: "Lucia Fernandez", text: "Hi Luc\u00eda, we can clean on Friday.",                 expected: "pass" },
  { to: "Sarah Mitchell", text: "Hi Sara, thanks for booking.",                           expected: "fail" },
  { to: "Sarah Mitchell", text: "Hi Sarha, thanks for booking.",                          expected: "fail" },
  { to: "Sarah Mitchell", text: "Hi Priya, thanks for booking.",                          expected: "fail" },
  { to: "Sarah Mitchell", text: "Hi Sarah, we also cleaned for Tom Alvarez this week.",   expected: "fail" },
  { to: "Sarah Mitchell", text: "Thanks for booking, see you Thursday.",                  expected: "review" }
];

// Tests for the date rule. In our story today is Tuesday 17 Nov 2026.
// Call C5 says "Friday 20 Nov". Call C1 says "Thursday". Call C2 has no day. callId "" means no linked call.
const DATE_TESTS = [
  { callId: "C5", text: "Hi Lucia, we can clean on Friday 20th.",               expected: "pass" },
  { callId: "C5", text: "We can clean on Friday, November 20.",                 expected: "pass" },
  { callId: "C5", text: "We can clean on Friday 20 Nov at 10 a.m.",             expected: "pass" },
  { callId: "C5", text: "We can clean on Friday the 20th of November.",         expected: "pass" },
  { callId: "C5", text: "We can clean on Friday.",                              expected: "pass" },
  { callId: "C5", text: "We can clean on Friday 21st.",                         expected: "fail" },
  { callId: "C5", text: "We can clean on Saturday 21st.",                       expected: "fail" },
  { callId: "C5", text: "We can clean on Saturday.",                            expected: "fail" },
  { callId: "C5", text: "We can clean on Friday 13 Nov.",                       expected: "fail" },
  { callId: "C5", text: "We can clean on Friday 30 February.",                  expected: "fail" },
  { callId: "C1", text: "See you Thursday at 11 a.m.",                          expected: "pass" },
  { callId: "C1", text: "See you Wednesday at 11 a.m.",                         expected: "fail" },
  { callId: "C1", text: "See you tomorrow at 11 a.m.",                          expected: "review" },
  { callId: "C1", text: "Thanks for booking with us.",                          expected: "pass" },
  { callId: "C2", text: "We can come on Friday.",                               expected: "review" }
];

// Tests for the invented-claims rule. Call C4 says "10% discount applies". Call C1 has no discount.
const CLAIM_TESTS = [
  { callId: "C4", text: "The weekly plan gives you 10% off the standard clean.",   expected: "pass" },
  { callId: "C4", text: "We can give you 20% off.",                                expected: "fail" },
  { callId: "C1", text: "You also get 10% off.",                                   expected: "fail" },
  { callId: "C1", text: "We guarantee a spotless finish.",                         expected: "fail" },
  { callId: "C1", text: "Your satisfaction is guaranteed or your money back.",     expected: "fail" },
  { callId: "C1", text: "The first visit is free.",                                expected: "fail" },
  { callId: "C1", text: "Feel free to reply to this message.",                     expected: "pass" },
  { callId: "C1", text: "We are fully licensed and insured.",                      expected: "fail" },
  { callId: "C1", text: "We can be there within 30 minutes.",                      expected: "fail" },
  { callId: "C1", text: "Book now before we are fully booked.",                    expected: "fail" },
  { callId: "C1", text: "Last chance to reserve your spot!",                       expected: "review" },
  { callId: "C1", text: "Reply with your preferred day.",                          expected: "pass" },
  { callId: "",   text: "Window cleaning is $120 for inside windows.",             expected: "pass" },
  { callId: "C1", text: "Our crew is the most careful in all of Dallas.",          expected: "review", knownGap: true },
  { callId: "C1", text: "We will treat your home like our own.",                   expected: "review", knownGap: true }
];

// Tests for the combined verdict (all six rules together)
const VERDICT_TESTS = [
  { to: "Sarah Mitchell", callId: "C1", expected: "Approved",
    text: "Hi Sarah, confirming your standard clean on Thursday at 11 a.m. for $179. If you need to change anything, just reply to this message." },
  { to: "Priya Nair", callId: "C3", expected: "Approved",
    text: "Hi Priya, your deep clean for Monday is $249. Let us know if you'd like to book." },
  { to: "Sarah Mitchell", callId: "C1", expected: "Blocked",
    text: "Hi Sarah, confirming your standard clean on Thursday at 11 a.m. for $159. Just reply to this message." },
  { to: "Sarah Mitchell", callId: "C1", expected: "Blocked",
    text: "Hi Sarah, we guarantee a spotless finish. Reply to confirm Thursday." },
  { to: "Lucia Fernandez", callId: "C5", expected: "Blocked",
    text: "Hi Lucia, see you Saturday. Reply to confirm." },
  { to: "Sarah Mitchell", callId: "C1", expected: "Blocked",
    text: "Hi Sarah, call us on 5551234567. Reply to confirm Thursday at 11 a.m." },
  { to: "Sarah Mitchell", callId: "C1", expected: "Blocked",
    text: "Hi Sarah, see you tomorrow. Reply to confirm." },
  { to: "Sarah Mitchell", callId: "C1", expected: "Needs correction",
    text: "Hi Sara, confirming your clean on Thursday for $179. Reply to confirm." },
  { to: "Tom Alvarez", callId: "C4", expected: "Needs correction",
    text: "Hi Tom, the weekly plan gives you 10% off the standard clean." },
  { to: "Sarah Mitchell", callId: "C1", expected: "Needs correction", knownGap: true,
    text: "Hi Sarah, thanks for booking. Reply if you have any questions." }
];
