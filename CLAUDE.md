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

## Specs: keep them true

`docs/specs/` says in plain Hebrew what the tank and each enemy can and cannot do: `tank.md`, `giant-spider.md`, `spiderlings.md`, `ammo-thief.md`, `soldier.md`, `at-ambush.md`. Gal reads these instead of the code.

1. **Any change to behaviour or numbers** (ammo, range, speed, damage, timing, new or removed abilities) updates the matching spec in the same pull request, including the date at its top.
2. **Every new enemy gets its own file**, built like the existing ones, with links to it from the others.
3. Write what the code does now, checked against the code. No plans, no ideas, no code names.
