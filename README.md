# Temple Border Clash

Playable browser prototype for the tabletop rules in [Temple Border Clash Rules.md](./Temple%20Border%20Clash%20Rules.md).

## Run

Open [index.html](./index.html) in a browser.

## What is implemented

- 2-player hot-seat flow with hidden handoff between turns
- Resource phase, action phase, combat resolution, and victory checks
- Temple claims, contested temples, deployment, repair, and retreat
- All six core cards
- UN intervention after infantry losses
- 10-round ceasefire with tiebreakers

## Notes

- The board is implemented as a straight road: Bangkok -> Temple A -> Temple B -> Temple C -> Phnom Penh.
- Retreat can always go to your capital, and can also go to an adjacent friendly temple.
- If no legal action is available, the prototype allows a forced pass to prevent soft-locks.
