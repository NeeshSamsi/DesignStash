import { describe, expect, it } from 'vitest'
import { fitScreenshot, SCREENSHOT_LIMITS, type CapturedImage } from './report-screenshot'

/** A window image whose JPEG gets smaller as the quality or the width drops. */
function fakeImage(width: number, height: number): CapturedImage & { widths: number[] } {
  const widths: number[] = []
  const make = (w: number, h: number): CapturedImage => ({
    getSize: () => ({ width: w, height: h }),
    resize: ({ width: next }) => {
      widths.push(next)
      return make(next, Math.round((h * next) / w))
    },
    toJPEG: (quality) => Buffer.alloc(Math.round(w * h * quality * 0.002), 1)
  })
  return Object.assign(make(width, height), { widths })
}

describe('fitScreenshot', () => {
  it('returns a JPEG data URL no wider than 1280 px and within the size cap', () => {
    const shot = fitScreenshot(fakeImage(2880, 1800))
    expect(shot).not.toBeNull()
    expect(shot!.dataUrl.startsWith('data:image/jpeg;base64,')).toBe(true)
    expect(shot!.width).toBeLessThanOrEqual(SCREENSHOT_LIMITS.maxWidth)
    expect(shot!.bytes).toBeLessThanOrEqual(SCREENSHOT_LIMITS.maxBytes)
    expect(Buffer.from(shot!.dataUrl.split(',')[1]!, 'base64')).toHaveLength(shot!.bytes)
  })

  it('does not enlarge a small window', () => {
    const shot = fitScreenshot(fakeImage(800, 600))
    expect(shot!.width).toBe(800)
  })

  it('lowers the quality, then the size, until it fits', () => {
    const image = fakeImage(1280, 4000)
    const shot = fitScreenshot(image)
    expect(shot!.bytes).toBeLessThanOrEqual(SCREENSHOT_LIMITS.maxBytes)
    expect(shot!.quality).toBeLessThan(SCREENSHOT_LIMITS.startQuality)
  })

  it('gives up with null when nothing fits', () => {
    const huge: CapturedImage = {
      getSize: () => ({ width: 1000, height: 1000 }),
      resize: () => huge,
      toJPEG: () => Buffer.alloc(SCREENSHOT_LIMITS.maxBytes + 1)
    }
    expect(fitScreenshot(huge)).toBeNull()
  })

  it('returns null for an empty image', () => {
    const empty: CapturedImage = {
      getSize: () => ({ width: 0, height: 0 }),
      resize: () => empty,
      toJPEG: () => Buffer.alloc(0)
    }
    expect(fitScreenshot(empty)).toBeNull()
  })
})

describe('fitScreenshot shrinking', () => {
  it('shrinks the picture when the lowest quality is still too big', () => {
    const image = fakeImage(1280, 8000)
    const shot = fitScreenshot(image)
    expect(shot).not.toBeNull()
    expect(shot!.bytes).toBeLessThanOrEqual(SCREENSHOT_LIMITS.maxBytes)
    expect(shot!.width).toBeLessThan(SCREENSHOT_LIMITS.maxWidth)
  })
})
