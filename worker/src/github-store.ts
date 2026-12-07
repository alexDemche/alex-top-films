import {
  LIBRARY_FILES,
  parseLibrary,
  serializeLibrary,
  type Library,
} from '../../scripts/lib/library.ts'

export interface LibrarySnapshot {
  library: Library
  /** Commit sha the library was read at; used for optimistic concurrency. */
  version: string
}

export interface LibraryStore {
  read(): Promise<LibrarySnapshot>
  /** Commits both files on top of `version`. Returns 'conflict' if the branch moved. */
  write(library: Library, message: string, version: string): Promise<'ok' | 'conflict'>
}

interface GitHubStoreOptions {
  token: string
  repo: string
  branch: string
}

function decodeBase64Utf8(base64: string): string {
  const binary = atob(base64.replace(/\s/g, ''))
  return new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)))
}

/** Reads/writes src/data/*.json through the GitHub REST API (Git Data API for atomic commits). */
export class GitHubStore implements LibraryStore {
  private readonly options: GitHubStoreOptions

  constructor(options: GitHubStoreOptions) {
    this.options = options
  }

  private async api<T>(path: string, init: RequestInit = {}): Promise<{ status: number; data: T }> {
    const response = await fetch(`https://api.github.com/repos/${this.options.repo}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.options.token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'alex-top-films-bot',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
    })
    const data = (await response.json()) as T
    if (!response.ok && response.status !== 422) {
      throw new Error(`GitHub ${init.method ?? 'GET'} ${path}: HTTP ${response.status}`)
    }
    return { status: response.status, data }
  }

  private async readFile(path: string, ref: string): Promise<string> {
    const { data } = await this.api<{ content: string }>(`/contents/${path}?ref=${ref}`)
    return decodeBase64Utf8(data.content)
  }

  async read(): Promise<LibrarySnapshot> {
    const { data: ref } = await this.api<{ object: { sha: string } }>(
      `/git/ref/heads/${this.options.branch}`,
    )
    const version = ref.object.sha
    const [movies, watchlist] = await Promise.all([
      this.readFile(LIBRARY_FILES.movies, version),
      this.readFile(LIBRARY_FILES.watchlist, version),
    ])
    return { library: parseLibrary({ movies, watchlist }), version }
  }

  async write(library: Library, message: string, version: string): Promise<'ok' | 'conflict'> {
    const files = serializeLibrary(library)
    const { data: base } = await this.api<{ tree: { sha: string } }>(`/git/commits/${version}`)
    const { data: tree } = await this.api<{ sha: string }>('/git/trees', {
      method: 'POST',
      body: JSON.stringify({
        base_tree: base.tree.sha,
        tree: [
          { path: LIBRARY_FILES.movies, mode: '100644', type: 'blob', content: files.movies },
          { path: LIBRARY_FILES.watchlist, mode: '100644', type: 'blob', content: files.watchlist },
        ],
      }),
    })
    const { data: commit } = await this.api<{ sha: string }>('/git/commits', {
      method: 'POST',
      body: JSON.stringify({
        message,
        tree: tree.sha,
        parents: [version],
        author: {
          name: 'alex-top-films-bot',
          email: '41898282+github-actions[bot]@users.noreply.github.com',
        },
      }),
    })
    // Not a force push: fails with 422 if someone else committed meanwhile.
    const { status } = await this.api(`/git/refs/heads/${this.options.branch}`, {
      method: 'PATCH',
      body: JSON.stringify({ sha: commit.sha, force: false }),
    })
    return status === 422 ? 'conflict' : 'ok'
  }
}
