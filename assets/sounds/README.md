# Sounds

`rain.m4a`, `waves.m4a` and `forest.m4a` play during focus sessions.

## The intro's tracks

`intro-en.m4a` and `intro-bn.m4a` play along with the intro clip (ADR 76 and 77).
Music, effects and voice are one file for each language, 19.5 seconds long.

| Part | Made with | Licence |
|---|---|---|
| Music and effects | `scripts/intro-sound/music.py`, as code, with no samples | ours |
| English voice | [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), voice `af_heart` | Apache 2.0 |
| Bangla voice | [Svara-TTS v1](https://huggingface.co/kenpath/svara-tts-v1), Bengali (Female) | Apache 2.0 |

Both voices ran on our own computer. The mix raises them by 12% (1.12), to sound
like a small creature.

### Making them again

Needed when a line in the app or a cue in `src/core/guide/clip.ts` changes. The
times in `mix.py` follow those cues.

1. In a Python 3.12 environment, install `numpy scipy soundfile torch snac
   kokoro-onnx llama-cpp-python`. Put the models in one folder as `kokoro.onnx`,
   `voices.bin` and `svara.gguf`.
2. `python scripts/intro-sound/voices.py <models> <out>` writes the spoken lines.
   Svara says a line differently for each seed, so a new line needs a few seeds
   and someone to listen.
3. For each language, `python scripts/intro-sound/mix.py bn.wav 1.12
   hello=<out>/bn-hello.wav habit=… grow=… areas=… yours=… ready=…`
4. `afconvert -f m4af -d aac -b 80000 -q 127 -s 2 bn.wav intro-bn.m4a` (macOS).
