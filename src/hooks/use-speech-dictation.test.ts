import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import {
  getDictationLanguage,
  getSpeechRecognitionCtor,
  useSpeechDictation,
} from './use-speech-dictation'

class FakeRecognition {
  static last: FakeRecognition | null = null
  lang = ''
  continuous = false
  interimResults = false
  onresult: ((e: unknown) => void) | null = null
  onerror: ((e: { error: string }) => void) | null = null
  onend: (() => void) | null = null
  start = vi.fn()
  stop = vi.fn(() => this.onend?.())
  abort = vi.fn()
  constructor() {
    FakeRecognition.last = this
  }
}

const w = window as unknown as Record<string, unknown>

afterEach(() => {
  delete w.webkitSpeechRecognition
  delete w.SpeechRecognition
  FakeRecognition.last = null
})

describe('use-speech-dictation', () => {
  it('reports unsupported when the API is missing', () => {
    expect(getSpeechRecognitionCtor()).toBeNull()
    const onError = vi.fn()
    const { result } = renderHook(() =>
      useSpeechDictation({ onText: vi.fn(), getCurrentText: () => '', onError })
    )
    expect(result.current.supported).toBe(false)
    act(() => result.current.toggle())
    expect(onError).toHaveBeenCalledWith(
      'Voice dictation is not available in this browser'
    )
  })

  it('uses the browser language and appends dictated text to existing text', () => {
    w.webkitSpeechRecognition = FakeRecognition
    const onText = vi.fn()
    const { result } = renderHook(() =>
      useSpeechDictation({ onText, getCurrentText: () => 'Bonjour' })
    )
    expect(result.current.supported).toBe(true)
    act(() => result.current.toggle())
    const rec = FakeRecognition.last as FakeRecognition
    expect(rec.start).toHaveBeenCalled()
    expect(rec.lang).toBe(getDictationLanguage())
    expect(rec.interimResults).toBe(true)
    expect(result.current.listening).toBe(true)

    act(() =>
      rec.onresult?.({
        resultIndex: 0,
        results: [{ isFinal: false, 0: { transcript: 'le monde' } }],
      })
    )
    expect(onText).toHaveBeenLastCalledWith('Bonjour le monde')
    act(() =>
      rec.onresult?.({
        resultIndex: 0,
        results: [{ isFinal: true, 0: { transcript: 'le monde' } }],
      })
    )
    expect(onText).toHaveBeenLastCalledWith('Bonjour le monde')

    act(() => result.current.toggle())
    expect(rec.stop).toHaveBeenCalled()
    expect(result.current.listening).toBe(false)
  })

  it('reports a denied microphone', () => {
    w.webkitSpeechRecognition = FakeRecognition
    const onError = vi.fn()
    const { result } = renderHook(() =>
      useSpeechDictation({ onText: vi.fn(), getCurrentText: () => '', onError })
    )
    act(() => result.current.toggle())
    act(() => FakeRecognition.last?.onerror?.({ error: 'not-allowed' }))
    expect(onError).toHaveBeenCalledWith('Microphone access was denied')
  })
})
