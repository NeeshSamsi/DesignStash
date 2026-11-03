/** The part of Electron's NativeImage that the report screenshot needs. */
export interface CapturedImage {
  getSize: () => { width: number; height: number }
  resize: (options: { width: number }) => CapturedImage
  toJPEG: (quality: number) => Buffer
}

export const SCREENSHOT_LIMITS = {
  /** Widest the screenshot goes. */
  maxWidth: 1280,
  /** About 600 KB of JPEG. */
  maxBytes: 600_000,
  startQuality: 80,
  minQuality: 40,
  qualityStep: 10,
  /** Each retry at the lowest quality shrinks the picture by this much. */
  shrink: 0.8,
  minWidth: 320
} as const

export interface FittedScreenshot {
  dataUrl: string
  bytes: number
  width: number
  quality: number
}

/**
 * Scales a window capture to at most 1280 px wide and encodes it as a JPEG under about 600 KB:
 * the quality drops first, then the picture shrinks, until it fits. Null when nothing fits.
 */
export function fitScreenshot(image: CapturedImage): FittedScreenshot | null {
  const L = SCREENSHOT_LIMITS
  let current = image
  let width = current.getSize().width
  if (width <= 0) return null
  if (width > L.maxWidth) {
    width = L.maxWidth
    current = current.resize({ width })
  }
  for (;;) {
    for (let quality = L.startQuality; quality >= L.minQuality; quality -= L.qualityStep) {
      const jpeg = current.toJPEG(quality)
      if (jpeg.length > 0 && jpeg.length <= L.maxBytes) {
        return {
          dataUrl: `data:image/jpeg;base64,${jpeg.toString('base64')}`,
          bytes: jpeg.length,
          width,
          quality
        }
      }
    }
    width = Math.floor(width * L.shrink)
    if (width < L.minWidth) return null
    current = current.resize({ width })
  }
}
