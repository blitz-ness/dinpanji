# Sync

The Google Drive synchronizer lives here (roadmap phase 4). See
[ADR 0002](../../docs/adr/0002-local-first-sync-through-google-drive.md).

In short: each device keeps a TinyBase MergeableStore on the device and
writes only its own file in a visible app folder in the user's Google Drive
(`drive.file` scope). Other devices read those files and merge them. No
server is involved. Code here must keep at least 90% test coverage.
