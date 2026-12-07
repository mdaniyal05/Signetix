import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Captions,
  Clock,
  Globe,
  Hand,
  MessageSquare,
  Play,
  ShieldCheck,
  Users,
  Video,
  Volume2,
} from "lucide-react";

const MARQUEE_PHRASES = [
  "Hello",
  "How are you",
  "Thank you",
  "Good morning",
  "Welcome",
  "See you later",
  "How can I help you",
  "Have a nice day",
  "How do you feel",
  "Congratulations",
  "Excuse me",
  "Good bye",
  "How long",
  "I am learning sign language",
];

const STEPS = [
  {
    numeral: "01",
    icon: Video,
    title: "Sign to your camera",
    text: "Join a call and sign naturally, with no gloves or sensors, just the webcam you already have.",
  },
  {
    numeral: "02",
    icon: Hand,
    title: "We read it in real time",
    text: "Signetix follows your hands and matches the movement to Pakistan Sign Language as you go.",
  },
  {
    numeral: "03",
    icon: Captions,
    title: "Everyone follows along",
    text: "Your words appear as captions and are spoken aloud, so the whole room stays in the conversation.",
  },
];

const FEATURES = [
  {
    icon: Captions,
    title: "Live captions",
    text: "Every recognized sign appears as on-screen text the moment you make it.",
  },
  {
    icon: Volume2,
    title: "Spoken aloud",
    text: "Each sign is read out with natural text-to-speech for hearing participants.",
  },
  {
    icon: Users,
    title: "Group video calls",
    text: "Clear one-to-one and group calling with a layout that adapts to the room.",
  },
  {
    icon: Hand,
    title: "Twenty phrases, growing",
    text: "Everyday greetings and questions today, with more added as we train.",
  },
  {
    icon: Globe,
    title: "Runs in your browser",
    text: "Nothing to install. Open a link, allow the camera, and start signing.",
  },
  {
    icon: ShieldCheck,
    title: "Private by design",
    text: "Signs are read in your browser. Only hand movements, not your video, are sent for recognition.",
  },
  {
    icon: MessageSquare,
    title: "Chat and contacts",
    text: "Message the people you talk to, and start a call with a single tap.",
  },
  {
    icon: Clock,
    title: "Call history",
    text: "Look back on who you spoke with and when, all in one place.",
  },
];

const SIGN_GROUPS = [
  {
    label: "Greetings",
    items: ["Hello", "Good morning", "Good bye", "Welcome", "See you later", "Have a nice day"],
  },
  {
    label: "Courtesy",
    items: ["Thank you", "Excuse me", "Congratulations", "Yes", "What", "Doesn't matter"],
  },
  {
    label: "Questions",
    items: ["How are you", "How do you feel", "How can I help you", "How long", "Have you eaten"],
  },
  {
    label: "Everyday",
    items: ["Let's go to a restaurant", "Don't touch", "I am learning sign language"],
  },
];

const FAQS = [
  {
    q: "Do I need any special hardware?",
    a: "No. It works with the webcam you already have, with no gloves, sensors, or extra devices.",
  },
  {
    q: "Which sign language does it support?",
    a: "Pakistan Sign Language. It currently recognizes twenty everyday words and phrases, with more on the way.",
  },
  {
    q: "Does it work in group calls?",
    a: "Yes. Captions appear for everyone in the room, and each sign is spoken aloud so hearing participants can follow.",
  },
  {
    q: "Is my conversation private?",
    a: "Recognition reads your hand movements in the browser, so your camera feed is never sent to the recognition server, and calls take place in private rooms that need a secure sign-in to join.",
  },
  {
    q: "Is it finished?",
    a: "It is an active project. Recognition keeps improving as we train with more signers.",
  },
];

const FOOTER_COLUMNS = [
  {
    heading: "Product",
    links: [
      { label: "How it works", href: "#how" },
      { label: "Features", href: "#features" },
      { label: "The signs", href: "#signs" },
      { label: "Try a test call", href: "/recognition-test" },
    ],
  },
  {
    heading: "Account",
    links: [
      { label: "Sign in", href: "/login" },
      { label: "Create account", href: "/signup" },
    ],
  },
  {
    heading: "About",
    links: [
      { label: "Our mission", href: "#about" },
      { label: "Questions", href: "#faq" },
    ],
  },
];

const PRIMARY_BUTTON =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#5fa8d3] px-7 text-xs font-semibold uppercase tracking-[0.14em] text-[#05131b] transition hover:bg-[#7cc0dd] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#cae9ff]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a1f2b]";

const GHOST_BUTTON =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-white/15 px-7 text-xs font-semibold uppercase tracking-[0.14em] text-[#dceaf1] transition hover:border-[#5fa8d3]/70 hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#cae9ff]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a1f2b]";

const CURRENT_YEAR = new Date().getFullYear();

function useScrollReveal(rootRef: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    root.classList.add("ls-reveal-ready");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
    );
    root.querySelectorAll("[data-reveal]").forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [rootRef]);
}

function revealDelay(index: number, step = 70, cap = 6) {
  return { transitionDelay: `${Math.min(index, cap) * step}ms` };
}

function FooterLink({ label, href }: { label: string; href: string }) {
  const className = "text-sm text-[#8fb4c6] transition-colors hover:text-[#eaf4f9]";
  if (href.startsWith("/")) {
    return (
      <Link to={href} className={className}>
        {label}
      </Link>
    );
  }
  return (
    <a href={href} className={className}>
      {label}
    </a>
  );
}

function MarqueeRow({ ariaHidden }: { ariaHidden?: boolean }) {
  return (
    <div className="flex shrink-0 items-center" aria-hidden={ariaHidden}>
      {MARQUEE_PHRASES.map((phrase) => (
        <span key={phrase} className="flex items-center">
          <span className="whitespace-nowrap px-7 text-xs uppercase tracking-[0.22em] text-[#6f98ab]">
            {phrase}
          </span>
          <span className="size-1 rounded-full bg-[#2d7587]" />
        </span>
      ))}
    </div>
  );
}

export function LandingPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  useScrollReveal(rootRef);

  return (
    <div ref={rootRef} className="ls min-h-screen bg-[#0a1f2b] text-[#a9cdde] antialiased">
      <LandingStyles />

      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[60vh] bg-[radial-gradient(60%_60%_at_50%_0%,rgba(95,168,211,0.10),transparent_70%)]"
      />

      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#0a1f2b]/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link to="/" className="ls-serif text-2xl tracking-tight text-[#eef7fb]">
            Signetix
          </Link>
          <nav className="hidden items-center gap-9 md:flex">
            <a href="#how" className="text-sm text-[#a9cdde] transition-colors hover:text-[#eef7fb]">
              How it works
            </a>
            <a href="#features" className="text-sm text-[#a9cdde] transition-colors hover:text-[#eef7fb]">
              Features
            </a>
            <a href="#signs" className="text-sm text-[#a9cdde] transition-colors hover:text-[#eef7fb]">
              The signs
            </a>
            <a href="#about" className="text-sm text-[#a9cdde] transition-colors hover:text-[#eef7fb]">
              About
            </a>
          </nav>
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="hidden text-sm text-[#cfe3ee] transition-colors hover:text-[#eef7fb] sm:inline"
            >
              Sign in
            </Link>
            <Link
              to="/signup"
              className="inline-flex h-9 items-center rounded-lg bg-[#5fa8d3] px-4 text-xs font-semibold uppercase tracking-[0.12em] text-[#05131b] transition hover:bg-[#7cc0dd]"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-5 pb-16 pt-14 sm:px-8 sm:pt-20">
        <div className="grid items-center gap-14 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <p className="ls-rise text-[11px] uppercase tracking-[0.28em] text-[#5fa8d3]">
              Pakistan Sign Language · live in every call
            </p>
            <h1
              className="ls-serif ls-rise mt-6 text-5xl font-light leading-[1.04] tracking-tight text-[#eef7fb] sm:text-6xl lg:text-7xl"
              style={{ animationDelay: "0.07s" }}
            >
              Where hands find
              <br />
              their <em className="italic text-[#8fd0e0]">voice</em>.
            </h1>
            <p
              className="ls-rise mt-7 max-w-xl text-lg leading-relaxed text-[#a9cdde]"
              style={{ animationDelay: "0.14s" }}
            >
              Signetix recognizes Pakistan Sign Language during a video call and speaks it
              aloud, so a Deaf friend and a hearing friend can simply talk, in one shared
              conversation.
            </p>
            <div
              className="ls-rise mt-9 flex flex-col gap-3 sm:flex-row sm:items-center"
              style={{ animationDelay: "0.21s" }}
            >
              <Link to="/signup" className={PRIMARY_BUTTON}>
                Get started
                <ArrowRight className="size-4" strokeWidth={1.75} />
              </Link>
              <Link to="/recognition-test" className={GHOST_BUTTON}>
                Try a quick test
              </Link>
            </div>
            <div
              className="ls-rise mt-10 flex flex-wrap items-center gap-x-7 gap-y-3 text-sm text-[#7ea7bb]"
              style={{ animationDelay: "0.28s" }}
            >
              <span className="flex items-center gap-2">
                <Hand className="size-4 text-[#5fa8d3]" strokeWidth={1.5} />
                Twenty phrases
              </span>
              <span className="flex items-center gap-2">
                <Globe className="size-4 text-[#5fa8d3]" strokeWidth={1.5} />
                In your browser
              </span>
              <span className="flex items-center gap-2">
                <Volume2 className="size-4 text-[#5fa8d3]" strokeWidth={1.5} />
                Spoken aloud
              </span>
            </div>
          </div>

          <div className="ls-rise" style={{ animationDelay: "0.18s" }}>
            <DemoFrame />
          </div>
        </div>
      </section>

      <section className="border-y border-white/[0.06] bg-[#0b2430]">
        <div className="ls-marquee relative overflow-hidden py-6">
          <div className="ls-marquee-track">
            <MarqueeRow />
            <MarqueeRow ariaHidden />
          </div>
        </div>
      </section>

      <section id="about" className="scroll-mt-24 border-b border-white/[0.06]">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-24 sm:px-8 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
          <div>
            <p data-reveal className="text-[11px] uppercase tracking-[0.28em] text-[#5fa8d3]">
              Why Signetix
            </p>
            <h2
              data-reveal
              style={revealDelay(1)}
              className="ls-serif mt-5 text-4xl font-light leading-[1.1] tracking-tight text-[#eef7fb] sm:text-5xl"
            >
              Built for the conversations
              <br />
              that get <em className="italic text-[#8fd0e0]">left out</em>.
            </h2>
          </div>
          <div className="space-y-6 text-lg leading-relaxed text-[#a9cdde]">
            <p data-reveal>
              Across Pakistan, hundreds of thousands of people speak with their hands. Most video
              calls cannot hear them. A sign goes unseen, a question goes unanswered, and someone is
              quietly left out of their own conversation.
            </p>
            <p data-reveal style={revealDelay(1)}>
              Signetix was built to close that gap. It watches for Pakistan Sign Language in an
              ordinary video call, turns it into words on screen, and speaks those words aloud, so
              people who sign and people who speak can meet in the middle.
            </p>
            <p data-reveal style={revealDelay(2)} className="text-[#7ea7bb]">
              At its heart, it is about making sure no one has to sit out the conversation.
            </p>
          </div>
        </div>
      </section>

      <section id="how" className="scroll-mt-24 border-b border-white/[0.06] bg-[#0b2430]">
        <div className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
          <div className="max-w-2xl">
            <p data-reveal className="text-[11px] uppercase tracking-[0.28em] text-[#5fa8d3]">
              How it works
            </p>
            <h2
              data-reveal
              style={revealDelay(1)}
              className="ls-serif mt-5 text-4xl font-light tracking-tight text-[#eef7fb] sm:text-5xl"
            >
              Three steps to being <em className="italic text-[#8fd0e0]">understood</em>.
            </h2>
          </div>
          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {STEPS.map(({ numeral, icon: Icon, title, text }, index) => (
              <div
                key={numeral}
                data-reveal
                style={revealDelay(index, 110)}
                className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-7"
              >
                <div className="flex items-center justify-between">
                  <span className="ls-serif text-3xl font-light text-[#2d7587]">{numeral}</span>
                  <Icon className="size-5 text-[#5fa8d3]" strokeWidth={1.5} />
                </div>
                <h3 className="ls-serif mt-6 text-xl text-[#eef7fb]">{title}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-[#9ec0d2]">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="features" className="scroll-mt-24 border-b border-white/[0.06]">
        <div className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
          <div className="max-w-2xl">
            <p data-reveal className="text-[11px] uppercase tracking-[0.28em] text-[#5fa8d3]">
              What is inside
            </p>
            <h2
              data-reveal
              style={revealDelay(1)}
              className="ls-serif mt-5 text-4xl font-light tracking-tight text-[#eef7fb] sm:text-5xl"
            >
              Everything you need to <em className="italic text-[#8fd0e0]">connect</em>.
            </h2>
          </div>
          <div className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.06] sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(({ icon: Icon, title, text }, index) => (
              <div
                key={title}
                data-reveal
                style={revealDelay(index, 55)}
                className="bg-[#0a1f2b] p-7 transition-colors hover:bg-[#0d2835]"
              >
                <Icon className="size-6 text-[#5fa8d3]" strokeWidth={1.4} />
                <h3 className="ls-serif mt-5 text-lg text-[#eef7fb]">{title}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#9ec0d2]">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="signs" className="scroll-mt-24 border-b border-white/[0.06] bg-[#0b2430]">
        <div className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p data-reveal className="text-[11px] uppercase tracking-[0.28em] text-[#5fa8d3]">
                The vocabulary
              </p>
              <h2
                data-reveal
                style={revealDelay(1)}
                className="ls-serif mt-5 text-4xl font-light tracking-tight text-[#eef7fb] sm:text-5xl"
              >
                The phrases we <em className="italic text-[#8fd0e0]">recognize</em> today.
              </h2>
              <p data-reveal style={revealDelay(2)} className="mt-5 max-w-xl text-lg leading-relaxed text-[#a9cdde]">
                Twenty everyday signs, the words real conversations are made of. More are added each
                time we train with new signers.
              </p>
            </div>
            <span
              data-reveal
              style={revealDelay(2)}
              className="rounded-full border border-[#5fa8d3]/30 px-4 py-1.5 text-xs uppercase tracking-[0.18em] text-[#8fd0e0]"
            >
              20 phrases
            </span>
          </div>
          <div className="mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {SIGN_GROUPS.map(({ label, items }, index) => (
              <div key={label} data-reveal style={revealDelay(index, 90)}>
                <h3 className="text-[11px] uppercase tracking-[0.24em] text-[#6f98ab]">{label}</h3>
                <div className="mt-4 flex flex-wrap gap-2">
                  {items.map((item) => (
                    <span
                      key={item}
                      className="rounded-full border border-white/[0.09] bg-white/[0.03] px-3.5 py-1.5 text-sm text-[#cfe3ee]"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-white/[0.06]">
        <div className="mx-auto max-w-4xl px-5 py-24 text-center sm:px-8">
          <p
            data-reveal
            className="ls-serif text-3xl font-light leading-[1.3] text-[#dceaf1] sm:text-4xl sm:leading-[1.3]"
          >
            “Everyone deserves to be understood in the language that comes naturally to them,
            including the ones spoken with <em className="italic text-[#8fd0e0]">hands</em>.”
          </p>
          <p data-reveal style={revealDelay(1)} className="mt-8 text-xs uppercase tracking-[0.24em] text-[#6f98ab]">
            Signetix
          </p>
        </div>
      </section>

      <section id="faq" className="scroll-mt-24 border-b border-white/[0.06] bg-[#0b2430]">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-24 sm:px-8 lg:grid-cols-[1fr_1.4fr] lg:gap-20">
          <div>
            <p data-reveal className="text-[11px] uppercase tracking-[0.28em] text-[#5fa8d3]">
              Good to know
            </p>
            <h2
              data-reveal
              style={revealDelay(1)}
              className="ls-serif mt-5 text-4xl font-light tracking-tight text-[#eef7fb] sm:text-5xl"
            >
              Questions,
              <br />
              <em className="italic text-[#8fd0e0]">answered</em>.
            </h2>
          </div>
          <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
            {FAQS.map(({ q, a }, index) => (
              <details key={q} data-reveal style={revealDelay(index, 60)} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[#eef7fb]">
                  <span className="ls-serif text-lg">{q}</span>
                  <span className="text-[#5fa8d3] transition-transform duration-300 group-open:rotate-45">
                    <Plus />
                  </span>
                </summary>
                <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-[#9ec0d2]">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-white/[0.06]">
        <div className="mx-auto max-w-4xl px-5 py-28 text-center sm:px-8">
          <h2
            data-reveal
            className="ls-serif text-4xl font-light tracking-tight text-[#eef7fb] sm:text-6xl"
          >
            Start the <em className="italic text-[#8fd0e0]">conversation</em>.
          </h2>
          <p data-reveal style={revealDelay(1)} className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-[#a9cdde]">
            Create a free account and make your first call where every sign is seen, read, and heard.
          </p>
          <div
            data-reveal
            style={revealDelay(2)}
            className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row"
          >
            <Link to="/signup" className={PRIMARY_BUTTON}>
              Create your account
              <ArrowRight className="size-4" strokeWidth={1.75} />
            </Link>
            <Link to="/recognition-test" className={GHOST_BUTTON}>
              See it recognize a sign
            </Link>
          </div>
        </div>
      </section>

      <footer className="bg-[#081821]">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
          <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div data-reveal>
              <img
                src="/logo-full.png"
                alt="Signetix"
                className="h-24 w-auto brightness-0 invert"
                style={{ opacity: 0.85 }}
              />
              <p className="mt-5 max-w-xs text-sm leading-relaxed text-[#8fb4c6]">
                Pakistan Sign Language, live in every call. Built with care so no one is left out.
              </p>
            </div>
            {FOOTER_COLUMNS.map(({ heading, links }, index) => (
              <div key={heading} data-reveal style={revealDelay(index + 1, 80)}>
                <h3 className="text-[11px] uppercase tracking-[0.24em] text-[#6f98ab]">{heading}</h3>
                <ul className="mt-5 space-y-3">
                  {links.map((link) => (
                    <li key={link.label}>
                      <FooterLink label={link.label} href={link.href} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-14 flex flex-col items-center justify-between gap-3 border-t border-white/[0.06] pt-8 text-xs text-[#6f98ab] sm:flex-row">
            <span>© {CURRENT_YEAR} Signetix. All rights reserved.</span>
            <span>Made for accessible conversations.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

function DemoFrame() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);

  function play() {
    const video = videoRef.current;
    if (video) {
      void video.play().catch(() => undefined);
    }
    setStarted(true);
  }

  return (
    <figure className="relative mx-auto w-full max-w-lg">
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-2.5 shadow-[0_30px_80px_-40px_rgba(3,15,22,0.9)]">
        <div className="flex items-center gap-2 px-2 pb-2.5 pt-1">
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="ml-auto flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-[#8fb4c6]">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#62b6cb] opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-[#62b6cb]" />
            </span>
            Live
          </span>
        </div>

        <div className="relative aspect-video overflow-hidden rounded-xl bg-[#07161e]">
          <video
            ref={videoRef}
            src="/demo.mp4"
            poster="/demo-poster.jpg"
            controls={started}
            playsInline
            preload="metadata"
            className="h-full w-full object-cover"
          />

          {started ? null : (
            <>
              <button
                type="button"
                onClick={play}
                aria-label="Play the demo"
                className="group absolute inset-0 flex flex-col items-center justify-center gap-4"
              >
                <span className="flex size-16 items-center justify-center rounded-full border border-white/25 bg-white/10 backdrop-blur transition group-hover:scale-105 group-hover:border-[#8fd0e0]/60">
                  <Play className="ml-0.5 size-6 fill-[#eef7fb] text-[#eef7fb]" strokeWidth={0} />
                </span>
                <span className="text-xs uppercase tracking-[0.2em] text-[#cfe3ee]">
                  Watch the demo
                </span>
              </button>

              <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center p-4">
                <span className="flex items-center gap-2.5 rounded-full bg-[#07161e]/85 px-4 py-2 ring-1 ring-white/10 backdrop-blur">
                  <span className="size-1.5 rounded-full bg-[#62b6cb]" />
                  <span className="text-sm text-[#eef7fb]">Thank you</span>
                  <span className="text-xs text-[#7ea7bb]">live caption</span>
                </span>
              </div>
            </>
          )}
        </div>
      </div>
      <figcaption className="mt-4 text-center text-sm text-[#7ea7bb]">
        A live call, captioned and spoken in real time.
      </figcaption>
    </figure>
  );
}

function Plus() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
      <path d="M9 3v12M3 9h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function LandingStyles() {
  return (
    <style>{`
      .ls-serif { font-family: 'Fraunces', Georgia, 'Times New Roman', serif; font-optical-sizing: auto; }
      html { scroll-behavior: smooth; }

      .ls-rise { opacity: 0; transform: translateY(14px); animation: lsRise .7s cubic-bezier(.22,.61,.36,1) forwards; }
      @keyframes lsRise { to { opacity: 1; transform: none; } }

      [data-reveal] { transition: opacity .8s cubic-bezier(.22,.61,.36,1), transform .8s cubic-bezier(.22,.61,.36,1); }
      .ls-reveal-ready [data-reveal] { opacity: 0; transform: translateY(24px); }
      .ls-reveal-ready [data-reveal].is-visible { opacity: 1; transform: none; }

      .ls-marquee {
        -webkit-mask-image: linear-gradient(to right, transparent, #000 8%, #000 92%, transparent);
        mask-image: linear-gradient(to right, transparent, #000 8%, #000 92%, transparent);
      }
      .ls-marquee-track { display: flex; width: max-content; animation: lsMarquee 45s linear infinite; }
      .ls-marquee:hover .ls-marquee-track { animation-play-state: paused; }
      @keyframes lsMarquee { from { transform: translateX(0); } to { transform: translateX(-50%); } }
    `}</style>
  );
}
