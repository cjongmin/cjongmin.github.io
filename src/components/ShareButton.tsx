import { useEffect, useRef, useState } from 'react'
import { Check, Share } from 'lucide-react'

/** Copies text, also where the async clipboard is missing (some in-app browsers). */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch { /* fall through to the older way */ }
  const field = document.createElement('textarea')
  field.value = text
  field.setAttribute('readonly', '')
  field.style.cssText = 'position:fixed;top:0;left:0;opacity:0'
  document.body.appendChild(field)
  field.select()
  let ok = false
  try { ok = document.execCommand('copy') } catch { /* nothing more to try */ }
  field.remove()
  return ok
}

/**
 * Shares an address of this site. On a phone or tablet it opens the system share sheet (Copy,
 * Messages, KakaoTalk, Instagram, …). Elsewhere, and wherever the sheet is missing or fails, it
 * copies the address and says so for a moment. Closing the sheet without choosing does nothing.
 * `path` is read when the button is pressed, so it can follow what is on screen.
 */
export default function ShareButton({ path, label, text, compact = false, className = '' }: {
  path: string | (() => string)    // e.g. /gallery/sydney/#img-2292
  label: string                    // what it shares, for screen readers and the tooltip
  text?: string                    // shown beside the icon; without it the button is the icon alone
  compact?: boolean                // on phones the icon alone, the text from sm up (a narrow title bar)
  className?: string
}) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number>()
  useEffect(() => () => clearTimeout(timer.current), [])

  const share = async () => {
    const url = new URL(typeof path === 'function' ? path() : path, location.origin).href
    if (typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: document.title, url })
        return
      } catch (e) {
        if ((e as DOMException)?.name === 'AbortError') return
      }
    }
    if (await copyText(url)) {
      setCopied(true)
      clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setCopied(false), 1800)
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      aria-label={label}
      title={label}
      className={`inline-flex items-baseline rounded-full px-2.5 py-1 text-[14px] leading-5 whitespace-nowrap transition-colors
        text-secondary hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] hover:bg-black/[0.06] dark:hover:bg-white/[0.1]
        focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]/50 ${className}`}
    >
      {copied
        ? <Check size={16} strokeWidth={2.5} aria-hidden className="self-center gal-accent" />
        : <Share size={16} aria-hidden className="self-center" />}
      {/* The icon is centred on the line and the text gives the button its baseline, as in the like button
          beside it; with no words to show, a zero-width space still gives it one. Always in the page, so a
          screen reader hears "Link copied". */}
      <span aria-live="polite" className={copied ? 'ml-1.5' : text ? `ml-1.5 ${compact ? 'hidden sm:inline' : ''}` : ''}>{copied ? 'Link copied' : text ?? '\u200b'}</span>
    </button>
  )
}
