# 29. Book notes, dopamine resets and flow

Date: 2026-12-13. Status: accepted.

## Context

A second pass over the books behind Dinpanji found ideas the app still left out. Ikigai asks what you love, what you're good at, what the world needs and what you can be paid for. Kaizen improves by tiny fixes to what gets in the way. Dopamine Nation and Dopamine Detox describe a short fast from easy pleasures, where the craving peaks in the first days and then eases. The Subtle Art of Not Giving a F*ck asks you to choose a few values and to care less about what isn't yours. The Let Them Theory and the Stoics split worries into what you can act on and what you can't. The Comfort Crisis argues for one hard challenge a year. Flow says to notice when work absorbs you. Energy audits from The Power of Full Engagement and Essentialism list what gives and what drains energy. Bangladesh's six seasons give a natural rhythm for looking back. Slow Productivity and Burnout ask for gentler pacing. The 5 Second Rule counts down to start.

Each idea is a small list of short notes, so building a table for each would have grown the sync format for little gain.

## Decision

- **One `notes` table for short notes.** Each row has a kind (ikigai, value, friction, win, worry, energy, season, craving, challenge), a day, up to 200 characters of text, a tag and a done flag. Notes that exist once per key (an ikigai part, a value, a season's look back, a year's challenge, a day's craving) use a fixed id built from the kind and the tag, so two devices that write the same one merge into one row.
- **The life compass** gains an ikigai map with a purpose line, up to five chosen values and one hard challenge for the year that you mark done.
- **Reflection** gains sections beside tonight's question: wins, worries (mine to act on, or not mine, let it go; mine can go to the day plan), an energy audit with the top givers and drains over 30 days, a fix list of frictions, and a look back at each of the six seasons, offered on Today in the last ten days of a season. Four evening questions join the set, which now has eighteen. On a low-mood day Today shows an earlier win.
- **Dopamine resets** live in a `resets` table: a start day, a length of 1, 7 or 30 days, the easy pleasures paused and a barrier you put in your way. Today asks how strong the pull is each day and the attention screen draws the curve. Resets never overlap; stopping one ends it at yesterday.
- **Flow rating.** A focus session can be rated 1 to 5; the scoreboard shows the 30-day average and the part of the day that flows best.
- **Ready-made habits** from the books (a slow morning, stopping at 80% full, time outdoors, letting go of one thing) are picked with one tap on the new-habit screen, and a habit's page offers a five-second count to start.
- **The weekly review** offers one habit to grow at a time and shares a short summary as text.
- **Room on the web app.** All the new screens and cards load through one module, `src/ui/books.ts`, on first use, and the export and import buttons in Settings load when the screen opens. The first load stays under the 400 KB ceiling.

## Trade-offs

- A shared notes table means one shape for very different things; rules per kind in `normaliseNote` keep each kind's tag valid.
- The craving curve depends on what you log; it is a picture of your own answers, not a measure.
- Worries and wins are private notes like the rest, kept on your devices and in your encrypted sync.
