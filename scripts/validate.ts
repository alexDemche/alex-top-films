import { readLibrary } from './lib/movies-store.ts'

try {
  const { movies, watchlist } = await readLibrary()
  console.log(`✓ ${movies.length} movies and ${watchlist.length} watchlist items are valid`)
} catch (error) {
  console.error((error as Error).message)
  process.exit(1)
}
