import { z } from 'zod'
import { profile } from '../content/profile'
import { skills } from '../content/skills'
import { works } from '../content/works'
import { swinwinDetails } from '../content/swinwin'
import {
  sideWorks,
  getSideWorkHref,
  isInternalSideWork,
  sideWorkReferenceCategories,
} from '../content/background'
import { experiences } from '../content/experience'
import { educationHistory } from '../content/education'
import { certificates } from '../content/certificates'
import { publications } from '../content/publications'
import { presentations } from '../content/presentations'
import { volunteerActivities } from '../content/volunteer'
import { articles } from '../content/articles'
import { canonicalUrl, siteOrigin } from '../lib/siteSeo'

// Reuse the site's content; only the MCP representation needs absolute links and a schema.
export const portfolioSections = [
  'profile',
  'skills',
  'works',
  'background',
  'experience',
  'education',
  'certificates',
  'publications',
  'presentations',
  'volunteer',
  'articles',
] as const
export const sectionSchema = z.enum(portfolioSections)
const link = z.url()
const stringList = z.array(z.string())
const skill = z.object({
  name: z.string(),
  terms: z.number(),
  level: z.union([z.number(), z.string()]),
})
const publicationLink = z.object({ name: z.string(), link, description: z.string() })
const sideWorkBase = z.object({
  title: z.string(),
  summary: z.string().optional(),
  activities: stringList.optional(),
  startDate: z.string().optional(),
  endDate: z.string().nullable().optional(),
  href: link,
})
const schemas = {
  profile: z.object({
    firstName: z.string(),
    lastName: z.string(),
    name: z.string(),
    initials: z.string(),
    role: z.string(),
    location: z.string(),
    photo: link,
    github: link,
    siteUrl: link,
    introduction: z.string(),
    activities: z.object({
      description: z.string(),
      work: z.object({ href: link, label: z.string() }),
      mentoring: z.object({ href: link, label: z.string() }),
    }),
  }),
  skills: z.object({
    language: z.array(skill),
    framework: z.array(skill),
    ai: z.array(skill),
    cloud: z.array(skill),
    others: z.array(skill),
    ide: z.array(skill),
    team: z.array(skill),
  }),
  works: z.array(
    z.object({
      name: z.string(),
      description: z.string(),
      url: link,
      photo: link,
      github: link.optional(),
      pageUrl: link.optional(),
      details: z
        .object({
          purpose: z.string(),
          step1: z.string(),
          step2: z.string(),
          step3: z.string(),
          settings: z.string(),
          design: z.string(),
          requirements: z.string(),
        })
        .optional(),
    })
  ),
  background: z.array(
    z.union([
      sideWorkBase.extend({
        slug: z.string(),
        place: z.string(),
        officialSiteUrl: link.optional(),
        description: stringList,
        references: z
          .array(
            z.object({
              title: z.string(),
              japaneseTitle: z.string().optional(),
              contribution: z.object({ role: z.string(), description: z.string() }).optional(),
              url: link,
              thumbnail: link.optional(),
              category: z.enum(sideWorkReferenceCategories),
            })
          )
          .optional(),
      }),
      sideWorkBase.extend({ externalUrl: link }),
    ])
  ),
  experience: z.array(
    z.object({
      title: z.string(),
      startDate: z.string(),
      endDate: z.string().nullable(),
      jobTitle: z.string(),
      summary: z.string().optional(),
      highlights: stringList.optional(),
    })
  ),
  education: z.array(z.object({ name: z.string(), place: z.string(), major: z.string() })),
  certificates: z.array(
    z.object({
      name: z.string(),
      category: z.enum(['english', 'it', 'other']),
      value: z.union([z.string(), z.number()]),
    })
  ),
  publications: z.array(
    publicationLink.extend({ publishedAt: z.string(), contribution: z.string() })
  ),
  presentations: z.array(publicationLink),
  volunteer: z.array(
    z.object({
      title: z.string(),
      content: z.string(),
      link: z.object({ href: link, label: z.string(), subLabel: z.string().optional() }).optional(),
    })
  ),
  articles: z.array(publicationLink),
}
export const portfolioSchema = z.object(schemas)
export const portfolio = portfolioSchema.parse({
  profile: {
    ...profile,
    siteUrl: siteOrigin,
    photo: canonicalUrl(profile.photo),
    introduction:
      profile.introduction.before + profile.introduction.emphasis + profile.introduction.after,
    activities: {
      description:
        profile.activities.before +
        profile.activities.work.label +
        profile.activities.between +
        profile.activities.mentoring.label +
        profile.activities.after,
      work: { ...profile.activities.work, href: canonicalUrl(profile.activities.work.href) },
      mentoring: {
        ...profile.activities.mentoring,
        href: canonicalUrl(profile.activities.mentoring.href),
      },
    },
  },
  skills,
  works: works.map(({ aboutHref, ...work }) => ({
    ...work,
    url: canonicalUrl(work.url),
    photo: canonicalUrl(work.photo),
    ...(aboutHref ? { pageUrl: canonicalUrl(aboutHref) } : {}),
    ...(work.name === 'swinwin' ? { details: swinwinDetails } : {}),
  })),
  background: sideWorks.map((work) => ({
    ...work,
    href: canonicalUrl(getSideWorkHref(work)),
    ...(isInternalSideWork(work) && work.references
      ? {
          references: work.references.map((reference) => ({
            ...reference,
            url: canonicalUrl(reference.url),
            ...(reference.thumbnail ? { thumbnail: canonicalUrl(reference.thumbnail) } : {}),
          })),
        }
      : {}),
  })),
  experience: experiences,
  education: educationHistory,
  certificates,
  publications,
  presentations,
  volunteer: volunteerActivities,
  articles,
})
export const portfolioResultSchema = z.object({
  section: z.enum(['all', ...portfolioSections]),
  data: z.union([portfolioSchema, ...Object.values(schemas)]),
})
export function getPortfolio(section?: z.infer<typeof sectionSchema>) {
  return section ? { section, data: portfolio[section] } : { section: 'all', data: portfolio }
}
