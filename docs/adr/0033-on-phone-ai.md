# 33. An experimental on-phone AI switch, off by default

Date: 2026-12-13. Status: accepted.

## Context

The slip prediction (ADR 0032) explains itself with fixed sentences. A language model could say the same thing more warmly, but sending a person's habits to a server would break the app's promise that everything stays on their devices. Recent Android phones carry a small model of their own: Gemini Nano, run by the system's AICore and reachable through ML Kit's Prompt API (`com.google.mlkit:genai-prompt` 1.0.0, Android 8.0 and up, about 4,000 tokens of context, a per-app quota, and not on phones with an unlocked bootloader).

## Decision

- **A local Expo module** (`modules/on-device-ai`, Android only) offers three calls: the model's status, asking the system to download it, and generating text. Each catches its own errors and answers a plain value.
- **Off by default, and only where the phone has a model.** The switch shows in the profile under Predictions only when the status isn't "unavailable"; iPhone and the web app never show it.
- **It only rewords.** The prompt (`src/core/predict/aiWording.ts`) gives the model the habit's name, the reasons the prediction already found and the tiny version, and asks for one kind sentence with no numbers, medical advice or emoji. The answer is trimmed to one line and dropped if it is too short, too long or holds a link; then the app's own words are shown. A small caption says the line was written by the phone's AI.
- **English only for now,** since the model's Bangla is not documented; in Bangla the app keeps its own sentences.
- **Nothing new leaves the phone,** and nothing the model writes is stored beyond memory for the day.

## Trade-offs

- Only some phones (recent Pixels and Galaxy flagships, among others) have the model, so most people won't see the switch yet.
- The client library adds a little to the Android app's size for everyone, while the model itself is downloaded by the system.
- The Prompt API is new; if its behaviour changes, the module answers "unavailable" or null and the app carries on with its own words.
- The iPhone has a comparable on-device model, but a React Native bridge for it is still a preview; it can follow later behind the same switch.
