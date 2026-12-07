import { AppLink } from '@/components/AppLink'
import { MotionSection } from '@/components/MotionSection'
import { trev } from '@/content/works'

export default function TrevPage() {
  return (
    <div className="site-gutter space-y-12 pb-16 pt-10 sm:pt-12 md:pb-24 md:pt-16 lg:pt-20">
      <MotionSection className="space-y-6 border-b border-foreground/15 pb-10" delayIndex={0}>
        <AppLink href="/works" className="text-sm underline underline-offset-4">
          All projects
        </AppLink>
        <h1 className="display-heading text-5xl tracking-[-0.035em]">{trev.name}</h1>
        <p className="max-w-3xl text-xl leading-relaxed text-muted-foreground">
          {trev.description}
        </p>
      </MotionSection>
      <MotionSection delayIndex={1}>
        <figure className="max-w-[800px] space-y-2">
          <img
            src={trev.photo}
            alt="A terminal with a file list on the left and a Git diff on the right"
            width={800}
            height={500}
            className="h-auto w-full border border-foreground/15"
          />
          <figcaption className="text-sm text-muted-foreground">
            Illustration of the trev review interface.
          </figcaption>
        </figure>
      </MotionSection>
      <MotionSection className="max-w-3xl space-y-10 leading-relaxed" delayIndex={2}>
        <section className="space-y-4">
          <h2 className="editorial-display text-3xl">Purpose</h2>
          <p>
            A diff shows what changed, but reviewing unfamiliar code often means reading the rest of
            a file or jumping to a definition. trev keeps those steps in the terminal, whether you
            are reviewing your own work or changes made by a coding agent.
          </p>
        </section>
        <section className="space-y-4">
          <h2 className="editorial-display text-3xl">How to use it</h2>
          <p>
            With Git and Rust 1.89 or later installed, run this from the cloned trev repository:
          </p>
          <pre className="overflow-x-auto border border-foreground/15 bg-muted p-4">
            <code>cargo install --path . --locked</code>
          </pre>
          <p>
            Then, from the Git repository you want to review, compare your branch with its base:
          </p>
          <pre className="overflow-x-auto border border-foreground/15 bg-muted p-4">
            <code>trev --base origin/main --head HEAD</code>
          </pre>
          <p>
            Use <kbd>j</kbd> and <kbd>k</kbd> to move through changed files and <kbd>Enter</kbd> to
            open one in a tab. Press <kbd>Ctrl+T</kbd>, then <kbd>j</kbd> or <kbd>k</kbd>, to select
            an open tab, and <kbd>Enter</kbd> to return to it. Press <kbd>?</kbd> to see all
            shortcuts.
          </p>
        </section>
        <section className="space-y-4">
          <h2 className="editorial-display text-3xl">Design and implementation</h2>
          <p>
            trev is written in Rust with Ratatui. The file tree and diff share one screen, so you
            can preview changes before opening a tab. Tabs remember where you left off, and the code
            pane lets you jump to definitions and usages without leaving the review.
          </p>
          <AppLink href={trev.url} className="inline-block underline underline-offset-4">
            Read the trev source and installation guide on GitHub
          </AppLink>
        </section>
      </MotionSection>
    </div>
  )
}
