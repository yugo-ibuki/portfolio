export type ExperienceEntry = {
  title: string
  startDate: string
  endDate: string | null
  jobTitle: string
  summary?: string
  highlights?: string[]
}

export const experiences: ExperienceEntry[] = [
  {
    title: 'Crafts inc',
    startDate: '2017-01',
    endDate: '2017-07',
    jobTitle: 'Interpreter / Translator',
    highlights: [
      'Provided English interpretation for designers and overseas engineering teams.',
      'Translated technical documentation into English.',
    ],
  },
  {
    title: 'ALIVE inc',
    startDate: '2017-12',
    endDate: '2019-03',
    jobTitle: 'Web Creator',
    highlights: [
      'Built client websites with WordPress and PHP based on design mockups.',
      'Developed interactive web pages with jQuery and handled DNS migrations.',
    ],
  },
  {
    title: 'Maple Systems',
    startDate: '2019-04',
    endDate: '2019-12',
    jobTitle: 'System Engineer',
    highlights: [
      'Worked on enterprise systems integration using Laravel and Vue.js.',
      'Designed features, wrote test specifications, and ran scenario tests.',
    ],
  },
  {
    title: 'Asia Quest',
    startDate: '2020-01',
    endDate: '2021-10',
    jobTitle: 'Backend Developer',
    highlights: [
      'Built and maintained web applications and admin interfaces with Laravel and Vue.js.',
      'Developed APIs and batch jobs and supported database migrations.',
      'Mentored new developers on task planning and technical issues.',
    ],
  },
  {
    title: '3-shake',
    startDate: '2021-11',
    endDate: '2025-07',
    jobTitle: 'Product Developer (Frontend Developer / Backend Developer)',
    highlights: [
      'Developed frontend and backend features for a B2B SaaS product using TypeScript, Go, and GraphQL.',
      'Facilitated Scrum events.',
      'Improved deployment workflows, reviewed code, and wrote onboarding guides and product documentation.',
    ],
  },
  {
    title: '■ ■ ■ ■ ■ (New)',
    startDate: '2025-09',
    endDate: null,
    jobTitle: 'AI Application Engineer',
    summary:
      'Building and operating production AI/LLM features for a consumer digital content app across backend, admin console, mobile app, and cloud infrastructure.',
    highlights: [
      'Built and operated an in-app AI assistant with LLM-based input guardrails, automated evals, rate limiting, and a BigQuery analytics pipeline.',
      'Developed an MCP server and custom OAuth authorization server, hardened with RFC-compliant token handling and query allowlisting.',
      'Architected a provider-agnostic LLM client and scheduled batch pipelines for automated content analysis, multilingual QA, and admin workflows.',
      'Developed features across the app and admin console and managed Google Cloud infrastructure with Terraform.',
      'Drove engineering AI adoption via automated PR reviews in CI, shared agent tooling, and workflow documentation.',
    ],
  },
]
