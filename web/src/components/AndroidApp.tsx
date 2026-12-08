import { Smartphone } from 'lucide-react'
import { inApp } from '../lib/native'
import { t } from '../lib/i18n'

// « Télécharger l'appli Android »: the players' APK, built by GitHub on every change of mobile/ and put on the
// release « android » (.github/workflows/mobile.yml). lifeinbabi.com/android sends there (web/vercel.json).
// For Android phones in the browser; iPhones keep the web game (and its « Installer l'app », components/InstallButton.tsx).

export const ANDROID_APK = '/android'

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
