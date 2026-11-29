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
          <p>
            swinwin lets you choose a specific window with the keyboard. You can switch between
            windows across macOS desktops and displays, or limit the list to the current app.
          </p>
        </section>
        <section className="space-y-4">
          <h2 className="editorial-display text-3xl">How to use it</h2>
          <ol className="list-decimal space-y-3 pl-6">
            <li>
              Install swinwin from its GitHub releases and allow Accessibility access. Allow Screen
              Recording access if you want window thumbnails.
            </li>
            <li>
              Press Command + Tab to open the window list, or Option + Tab for the current app. Hold
              the modifier and choose with Tab or the left and right arrow keys.
            </li>
            <li>
              Release the modifier to switch to the selected window, or press Escape to cancel.
            </li>
          </ol>
          <p>
            In settings, you can include windows from other Spaces and displays. Hold the modifier
            and press A or D to change pages. Press W to see all candidates together.
          </p>
        </section>
        <section className="space-y-4">
          <h2 className="editorial-display text-3xl">Design and implementation</h2>
          <p>
            The window list groups candidates by desktop and display. Keyboard navigation lets you
            move between pages and return from the overview to the selected window’s page.
          </p>
          <p>
            swinwin is a native macOS application written in Swift with AppKit. Its source build
            requires macOS 14 or later and Xcode or the Command Line Tools.
          </p>
          <AppLink href={swinwin.url} className="inline-block underline underline-offset-4">
            Read the swinwin source and installation guide on GitHub
          </AppLink>
        </section>
      </MotionSection>
    </div>
  )
}
