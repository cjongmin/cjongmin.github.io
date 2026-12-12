import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { m, useInView } from 'framer-motion'
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { talkPath, talks, Talk } from '../data/talks'
import { endView, trackView } from '../lib/stats'
// The post view (and every post's text) loads only when a post is opened
const TalkDetail = lazy(() => import('./TalkDetail'))

const HASH_PREFIX = '#talk='

/** The post named in the address: /talks/<no>/ while a post is open over the home page,
 *  or an older link to the home page with #talk=<no> or #talk=<id>. */
function talkFromLocation(): Talk | null {
  const path = window.location.pathname.match(/^\/talks\/(\d+)\/?$/)
  if (path) return talks.find(t => t.no === Number(path[1])) ?? null
  const h = window.location.hash
  if (!h.startsWith(HASH_PREFIX)) return null
  const key = decodeURIComponent(h.slice(HASH_PREFIX.length))
  return talks.find(t => String(t.no) === key || t.id === key) ?? null
}

/** Page loads count themselves; a post opened over the home page is counted here, under its own address. */
function countView(t: Talk) {
  (window as { goatcounter?: { count?: (o: object) => void } }).goatcounter?.count?.({ path: talkPath(t), title: t.title, event: false })
  trackView(talkPath(t), t.title)
}

// One slide = card width + the track's gap (gap-4, which grows with the root font size).
function stepSize(el: HTMLDivElement): number {
  const card = el.querySelector<HTMLElement>('[data-card]')
  return (card?.offsetWidth ?? el.clientWidth) + (parseFloat(getComputedStyle(el).columnGap) || 16)
}

// Covers (public/talks/<name>.webp, 2000px wide) have 960 / 1440px copies from
// scripts/responsive_images.py; other images are used as they are.
function coverSrcSet(src: string): string | undefined {
  if (!/^\/talks\/[^/]+\.webp$/.test(src)) return undefined
  const base = src.slice(0, -'.webp'.length)
  return `${base}-960.webp 960w, ${base}-1440.webp 1440w, ${src} 2000w`
}
// Rendered width of the photo: the card on sm+, but on phones the 4:5 card crops
// a 16:9 photo, so it is drawn about 2.2 times the card width.
const COVER_SIZES = '(min-width: 2100px) 50vw, (min-width: 1164px) 1036px, (min-width: 640px) calc(100vw - 4rem), 222vw'

// The photo and the blurred copies of it that carry the text (see .talk-blur in index.css).
// Text on the right (the default): the photo fills the card and blurs toward the right.
const LAYERS = ['talk-photo absolute inset-0 w-full h-full object-cover', 'talk-blur talk-blur-soft', 'talk-blur talk-blur-strong']
// Text on the left (textSide in talks.json), for a photo whose subject must stay clear of the text:
// from sm up the photo is fitted, whole, into the right part of the card and melts on its left into
// a blurred copy of itself that fills the rest. Phones keep the full-card photo and its bottom blur.
const LAYERS_TEXT_LEFT = [
  'talk-blur talk-backdrop',
  'talk-photo talk-photo-right absolute inset-y-0 right-0 w-full sm:w-[60%] h-full object-cover',
  'talk-blur talk-blur-soft sm:hidden',
  'talk-blur talk-blur-strong sm:hidden',
]

// Pills sit on a dark overlay, so they are white-on-dark here.
const PILL = 'text-[13px] font-semibold px-2 py-[3px] rounded-md leading-none'

export default function Talks() {
  const ref = useRef<HTMLElement>(null)
  const inView = useInView(ref, { once: true, margin: '-80px' })
  const trackRef = useRef<HTMLDivElement>(null)
  const [selected, setSelected] = useState<Talk | null>(null)
  const [canScroll, setCanScroll] = useState(false)
  const [active, setActive] = useState(0)
  const [scrolling, setScrolling] = useState(false)
  const scrollTimer = useRef<number>()
  const pushedRef = useRef(false)

  // An open post shows its own address (/talks/<no>/, the same page a reload or a shared link
  // opens), and the browser back button closes it.
  useEffect(() => {
    const sync = () => {
      const t = talkFromLocation()
      if (t && window.location.pathname !== talkPath(t)) history.replaceState(null, '', talkPath(t))
      if (!t) pushedRef.current = false
      setSelected(t)
    }
    sync()
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])

  // Arrows only make sense when there is more than one banner to scroll to.
  useEffect(() => {
    const el = trackRef.current
    if (!el) return
    const check = () => setCanScroll(el.scrollWidth > el.clientWidth + 8)
    check()
    const ro = new ResizeObserver(check)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const el = trackRef.current
    if (!el) return
    let ticking = false
    const onScroll = () => {
      // Dots stay visible for a moment after a swipe, so touch users see them too.
      setScrolling(true)
      window.clearTimeout(scrollTimer.current)
      scrollTimer.current = window.setTimeout(() => setScrolling(false), 900)
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        ticking = false
        setActive(Math.round(el.scrollLeft / stepSize(el)))
      })
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      el.removeEventListener('scroll', onScroll)
      window.clearTimeout(scrollTimer.current)
    }
  }, [])

  // Keyboard users land back on the card they opened the post from
  const openerRef = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (!selected && openerRef.current) { openerRef.current.focus(); openerRef.current = null }
  }, [selected])

  const open = (t: Talk) => {
    openerRef.current = document.activeElement as HTMLElement | null
    history.pushState(null, '', talkPath(t))
    pushedRef.current = true
    setSelected(t)
    countView(t)
  }

  // Switching posts from the list at the bottom replaces the entry, so Back still closes the post.
  const navigate = useCallback((t: Talk) => {
    history.replaceState(null, '', talkPath(t))
    setSelected(t)
    countView(t)
  }, [])

  const close = useCallback(() => {
    endView()
    if (pushedRef.current) {
      pushedRef.current = false
      history.back()                      // popstate → sync() clears selection
    } else {
      history.replaceState(null, '', '/' + window.location.search)
      setSelected(null)
    }
  }, [])

  const goTo = (i: number) => {
    const el = trackRef.current
    if (!el) return
    const clamped = Math.max(0, Math.min(talks.length - 1, i))
    el.scrollTo({ left: clamped * stepSize(el), behavior: 'smooth' })
  }
  const scrollByCard = (dir: 1 | -1) => goTo(active + dir)

  if (talks.length === 0) return null

  return (
    <section id="talks" ref={ref} className="py-16 sm:py-24">
      <div className="section-container">
        <m.div
          initial={{ opacity: 0, y: 28 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
          className="mb-8"
        >
          <p className="text-[14px] font-semibold text-[#6E6E73] dark:text-[#86868B] uppercase tracking-widest mb-3">
            Talks &amp; Presentations
          </p>
          <h2 className="section-title">Conference · Presentation Notes</h2>
        </m.div>

        {/*
          One full-width banner per talk. Swipe / arrows move between them.
          The track bleeds to the screen edge on mobile.
        */}
        <div className="relative group/track">
          <div
            ref={trackRef}
            className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2
                       -mx-6 px-6 sm:mx-0 sm:px-0
                       [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {talks.map((t, i) => (
              <m.button
                key={t.id}
                data-card
                onClick={() => open(t)}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.45, delay: i * 0.06 }}
                aria-label={`Open notes for ${t.title}`}
                className="snap-center shrink-0 w-full text-left group
                           relative overflow-hidden rounded-[22px]
                           bg-neutral-200 dark:bg-zinc-900
                           ring-1 ring-black/[0.06] dark:ring-white/[0.08]
                           shadow-sm hover:shadow-lg transition-shadow duration-300"
              >
                {/* Phone: 4:5 portrait card. sm+: 16:9 banner, height-capped so it never becomes a hero */}
                <div className="relative w-full aspect-[4/5] max-h-[78vh] sm:aspect-video sm:max-h-[480px]">

                  {/* Backdrop: the venue photo (or the paper figure until one exists), kept sharp, with a
                      progressive blur toward the text side made of blurred copies of it (see index.css) */}
                  {(t.cover ?? t.image) && (
                    <div className="absolute inset-0 transition-transform duration-700 group-hover:scale-[1.03]">
                      {(t.textSide === 'left' ? LAYERS_TEXT_LEFT : LAYERS).map((cls, k) => (
                        <img
                          key={k}
                          src={t.cover ?? t.image}
                          srcSet={coverSrcSet(t.cover ?? t.image!)}
                          sizes={COVER_SIZES}
                          alt=""
                          aria-hidden={!cls.includes('talk-photo') || undefined}
                          loading="lazy"
                          decoding="async"
                          style={t.coverPosition ? { objectPosition: t.coverPosition } : undefined}
                          className={cls}
                        />
                      ))}
                    </div>
                  )}

                  {/*
                    Light translucent darkening so white text reads over any photo.
                    Phone: bottom gradient across the full width.
                    Desktop: a panel on the text's side (right, or left with textSide), fading toward the photo.
                  */}
                  <div
                    className={`absolute inset-0 bg-gradient-to-t from-black/80 via-black/45 via-50% to-black/0
                                ${t.textSide === 'left'
                                  ? 'sm:right-auto sm:w-[58%] sm:bg-gradient-to-l sm:from-[#0a0f1c]/0 sm:via-[#0a0f1c]/60 sm:via-[26%] sm:to-[#0a0f1c]/80'
                                  : 'sm:left-auto sm:w-[60%] sm:bg-gradient-to-r sm:from-black/0 sm:via-black/45 sm:via-30% sm:to-black/60'}`}
                  />

                  {/* Text lives inside the dark area only */}
                  <div
                    className={`absolute inset-0 flex flex-col justify-end p-6 sm:w-[45%] sm:justify-center sm:p-8 text-white
                                ${t.textSide === 'left' ? 'sm:right-auto sm:pl-10' : 'sm:left-auto sm:pr-10'}`}
                  >
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`${PILL} bg-white text-[#1D1D1F]`}>{t.event}</span>
                      <span className={`${PILL} text-white/90 ring-1 ring-inset ring-white/40`}>{t.type}</span>
                      {t.upcoming && (
                        <span className={`${PILL} text-white/90 ring-1 ring-inset ring-white/40`}>Upcoming</span>
                      )}
                    </div>

                    <h3 className="mt-3 text-[21px] sm:text-[22px] font-semibold leading-snug tracking-tight line-clamp-3">
                      {t.title}
                    </h3>

                    <p className="mt-2 text-[15px] sm:text-[14px] leading-relaxed text-white/80 sm:text-white/75 line-clamp-2">
                      {t.summary}
                    </p>

                    <div className="mt-3 sm:mt-4 flex items-center justify-between gap-3 text-[14px]">
                      <span className="min-w-0 inline-flex items-center gap-1.5 text-white/70">
                        <CalendarDays size={12} className="shrink-0" />
                        <span className="truncate">
                          {t.date}
                          {t.location && <><span className="mx-1.5 text-white/40">·</span>{t.location}</>}
                        </span>
                      </span>
                      <span className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 font-medium text-white group-hover:gap-2 transition-all">
                        {t.upcoming ? 'View details' : 'Read notes'}
                        <ArrowRight size={12} />
                      </span>
                    </div>
                  </div>
                </div>
              </m.button>
            ))}
          </div>

          {canScroll && (
            <>
              <button
                onClick={() => scrollByCard(-1)}
                aria-label="Previous"
                className="hidden sm:flex absolute -left-5 top-1/2 -translate-y-1/2 w-9 h-9 items-center justify-center
                           rounded-full bg-white/90 dark:bg-[#1C1C1E]/90 backdrop-blur border border-black/[0.08] dark:border-white/[0.1]
                           shadow-sm hover:shadow-md transition-shadow"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                onClick={() => scrollByCard(1)}
                aria-label="Next"
                className="hidden sm:flex absolute -right-5 top-1/2 -translate-y-1/2 w-9 h-9 items-center justify-center
                           rounded-full bg-white/90 dark:bg-[#1C1C1E]/90 backdrop-blur border border-black/[0.08] dark:border-white/[0.1]
                           shadow-sm hover:shadow-md transition-shadow"
              >
                <ChevronRight size={16} />
              </button>
            </>
          )}

          {/* Slide dots: invisible until the pointer is over the track (or a swipe is in progress) */}
          {talks.length > 1 && (
            <div
              role="tablist"
              aria-label="Slides"
              className={`pointer-events-none absolute top-4 sm:top-auto sm:bottom-5 left-0 right-0 flex justify-center gap-2
                          transition-opacity duration-300 group-hover/track:opacity-100
                          ${scrolling ? 'opacity-100' : 'opacity-0'}`}
            >
              {talks.map((t, i) => (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={i === active}
                  aria-label={`Go to slide ${i + 1}`}
                  onClick={() => goTo(i)}
                  className={`pointer-events-auto w-2.5 h-2.5 rounded-full ring-1 ring-white/90 drop-shadow
                              transition-colors duration-200
                              ${i === active ? 'bg-white' : 'bg-transparent hover:bg-white/50'}`}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* key: a new post remounts the view, so it opens at the top */}
      {selected && (
        <Suspense fallback={null}>
          <TalkDetail key={selected.id} talk={selected} onClose={close} onNavigate={navigate} />
        </Suspense>
      )}
    </section>
  )
}
