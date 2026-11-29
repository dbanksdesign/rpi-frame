import { describe, expect, it } from 'vitest'
import { precheck } from './useUploader'

const file = (name: string, type: string, size = 1000) => {
  const f = new File(['x'], name, { type })
  Object.defineProperty(f, 'size', { value: size })
  return f
}

describe('upload precheck', () => {
  it('accepts the photo types the frame supports', () => {
    expect(precheck(file('a.jpg', 'image/jpeg'))).toBeNull()
    expect(precheck(file('b.PNG', 'image/png'))).toBeNull()
    expect(precheck(file('c.webp', 'image/webp'))).toBeNull()
  })

  it('rejects other files with a reason', () => {
    expect(precheck(file('notes.txt', 'text/plain'))).toBe('Not a JPG, PNG, GIF or WebP photo')
    expect(precheck(file('clip.mov', 'video/quicktime'))).toBe('Not a JPG, PNG, GIF or WebP photo')
  })

  it('rejects files over 10 MB', () => {
    expect(precheck(file('big.jpg', 'image/jpeg', 11 * 1024 * 1024))).toBe('Bigger than 10 MB')
  })
})
