import type { Movie } from '@/entities/movie'

/** Candidates for the spotlight: my top-rated third (at least a few titles). */
export function spotlightPool(movies: readonly Movie[]): Movie[] {
  const sorted = [...movies].sort((a, b) => b.rating - a.rating)
  return sorted.slice(0, Math.max(5, Math.ceil(sorted.length / 3)))
}

/** Deterministic "film of the day" so the page is stable within a day. */
export function filmOfTheDay(pool: readonly Movie[], date = new Date()): Movie | undefined {
  if (pool.length === 0) return undefined
  const day = Math.floor(date.getTime() / 86_400_000)
  return pool[day % pool.length]
}

export function randomOther(pool: readonly Movie[], currentId?: number): Movie | undefined {
  const candidates = pool.length > 1 ? pool.filter((m) => m.id !== currentId) : pool
  return candidates[Math.floor(Math.random() * candidates.length)]
}
