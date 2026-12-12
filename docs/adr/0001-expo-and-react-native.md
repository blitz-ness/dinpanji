# 1. Build with Expo and React Native

Date: 2026-12-12. Status: accepted.

## Context

The app must run on Android, iOS and the web, feel fast and polished, show home-screen widgets and an animated pet, and sync without a server. Flutter and Rust were also considered.

## Decision

Use Expo (SDK 58, React Native 0.88, New Architecture) with TypeScript and Expo Router. Routes live in `src/app/`, as Expo now recommends; logic lives in `src/core/`.

## Why

- **Sync:** TinyBase's MergeableStore (see ADR 2) is a JavaScript library that merges each field separately. Flutter's nearest option, `sqlite_crdt`, would mean rebuilding the sync layer.
- **Widgets:** `expo-widgets` lets widgets be written in React. Flutter widgets must be written by hand in Swift and Kotlin.
- **Web:** one codebase serves the web build with React Native Web.
- **Rust** was ruled out for the interface: its mobile UI frameworks (Dioxus, Tauri mobile) are still young.

## Trade-offs

Flutter draws every pixel itself and gives an identical look on every device. We accept small platform differences in exchange for the sync and widget fit above.
