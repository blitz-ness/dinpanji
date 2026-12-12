# 2. Local-first sync through the user's Google Drive

Date: 2026-12-12. Status: accepted (implementation in roadmap phase 4).

## Context

The app needs live sync between a user's devices without running any server.

## Decision

- Each device keeps a TinyBase MergeableStore (a CRDT with hybrid logical clocks and per-cell last-writer-wins) persisted locally with SQLite, or IndexedDB on the web.
- Sync uses a visible app folder in the user's own Google Drive with the narrow `drive.file` scope.
- Each device writes only its own file in that folder, so two devices never overwrite each other's file. Devices read the other files and merge them.
- While the app is open, devices poll Drive's changes list, so changes arrive in about 5 to 30 seconds. Drive push notifications are not used because they need an HTTPS server to receive them.
- Encryption of the sync files (libsodium, XChaCha20-Poly1305 with an Argon2id key) is optional, offered at setup and off by default.

## Ruled out

- WebRTC peer-to-peer libraries such as y-webrtc: they still need signalling servers, and NAT traversal fails on many mobile networks.
- PowerSync, ElectricSQL and Triplit: they need a backend server.
- Dropbox longpoll would give near-instant sync; it may come after version 1.
