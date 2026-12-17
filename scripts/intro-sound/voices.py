"""usage: voices.py models_dir out_dir ; says the intro's lines with two open models (see assets/sounds/README.md)"""
import sys

import numpy as np
import soundfile as sf
import torch
from kokoro_onnx import Kokoro
from llama_cpp import Llama
from snac import SNAC

MODELS, OUT = sys.argv[1], sys.argv[2]
EN = {
    'hello': "Hi, I'm your companion!",
    'habit': 'One small habit!',
    'grow': 'I grow with you!',
    'areas': 'Room for the rest of life.',
    'yours': 'Your notes stay yours.',
    'ready': 'Shall I show you around?',
}
# Each line with the seed of the take we kept; "..." makes it pause there.
BN = {
    'hello': ('এই যে, আমি তোমার সঙ্গী।', 22),
    'habit': ('ছোট্ট... একটা অভ্যাস।', 20),
    'grow': ('তুমি এগোও, আমিও বাড়ি।', 5),
    'areas': ('জীবনের বাকিটাও আছে।', 5),
    'yours': ('তোমার কথা তোমারই।', 6),
    'ready': ('একটু ঘুরিয়ে দেখাই?', 5),
}


def trim(a, sr):
    w = sr // 100
    loud = np.sqrt(np.convolve(a**2, np.ones(w) / w, 'same'))
    i = np.where(loud > max(0.01, loud.max() * 0.04))[0]
    return a[max(0, i[0] - w) : i[-1] + 4 * w]


def save(name, a, sr):
    sf.write(f'{OUT}/{name}.wav', trim(a.astype('float32'), sr), sr)


kokoro = Kokoro(f'{MODELS}/kokoro.onnx', f'{MODELS}/voices.bin')
for line, text in EN.items():
    save(f'en-{line}', *kokoro.create(text, voice='af_heart', speed=1.0, lang='en-us'))

svara = Llama(f'{MODELS}/svara.gguf', n_gpu_layers=-1, n_ctx=2048, verbose=False, last_n_tokens_size=1024)
snac = SNAC.from_pretrained('hubertsiuzdak/snac_24khz').eval()
for line, (text, seed) in BN.items():
    prompt = [128259, 128000, *svara.tokenize(f'Bengali (Female): {text}'.encode(), add_bos=False, special=True), 128009, 128260]
    svara.reset()
    svara.set_seed(seed)
    codes = []
    for x in svara.generate(prompt, temp=0.6, top_p=0.9, top_k=40, repeat_penalty=1.1):
        if x in (128258, 128262) or len(codes) >= 7 * 70:
            break
        if x == 128257:
            codes = []
        elif x >= 128266:
            codes.append(x - 128266 - (len(codes) % 7) * 4096)
    q = np.array(codes[: len(codes) // 7 * 7]).reshape(-1, 7)
    layers = [torch.tensor(q[:, c].reshape(1, -1).copy()) for c in ([0], [1, 4], [2, 3, 5, 6])]
    with torch.inference_mode():
        save(f'bn-{line}', snac.decode(layers)[0, 0].numpy(), 24000)
