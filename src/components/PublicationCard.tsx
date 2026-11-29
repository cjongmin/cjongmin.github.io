import { useState } from 'react'
import { m } from 'framer-motion'
import { ImageOff } from 'lucide-react'
import { Publication } from '../data/publications'
import { profile } from '../data/profile'
import { people } from '../data/people'
import PaperLinks from './PaperLinks'

interface PublicationCardProps {
  pub: Publication
  index: number
}

const CONFERENCE_PREFIXES = [
  'ICASSP', 'NeurIPS', 'NIPS', 'ICML', 'ICLR', 'CVPR', 'ICCV', 'ECCV',
  'ACL', 'EMNLP', 'NAACL', 'COLING', 'Interspeech', 'AISTATS', 'UAI',
  'WACV', 'BMVC', 'SIGGRAPH', 'CHI', 'AAAI', 'IJCAI', 'KDD', 'WWW',
  'ICRA', 'IROS', 'RSS', 'CoRL', 'MICCAI', 'ISCA', 'EACL', 'FINDINGS',
]
const PREPRINT_VENUES = new Set(['arXiv', 'Preprint', 'arxiv'])

type VenueType = 'conference' | 'journal' | 'preprint'

function getVenueType(pub: Publication): VenueType {
  if (pub.status === 'Journal') return 'journal'
  if (pub.status === 'Preprint' || PREPRINT_VENUES.has(pub.venue)) return 'preprint'
  if (pub.status === 'Conference' || pub.status === 'Workshop') return 'conference'
  if (PREPRINT_VENUES.has(pub.venue)) return 'preprint'
  const upper = pub.venue.toUpperCase()
  if (CONFERENCE_PREFIXES.some(c => upper.includes(c.toUpperCase()))) return 'conference'
  return 'journal'
}

/*
  Colour hierarchy: the venue reads first, honours stand out, the rest is neutral.
    1. Accepted venue     soft indigo badge, bold — low saturation, so it never competes with honours
    2. Oral / Spotlight   solid rose (+ selectivity in rose text)
    3. Poster             white chip, grey outline
    4. Preprint           light grey chip, grey text
*/
const ACCEPTED_VENUE = 'bg-[#EEF2FF] text-[#4338CA] border-[#C7D2FE] dark:bg-[#242640] dark:text-[#C7D2FE] dark:border-[#44476A]'
const PREPRINT = 'bg-neutral-100 text-neutral-600 border-neutral-200 dark:bg-white/[0.06] dark:text-neutral-300 dark:border-white/10'

function presentationBadgeClass(type: NonNullable<Publication['presentationType']>): string {
  switch (type) {
    case 'Oral':
    case 'Spotlight':
      return 'bg-rose-700 text-white border-rose-700 dark:bg-rose-600 dark:border-rose-600'
    case 'Poster':
      return 'bg-transparent text-neutral-600 border-neutral-300 dark:text-neutral-300 dark:border-white/20'
  }
}

function selectionRate(sel: NonNullable<Publication['selection']>): string {
  return String(Number(((sel.selected / sel.submissions) * 100).toPrecision(2)))
}

// Shared chip geometry: slightly larger type, gently rounded corners (not pills).
// Every chip on a card shares one height. Fixed height + flex centring, with the label trimmed to cap
// height / baseline (text-box), keeps the text in the optical centre in every browser.
const CHIP_BOX = 'inline-flex items-center h-[26px] rounded-md leading-none border'
const VENUE_CHIP = `${CHIP_BOX} px-3 text-[14px] font-bold tracking-[-0.01em]`
const CAP_TRIM = '[text-box:trim-both_cap_alphabetic]'
const CHIP = `${CHIP_BOX} px-2.5 text-[13px] font-semibold`

// An author's name that links to their homepage: a quiet underline, below the descenders (g, j, y)
// rather than through them.
const NAME_LINK = `text-inherit underline decoration-black/20 dark:decoration-white/25 decoration-1
                   [text-underline-position:under] underline-offset-[1px]
                   hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] hover:decoration-current transition-colors`

// "Name^1" in the data marks equal contribution; shown as a trailing "*".
function parseAuthor(raw: string): { name: string; equal: boolean } {
  const match = raw.match(/^(.+?)\^(.+)$/)
  return match ? { name: match[1].trim(), equal: true } : { name: raw, equal: false }
}

// Action buttons — all identical style, responsive sizing
const BTN_BASE = 'inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-lg text-[14px] sm:text-[15px] font-medium transition-colors duration-150 border cursor-pointer select-none'
const BTN = `${BTN_BASE} bg-transparent border-neutral-300 text-neutral-700 hover:bg-neutral-100 dark:border-white/[0.2] dark:text-[#C7C7CB] dark:hover:bg-white/[0.08]`

export default function PublicationCard({ pub, index }: PublicationCardProps) {
  const [imgError, setImgError] = useState(false)

  const venueType = getVenueType(pub)
  const isPreprint = venueType === 'preprint'

  const hasActions = Object.values(pub.links ?? {}).some(Boolean) || !!pub.bibtex

  return (
    <>
      <m.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-60px' }}
        transition={{ duration: 0.5, delay: index * 0.07 }}
        className="glass-card overflow-hidden hover:shadow-md transition-shadow duration-200"
      >
        {/*
          No fixed card height — card sizes to content.
          Image container uses self-stretch on desktop to fill whatever
          height the content side naturally occupies.
        */}
        <div className="flex flex-col sm:flex-row">

          {/*
            Image frame.
            Mobile: fixed 116px tall container, image contained within.
            Desktop: fixed 172px tall — caps portrait images (like FiTS PDF)
            so the card height is always driven by content, not image aspect ratio.
          */}
          {pub.image && !imgError ? (
            <div className="h-[160px] sm:h-[172px] sm:w-[240px] sm:shrink-0
                            bg-neutral-50 dark:bg-zinc-900/50
                            flex items-center justify-center overflow-hidden p-2">
              <img
                src={pub.image}
                alt={pub.title}
                loading="lazy"
                decoding="async"
                onError={() => setImgError(true)}
                className="max-w-[95%] max-h-full object-contain rounded-sm"
              />
            </div>
          ) : pub.image && imgError ? (
            <div className="h-[160px] sm:h-[172px] sm:w-[240px] sm:shrink-0
                            bg-neutral-50 dark:bg-zinc-900/50
                            flex items-center justify-center">
              <ImageOff size={18} className="text-secondary opacity-25" />
            </div>
          ) : null}

          {/* Content — natural vertical flow, no spacers, no fixed heights */}
          <div className="flex-1 px-5 py-4 flex flex-col gap-2 min-w-0">

            {/* 1. Venue / status / presentation tier / selectivity */}
            <div className="flex items-center gap-2 flex-wrap">
              {isPreprint ? (
                // One light chip for preprints. Where a paper is under review is never shown: until it is
                // accepted, it is a preprint.
                <span className={`${VENUE_CHIP} ${PREPRINT}`}>
                  <span className={CAP_TRIM}>Preprint</span>
                </span>
              ) : (
                <span className={`${VENUE_CHIP} ${ACCEPTED_VENUE}`}>
                  <span className={CAP_TRIM}>{pub.displayVenue ?? `${pub.venue} ${pub.year}`}</span>
                </span>
              )}
              {pub.presentationType && (
                <span className={`${CHIP} ${presentationBadgeClass(pub.presentationType)}`}>
                  <span className={CAP_TRIM}>{pub.presentationType}</span>
                </span>
              )}
              {pub.selection && (
                <span
                  className="text-[14px] font-medium text-rose-700 dark:text-rose-400"
                  title={`${pub.selection.basis}: ${pub.selection.selected.toLocaleString('en-US')} of ${pub.selection.submissions.toLocaleString('en-US')} submissions`}
                >
                  {selectionRate(pub.selection)}%
                  <span className="ml-1 font-normal text-neutral-500 dark:text-neutral-400">
                    ({pub.selection.selected.toLocaleString('en-US')} / {pub.selection.submissions.toLocaleString('en-US')})
                  </span>
                </span>
              )}
            </div>

            {/* 2. Title — strongest hierarchy element */}
            <h3 className="text-[17px] sm:text-[18px] font-semibold leading-snug text-[#1D1D1F] dark:text-[#F5F5F7]">
              {pub.title}
            </h3>

            {/* 3. Authors */}
            <p className="text-[15px] leading-relaxed text-[#6E6E73] dark:text-[#8E8E93]">
              {pub.authors.map((raw, i) => {
                const { name, equal } = parseAuthor(raw)
                const isMe = name === profile.name
                return (
                  <span key={i}>
                    {isMe ? (
                      // my own name: bold, and a link to this site's home (the same tab)
                      <strong className="font-semibold text-[#1D1D1F] dark:text-[#E8E8ED]">
                        <a href={people[name]?.url ?? '/'} className={NAME_LINK}>{name}</a>{equal && '*'}
                      </strong>
                    ) : people[name]?.url ? (
                      // a co-author with a homepage: a quiet link. The line sits below the descenders (g, j, y)
                      // instead of through them, and the equal-contribution mark stays outside the link.
                      <>
                        <a href={people[name].url} target="_blank" rel="noopener noreferrer"
                           className={NAME_LINK}>
                          {name}
                        </a>
                        {equal && '*'}
                      </>
                    ) : (
                      <span>
                        {name}{equal && '*'}
                      </span>
                    )}
                    {i < pub.authors.length - 1 && ', '}
                  </span>
                )
              })}
            </p>

            {/*
              4. Spelled-out venue — the badge above carries the short form,
              this line gives the full conference name.
            */}
            {pub.venueFull && (
              <p className="text-[14px] italic leading-snug text-secondary">
                {pub.venueFull}
              </p>
            )}

            {/*
              5. Action buttons — bordered pills, visually heavier than the
              venue line above. No mt-auto: buttons follow the last row naturally.
            */}
            {hasActions && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                <PaperLinks pub={pub} className={BTN} iconSize={12} />
              </div>
            )}

          </div>
        </div>
      </m.div>
    </>
  )
}
