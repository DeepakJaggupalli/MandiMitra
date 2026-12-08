import { useEffect, useState } from 'react'
import { useApp } from '../state'
import { speak, stopSpeaking, warmTelugu, warmVoices } from '../speech'

/** Only one thing speaks at a time; every button listens to this. */
let activeId: string | null = null
const listeners = new Set<(id: string | null) => void>()
const setActive = (id: string | null) => {
  activeId = id
  listeners.forEach((l) => l(id))
}

/**
 * Speaker button. Reads the Telugu text in Telugu (the device's voice, or our server's Telugu voice
 * when the device has none) and the English text in English.
 */
export function SpeakButton({ id, te, en, big = false }: { id: string; te: string; en: string; big?: boolean }) {
  const { t, lang } = useApp()
  const [speaking, setSpeaking] = useState(activeId === id)
  const [loading, setLoading] = useState(false)
  const [note, setNote] = useState<string | null>(null)

  useEffect(() => {
    const l = (a: string | null) => setSpeaking(a === id)
    listeners.add(l)
    warmVoices()
    if (lang === 'te') warmTelugu()
    return () => {
      listeners.delete(l)
    }
  }, [id, lang])

  const onClick = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (speaking) {
      stopSpeaking()
      setLoading(false)
      setActive(null)
      return
    }
    setNote(null)
    setActive(id)
    void speak({
      te,
      en,
      lang,
      onLoading: setLoading,
      onEnglish: () => setNote(t('noTeVoice')),
      onEnd: () => {
        if (activeId === id) setActive(null)
      },
    })
  }

  const icon = loading ? '⏳' : speaking ? '⏹' : '🔊'
  const label = loading ? t('teAudioLoading') : speaking ? t('stopAudio') : t('listen')
  return (
    <>
      <button type="button" className={big ? 'btn btn-primary btn-listen' : 'icon-btn'} onClick={onClick} aria-label={label} title={label}>
        <span aria-hidden="true">{icon}</span>
        {big && <span>{label}</span>}
      </button>
      {big && note && <p className="muted small">{note}</p>}
    </>
  )
}

/** Plain spoken summary (no ₹ sign or commas, so voices read it as a number). */
export function spokenSummary(
  cropTe: string, cropEn: string, marketTe: string, marketEn: string, modal: number,
  direction: 'up' | 'down' | 'flat' | 'unclear' | null, pointMean: number | null,
  dayTe?: string | null, dayEn?: string | null,
): { te: string; en: string } {
  const n = Math.round(modal)
  const at = marketTe.includes('(') ? `${marketTe} మార్కెట్‌లో` : `${marketTe}లో`
  // say the report's own date when it is not today's
  let te = `${at} ${cropTe} ధర ${dayTe ? `${dayTe}న` : 'ఈ రోజు'} క్వింటాల్‌కు ${n} రూపాయలు.`
  let en = `${cropEn} at ${marketEn}: ${dayEn ? `on ${dayEn}` : 'today'} ${n} rupees per quintal.`
  if (direction === 'unclear') {
    te += ' వచ్చే 7 రోజుల్లో ధర పెరుగుతుందో తగ్గుతుందో ఖచ్చితంగా చెప్పలేం.'
    en += " For the next 7 days we can't say for sure whether it will rise or fall."
  } else if (direction && pointMean != null) {
    const p = Math.round(pointMean)
    const dirTe = direction === 'up' ? 'పెరగవచ్చు' : direction === 'down' ? 'తగ్గవచ్చు' : 'పెద్దగా మారకపోవచ్చు'
    const dirEn = direction === 'up' ? 'may rise' : direction === 'down' ? 'may fall' : 'may not change much'
    te += ` వచ్చే 7 రోజుల్లో ధర ${dirTe}, సుమారు ${p} రూపాయలు.`
    en += ` In the next 7 days the price is ${dirEn}, around ${p} rupees.`
  }
  if (direction) {
    te += ' ఇది అంచనా మాత్రమే, హామీ ధర కాదు.'
    en += ' This is an estimate, not a guaranteed price.'
  }
  return { te, en }
}
