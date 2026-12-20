# CasinoRoyal · Blackjack

**[Download CasinoRoyal.html](https://github.com/MoriartyAC/CasinoRoyal/raw/refs/heads/main/CasinoRoyal.html)** and open the saved file in a modern desktop browser. The single file works offline. It needs no installation, account, server or network connection. The source version opens from `CasinoRoyal/index.html` with its sibling files in place. Reloading clears the session.

## First hand

The demo opens at hand 14 of 44, with a player 7 and 4 against the dealer’s 6. Use **Restart** to rewind, the slider to jump between opening hands, or the arrow buttons to step through the shuffle. Play advances every three seconds at 1×. The demo and manual shoes stay separate.

| What the default example shows | Result |
| --- | --- |
| Visible cards | 81 earlier + 3 active = 84 of 312 |
| Running count, true count, decks remaining | +8, +1.82, 4.38 |
| Double, hit, stand | +0.802, +0.401, −0.070 net units per original bet |
| Pre-deal player return, using the 81 earlier exposures only | −0.95% estimate, approximate 95% interval −1.38% to −0.51% |

The three action values answer a question about **this particular 11 against 6**. The pre-deal number averages over possible starting hands from the shoe just before those three ranks appeared. A favorable decision can occur in a losing shoe. Neither number guarantees a return.

## Manual entry

1. Open **Table rules** to set 1, 2, 4, 6 or 8 decks, stand or hit on soft 17, a 3:2 or 6:5 natural payout, and whether doubling is allowed on any first two cards. Changing deck count starts new shoes and clears the undo history.
2. Select **Manual entry**. If joining a shoe already in progress, use **Seen earlier** for known prior exposures, then choose **Player**. Unknown prior cards cannot be reconstructed.
3. Enter two player ranks and then the dealer’s visible upcard. The input target advances automatically. Select **Dealer** to replace a mistaken upcard. Add hit cards under **Player**. Suits are illustrative and have no effect.
4. Choose **Next hand** to move the active cards into history. Add any newly exposed dealer hole card and extra draws under **Seen earlier** before entering the next deal. Leave hidden ranks out. Log each exposed rank once. The calculator models one player.
5. **Undo** reverses the last entry or hand advance. **View history** shows rank tags and cumulative counts. **Reset shoe** clears manual data after confirmation.

The rank keys are A, 2–9, 0 or T for ten, J, Q and K. Backspace undoes the last edit. Enter advances the hand when a button does not have keyboard focus. Demo controls accept the left and right arrows and Space.

## Reading the model

- **Hi-Lo** adds 1 for 2–6, 0 for 7–9 and −1 for 10, J, Q, K or A. Running count includes all visible ranks. True count divides by the exact number of unseen cards divided by 52, including the hidden hole. Displayed values are rounded. The history orders each hand as first player card, dealer upcard, second player card, then hits.
- **Action EV** maximizes expected net return among stand, hit and, when enabled, double. A positive value is an expected gain and a negative value an expected loss. The best of three negative actions has the smallest expected loss. The chart rescales around zero for each hand. A tie pushes for zero. Doubling takes one card and risks two original units. A hit continues optimally over hit and stand only. A multi-card 21 stands. A two-card natural settles at the selected payout after a clear peek.
- **Conditioning** assumes a US hole card. Against an ace or ten-value upcard, decisions assume a dealer peek ruled out blackjack. If the dealer actually has blackjack, no playing decision remains. Simultaneous naturals push. The pre-deal simulation includes those outcomes.
- **Finite shoe** uses the remaining rank counts directly. For N unseen cards, M eligible holes, and n copies of a value, its next visible draw probability is n × (1 − I/M) / (N − 1). I is 1 if that value can be the hole and 0 otherwise. After each player hit the solver updates these counts. Standing enumerates all eligible holes and dealer continuations without replacement. The solver uses floating-point arithmetic and memoization. Two shoes with the same Hi-Lo count can have different action EVs.
- **Pre-deal estimate** simulates 250,000 independent hands with seed 42. It removes prior exposures only. Each trial draws without replacement and restores the starting mixture afterward. The simulated strategy is fixed for that mixture. Its decision table optimizes under a with-replacement approximation to the starting frequencies. The 95% interval is the mean ± 1.96 sample standard errors. It measures simulation noise only and excludes model and strategy errors.
- **Demo data** uses a deterministic shuffle with seed 605. The recorded hand sequence uses a simple draw-to-17 policy for both sides. Prior holes and extra draws are revealed between stops. Dealer blackjack hands contribute history but have no decision stop. The replay stops near 78% penetration or with fewer than 12 cards to start a hand. Changing playing rules re-evaluates each snapshot while keeping the recorded ranks fixed.
- **Limits** include a conservative reserve check near exhaustion. When aces count as one, the solver needs at least 38 total points across the player, dealer upcard and remaining shoe to guarantee all continuations. The pre-deal model requires that reserve in the unseen shoe alone. The app reports unavailable estimates when it cannot finish safely.

Pairs play as one hand. Splits, surrender, insurance, side bets, bankroll sizing, video recognition and roulette are outside this first milestone. This is a local research tool with no live feeds or betting integration.

## Source and verification

The `CasinoRoyal` folder contains the editable source and dependency-free Node tests. With a recent Node.js version, run the following commands inside that folder.

```sh
node build.js
node --test tests/*.test.js
```

The build writes the portable HTML one directory above the source. Tests cover counts and resets, manual edits, deck limits, pushes, naturals, S17/H17 choices, doubling, seeded simulations and replay visibility. Seven independent tests each enumerate all 5,040 physical deals of a seven-card remainder. The bundled HTML tests exercise the real inline scripts and event handlers in a mock document. They do not verify browser layout.

For a browser smoke check, try **Manual entry** on a fresh six-deck shoe with the default rules. Click **5**, **6**, **6**. The count should be +3 and the highest action should be double at +0.683. Enter **8** to see stand on 19 and remove double. Undo should restore the opening decision. Switch to **Demo shoe** and back to confirm that each mode keeps its own position.
