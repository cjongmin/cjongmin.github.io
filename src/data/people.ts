// Source of truth: people.json — co-authors' homepages (their names link there in the publication list
// and in a talk post's author box) and photos for the author box. Keys are names exactly as they are
// written in publications.json. Photos live in public/people/ (square, 256px); without one, initials.
import data from './people.json'

export interface Person {
  photo?: string
  url?: string
}

export const people: Record<string, Person> = data
