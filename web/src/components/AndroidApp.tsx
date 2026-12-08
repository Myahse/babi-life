import { Download, Smartphone, X } from 'lucide-react'
import { IconTile } from './ui'
import { inApp } from '../lib/native'
import { t } from '../lib/i18n'

// « Télécharger l'appli Android »: the players' APK, built by GitHub on every change of mobile/ and put on the
// release « android » (.github/workflows/mobile.yml). lifeinbabi.com/android sends there (web/vercel.json).
// For Android phones in the browser; iPhones keep the web game (and its « Installer l'app », components/InstallButton.tsx).

export const ANDROID_APK = '/android'

/** Anything but an iPhone or iPad, and not already in the app: the download is offered (a computer can send it on). */
export const androidOffered = () => typeof navigator !== 'undefined' && !/iPhone|iPad|iPod/i.test(navigator.userAgent) && !inApp()

/** An Android phone, in the browser (not already in the app). */
export const androidHere = () => typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent) && !inApp()

/** The download button, and how to install the file it gives. */
export function AndroidDownload({ className = '', sign = false, compact = false }: { className?: string; /** Painted like the title's signs. */ sign?: boolean; /** One line, for the phone's one-screen title. */ compact?: boolean }) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <a href={ANDROID_APK} className={`${sign ? 'sign-btn turq' : 'btn btn-emerald'} w-full ${compact ? '!min-h-[42px] !text-[15px]' : ''}`} rel="nofollow">
        <Smartphone size={18} strokeWidth={2.6} aria-hidden /> {t("Télécharger l'appli Android")}
      </a>
      <p className="text-center text-[11.5px] leading-snug font-bold opacity-75">{t("Gratuit. Ouvre le fichier téléchargé, puis autorise l'installation.")}</p>
    </div>
  )
}

// In the game, once: a card for the players on an Android phone's browser (the title's button is only seen signed out).
// « Plus tard »: again in three days; « Télécharger »: never again.
const KEY = 'babi.appli-android'
const LATER = 3 * 24 * 3600 * 1000

/** Whether the in-game card is due here. */
export function androidCardDue(): boolean {
  if (!androidHere()) return false
  try {
    const v = localStorage.getItem(KEY)
    if (v === 'fait') return false
    return !v || Date.now() - Number(v) > LATER
  } catch {
    return true
  }
}
function answer(v: 'fait' | 'plus-tard') {
  try {
    localStorage.setItem(KEY, v === 'fait' ? 'fait' : String(Date.now()))
  } catch {
    // Private mode: it comes back next time.
  }
}

export function AndroidCard({ onClose }: { onClose: () => void }) {
  const close = (v: 'fait' | 'plus-tard') => (answer(v), onClose())
  return (
    <div className="card animate-pop pointer-events-auto w-full p-3" data-android-app>
      <div className="flex items-start gap-3">
        <IconTile icon={Smartphone} colors={['#69e2a0', '#00a862']} size={42} />
        <div className="min-w-0 flex-1 leading-tight">
          <div className="label">{t('Nouveau')}</div>
          <div className="font-display text-[15px] font-extrabold">{t("Babi Life a son appli Android")}</div>
          <div className="mt-1 text-[12px] leading-snug font-semibold text-[var(--color-ink-soft)]">{t("Plein écran et plus fluide. Ton perso te suit : connecte-toi avec le même compte.")}</div>
        </div>
        <button className="icon-btn !h-8 !w-8 shrink-0 bg-[var(--color-canvas)]" onClick={() => close('plus-tard')} aria-label={t('Plus tard')} title={t('Plus tard')}>
          <X size={16} strokeWidth={2.6} />
        </button>
      </div>
      <a href={ANDROID_APK} rel="nofollow" className="btn btn-emerald mt-2.5 w-full !py-2 !text-sm" onClick={() => close('fait')}>
        <Download size={15} strokeWidth={2.6} aria-hidden /> {t("Télécharger l'appli Android")}
      </a>
      <p className="mt-1 text-center text-[11px] leading-snug font-bold opacity-75">{t("Gratuit. Ouvre le fichier téléchargé, puis autorise l'installation.")}</p>
    </div>
  )
}
