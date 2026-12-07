import { isRated, type Title } from '@/entities/movie'

/** Watched titles open via `?film=<id>`, watch-later ones via `?later=<id>`. */
export const titleParam = (title: Title) => (isRated(title) ? 'film' : 'later')

export const titleHref = (title: Title) => `?${titleParam(title)}=${title.id}`
