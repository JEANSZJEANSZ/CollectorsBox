"""Weaves the small repeating cloth and paper pictures behind the buttons and panels.

    python art/ui/cloth.py      writes src/lib/ui/craft/{linen,kraft}.webp
"""
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[2] / 'src/lib/ui/craft'
N = 256  # shown at half size, so it stays sharp on phones
rng = np.random.default_rng(12)


def smooth(a, sigma, axes=(0, 1)):
    """Blur that wraps round, so the picture repeats without a seam."""
    f = np.fft.fft2(a)
    for axis in axes:
        k = np.fft.fftfreq(a.shape[axis])
        g = np.exp(-2 * (np.pi * k * sigma) ** 2)
        f = f * (g[:, None] if axis == 0 else g[None, :])
    out = np.fft.ifft2(f).real
    return (out - out.mean()) / out.std()


def save(name, base, shade, warmth=0.0):
    rgb = np.array(base, float)[None, None] * (1 + shade[..., None])
    rgb += warmth * shade[..., None] * np.array([1.0, 0.2, -0.8]) * 40
    Image.fromarray(np.clip(rgb, 0, 255).astype('uint8')).save(OUT / f'{name}.webp', quality=82, method=6)


y, x = np.mgrid[0:N, 0:N]
T = 4  # thread width in pixels
over = ((x // T + y // T) % 2).astype(float)
across = np.sin(np.pi * ((y % T) + 0.5) / T)
down = np.sin(np.pi * ((x % T) + 0.5) / T)
weave = np.where(over > 0, across, down)
# every thread has its own thickness and tone, with a few slubs
slub_a = smooth(rng.normal(size=(N, N)), 18, (1,)) * 0.6 + np.repeat(rng.normal(size=N // T), T)[:, None] * 0.7
slub_d = smooth(rng.normal(size=(N, N)), 18, (0,)) * 0.6 + np.repeat(rng.normal(size=N // T), T)[None, :] * 0.7
threads = np.where(over > 0, slub_a, slub_d)
save('linen', (233, 214, 184), (weave - weave.mean()) * 0.13 + threads * 0.032 + smooth(rng.normal(size=(N, N)), 22) * 0.005)

# kraft card: short fibres lying every way, faint mottling
fibres = smooth(rng.normal(size=(N, N)), 5, (1,)) + smooth(rng.normal(size=(N, N)), 5, (0,)) * 0.6
flecks = np.clip(smooth(rng.normal(size=(N, N)), 1.1) - 2.4, 0, 1)
save('kraft', (208, 163, 108), fibres * 0.022 + smooth(rng.normal(size=(N, N)), 9) * 0.009 - flecks * 0.25)
print({p.name: p.stat().st_size for p in OUT.glob('*.webp')})
