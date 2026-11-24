import { FormEvent, Fragment, ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { profile } from '../data/profile'
import { people } from '../data/people'

// Comments under a talk post, served from /api/comments by a Cloudflare Worker (not in this
// repository). Anyone can comment or reply with a nickname and a password; the password lets them
// edit or delete their comment later. The site's owner, signed in on this browser, writes
// under their own name with no nickname or password (marked Author), and can delete any comment.
// Comments load only when the section comes near the screen, so they never slow the post down.
// $…$ and $$…$$ in a comment are drawn as maths with KaTeX, loaded only when some comment has a $.

interface Comment {
  id: number
  parent: number | null
  ts: number
  nick?: string
  body?: string
  owner?: boolean
  edited?: number
  deleted?: boolean
}

const API = '/api/comments'
const NICK_KEY = 'comment-nick'
const MAX_LENGTH = 1000
const when = (ts: number) => new Date(ts).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' })

async function send(path: string, data: object) {
  const res = await fetch(path, {
    method: 'POST', credentials: 'same-origin',
    headers: { 'content-type': 'application/json' }, body: JSON.stringify(data),
  })
  const out = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(out.error || 'Something went wrong. Please try again.')
  return out
}

type MathRenderer = (tex: string, display: boolean) => string
let mathModule: Promise<MathRenderer> | null = null
const loadMath = () => (mathModule ??= import('../lib/katex').then(m => m.renderMath))

type Piece = { kind: 'text'; text: string } | { kind: 'math'; tex: string; display: boolean }

/**
 * Splits a comment into text and maths. $$…$$ is displayed maths; $…$ is inline maths when the first $
 * is followed by a non-space and the closing $, on the same line, follows a non-space and is not
 * followed by a digit, so "$5 and $10" stays text. \$ is a plain dollar sign.
 */
export function splitMath(s: string): Piece[] {
  const out: Piece[] = []
  let text = '', i = 0
  const flush = () => { if (text) { out.push({ kind: 'text', text }); text = '' } }
  while (i < s.length) {
    if (s[i] === '\\' && s[i + 1] === '$') { text += '$'; i += 2; continue }
    if (s[i] === '$' && s[i + 1] === '$') {
      const end = s.indexOf('$$', i + 2)
      if (end > i + 2 && s.slice(i + 2, end).trim()) {
        // displayed maths is its own block, so the line breaks around it would only add blank lines
        text = text.replace(/\n$/, '')
        flush(); out.push({ kind: 'math', tex: s.slice(i + 2, end).trim(), display: true })
        i = s[end + 2] === '\n' ? end + 3 : end + 2
        continue
      }
    } else if (s[i] === '$' && s[i + 1] && !/\s/.test(s[i + 1])) {
      let end = -1
      for (let k = i + 1; k < s.length && s[k] !== '\n'; k++) {
        if (s[k] === '\\') { k++; continue }
        if (s[k] === '$') { if (!/\s/.test(s[k - 1]) && !/\d/.test(s[k + 1] ?? '')) end = k; break }
      }
      if (end > i + 1) { flush(); out.push({ kind: 'math', tex: s.slice(i + 1, end), display: false }); i = end + 1; continue }
    }
    text += s[i++]
  }
  flush()
  return out
}

/** A comment's text, with its maths drawn once KaTeX has arrived (until then, the TeX as typed). */
function CommentBody({ text, math }: { text: string; math: MathRenderer | null }) {
  return (
    <p className="mt-1 text-[15px] sm:text-[15.5px] leading-[1.6] text-body whitespace-pre-wrap break-words">
      {splitMath(text).map((p, i) => {
        if (p.kind === 'text') return <Fragment key={i}>{p.text}</Fragment>
        const typed = p.display ? `$$${p.tex}$$` : `$${p.tex}$`
        if (!math) return <Fragment key={i}>{typed}</Fragment>
        return (
          <span key={i} title={typed} className={p.display ? 'block overflow-x-auto overflow-y-hidden whitespace-normal' : 'whitespace-normal'}
                dangerouslySetInnerHTML={{ __html: math(p.tex, p.display) }} />
        )
      })}
    </p>
  )
}

const OWNER_PHOTO = people[profile.name]?.photo

/** "just now", "5m", "3h", "2d", then the date: the full time is in the title. */
function ago(ts: number, now = Date.now()) {
  const s = Math.max(0, (now - ts) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)}m`
  if (s < 86400) return `${Math.floor(s / 3600)}h`
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`
  const d = new Date(ts)
  return d.toLocaleDateString('en', { month: 'short', day: 'numeric', ...(d.getFullYear() === new Date(now).getFullYear() ? {} : { year: 'numeric' }) })
}

// A visitor's avatar is the first letter of their nickname on a soft colour picked from the name,
// so the same name keeps the same colour; the author's is their photo.
const TINTS = [
  'bg-[#E6F0FF] text-[#0B5CD5] dark:bg-[#0A84FF]/20 dark:text-[#8CC2FF]',
  'bg-[#E7F6EC] text-[#1E7A3C] dark:bg-[#30D158]/20 dark:text-[#7EE2A0]',
  'bg-[#FFF0DD] text-[#A35200] dark:bg-[#FF9F0A]/20 dark:text-[#FFC46B]',
  'bg-[#F1EBFF] text-[#6538CC] dark:bg-[#BF5AF2]/20 dark:text-[#D9A6F7]',
  'bg-[#FFEAEC] text-[#C0263C] dark:bg-[#FF375F]/20 dark:text-[#FF95A8]',
  'bg-[#E3F5F7] text-[#0E6F7A] dark:bg-[#64D2FF]/20 dark:text-[#8EE0F5]',
]
const tintOf = (name: string) => { let h = 0; for (const ch of name) h = (h * 31 + (ch.codePointAt(0) ?? 0)) >>> 0; return TINTS[h % TINTS.length] }

function Avatar({ nick, owner, deleted, small }: { nick?: string; owner?: boolean; deleted?: boolean; small?: boolean }) {
  const size = small ? 'w-8 h-8 text-[13px]' : 'w-10 h-10 text-[15px]'
  if (deleted) return <span aria-hidden className={`${size} shrink-0 rounded-full bg-black/[0.05] dark:bg-white/[0.08]`} />
  if (owner && OWNER_PHOTO) return <img src={OWNER_PHOTO} alt="" loading="lazy" decoding="async" className={`${size} shrink-0 rounded-full object-cover`} />
  const name = (nick ?? '').trim()
  if (!name) {
    return (
      <span aria-hidden className={`${size} shrink-0 inline-grid place-items-center rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-[#8E8E93]`}>
        <svg viewBox="0 0 24 24" className="w-[55%] h-[55%]" fill="currentColor"><path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2c-4.4 0-8 2.5-8 5.5V21h16v-1.5c0-3-3.6-5.5-8-5.5Z" /></svg>
      </span>
    )
  }
  return <span aria-hidden className={`${size} shrink-0 inline-grid place-items-center rounded-full font-semibold ${tintOf(name)}`}>{[...name][0].toUpperCase()}</span>
}

const AuthorBadge = () => (
  <span className="shrink-0 rounded-full bg-[#0071E3]/10 dark:bg-[#2997FF]/15 px-2 py-px text-[11.5px] font-semibold text-[#0071E3] dark:text-[#2997FF]">Author</span>
)

// One rounded box holds the text and, along its bottom, the fields and buttons: the way a message is written in most apps.
const BOX = `rounded-2xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-white/[0.03] transition-[border-color,box-shadow]
             focus-within:border-[#0071E3]/45 focus-within:shadow-[0_0_0_4px_rgba(0,113,227,0.10)]
             dark:focus-within:border-[#2997FF]/50 dark:focus-within:shadow-[0_0_0_4px_rgba(41,151,255,0.16)]`
const PILL_FIELD = `h-9 min-w-[7rem] flex-1 sm:flex-none sm:w-40 rounded-full bg-black/[0.045] dark:bg-white/[0.07] px-3.5 text-[14px]
                    text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#0071E3]/35 dark:focus:ring-[#2997FF]/45`
const BUTTON = `h-9 shrink-0 rounded-full px-4 text-[14px] font-semibold text-white bg-[#0071E3] dark:bg-[#2997FF] hover:bg-[#0077ED] dark:hover:bg-[#40A2FF]
                disabled:opacity-40 disabled:cursor-default transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2
                focus-visible:ring-[#0071E3] dark:focus-visible:ring-offset-black`
const DANGER = BUTTON.replace('bg-[#0071E3] dark:bg-[#2997FF] hover:bg-[#0077ED] dark:hover:bg-[#40A2FF]', 'bg-[#E0352B] hover:bg-[#C92E25]')
const GHOST = `h-9 shrink-0 rounded-full px-3.5 text-[14px] font-medium text-secondary hover:bg-black/[0.05] dark:hover:bg-white/[0.08]
               hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors`
const ACTION = `text-[13px] font-medium text-secondary hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors`

/** The text of a box: it grows with what is written, up to a point. */
function TextBox({ value, onChange, placeholder, label, autoFocusAt, rows = 3 }: {
  value: string
  onChange: (v: string) => void
  placeholder: string
  label: string
  autoFocusAt?: number
  rows?: number
}) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (autoFocusAt === undefined || !ref.current) return
    ref.current.focus()
    ref.current.setSelectionRange(autoFocusAt, autoFocusAt)
  }, [autoFocusAt])
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 360)}px`
  }, [value])
  return (
    <label className="block">
      <span className="sr-only">{label}</span>
      <textarea ref={ref} rows={rows} value={value} onChange={e => onChange(e.target.value)} maxLength={MAX_LENGTH} required placeholder={placeholder}
                className="block w-full resize-none bg-transparent px-4 pt-3 pb-1.5 text-[15px] leading-[1.6] text-[#1D1D1F] dark:text-[#F5F5F7]
                           placeholder:text-[#8E8E93] focus:outline-none" />
    </label>
  )
}

/** What sits under a box: how many characters are left near the limit, and any error. */
function FormNotes({ length, error }: { length?: number; error: string }) {
  const nearLimit = length !== undefined && length > MAX_LENGTH - 100
  return (
    <>
      {nearLimit && <p className="mt-1.5 px-1 text-[12.5px] text-secondary tabular-nums">{MAX_LENGTH - (length ?? 0)} characters left</p>}
      <p role="status" aria-live="polite" className={error ? 'mt-1.5 px-1 text-[13.5px] text-[#D70015] dark:text-[#FF6961]' : 'sr-only'}>{error}</p>
    </>
  )
}

function PasswordField({ value, onChange, autoComplete = 'new-password' }: { value: string; onChange: (v: string) => void; autoComplete?: string }) {
  return (
    <input className={PILL_FIELD} type="password" placeholder="Password" aria-label="Password" value={value} onChange={e => onChange(e.target.value)}
           minLength={4} maxLength={64} required autoComplete={autoComplete} />
  )
}

function CommentForm({ postId, parent, prefill = '', admin, onPosted, onCancel, autoFocus = false }: {
  postId: string
  parent?: number
  admin: boolean
  prefill?: string
  onPosted: (c: Comment) => void
  onCancel?: () => void
  autoFocus?: boolean
}) {
  const [nick, setNick] = useState('')
  const [password, setPassword] = useState('')
  const [body, setBody] = useState(prefill)
  const [website, setWebsite] = useState('')            // stays empty for people; see the Worker
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { try { setNick(localStorage.getItem(NICK_KEY) ?? '') } catch { /* storage can be blocked */ } }, [])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const out = await send(API, admin ? { post: postId, parent, body } : { post: postId, parent, nick, password, body, website })
      if (!admin) try { localStorage.setItem(NICK_KEY, nick.trim()) } catch { /* fine */ }
      setBody(''); setPassword('')
      if (out.comment) onPosted(out.comment)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className={`grid ${parent ? 'grid-cols-[2rem_minmax(0,1fr)]' : 'grid-cols-[2.5rem_minmax(0,1fr)]'} gap-x-3`}>
      <div className="pt-1"><Avatar nick={admin ? profile.name : nick} owner={admin} small={!!parent} /></div>
      <div className="min-w-0">
        <div className={BOX}>
          <TextBox value={body} onChange={setBody} label={parent ? 'Your reply' : 'Your comment'} rows={parent ? 2 : 3}
                   placeholder={parent ? 'Write a reply (LaTeX supported)' : 'Leave a comment (LaTeX supported)'}
                   autoFocusAt={autoFocus ? prefill.length : undefined} />
          <div className="flex flex-wrap items-center gap-2 px-2.5 pb-2.5 pt-1">
            {admin ? (
              <span className="min-w-0 flex items-center gap-1.5 px-1.5 text-[13px] text-secondary">
                <span className="truncate">{profile.name}</span><AuthorBadge />
              </span>
            ) : (
              <>
                <input className={PILL_FIELD} placeholder="Nickname" aria-label="Nickname" value={nick} onChange={e => setNick(e.target.value)}
                       maxLength={24} required autoComplete="nickname" />
                <PasswordField value={password} onChange={setPassword} />
              </>
            )}
            <span className="ml-auto flex items-center gap-1.5">
              {onCancel && <button type="button" className={GHOST} onClick={onCancel}>Cancel</button>}
              <button type="submit" className={BUTTON} disabled={busy || !body.trim()}>{parent ? 'Reply' : 'Post'}</button>
            </span>
          </div>
        </div>
        {/* Hidden from people and from assistive technology; bots that fill every field give themselves away. */}
        <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px overflow-hidden">
          <label>Website <input tabIndex={-1} autoComplete="off" value={website} onChange={e => setWebsite(e.target.value)} /></label>
        </div>
        <FormNotes length={body.length} error={error} />
      </div>
    </form>
  )
}

/** Editing a comment in place. The owner edits their own comments without the password. */
function EditForm({ c, needsPassword, onSaved, onCancel }: { c: Comment; needsPassword: boolean; onSaved: (c: Comment) => void; onCancel: () => void }) {
  const [body, setBody] = useState(c.body ?? '')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    try { onSaved((await send(`${API}/edit`, needsPassword ? { id: c.id, body, password } : { id: c.id, body })).comment) }
    catch (err) { setError((err as Error).message) }
    finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit} className="mt-2">
      <div className={BOX}>
        <TextBox value={body} onChange={setBody} label="Edit your comment" placeholder="Your comment" autoFocusAt={body.length} rows={2} />
        <div className="flex flex-wrap items-center gap-2 px-2.5 pb-2.5 pt-1">
          {needsPassword && <PasswordField value={password} onChange={setPassword} autoComplete="current-password" />}
          <span className="ml-auto flex items-center gap-1.5">
            <button type="button" className={GHOST} onClick={onCancel}>Cancel</button>
            <button type="submit" className={BUTTON} disabled={busy || !body.trim()}>Save</button>
          </span>
        </div>
      </div>
      <FormNotes length={body.length} error={error} />
    </form>
  )
}

function DeleteForm({ id, needsPassword, onDeleted, onCancel }: { id: number; needsPassword: boolean; onDeleted: () => void; onCancel: () => void }) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    try { await send(`${API}/delete`, needsPassword ? { id, password } : { id }); onDeleted() }
    catch (err) { setError((err as Error).message) }
    finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit} className="mt-2">
      <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-[#FF3B30]/[0.06] dark:bg-[#FF453A]/[0.1] p-2.5 pl-4">
        <span className="text-[14px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">Delete this comment?</span>
        {needsPassword && <PasswordField value={password} onChange={setPassword} autoComplete="current-password" />}
        <span className="ml-auto flex items-center gap-1.5">
          <button type="button" className={GHOST} onClick={onCancel}>Cancel</button>
          <button type="submit" className={DANGER} disabled={busy}>Delete</button>
        </span>
      </div>
      <FormNotes error={error} />
    </form>
  )
}

type Action = { id: number; kind: 'edit' | 'delete' } | null

/** One comment: avatar, name and time, the text, and what can be done with it (Edit and Delete appear on hover). */
function CommentView({ c, admin, math, action, setAction, onReply, onSaved, onDeleted, small, thread, children }: {
  c: Comment
  admin: boolean
  math: MathRenderer | null
  action: Action
  setAction: (a: Action) => void
  onReply: () => void
  onSaved: (c: Comment) => void
  onDeleted: () => void
  small?: boolean
  thread?: boolean                 // replies follow: a line runs down from the avatar to them
  children?: ReactNode
}) {
  const mine = action?.id === c.id ? action.kind : null
  let below: ReactNode = null
  if (c.deleted) below = null
  else if (mine === 'edit') below = <EditForm c={c} needsPassword={!(admin && c.owner)} onSaved={saved => { setAction(null); onSaved(saved) }} onCancel={() => setAction(null)} />
  else if (mine === 'delete') below = <DeleteForm id={c.id} needsPassword={!admin} onDeleted={onDeleted} onCancel={() => setAction(null)} />
  else below = (
    <div className="mt-1 flex items-center gap-4">
      <button type="button" className={ACTION} onClick={onReply}>Reply</button>
      <span className="flex items-center gap-4 transition-opacity [@media(hover:hover)]:opacity-0 group-hover/c:opacity-100 focus-within:opacity-100">
        <button type="button" className={ACTION} onClick={() => setAction({ id: c.id, kind: 'edit' })}>Edit</button>
        <button type="button" className={ACTION} onClick={() => setAction({ id: c.id, kind: 'delete' })}>Delete</button>
      </span>
    </div>
  )
  return (
    <div className={`grid ${small ? 'grid-cols-[2rem_minmax(0,1fr)]' : 'grid-cols-[2.5rem_minmax(0,1fr)]'} gap-x-3`}>
      <div className="flex flex-col items-center">
        <Avatar nick={c.nick} owner={c.owner} deleted={c.deleted} small={small} />
        {thread && <span aria-hidden className="mt-2 w-px flex-1 bg-black/[0.09] dark:bg-white/[0.12]" />}
      </div>
      <div className="min-w-0">
        <div className="group/c">
          {c.deleted ? (
            <p className="pt-2 text-[14px] italic text-secondary">This comment was deleted.</p>
          ) : (
            <>
              <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-tight pt-0.5">
                <span className="text-[14.5px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] break-all">{c.nick}</span>
                {c.owner && <AuthorBadge />}
                <span aria-hidden className="text-[13px] text-secondary">·</span>
                <time dateTime={new Date(c.ts).toISOString()} title={when(c.ts)} className="text-[13px] text-secondary tabular-nums">{ago(c.ts)}</time>
                {c.edited && <span className="text-[13px] text-secondary" title={`Edited ${when(c.edited)}`}>· edited</span>}
              </p>
              {mine !== 'edit' && <CommentBody text={c.body ?? ''} math={math} />}
            </>
          )}
          {below}
        </div>
        {children}
      </div>
    </div>
  )
}

export default function TalkComments({ postId, eyebrowClass }: { postId: string; eyebrowClass: string }) {
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [items, setItems] = useState<Comment[]>([])
  const [admin, setAdmin] = useState(false)
  const [replyTo, setReplyTo] = useState<{ thread: number; prefill: string } | null>(null)
  const [action, setAction] = useState<Action>(null)
  const [math, setMath] = useState<MathRenderer | null>(null)
  const sectionRef = useRef<HTMLElement>(null)
  const hasMath = items.some(c => c.body?.includes('$'))
  useEffect(() => { if (hasMath && !math) loadMath().then(fn => setMath(() => fn)).catch(() => {}) }, [hasMath, math])

  const load = useCallback(async () => {
    setStatus(s => (s === 'ready' ? s : 'loading'))
    try {
      const res = await fetch(`${API}?post=${encodeURIComponent(postId)}`, { credentials: 'same-origin' })
      if (!res.ok) throw new Error(String(res.status))
      const out = await res.json()
      setItems(out.comments ?? []); setAdmin(!!out.admin); setStatus('ready')
    } catch {
      setStatus('error')
    }
  }, [postId])

  // A post can change without this component unmounting (the next post opened from the list).
  useEffect(() => { setItems([]); setStatus('idle'); setReplyTo(null); setAction(null) }, [postId])

  useEffect(() => {
    if (status !== 'idle') return
    const el = sectionRef.current
    if (!el || !('IntersectionObserver' in window)) { load(); return }
    const io = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { io.disconnect(); load() } }, { rootMargin: '600px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [status, load])

  // Coming back to the tab reloads them, so a comment written meanwhile (or on another device) appears.
  // Not while a form is open: a reload never touches what is being typed, but it would move things.
  useEffect(() => {
    if (status !== 'ready') return
    let hiddenAt = 0
    const onVisible = () => {
      if (document.hidden) { hiddenAt = Date.now(); return }
      if (hiddenAt && Date.now() - hiddenAt > 15000 && !replyTo && !action) load()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [status, load, replyTo, action])

  const threads = items.filter(c => c.parent === null)
  const repliesOf = (id: number) => items.filter(c => c.parent === id)
  const count = items.filter(c => !c.deleted).length
  const added = (c: Comment) => { setItems(list => [...list, c]); setReplyTo(null) }
  const saved = (c: Comment) => setItems(list => list.map(x => (x.id === c.id ? c : x)))
  const removed = () => { setAction(null); load() }
  const view = (c: Comment, onReply: () => void, extra: { small?: boolean; thread?: boolean; children?: ReactNode } = {}) => (
    <CommentView c={c} admin={admin} math={math} action={action} setAction={a => { setAction(a); if (a) setReplyTo(null) }}
                 onReply={() => { setAction(null); onReply() }} onSaved={saved} onDeleted={removed} {...extra} />
  )

  return (
    <section ref={sectionRef} id="comments" aria-label="Comments" className="mt-14 scroll-mt-24">
      <p className={eyebrowClass}>Comments{status === 'ready' && count > 0 ? ` · ${count}` : ''}</p>

      {status === 'error' && (
        <p className="mt-4 text-[14px] text-secondary">
          Comments could not be loaded. <button type="button" className="underline" onClick={load}>Try again</button>
        </p>
      )}
      {status === 'ready' && threads.length === 0 && <p className="mt-4 text-[14.5px] text-secondary">No comments yet. Questions and thoughts are welcome.</p>}

      {threads.length > 0 && (
        <ol className="mt-6 space-y-7">
          {threads.map(t => {
            const replies = repliesOf(t.id)
            const replying = replyTo?.thread === t.id
            return (
              <li key={t.id}>
                {view(t, () => setReplyTo({ thread: t.id, prefill: '' }), {
                  thread: replies.length > 0 || replying,
                  children: (replies.length > 0 || replying) && (
                    <div className="mt-4 space-y-4">
                      {replies.length > 0 && (
                        <ol className="space-y-4">
                          {replies.map(r => <li key={r.id}>{view(r, () => setReplyTo({ thread: t.id, prefill: `@${r.nick} ` }), { small: true })}</li>)}
                        </ol>
                      )}
                      {replying && replyTo && (
                        <CommentForm key={`${t.id}:${replyTo.prefill}`} postId={postId} parent={t.id} prefill={replyTo.prefill} admin={admin} autoFocus
                                     onPosted={added} onCancel={() => setReplyTo(null)} />
                      )}
                    </div>
                  ),
                })}
              </li>
            )
          })}
        </ol>
      )}

      <div className={threads.length > 0 ? 'mt-9' : 'mt-5'}>
        <CommentForm postId={postId} admin={admin} onPosted={added} />
      </div>
    </section>
  )
}
