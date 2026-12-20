"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { LogoMark } from "@/components/layout/Logo";

type Slide = {
  id: string;
  kicker: string;
  title: ReactNode;
  hero?: boolean;
  body: ReactNode;
};

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`card p-5 sm:p-6 ${className}`}>{children}</div>;
}

function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-deep">
      {children}
    </span>
  );
}

const SLIDES: Slide[] = [
  {
    id: "title",
    kicker: "Pre-seed briefing",
    hero: true,
    title: (
      <>
        Prove what matters.
        <span className="mt-1 block text-mint">Share only what&apos;s necessary.</span>
      </>
    ),
    body: (
      <div className="max-w-2xl space-y-5 text-base leading-relaxed text-white/80 sm:text-lg">
        <p>
          Vital ID helps verify the identity of healthcare professionals and share only the data that is
          necessary.
        </p>
        <p className="text-sm text-white/65">
          Live prototype at vitalid.site · Synthetic data only · Clinician onboarding is the first commercial
          workflow being built on that foundation.
        </p>
      </div>
    ),
  },
  {
    id: "problem",
    kicker: "The problem",
    title: "Clinic onboarding still asks for more than each check needs.",
    body: (
      <div className="deck-print-grid-2 grid gap-4 md:grid-cols-2">
        <Card>
          <p className="eyebrow">Who has the problem</p>
          <h2 className="mt-2 text-xl font-semibold tracking-tight">Operations and credentialing teams</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
            Manual checks are spread across fragmented documents and sources. Each new clinician restarts the
            same collection exercise.
          </p>
        </Card>
        <Card>
          <p className="eyebrow">What clinicians are asked for</p>
          <h2 className="mt-2 text-xl font-semibold tracking-tight">Full identity and credential bundles</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
            Clinicians repeatedly hand over complete files, including fields that a given check does not
            require.
          </p>
        </Card>
      </div>
    ),
  },
  {
    id: "buyer",
    kicker: "Who carries the cost",
    title: "The delay and the compliance risk sit with clinic leadership.",
    body: (
      <div className="deck-print-grid-2 grid gap-4 md:grid-cols-2">
        <Card>
          <Chip>Day-to-day user</Chip>
          <h2 className="mt-4 text-xl font-semibold tracking-tight">Operations or credentialing</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
            They chase documents, compare sources by hand, and repeat requests when a file is incomplete or
            inconsistent.
          </p>
        </Card>
        <Card>
          <Chip>Economic buyer</Chip>
          <h2 className="mt-4 text-xl font-semibold tracking-tight">Clinic manager, or head of operations and compliance</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
            They carry the onboarding delay and the compliance risk when a professional starts later than
            planned, or when more personal data is exposed than the check required.
          </p>
        </Card>
      </div>
    ),
  },
  {
    id: "today",
    kicker: "How it is done today",
    title: "A manual relay of documents, registries and repeat requests.",
    body: (
      <ol className="deck-print-grid-2 grid gap-3 sm:grid-cols-2">
        {[
          ["01", "Manual document collection", "Identity and credential files arrive as PDFs, scans and email attachments."],
          ["02", "Ad-hoc verification", "Staff check separate registries and sources, one clinician at a time."],
          ["03", "Repeated requests", "The same person is asked again when a document is missing, stale or hard to read."],
          ["04", "Unnecessary exposure", "Full personal and credential files are copied even when a narrower check would suffice."],
        ].map(([n, title, copy]) => (
          <li key={n} className="card flex gap-4 p-5">
            <span className="tabular text-sm font-semibold text-brand">{n}</span>
            <div>
              <h2 className="font-semibold tracking-tight">{title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-ink-2">{copy}</p>
            </div>
          </li>
        ))}
      </ol>
    ),
  },
  {
    id: "approach",
    kicker: "Product and approach",
    title: "Share the fields a stated purpose requires. Nothing more.",
    body: (
      <div className="deck-print-grid-approach grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-4">
          <p className="text-[15px] leading-relaxed text-ink-2 sm:text-base">
            Vital ID is building on its selective-sharing foundation. The holder shares only the specific
            fields required for a stated purpose, through temporary, revocable access. Any discrepancy is
            reviewed by a person.
          </p>
          <ul className="space-y-2 text-[15px] text-ink-2">
            <li className="card px-4 py-3">Purpose first: the clinic states what the check is for.</li>
            <li className="card px-4 py-3">Field-level disclosure: only the required attributes are released.</li>
            <li className="card px-4 py-3">Time-bound access: the share expires, and the holder can revoke it.</li>
            <li className="card px-4 py-3">Human review: a discrepancy is not auto-cleared.</li>
          </ul>
        </div>
        <div className="hero-green relative overflow-hidden rounded-[1.75rem] p-6 text-white">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-white/55">Illustrative · synthetic</p>
          <p className="mt-3 text-lg font-semibold tracking-tight">Clinic onboarding check</p>
          <dl className="mt-5 space-y-3 text-sm">
            <div>
              <dt className="text-white/55">Shared for this purpose</dt>
              <dd className="mt-1 font-medium">Professional registration status · issuing body</dd>
            </div>
            <div>
              <dt className="text-white/55">Withheld</dt>
              <dd className="mt-1 font-medium">Full identity file · unrelated credentials</dd>
            </div>
            <div>
              <dt className="text-white/55">Access</dt>
              <dd className="mt-1 font-medium">Temporary · revocable</dd>
            </div>
          </dl>
        </div>
      </div>
    ),
  },
  {
    id: "prototype",
    kicker: "What exists today",
    title: "A live prototype, and a first commercial workflow still being built.",
    body: (
      <div className="deck-print-grid-2 grid gap-4 md:grid-cols-2">
        <Card>
          <Chip>Live now</Chip>
          <h2 className="mt-4 text-xl font-semibold tracking-tight">Selective health-identity sharing</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
            The public prototype at{" "}
            <a className="font-semibold text-brand underline-offset-2 hover:underline" href="https://www.vitalid.site/">
              vitalid.site
            </a>{" "}
            demonstrates selective, temporary, revocable sharing with synthetic data only. It is not a live
            clinician-credentialing service.
          </p>
        </Card>
        <Card>
          <Chip>Being built</Chip>
          <h2 className="mt-4 text-xl font-semibold tracking-tight">Clinician onboarding verification</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
            The first commercial workflow is clinic onboarding: prove the professional attributes a clinic
            needs, without collecting the rest of the file. That workflow sits on top of the sharing
            foundation; it is not claimed as already in production.
          </p>
        </Card>
      </div>
    ),
  },
  {
    id: "workflow",
    kicker: "First use case",
    title: "Clinician onboarding at a clinic.",
    body: (
      <div className="deck-print-grid-4 grid gap-3 md:grid-cols-4">
        {[
          ["1", "State the purpose", "The clinic names the onboarding check and the fields it actually needs."],
          ["2", "Share the minimum", "The clinician releases only those fields, for a limited time."],
          ["3", "Review exceptions", "If a field is missing or inconsistent, a person reviews the discrepancy."],
          ["4", "Close access", "The share expires, or the holder revokes it. New reads stop."],
        ].map(([n, title, copy]) => (
          <Card key={n}>
            <p className="tabular text-sm font-semibold text-brand">{n}</p>
            <h2 className="mt-3 font-semibold tracking-tight">{title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-2">{copy}</p>
          </Card>
        ))}
      </div>
    ),
  },
  {
    id: "pilot",
    kicker: "Proposed pilot · hypothesis",
    title: "Measure the clinic’s current baseline. Do not treat this as a signed agreement.",
    body: (
      <div className="space-y-4">
        <p className="max-w-3xl text-[15px] leading-relaxed text-ink-2">
          Using synthetic professional profiles only, a pilot would compare four measures with the
          clinic&apos;s current onboarding baseline. This is a proposed test, not a contracted study and not a
          reported result.
        </p>
        <div className="deck-print-grid-2 grid gap-3 sm:grid-cols-2">
          {[
            ["01", "Onboarding turnaround time"],
            ["02", "Hours of manual verification"],
            ["03", "Duplicate document requests"],
            ["04", "Error or re-check rate"],
          ].map(([n, label]) => (
            <div key={n} className="card flex items-center gap-4 px-5 py-4">
              <span className="tabular text-sm font-semibold text-brand">{n}</span>
              <p className="font-semibold tracking-tight">{label}</p>
            </div>
          ))}
        </div>
      </div>
    ),
  },
  {
    id: "team",
    kicker: "Team",
    title: "Founder-led, with a dedicated team building the technology.",
    body: (
      <div className="deck-print-grid-2 grid gap-4 md:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <p className="eyebrow">Founder</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight">Silvia Mogas</h2>
          <p className="mt-2 text-[15px] text-ink-2">Based in Dubai, UAE.</p>
          <p className="mt-4 text-[15px] leading-relaxed text-ink-2">
            Silvia founded Vital ID and is leading the first commercial workflow: clinician onboarding at a
            clinic, built on selective, temporary and revocable sharing.
          </p>
        </Card>
        <Card>
          <p className="eyebrow">Build team</p>
          <h2 className="mt-2 text-xl font-semibold tracking-tight">Engineering, technology and machine learning</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
            A dedicated engineering and technology team is building the product, working with a machine
            learning engineer.
          </p>
        </Card>
      </div>
    ),
  },
  {
    id: "contact",
    kicker: "Next conversation",
    title: "See the prototype. Then discuss a synthetic-data pilot.",
    body: (
      <div className="deck-print-grid-3 grid gap-4 md:grid-cols-3">
        <Card>
          <p className="eyebrow">Email</p>
          <a className="mt-3 block text-lg font-semibold text-brand hover:underline" href="mailto:hello@silviamogas.com">
            hello@silviamogas.com
          </a>
        </Card>
        <Card>
          <p className="eyebrow">LinkedIn</p>
          <a
            className="mt-3 block text-lg font-semibold text-brand hover:underline"
            href="https://www.linkedin.com/in/silviamogas"
          >
            linkedin.com/in/silviamogas
          </a>
        </Card>
        <Card>
          <p className="eyebrow">Live prototype</p>
          <a className="mt-3 block text-lg font-semibold text-brand hover:underline" href="https://www.vitalid.site/">
            vitalid.site
          </a>
          <p className="mt-2 text-sm text-muted">Synthetic data only.</p>
        </Card>
      </div>
    ),
  },
];

export function PitchDeck() {
  const [index, setIndex] = useState(0);
  const [overview, setOverview] = useState(false);
  const last = SLIDES.length - 1;

  const go = useCallback(
    (next: number) => {
      setIndex(Math.max(0, Math.min(last, next)));
      setOverview(false);
      window.scrollTo(0, 0);
    },
    [last],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "BUTTON" || target.tagName === "A" || target.isContentEditable)) {
        if (event.key === " " || event.key === "Enter") return;
      }
      if (overview) {
        if (event.key === "Escape") {
          setOverview(false);
        } else if (event.key === "o" || event.key === "O") {
          setOverview(false);
        }
        return;
      }
      if (event.key === "ArrowRight" || event.key === "PageDown" || event.key === " ") {
        event.preventDefault();
        go(index + 1);
      } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
        event.preventDefault();
        go(index - 1);
      } else if (event.key === "Home") {
        event.preventDefault();
        go(0);
      } else if (event.key === "End") {
        event.preventDefault();
        go(last);
      } else if (event.key === "o" || event.key === "O") {
        setOverview(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index, last, overview]);

  return (
    <div lang="en-GB" dir="ltr" className={`deck-root ${overview ? "deck-overview" : "deck-present"}`}>
      <div className="deck-stage">
        {SLIDES.map((slide, n) => {
          const active = overview || n === index;
          return (
            <article
              key={slide.id}
              className={`deck-slide ${slide.hero ? "deck-slide-hero" : ""} ${active ? "is-active" : ""} ${
                n === SLIDES.length - 1 ? "deck-slide-last" : ""
              }`}
              aria-labelledby={`slide-${slide.id}`}
              aria-hidden={!active}
            >
              <div className="deck-slide-inner">
                <header className="mb-6 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    <LogoMark size={28} tone={slide.hero ? "light" : "brand"} />
                    <span className={`text-sm font-semibold tracking-tight ${slide.hero ? "text-white" : "text-ink"}`}>
                      Vital ID
                    </span>
                  </div>
                  <p className={`tabular text-xs font-semibold ${slide.hero ? "text-white/60" : "text-muted"}`}>
                    {String(n + 1).padStart(2, "0")} / {String(SLIDES.length).padStart(2, "0")}
                  </p>
                </header>
                <p className={`eyebrow ${slide.hero ? "text-mint" : ""}`}>{slide.kicker}</p>
                <h1
                  id={`slide-${slide.id}`}
                  className={`display mt-3 max-w-4xl text-[clamp(1.85rem,4vw,3.15rem)] leading-[1.12] ${
                    slide.hero ? "text-white" : "text-ink"
                  }`}
                >
                  {slide.title}
                </h1>
                <div className="mt-8">{slide.body}</div>
              </div>
            </article>
          );
        })}

        <nav className="deck-controls deck-screen-only" aria-label="Briefing navigation">
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="press rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-ink disabled:opacity-40"
              onClick={() => go(index - 1)}
              disabled={!overview && index === 0}
            >
              Previous
            </button>
            <button
              type="button"
              className="press rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-deep disabled:opacity-40"
              onClick={() => go(index + 1)}
              disabled={!overview && index === last}
            >
              Next
            </button>
          </div>
          <p className="tabular text-sm font-medium text-ink-2" aria-live="polite">
            {overview ? "Overview" : `${index + 1} / ${SLIDES.length}`}
          </p>
          <button
            type="button"
            className="press rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-ink"
            onClick={() => setOverview((value) => !value)}
            aria-pressed={overview}
          >
            {overview ? "Present" : "Overview"}
          </button>
        </nav>
      </div>
    </div>
  );
}
