import { ReactNode } from 'react'

// Background figure, placed in a post by a :::signal-views-demo block: three ways to read a
// frequency response, each with a small idealized signal pair (input dashed, response solid).
// Magnitude scales a sinusoid, phase shifts it, and group delay shifts the envelope of a
// narrowband packet. These are drawings of the three notions, not a neuron's response.
type Kind = 'magnitude' | 'phase' | 'group delay'
const NAMES: Record<Kind, string> = { magnitude: 'Magnitude response', phase: 'Phase response', 'group delay': 'Group delay' }

const W = 240, H = 92, MID = H / 2, AMP = 30, N = 240
const INPUT = 'stroke-[#8593a6] dark:stroke-[#7d8a99]'
const RESPONSE = 'stroke-[#0071E3] dark:stroke-[#2997FF]'

const line = (fn: (t: number) => number) =>
  Array.from({ length: N + 1 }, (_, i) => `${i ? 'L' : 'M'}${(W * i / N).toFixed(1)} ${(MID - AMP * fn(i / N)).toFixed(1)}`).join('')

const sine = (amp: number, lagDeg: number) => (t: number) => amp * Math.sin(2 * Math.PI * 3 * t - lagDeg * Math.PI / 180)
const envelope = (centre: number) => (t: number) => Math.exp(-(((t - centre) / 0.13) ** 2))
const packet = (centre: number) => (t: number) => envelope(centre)(t) * Math.cos(2 * Math.PI * 14 * (t - centre))
const IN_AT = 0.33, OUT_AT = 0.67

function Signals({ kind }: { kind: Kind }) {
  const label = kind === 'magnitude' ? 'The response is a smaller copy of the input sinusoid.'
    : kind === 'phase' ? 'The response is the input sinusoid shifted in time.'
    : 'The envelope of the response packet arrives later than the input packet.'
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block w-full h-auto" role="img" aria-label={label}>
      <line x1={0} x2={W} y1={MID} y2={MID} strokeWidth={1} className="stroke-black/[0.08] dark:stroke-white/[0.1]" />
      {kind === 'group delay' ? (
        <>
          <path d={line(packet(IN_AT))} fill="none" strokeWidth={1.5} strokeDasharray="4 3" strokeLinejoin="round" className={INPUT} />
          <path d={line(packet(OUT_AT))} fill="none" strokeWidth={2} strokeLinejoin="round" className={RESPONSE} />
          <path d={line(envelope(OUT_AT))} fill="none" strokeWidth={1} className={`${RESPONSE} opacity-40`} />
          {/* the shift between the two envelope peaks */}
          <g className="stroke-[#1D1D1F]/60 dark:stroke-white/60" strokeWidth={1} fill="none">
            <line x1={W * IN_AT} x2={W * OUT_AT} y1={8} y2={8} />
            <path d={`M${W * IN_AT} 4 v8 M${W * OUT_AT} 4 v8`} />
          </g>
        </>
      ) : (
        <>
          <path d={line(sine(1, 0))} fill="none" strokeWidth={1.5} strokeDasharray="4 3" strokeLinejoin="round" className={INPUT} />
          <path d={line(kind === 'magnitude' ? sine(0.5, 0) : sine(1, 70))} fill="none" strokeWidth={2} strokeLinejoin="round" className={RESPONSE} />
        </>
      )}
    </svg>
  )
}

export default function SignalViewsFigure({ views, note }: {
  views: { kind: Kind; symbol: ReactNode; question: ReactNode }[]
  note?: ReactNode
}) {
  return (
    <figure className="mt-6 break-inside-avoid">
      <div className="grid gap-3 sm:gap-4 sm:grid-cols-3">
        {views.map(v => (
          <div key={v.kind} className="rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-neutral-50/70 dark:bg-white/[0.03] px-4 py-4 sm:px-5 sm:py-5">
            <p className="text-[15px] sm:text-[16px] font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">{NAMES[v.kind]}</p>
            <p className="mt-1 text-[14.5px] sm:text-[16px] text-body">{v.symbol}</p>
            <div className="my-3"><Signals kind={v.kind} /></div>
            <p className="text-[14px] sm:text-[15px] leading-[1.6] text-body">{v.question}</p>
          </div>
        ))}
      </div>
      <figcaption className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[12.5px] sm:text-[13.5px] leading-relaxed text-secondary">
        <span className="inline-flex items-center gap-2">
          <svg width="22" height="6" aria-hidden><line x1="1" x2="21" y1="3" y2="3" strokeWidth="1.5" strokeDasharray="4 3" className={INPUT} /></svg>
          Input
        </span>
        <span className="inline-flex items-center gap-2">
          <svg width="22" height="6" aria-hidden><line x1="1" x2="21" y1="3" y2="3" strokeWidth="2" className={RESPONSE} /></svg>
          Response
        </span>
        {note && <span className="basis-full sm:basis-auto">{note}</span>}
      </figcaption>
    </figure>
  )
}
