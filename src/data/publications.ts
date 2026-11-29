// Source of truth: publications.json
import data from './publications.json'

export interface PublicationLink {
  paper?: string
  scholar?: string
  code?: string
  project?: string
  poster?: string           // PDF of the conference poster
}

export interface Publication {
  id: string
  title: string
  authors: string[]         // Use "Name^1" for superscript author numbering
  corresponding?: string[]  // Corresponding author(s), shown in a talk post's author box
  venue: string             // Filter key: "ICASSP", "NeurIPS"; "arXiv" or "Preprint" go under the Preprint filter
  displayVenue?: string     // Badge override, e.g. "EMNLP 2026 Findings" (fallback: "venue year")
  venueFull?: string        // Spelled-out venue, e.g. "Conference on Neural Information Processing Systems (NeurIPS)"
  year: number
  order: number
  status?: 'Conference' | 'Workshop' | 'Preprint' | 'Journal'
  presentationType?: 'Oral' | 'Poster' | 'Spotlight'
  // How selective the presentation tier was, e.g. Oral + Spotlight = 404 of 30,709 submissions
  selection?: { selected: number; submissions: number; basis: string }
  image?: string
  links?: PublicationLink
  bibtex?: string
  equalContribution?: string[]  // Legacy; prefer ^number in authors
}

export const publications: Publication[] = data as Publication[]

// A paper not yet accepted anywhere is a preprint, whether or not it is on arXiv yet: one chip, one filter.
const PREPRINT_VENUES = new Set(['arXiv', 'arxiv', 'Preprint'])
export const isPreprint = (p: Publication) => p.status === 'Preprint' || PREPRINT_VENUES.has(p.venue)
/** The filter a paper falls under: its venue, or "Preprint". */
export const filterOf = (p: Publication) => (isPreprint(p) ? 'Preprint' : p.venue)
