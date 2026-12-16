# 61. Reading in two taps, with book names from Open Library

Date: 2026-12-16. Status: accepted. Changes the reading log of ADR 27, which had
no book search because it would send what you read to an online catalogue.

## Context

Logging a read meant adding a book by title and author, choosing a shelf, then
pressing Read today. The owner asked for what you're reading and minutes only,
the book optional, and its name completed from the internet.

## Decision

- **One card:** a book name that may stay empty, minutes, and one button.
  It opens on the book read last. A new name goes on the Reading now shelf.
- **`readDays` rows gain `minutes`.** Reading without a book uses the book id
  `none`. Older versions ignore the minutes and still count the day.
- **Suggestions come from Open Library's public search:** no key, no account.
  The request holds only the typed words, starts at three letters, and waits for
  a pause in typing. The field says where suggestions come from, and the privacy
  policy lists it. Without a connection there are simply none.
- Google Books was tried and turns away requests without an API key.

## Trade-offs

- What you type is seen by Open Library. Leaving the name empty sends nothing.
- It knows few Bangla titles; those are typed by hand.
- Minutes logged for the same book and day on two offline devices keep only the
  later total.
