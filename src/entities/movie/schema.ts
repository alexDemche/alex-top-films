/**
 * Runtime schema for movies.json. Used by scripts and tests only,
 * so zod never ships in the browser bundle.
 */
import { z } from 'zod'
import { GENRES } from './genres.ts'
import type { Movie } from './types.ts'

const oneDecimal = (n: number) => Math.round(n * 10) === n * 10

export const MovieSchema = z
  .object({
    id: z.number().int().positive(),
    mediaType: z.enum(['movie', 'series']),
    title: z.string().trim().min(1),
    originalTitle: z.string().trim().min(1),
    year: z.number().int().min(1888).max(2100),
    director: z.string().trim().min(1),
    genres: z.array(z.enum(GENRES)).min(1),
    rating: z.number().min(0).max(10).refine(oneDecimal, 'rating: max one decimal'),
    imdbRating: z.number().min(0).max(10).optional(),
    note: z.string().trim().min(1).optional(),
    poster: z.string().regex(/^(\/|https?:\/\/)/, 'poster: TMDB path or URL'),
    backdrop: z
      .string()
      .regex(/^(\/|https?:\/\/)/)
      .optional(),
    overview: z.object({ uk: z.string().optional(), en: z.string().optional() }).optional(),
    tmdbId: z.number().int().positive().optional(),
    imdbId: z
      .string()
      .regex(/^tt\d+$/)
      .optional(),
    accent: z
      .string()
      .regex(/^#[0-9a-f]{6}$/i)
      .optional(),
    addedAt: z.iso.date().optional(),
  })
  .strict() satisfies z.ZodType<Movie>

export const MoviesSchema = z.array(MovieSchema).superRefine((movies, ctx) => {
  const seen = new Set<number>()
  for (const [index, movie] of movies.entries()) {
    if (seen.has(movie.id)) {
      ctx.addIssue({ code: 'custom', message: `Duplicate id ${movie.id}`, path: [index, 'id'] })
    }
    seen.add(movie.id)
  }
})
