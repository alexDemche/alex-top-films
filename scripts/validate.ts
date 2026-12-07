import { DATA_PATH, readMovies } from './lib/movies-store.ts'

try {
  const movies = await readMovies()
  console.log(`✓ ${movies.length} movies in ${DATA_PATH} are valid`)
} catch (error) {
  console.error((error as Error).message)
  process.exit(1)
}
