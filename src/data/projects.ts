// Source of truth: projects.json (edit directly, or generate an entry
// with prompts/extract-app-info.md run inside the app's source folder)
import data from './projects.json'

export interface ProjectLinks {
  appStore?: string
  googlePlay?: string
  testFlight?: string
  github?: string
  website?: string
}

export interface Project {
  id: string
  name: string
  tagline: string            // one-liner shown on the card
  description: string        // a short paragraph or two, shown in the modal ("\n\n" splits paragraphs, *word* is italic)
  icon: string               // /projects/<id>/icon.png — square 1024px, no pre-rounded corners
  accentColor?: string       // optional hex used as icon backdrop glow
  screenshots?: string[]     // /projects/<id>/screenshot-1.png ... (portrait, ~1290x2796)
  platforms: string[]        // e.g. ["iOS", "iPadOS", "Android"]
  status?: 'App Store' | 'TestFlight' | 'In Review' | 'In Development'   // a released app shows no badge: its store buttons say it
  year?: number
  features?: string[]        // a few key features, what the app does for people
  links?: ProjectLinks
}

export const projects: Project[] = data as Project[]
