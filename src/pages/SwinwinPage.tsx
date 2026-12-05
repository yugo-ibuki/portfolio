import { swinwinDetails } from '@/content/swinwin'
import { AppLink } from '@/components/AppLink'
import { MotionSection } from '@/components/MotionSection'
import { swinwin } from '@/content/works'

export default function SwinwinPage() {
  return (
    <div className="site-gutter space-y-12 pb-16 pt-10 sm:pt-12 md:pb-24 md:pt-16 lg:pt-20">
      <MotionSection className="space-y-6 border-b border-foreground/15 pb-10" delayIndex={0}>
        <AppLink href="/works" className="text-sm underline underline-offset-4">
          All projects
        </AppLink>
        <h1 className="display-heading text-5xl tracking-[-0.035em]">{swinwin.name}</h1>
        <p className="max-w-3xl text-xl leading-relaxed text-muted-foreground">
          {swinwin.description}
        </p>
      </MotionSection>
      <MotionSection delayIndex={1}>
        <img
          src={swinwin.photo}
          alt="swinwin window switcher showing window previews grouped by macOS desktop"
          width={1280}
          height={720}
          className="h-auto w-full border border-foreground/15"
        />
      </MotionSection>
      <MotionSection className="max-w-3xl space-y-10 leading-relaxed" delayIndex={2}>
        <section className="space-y-4">
          <h2 className="editorial-display text-3xl">Purpose</h2>
          <p>{swinwinDetails.purpose}</p>
        </section>
        <section className="space-y-4">
          <h2 className="editorial-display text-3xl">How to use it</h2>
          <ol className="list-decimal space-y-3 pl-6">
            <li>{swinwinDetails.step1}</li>
            <li>{swinwinDetails.step2}</li>
            <li>{swinwinDetails.step3}</li>
          </ol>
          <p>{swinwinDetails.settings}</p>
        </section>
        <section className="space-y-4">
          <h2 className="editorial-display text-3xl">Design and implementation</h2>
          <p>{swinwinDetails.design}</p>
          <p>{swinwinDetails.requirements}</p>
          <AppLink href={swinwin.url} className="inline-block underline underline-offset-4">
            Read the swinwin source and installation guide on GitHub
          </AppLink>
        </section>
      </MotionSection>
    </div>
  )
}
