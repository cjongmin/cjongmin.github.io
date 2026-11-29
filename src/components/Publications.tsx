import { useState, useMemo, useRef } from 'react'
import { m, useInView } from 'framer-motion'
import { filterOf, publications } from '../data/publications'
import PublicationCard from './PublicationCard'

// Auto-generate filters (with paper counts) from the venue field; every preprint falls under "Preprint"
function buildFilters(pubs: typeof publications): { name: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const p of pubs) counts.set(filterOf(p), (counts.get(filterOf(p)) ?? 0) + 1)
  const venues = [...counts.keys()].sort()
  return [{ name: 'All', count: pubs.length }, ...venues.map(v => ({ name: v, count: counts.get(v)! }))]
}

export default function Publications() {
  const ref = useRef<HTMLElement>(null)
  const inView = useInView(ref, { once: true, margin: '-80px' })
  const [activeFilter, setActiveFilter] = useState('All')

  const filters = useMemo(() => buildFilters(publications), [])

  const filtered = useMemo(() => {
    const pubs = activeFilter === 'All'
      ? publications
      : publications.filter(p => filterOf(p) === activeFilter)

    const byYear: Record<number, typeof publications> = {}
    for (const pub of pubs) {
      if (!byYear[pub.year]) byYear[pub.year] = []
      byYear[pub.year].push(pub)
    }
    for (const year in byYear) {
      byYear[Number(year)].sort((a, b) => b.order - a.order)
    }
    return Object.entries(byYear)
      .sort(([a], [b]) => Number(b) - Number(a))
      .map(([year, pubs]) => ({ year: Number(year), pubs }))
  }, [activeFilter])

  return (
    <section id="publications" ref={ref} className="py-16 sm:py-24">
      <div className="section-container">
        <m.div
          initial={{ opacity: 0, y: 28 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
          className="mb-8"
        >
          <p className="text-[14px] font-semibold text-[#6E6E73] dark:text-[#86868B] uppercase tracking-widest mb-3">
            Publications
          </p>
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 lg:gap-5">
            <h2 className="section-title">Research Papers</h2>

            {/* Filter pills — auto-generated from venue field */}
            {filters.length > 1 && (
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filter publications">
                {filters.map(({ name: f, count }) => (
                  <button
                    key={f}
                    onClick={() => setActiveFilter(f)}
                    aria-pressed={activeFilter === f}
                    className={`px-3.5 py-1.5 rounded-lg text-[15px] font-medium transition-all duration-150
                      ${activeFilter === f
                        ? 'bg-neutral-600 dark:bg-[#F5F5F7] text-white dark:text-[#1D1D1F]'
                        : 'bg-black/[0.06] dark:bg-white/10 text-secondary hover:bg-black/[0.1] dark:hover:bg-white/[0.15]'
                      }`}
                  >
                    {f} <span className="font-normal">({count})</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </m.div>

        <p className="-mt-3 mb-6 text-[14px] text-secondary">* Equal contribution</p>

        <div className="space-y-10">
          {filtered.length === 0 && (
            <p className="text-secondary text-center py-12">No publications found for this filter.</p>
          )}

          {filtered.map(({ year, pubs }) => (
            <div key={year}>
              <div className="flex items-center gap-4 mb-5">
                <span className="text-[22px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">{year}</span>
                <div className="flex-1 h-px bg-black/[0.06] dark:bg-white/[0.08]" />
              </div>
              <div className="space-y-3">
                {pubs.map((pub, i) => (
                  <PublicationCard key={pub.id} pub={pub} index={i} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
