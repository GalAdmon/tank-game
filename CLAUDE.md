# Tank game: how we work

The live game is built from the branch `claude/project-thread-drcb7z`, not `main`. Start from it and open pull requests against it.

## Wins and losses: read first, write as you go

- `docs/losses.md`: what we tried that did not work (bugs, technical obstacles, ideas that turned out bad).
- `docs/wins.md`: what we tried that worked (problems solved, things that improved the experience or performance).

Rules, set by Gal:

1. **Read both before starting work**, and use the lessons that apply.
2. **Write in real time.** Add the entry the moment something fails or works, before moving on, and commit it with the work. Never reconstruct entries at the end: after-the-fact notes are always weaker.
3. **Include things Gal was not part of.** For example: a sound site that had nothing and another with a better selection, or a coding approach that failed and was replaced.
4. **Only things with a lesson** that carries over to other work. Skip the tiny ones.
5. Write in short, plain Hebrew, using the template at the top of each file. Newest entry goes first, under "רישומים".
6. Do not guess. Write that Gal liked something only if Gal said so, and say when something is not yet verified.
7. If a later finding changes an entry, correct that entry. On a merge conflict in these files, keep both sides.

## Text in the game: short, like the IDF radio

Set by Gal (27.12.2026): the game explained too much in words. For every line shown during play:

1. **First ask if it is needed at all.** No line for what the player can already see on the screen or on a button.
2. What must be said is a short report or order, about 2 to 5 words, in IDF radio and armour language: "היתקלות! חוליית נ״ט", "נוע לסימון", "נותק מגע".
3. **Every instruction to the player is in the imperative, singular** (imperative set by Gal, 29.12.2026): "נוע לסימון", "פרוס עשן", "אל תעצור". Not the infinitive ("לנוע"), not the plural ("סעו"), not a bare noun ("מכת צריח"). Reports ("זחל נפגע") and names of controls stay as they are.
4. Use terms most players know. Radio code words are fine, the players are Israelis who served, but never a whole line made only of them (Gal, 31.12.2026). An unarmoured vehicle is "גלגלים" (Gal, 31.12.2026).

## The way of the story

Whoever puts a new goal on the map calls `G.route.to(x, z)` (`src/route.js`). Up to 220 m to each side of that way there are no spiders; further out they get more and more (`src/wilds.js`).

## Specs: keep them true

`docs/specs/` says in plain Hebrew what the tank and each enemy can and cannot do: `tank.md`, `giant-spider.md`, `spiderlings.md`, `ammo-thief.md`, `soldier.md`, `at-ambush.md`, `story.md`. `difficulty.md` is the 1 to 100 difficulty scale (Gal 29.12.2026) and the six parts it is made of (asked for by Gal 2.1.2027): when difficulty changes, say which part changed, from what to what. Measure and update it at the end of any change that affects how hard a fight is. Gal reads these instead of the code.

1. **Any change to behaviour or numbers** (ammo, range, speed, damage, timing, new or removed abilities) updates the matching spec in the same pull request, including the date at its top.
2. **Every new enemy gets its own file**, built like the existing ones, with links to it from the others.
3. Write what the code does now, checked against the code. No plans, no ideas, no code names.
