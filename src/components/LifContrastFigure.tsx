import { ReactNode, useEffect, useId, useRef, useState } from 'react'
import { ArrowDown, ArrowRight } from 'lucide-react'

// Motivation figure, placed in a post by a :::lif-contrast-demo block: two families of
// continuous-time subthreshold magnitude responses, each curve normalized to its own maximum.
// Left, standard LIF with several membrane time constants: every curve still peaks at 0 Hz.
// Right, adaptive LIF whose adaptation strength comes from the FiTS closed-form inverse
// (Theorem 1), so each curve peaks at its own preferred frequency. The rates µ and ρ of the
// adaptive panel are the same illustrative values as the frequency demo's; nothing here is learned.
const MAX_HZ = 30
const TWO_PI = 2 * Math.PI
const MU = TWO_PI * 4, RHO = TWO_PI * 3   // s⁻¹, adaptive panel

const kappaFor = (targetHz: number) => {
  const w = TWO_PI * targetHz
  return RHO * (RHO + MU) * (Math.sqrt(1 + (1 + (w / RHO) ** 2) ** 2 / (1 + MU / RHO) ** 2) - 1)
}
const adaptive = (hz: number, kappa: number) => {
  const w = TWO_PI * hz
  return Math.hypot(RHO, w) / Math.hypot(MU * RHO + kappa - w * w, (MU + RHO) * w)
}

type Curve = { key: string; label: string; fn: (hz: number) => number; peak: number; stroke: string; fill: string }

// Sequential ramps (larger value = darker in light mode, brighter in dark mode); every line keeps 3:1 on its surface.
const SLATE = [
  'stroke-[#5d6b7e] dark:stroke-[#5f6c7e]', 'stroke-[#4f5c6e] dark:stroke-[#7c899b]',
  'stroke-[#3b4656] dark:stroke-[#a3aebd]', 'stroke-[#262f3c] dark:stroke-[#cfd6df]']
const SLATE_FILL = [
  'fill-[#5d6b7e] dark:fill-[#5f6c7e]', 'fill-[#4f5c6e] dark:fill-[#7c899b]',
  'fill-[#3b4656] dark:fill-[#a3aebd]', 'fill-[#262f3c] dark:fill-[#cfd6df]']
const GREEN = [
  'stroke-[#2f9b77] dark:stroke-[#2f8a6c]', 'stroke-[#1f8364] dark:stroke-[#3fa583]',
  'stroke-[#17694f] dark:stroke-[#6cc3a3]', 'stroke-[#0f4f3b] dark:stroke-[#a6dcc8]']
const GREEN_FILL = [
  'fill-[#2f9b77] dark:fill-[#2f8a6c]', 'fill-[#1f8364] dark:fill-[#3fa583]',
  'fill-[#17694f] dark:fill-[#6cc3a3]', 'fill-[#0f4f3b] dark:fill-[#a6dcc8]']

const TAUS_MS = [5, 10, 20, 40]
const LIF_CURVES: Curve[] = TAUS_MS.map((ms, i) => {
  const mu = 1000 / ms
  return { key: `lif-${ms}`, label: `${ms} ms`, peak: 0, stroke: SLATE[i], fill: SLATE_FILL[i],
           fn: hz => mu / Math.hypot(mu, TWO_PI * hz) }
})
const PREFERRED_HZ = [4, 10, 16, 22]
const ADAPTIVE_CURVES: Curve[] = PREFERRED_HZ.map((target, i) => {
  const kappa = kappaFor(target), top = adaptive(target, kappa)
  return { key: `alif-${target}`, label: `${target} Hz`, peak: target, stroke: GREEN[i], fill: GREEN_FILL[i],
           fn: hz => adaptive(hz, kappa) / top }
})

const fmtHz = (v: number) => `${Number.isInteger(v) ? v : v.toFixed(1)} Hz`

function ResponsePlot({ curves, labelEnds, summary, readout }: {
  curves: Curve[]
  labelEnds: boolean            // label each curve at its right end (else above its peak)
  summary: string               // what the panel shows, for screen readers and the idle readout
  readout: (c: Curve, hz: number) => string
}) {
  // Drawn at the plot's real size so its text keeps the page's text size (like FitsFrequencyDemo).
  const [size, setSize] = useState({ width: 340, font: 13 })
  const [hover, setHover] = useState<{ hz: number; curve: Curve } | null>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    const measure = () => setSize({ width: Math.max(220, box.clientWidth), font: parseFloat(getComputedStyle(box).fontSize) || 13 })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    return () => observer.disconnect()
  }, [])

  const { width: W, font } = size
  const k = font / 13
  const tick = 12 * k
  const padL = 50 * k, padR = (labelEnds ? 42 : 10) * k, padT = 24 * k, padB = 38 * k   // same top in both panels, so their grids line up
  const H = Math.round(Math.min(Math.max(W * 0.6, 200 * k), 250 * k))
  const x = (f: number) => padL + (W - padL - padR) * f / MAX_HZ
  const y = (v: number) => padT + (H - padT - padB) * (1 - v)
  const samples = (c: Curve) => [...Array.from({ length: 241 }, (_, i) => MAX_HZ * i / 240), c.peak].sort((a, b) => a - b)
  const path = (c: Curve) => samples(c).map((f, i) => `${i ? 'L' : 'M'}${x(f).toFixed(1)} ${y(c.fn(f)).toFixed(1)}`).join('')

  const pick = (clientX: number, clientY: number, rect: DOMRect) => {
    const sx = W / rect.width
    const hz = Math.min(MAX_HZ, Math.max(0, Math.round(((clientX - rect.left) * sx - padL) / (W - padL - padR) * MAX_HZ * 2) / 2))
    const v = 1 - ((clientY - rect.top) * sx - padT) / (H - padT - padB)
    const curve = curves.reduce((best, c) => Math.abs(c.fn(hz) - v) < Math.abs(best.fn(hz) - v) ? c : best)
    setHover({ hz, curve })
  }

  return (
    <div ref={boxRef} className="text-[13px]">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} className="block overflow-visible touch-pan-y select-none" role="img" aria-label={summary}>
        {[0, 0.5, 1].map(v => (
          <g key={v}>
            <line x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} className="stroke-black/[0.08] dark:stroke-white/[0.1]" strokeWidth={1} />
            <text x={padL - 7 * k} y={y(v) + 4 * k} textAnchor="end" fontSize={tick} className="fill-current text-secondary tabular-nums">{v === 0.5 ? '0.5' : v}</text>
          </g>
        ))}
        {[0, 10, 20, 30].map(f => (
          <text key={f} x={x(f)} y={H - padB + 17 * k} textAnchor="middle" fontSize={tick} className="fill-current text-secondary tabular-nums">{f}</text>
        ))}
        <text x={(padL + W - padR) / 2} y={H - 4 * k} textAnchor="middle" fontSize={tick} className="fill-current text-secondary">Frequency (Hz)</text>
        <text transform={`translate(${11 * k} ${(y(0) + y(1)) / 2}) rotate(-90)`} textAnchor="middle" fontSize={tick} className="fill-current text-secondary">Normalized magnitude</text>

        {curves.map(c => {
          const dim = hover && hover.curve !== c
          return (
            <g key={c.key} className={`transition-opacity duration-150 ${dim ? 'opacity-50' : ''}`}>
              <path d={path(c)} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className={c.stroke} />
              {labelEnds ? (
                <text x={W - padR + 6 * k} y={y(c.fn(MAX_HZ)) + 4 * k} fontSize={tick} className={`${c.fill} font-medium tabular-nums`}>{c.label}</text>
              ) : (
                <>
                  <circle cx={x(c.peak)} cy={y(1)} r={4 * k} strokeWidth={2} className={`${c.fill} stroke-white dark:stroke-[#0b0b0c]`} />
                  <text x={x(c.peak)} y={y(1) - 10 * k} textAnchor="middle" fontSize={tick} className={`${c.fill} font-medium tabular-nums`}>{c.label}</text>
                </>
              )}
            </g>
          )
        })}

        {hover && (
          <g pointerEvents="none">
            <line x1={x(hover.hz)} x2={x(hover.hz)} y1={padT} y2={y(0)} strokeWidth={1} className="stroke-black/25 dark:stroke-white/30" />
            <circle cx={x(hover.hz)} cy={y(hover.curve.fn(hover.hz))} r={4 * k} strokeWidth={2}
                    className={`${hover.curve.fill} stroke-white dark:stroke-[#0b0b0c]`} />
          </g>
        )}
        {/* the hit area is the whole plot, larger than any line */}
        <rect x={padL} y={0} width={W - padL - padR} height={y(0)} fill="transparent"
              onPointerMove={e => pick(e.clientX, e.clientY, (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect())}
              onPointerDown={e => pick(e.clientX, e.clientY, (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect())}
              onPointerLeave={() => setHover(null)} />
      </svg>
      <p className="mt-1 min-h-[1.5em] text-[12.5px] sm:text-[13px] text-secondary tabular-nums" style={{ paddingLeft: padL }} aria-live="polite">
        {hover ? readout(hover.curve, hover.hz) : summary}
      </p>
    </div>
  )
}

function Panel({ name, line, children }: { name: string; line: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-[15px] sm:text-[16px] font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">{name}</p>
      {/* one short line each, so both plots start at the same height */}
      <p className="mt-0.5 mb-3 text-[13px] sm:text-[14px] leading-snug text-secondary">{line}</p>
      {children}
    </div>
  )
}

export default function LifContrastFigure({ title, heading, note }: { title?: ReactNode; heading?: ReactNode; note?: ReactNode }) {
  const id = useId()
  const arrow = 'shrink-0 w-9 h-9 rounded-full flex items-center justify-center bg-[#208d6d]/[0.1] text-[#1a7a5d] dark:bg-[#36a984]/[0.16] dark:text-[#36a984]'
  return (
    <figure aria-labelledby={heading ? `${id}-title` : undefined}
            className="mt-8 rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-neutral-50/70 dark:bg-white/[0.03]
                       px-4 py-5 sm:px-6 sm:py-6 break-inside-avoid">
      {title && <p className="text-[11.5px] sm:text-[12px] font-semibold uppercase tracking-[0.14em] text-secondary">{title}</p>}
      {heading && <p id={`${id}-title`} className="mt-2 text-[16px] sm:text-[18px] font-semibold tracking-tight leading-snug text-[#1D1D1F] dark:text-[#F5F5F7]">{heading}</p>}
      {/* the two plots share the row; between them only an arrow, so each plot gets the width */}
      <div className="mt-5 grid gap-4 md:gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:items-start">
        <Panel name="Standard LIF" line="Varying membrane time constants">
          <ResponsePlot curves={LIF_CURVES} labelEnds
                        summary="Every curve peaks at 0 Hz."
                        readout={(c, hz) => `${c.label}: ${c.fn(hz).toFixed(2)} at ${fmtHz(hz)} · peak at 0 Hz`} />
        </Panel>
        <span aria-hidden className={`${arrow} justify-self-center md:self-center`}>
          <ArrowDown size={18} className="md:hidden" />
          <ArrowRight size={18} className="hidden md:block" />
        </span>
        <Panel name="Adaptive LIF" line="Varying preferred frequencies">
          <ResponsePlot curves={ADAPTIVE_CURVES} labelEnds={false}
                        summary="Each curve can peak at a different frequency."
                        readout={(c, hz) => `Preferred ${c.label}: ${c.fn(hz).toFixed(2)} at ${fmtHz(hz)}`} />
        </Panel>
      </div>
      <p className="mt-4 text-[13px] sm:text-[14px] leading-relaxed text-secondary">
        <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">Voltage-dependent adaptation.</span>{' '}
        Membrane voltage drives adaptation, which in turn feeds back into the membrane voltage.
      </p>
      {note && (
        <figcaption className="mt-3 pt-3 border-t border-black/[0.06] dark:border-white/[0.08] text-[12.5px] sm:text-[13.5px] leading-relaxed text-secondary">
          {note}
        </figcaption>
      )}
    </figure>
  )
}
