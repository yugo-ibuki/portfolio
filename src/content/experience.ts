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
  },
  {
    title: 'ALIVE inc',
    startDate: '2017-12',
    endDate: '2019-03',
    jobTitle: 'Web Creator',
  },
  {
    title: 'Maple Systems',
    startDate: '2019-04',
    endDate: '2019-12',
    jobTitle: 'System Engineer',
  },
  {
    title: 'Asia Quest',
    startDate: '2020-01',
    endDate: '2021-10',
    jobTitle: 'Backend Developer',
  },
  {
    title: '3-shake',
    startDate: '2021-11',
    endDate: '2025-07',
    jobTitle: 'Product Developer (Frontend Developer / Backend Developer)',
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
      'Delivered end-to-end product and admin features (scheduled campaigns, automated status jobs) alongside Terraform infrastructure on Google Cloud.',
      'Drove engineering AI adoption via automated PR reviews in CI, shared agent tooling, and workflow documentation.',
    ],
  },
]
