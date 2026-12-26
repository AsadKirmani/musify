export interface CoverPalette {
  /** Top gradient color for Now Playing background */
  bgTop: string;
  /** Mid gradient color fading into #121212 */
  bgMid: string;
  /** Rich tinted background for mobile floating MiniPlayer */
  cardBg: string;
  /** Darker gradient end for mobile floating MiniPlayer */
  cardBgEnd: string;
}

export const DEFAULT_COVER_PALETTE: CoverPalette = {
  bgTop: "#332e2c",
  bgMid: "#1e1b1a",
  cardBg: "#2c2826",
  cardBgEnd: "#1f1c1b",
};

const paletteCache = new Map<string, CoverPalette>();

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;

  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) {
    return [0, 0, l];
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

  let h = 0;
  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }

  return [h * 60, s, l];
}

function hslToCss(h: number, s: number, l: number): string {
  const hue = Math.round(((h % 360) + 360) % 360);
  const sat = Math.round(clamp(s, 0, 1) * 100);
  const light = Math.round(clamp(l, 0, 1) * 100);
  return `hsl(${hue}, ${sat}%, ${light}%)`;
}

function buildPalette(r: number, g: number, b: number): CoverPalette {
  const [h, s] = rgbToHsl(r, g, b);
  const safeSat = clamp(s * 0.9, 0.14, 0.58);

  return {
    bgTop: hslToCss(h, safeSat, 0.25),
    bgMid: hslToCss(h, safeSat * 0.85, 0.13),
    cardBg: hslToCss(h, clamp(s, 0.2, 0.62), 0.27),
    cardBgEnd: hslToCss(h, clamp(s, 0.18, 0.58), 0.19),
  };
}

export async function extractCoverPalette(
  imageUrl?: string,
): Promise<CoverPalette> {
  if (!imageUrl) {
    return DEFAULT_COVER_PALETTE;
  }

  const cached = paletteCache.get(imageUrl);
  if (cached) {
    return cached;
  }

  try {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";

    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Image load failed"));
      img.src = imageUrl;
    });

    const size = 24;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      return DEFAULT_COVER_PALETTE;
    }

    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let weightSum = 0;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i] ?? 0;
      const g = data[i + 1] ?? 0;
      const b = data[i + 2] ?? 0;
      const a = data[i + 3] ?? 0;
      if (a < 200) continue;

      const [, s, l] = rgbToHsl(r, g, b);
      // Skip near-black and near-white pixels and boost vivid hues slightly
      if (l < 0.08 || l > 0.92) continue;

      const weight = 0.35 + s * 1.65;
      rSum += r * weight;
      gSum += g * weight;
      bSum += b * weight;
      weightSum += weight;
    }

    if (weightSum <= 0) {
      paletteCache.set(imageUrl, DEFAULT_COVER_PALETTE);
      return DEFAULT_COVER_PALETTE;
    }

    const palette = buildPalette(
      rSum / weightSum,
      gSum / weightSum,
      bSum / weightSum,
    );
    paletteCache.set(imageUrl, palette);
    return palette;
  } catch {
    paletteCache.set(imageUrl, DEFAULT_COVER_PALETTE);
    return DEFAULT_COVER_PALETTE;
  }
}
