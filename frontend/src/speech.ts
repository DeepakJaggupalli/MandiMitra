/**
 * Reading text aloud.
 * English: the device's own voice.
 * Telugu: the device's Telugu voice when it has one (Android, Microsoft Edge); otherwise our server
 * reads it with an open Telugu voice (/api/tts). Only if that fails too do we fall back to English.
 */
export type SpeakLang = 'te' | 'en'
export type SpeakResult = 'device' | 'server' | 'english' | 'none'

// a tiny silent clip: playing it inside the tap "unlocks" audio on iPhones before the network wait
const SILENT_WAV = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='
let token = 0
let audioEl: HTMLAudioElement | null = null
let finishClip: (() => void) | null = null

const synth = () => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null)
const norm = (l: string) => l.toLowerCase().replace('_', '-')

export function warmVoices() {
  synth()?.getVoices()
}

let warmed = false
/** On devices without a Telugu voice, get the server's Telugu voice ready before the first tap. */
export function warmTelugu() {
  if (warmed) return
  warmed = true
  void voicesReady().then((v) => {
    if (!pickVoice(v, 'te')) fetch('/api/tts/warm', { cache: 'no-store' }).catch(() => undefined)
  })
}

function voicesReady(): Promise<SpeechSynthesisVoice[]> {
  const s = synth()
  if (!s) return Promise.resolve([])
  const now = s.getVoices()
  if (now.length) return Promise.resolve(now)
  return new Promise((resolve) => {
    let done = false
    const finish = () => {
      if (done) return
      done = true
      s.removeEventListener('voiceschanged', finish)
      resolve(s.getVoices())
    }
    s.addEventListener('voiceschanged', finish)
    window.setTimeout(finish, 800)
  })
}

function pickVoice(voices: SpeechSynthesisVoice[], want: SpeakLang) {
  return voices.find((v) => norm(v.lang) === `${want}-in`) ?? voices.find((v) => norm(v.lang).startsWith(want))
}

/** Text tidied for a voice: "₹3,400" -> "3400 rupees", digit-group commas and symbols dropped. */
export function forSpeech(text: string, lang: SpeakLang): string {
  let s = text.replace(/₹\s?([\d,]+(?:\.\d+)?)/g, (_m, n: string) => `${n} ${lang === 'te' ? 'రూపాయలు' : 'rupees'}`)
  s = s.replace(/(\d),(?=\d)/g, '$1')
  s = s.replace(/[⚠▲▼↕↑↓★☆⏹•→←✓✗]/g, ' ').replace(/·/g, ', ')
  return s.replace(/\s+/g, ' ').trim()
}

/** Sentence-sized pieces (short pieces start playing sooner and suit every voice). */
export function chunks(text: string, max = 220): string[] {
  const parts = text.replace(/([.!?।])\s+/g, '$1\n').split('\n').map((p) => p.trim()).filter(Boolean)
  const out: string[] = []
  let cur = ''
  for (let p of parts) {
    while (p.length > max) {
      let cut = Math.max(p.lastIndexOf(',', max), p.lastIndexOf(' ', max))
      if (cut < max / 2) cut = max
      if (cur) {
        out.push(cur)
        cur = ''
      }
      out.push(p.slice(0, cut + 1).trim())
      p = p.slice(cut + 1).trim()
    }
    if (!p) continue
    if (cur && (cur + ' ' + p).length > max) {
      out.push(cur)
      cur = p
    } else cur = cur ? `${cur} ${p}` : p
  }
  if (cur) out.push(cur)
  return out
}

/** Stop whatever is speaking. */
export function stopSpeaking() {
  token++
  synth()?.cancel()
  if (audioEl) {
    audioEl.onended = null
    audioEl.onerror = null
    audioEl.pause()
  }
  const f = finishClip
  finishClip = null
  f?.()
}

/** Device voice; resolves true if it spoke, false if it could not start. */
function speakDevice(text: string, lang: SpeakLang, voice: SpeechSynthesisVoice | undefined, my: number): Promise<boolean> {
  const s = synth()
  if (!s || !text) return Promise.resolve(false)
  return new Promise((resolve) => {
    const list = chunks(text, 180)
    let started = false
    let settled = false
    const done = (ok: boolean) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      resolve(ok)
    }
    // some browsers stay silent without an error when they have no usable voice
    const timer = window.setTimeout(() => {
      if (!started) {
        s.cancel()
        done(false)
      }
    }, 3000)
    list.forEach((part, i) => {
      const u = new SpeechSynthesisUtterance(part)
      if (voice) u.voice = voice
      u.lang = lang === 'te' ? 'te-IN' : 'en-IN'
      u.rate = 0.9
      u.onstart = () => {
        started = true
      }
      u.onerror = (e) => {
        const stopped = e.error === 'interrupted' || e.error === 'canceled' || my !== token
        done(started || stopped)
      }
      if (i === list.length - 1) u.onend = () => done(true)
      s.speak(u)
    })
  })
}

async function fetchClip(text: string): Promise<string | null> {
  try {
    const r = await fetch(`/api/tts?text=${encodeURIComponent(text)}`)
    if (!r.ok) return null
    return URL.createObjectURL(await r.blob())
  } catch {
    return null
  }
}

function playClip(el: HTMLAudioElement, url: string): Promise<boolean> {
  return new Promise((resolve) => {
    el.onended = () => resolve(true)
    el.onerror = () => resolve(false)
    finishClip = () => resolve(true)
    el.src = url
    el.play().catch(() => resolve(false))
  })
}

/** Server Telugu voice, piece by piece (the next piece downloads while this one plays). */
async function speakServer(text: string, my: number, onLoading?: (b: boolean) => void): Promise<boolean> {
  const el = audioEl ?? (audioEl = new Audio())
  const list = chunks(text)
  let played = 0
  let next = fetchClip(list[0])
  for (let i = 0; i < list.length; i++) {
    const url = await next
    next = i + 1 < list.length ? fetchClip(list[i + 1]) : Promise.resolve(null)
    if (my !== token) {
      if (url) URL.revokeObjectURL(url)
      void next.then((u) => u && URL.revokeObjectURL(u))
      return played > 0
    }
    if (!url) continue
    onLoading?.(false)
    if (await playClip(el, url)) played++
    URL.revokeObjectURL(url)
  }
  return played > 0
}

/**
 * Speak `te` or `en` depending on `lang`. Call it straight from a tap.
 * onEnd runs when it finishes (not when another speak or stopSpeaking() takes over).
 */
export async function speak(o: {
  te: string
  en: string
  lang: SpeakLang
  onEnd: () => void
  onLoading?: (loading: boolean) => void
  onEnglish?: () => void
}): Promise<SpeakResult> {
  stopSpeaking()
  const my = ++token
  if (o.lang === 'te' && o.te) {
    if (!audioEl) audioEl = new Audio()
    audioEl.src = SILENT_WAV
    audioEl.play().catch(() => undefined)
  }
  let result: SpeakResult = 'none'
  try {
    const voices = await voicesReady()
    if (my !== token) return 'none'
    if (o.lang === 'en' || !o.te) {
      if (await speakDevice(forSpeech(o.en, 'en'), 'en', pickVoice(voices, 'en'), my)) result = 'device'
    } else {
      const te = forSpeech(o.te, 'te')
      const teVoice = pickVoice(voices, 'te')
      if (teVoice && (await speakDevice(te, 'te', teVoice, my))) result = 'device'
      else if (my === token) {
        o.onLoading?.(true)
        if (await speakServer(te, my, o.onLoading)) result = 'server'
        else if (o.en && my === token) {
          o.onEnglish?.()
          if (await speakDevice(forSpeech(o.en, 'en'), 'en', pickVoice(voices, 'en'), my)) result = 'english'
        }
      }
    }
  } finally {
    o.onLoading?.(false)
    if (my === token) o.onEnd()
  }
  return result
}
