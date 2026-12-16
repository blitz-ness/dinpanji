# 27. Money and reading

Date: 2026-12-13. Status: accepted. Book search and how reading is logged changed in ADR 61.

## Context

The money books that last, Your Money or Your Life, The Psychology of Money and I Will Teach You to Be Rich, care less about the size of a budget than about spending on what you value, saving first, and waiting before buying. Budget apps want bank linking or every amount typed in, and most people stop after a month. The reading books, How to Read a Book and Building a Second Brain, ask for notes in your own words, kept where you will find them again and tied to what you're working on. Reading apps are social catalogues; notes live somewhere else.

## Decision

- **Two optional areas, off by default,** each turned on in Settings under Areas with the synced values `moneyOn` and `readingOn`.
- **Money as habits.** Five money habits (write down spending, wait a day before buying, two no-spend days a week, a weekly look at accounts, saving first once a month) can be added in one tap. After that they are ordinary habits inside the active habit limit.
- **A monthly look back with no amounts.** The `moneyMonths` table holds one row per month with three short answers: what was money well spent, what you would rather have back, and one change. Today offers it in the last two days of a month and the first seven of the next, until it is written. The app never asks for amounts, balances or bank details.
- **A reading log.** `books` holds each book with its title, author, shelf (reading, want to read, finished) and the days it was started and finished. `readDays` holds one row per book and day, keyed by both, so marking the same day on two devices merges into one.
- **Highlights with notes.** `highlights` keeps a line from a book with your note, the day and, when the life compass is on, an area of life. Keeping one also marks the day as read.
- **Today.** The reading card lists the books you're reading, each with Read today, and a quick highlight.
- **The pet learns.** Each day you read adds to the reader trait.
- **Export and import** carry all four tables. On import, a month or a book you already have keeps yours, and a highlight or reading day for a book that isn't in the file or the app is skipped.

## Trade-offs

- No spending totals, categories or charts. Anyone who wants them still needs a budget app; Dinpanji keeps to the habits and the look back.
- No book search or covers, because that would need an online catalogue and send what you read to it.
