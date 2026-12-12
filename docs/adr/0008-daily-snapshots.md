# 8. Daily snapshots

Date: 2026-12-13. Status: accepted.

## Context

Sync carries a mistaken delete to every device within seconds, so sync alone is not a backup. The plan asks for a daily snapshot with a 14-day history.

## Decision

**Where.** Each device keeps its own snapshots in its own storage (the SQLite key-value store on phones, localStorage on the web), not in Drive. A mistake that sync spreads is still undone from any one device, the copies work with sync off and offline, and they cost no Drive calls and raise no question about encrypting them. Every device holding its own copies is also redundancy.

**When.** The first time the app runs on a local day, before that day's changes, and again at midnight if the app stays open. An empty store is never saved, so a fresh install cannot push out real copies. Only the newest 14 days are kept.

**What.** The store's plain content (`getContent()`: tables and values), with the day, time and device: `{"format":"dinpanji-snapshot","version":1,"slot","takenAt","device","content"}`. Plain content, not the mergeable content with its timestamps, because a restore has to win.

**Restore.** The current data is first saved in a single undo slot, then the snapshot is written with `setContent`. Because this records new changes with new timestamps, it wins over what is there now, deletions included, and sync carries the restore to the other devices. A test checks this across two syncing devices. Undo restores the undo slot the same way and then clears it. If the current data cannot be saved first, nothing is restored.

## Trade-offs

- Changes made on a day after its snapshot and before a restore are lost by the restore, apart from the undo slot.
- Copies on a lost device are gone with it; the Drive sync files still hold the latest data.
- On the web, localStorage is limited to a few megabytes. A copy that does not fit is skipped and tried again the next day.
- An export to JSON and CSV, also in the plan, is separate work.
