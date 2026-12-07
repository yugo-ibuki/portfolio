export type WorkEntry = {
  name: string
  description: string
  url: string
  photo: string
  github?: string
  aboutHref?: `/works/${string}`
}

export const swinwin: WorkEntry = {
  name: 'swinwin',
  description: 'A macOS window switcher that lets you pick windows across desktops and displays.',
  url: 'https://github.com/yugo-ibuki/swinwin',
  photo: '/assets/swinwin.png',
  github: 'https://github.com/yugo-ibuki/swinwin',
  aboutHref: '/works/swinwin',
}

export const trev = {
  name: 'trev',
  description:
    'A terminal tool with Vim-style controls for reviewing Git diffs, including AI-generated changes.',
  url: 'https://github.com/yugo-ibuki/trev',
  photo: '/assets/trev.svg',
  github: 'https://github.com/yugo-ibuki/trev',
  aboutHref: '/works/trev',
} satisfies WorkEntry

export const works: WorkEntry[] = [
  {
    name: 'UnitMux',
    description: 'Easy coding agent switcher with vim-like operation.',
    url: 'https://github.com/yugo-ibuki/unitmux',
    photo: '/assets/unitmux.png',
    github: 'https://github.com/yugo-ibuki/unitmux',
  },
  {
    name: 'Yoyaku',
    description:
      'A searchable collection of article summaries, filterable by genre and technology.',
    url: 'https://summary-articles.y-ibuki91.workers.dev/',
    photo: '/assets/yoyaku.png',
  },
  swinwin,
  trev,
]
