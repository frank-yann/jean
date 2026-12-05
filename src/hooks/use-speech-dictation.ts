import { useCallback, useEffect, useRef, useState } from 'react'
import { translate } from '@/i18n'

/** Minimal typings for the (webkit-prefixed) Web Speech API. */
interface SpeechAlternativeLike {
  transcript: string
}
interface SpeechResultLike {
  isFinal: boolean
  0: SpeechAlternativeLike
}
interface SpeechResultEventLike {
  resultIndex: number
  results: ArrayLike<SpeechResultLike>
}
interface SpeechErrorEventLike {
  error: string
}
export interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((e: SpeechResultEventLike) => void) | null
  onerror: ((e: SpeechErrorEventLike) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike

export function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export function getDictationLanguage(): string {
  if (typeof navigator === 'undefined') return 'en-US'
  return navigator.language || 'en-US'
}

export interface UseSpeechDictationOptions {
  /**
   * Called with the full text (text present at start + dictated speech).
   * `base` is the text that was in the field when dictation started.
   */
  onText: (fullText: string) => void
  getCurrentText: () => string
  onError?: (message: string) => void
}

export function useSpeechDictation({
  onText,
  getCurrentText,
  onError,
}: UseSpeechDictationOptions) {
  const [supported] = useState(() => getSpeechRecognitionCtor() !== null)
  const [listening, setListening] = useState(false)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const onTextRef = useRef(onText)
  const onErrorRef = useRef(onError)
  useEffect(() => {
    onTextRef.current = onText
    onErrorRef.current = onError
  })

  const stop = useCallback(() => {
    recognitionRef.current?.stop()
  }, [])

  const start = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor()
    if (!Ctor) {
      onErrorRef.current?.(translate('chat.dictationUnavailableBrowser'))
      return
    }
    const recognition = new Ctor()
    recognition.lang = getDictationLanguage()
    recognition.continuous = true
    recognition.interimResults = true

    const base = getCurrentText()
    const separator = base && !/\s$/.test(base) ? ' ' : ''
    let finals = ''

    recognition.onresult = e => {
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const result = e.results[i]
        if (!result) continue
        const transcript = result[0].transcript
        if (result.isFinal) finals += transcript
        else interim += transcript
      }
      const spoken = (finals + interim).trimStart()
      onTextRef.current(spoken ? base + separator + spoken : base)
    }
    recognition.onerror = e => {
      if (e.error === 'no-speech' || e.error === 'aborted') return
      const message =
        e.error === 'not-allowed' || e.error === 'service-not-allowed'
          ? translate('chat.microphoneAccessDenied')
          : translate('chat.dictationError', { error: e.error })
      onErrorRef.current?.(message)
    }
    recognition.onend = () => {
      recognitionRef.current = null
      setListening(false)
    }

    recognitionRef.current = recognition
    try {
      recognition.start()
      setListening(true)
    } catch {
      recognitionRef.current = null
      setListening(false)
      onErrorRef.current?.(translate('chat.dictationStartFailed'))
    }
  }, [getCurrentText])

  const toggle = useCallback(() => {
    if (recognitionRef.current) stop()
    else start()
  }, [start, stop])

  useEffect(() => () => recognitionRef.current?.abort(), [])

  return { supported, listening, toggle, stop }
}
