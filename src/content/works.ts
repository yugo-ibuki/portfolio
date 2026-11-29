export type WorkEntry = {
  name: string
  description: string
  url: string
  photo: string
  github?: string
}

export const swinwin: WorkEntry = {
  name: 'swinwin',
  description: 'A macOS window switcher that lets you pick windows across desktops and displays.',
  url: 'https://github.com/yugo-ibuki/swinwin',
  photo: '/assets/swinwin.png',
  github: 'https://github.com/yugo-ibuki/swinwin',
}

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
]
