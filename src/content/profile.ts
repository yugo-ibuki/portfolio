// Profile copy previously lived in page JSX; share it with the MCP data export.
export const profile = {
  firstName: 'Yugo',
  lastName: 'Ibuki',
  name: 'Yugo Ibuki',
  initials: 'YI',
  role: 'AI Application Engineer',
  location: 'Japan',
  photo: '/assets/me.jpeg',
  github: 'https://github.com/yugo-ibuki',
  introduction: {
    before: "Hello, I'm Yugo. An engineer based in Japan who designs and builds ",
    emphasis: 'AI-driven',
    after: ' web applications.',
  },
  activities: {
    before: 'I also build tools such as ',
    work: { href: '/works/swinwin', label: 'swinwin, a macOS window switcher' },
    between: ', and work with TechTrain on ',
    mentoring: {
      href: '/background/programming_mentor_2',
      label: 'programming mentoring, AI training, and university workshops',
    },
    after: '.',
  },
}
