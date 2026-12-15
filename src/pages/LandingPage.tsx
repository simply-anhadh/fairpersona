import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Check } from 'lucide-react';
import { availableSkills } from '../utils/skillsData';

interface LandingPageProps {
  onNavigate: (page: string) => void;
}

// Sample stamps for the hero illustration. Not real users or results.
const sampleStamps = [
  { skill: 'React', score: 92, meta: 'Advanced', tone: 'bg-stamp-butter', tilt: 'rotate-6', pos: 'left-0 top-[340px]' },
  { skill: 'Solidity', score: 81, meta: 'Intermediate', tone: 'bg-stamp-lilac', tilt: '-rotate-3', pos: 'left-[38%] top-[360px]' },
  { skill: 'UI/UX', score: 77, meta: 'Intermediate', tone: 'bg-stamp-sky', tilt: 'rotate-3', pos: 'right-0 top-[330px]' },
];

const steps = [
  {
    n: '01',
    title: 'Pick a skill and take the test',
    body: 'Timed questions with an optional camera check. Multiple choice is marked instantly.',
    tone: 'bg-stamp-butter',
  },
  {
    n: '02',
    title: 'See how every answer scored',
    body: 'Your result shows points per question, so you know exactly where marks came from.',
    tone: 'bg-stamp-lilac',
  },
  {
    n: '03',
    title: 'Keep it on your skill passport',
    body: 'Passed tests collect on your passport. Onchain credentials are being built next.',
    tone: 'bg-stamp-sky',
  },
];

export function LandingPage({ onNavigate }: LandingPageProps) {
  const reduceMotion = useReducedMotion();
  const rise = reduceMotion
    ? {}
    : { initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.45 } };
  const ticker = availableSkills.map((s) => s.name);

  return (
    <div className="bg-paper text-ink font-sans">
      {/* Hero */}
      <section className="mx-auto grid max-w-7xl gap-12 px-5 pb-20 pt-12 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:pt-20">
        <motion.div {...rise} className="flex flex-col gap-7">
          <span className="inline-flex w-fit items-center gap-2 rounded-full border-[1.5px] border-ink bg-white px-3 py-1.5 text-sm font-medium">
            <span className="h-2 w-2 rounded-full bg-signal" />
            Skill tests with proof you can share
          </span>
          <h1 className="font-display text-5xl font-bold leading-[0.98] tracking-[-0.035em] sm:text-6xl lg:text-7xl">
            Skills you can <span className="font-accent font-normal italic text-signal-text">prove,</span> not just claim.
          </h1>
          <p className="max-w-xl text-lg leading-relaxed text-ink-muted">
            Take a skill test, see how each answer was scored, and keep your results on a skill passport. A line on your
            resume becomes something people can check.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => onNavigate('skills')}
              className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-ink bg-signal px-6 py-3.5 font-semibold text-ink shadow-hard transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              Take a free skill test <ArrowRight size={18} aria-hidden />
            </button>
            <a
              href="#how-it-works"
              className="inline-flex items-center rounded-full border-[1.5px] border-ink bg-white px-6 py-3.5 font-medium hover:bg-paper"
            >
              See how it works
            </a>
          </div>
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-muted">
            {['Email sign-in, wallet optional', 'Points shown for every question', 'Free to take'].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <Check size={16} className="text-verified" aria-hidden /> {t}
              </li>
            ))}
          </ul>
        </motion.div>

        {/* Passport illustration (sample data) */}
        <div className="relative mx-auto h-[520px] w-full max-w-[520px]" aria-label="Sample skill passport">
          <div className="absolute left-[6%] right-[6%] top-0 -rotate-2 rounded-[28px] bg-ink p-7 text-ink-on shadow-[8px_8px_0_#FF5B2E]">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs tracking-wider text-ink-on-muted">SKILL PASSPORT</span>
              <span className="rounded-full bg-ink-2 px-2.5 py-1 text-xs text-ink-on-muted">Sample</span>
            </div>
            <div className="mt-6 font-display text-2xl font-semibold">Aarav Mehta</div>
            <div className="text-sm text-ink-on-muted">Frontend engineer</div>
            <div className="mt-6 flex items-end gap-3">
              <span className="font-display text-7xl font-extrabold leading-none tracking-[-0.045em]">3</span>
              <span className="pb-2 text-sm text-ink-on-muted">tests passed</span>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-2">
              {[78, 52, 90].map((w, i) => (
                <div key={i} className="h-2 rounded bg-ink-2">
                  <div className="h-2 rounded bg-signal" style={{ width: `${w}%` }} />
                </div>
              ))}
            </div>
          </div>
          {sampleStamps.map((s) => (
            <div
              key={s.skill}
              className={`absolute ${s.pos} ${s.tilt} ${s.tone} flex h-[150px] w-[150px] flex-col justify-between rounded-[20px] border-[1.5px] border-ink p-3.5 shadow-hard`}
            >
              <span className="font-mono text-[10px]">SAMPLE</span>
              <div>
                <div className="font-display text-4xl font-bold leading-none">{s.score}</div>
                <div className="mt-1 text-sm font-semibold">{s.skill}</div>
              </div>
              <div className="border-t-[1.5px] border-dashed border-ink pt-1.5 text-[11px] font-medium">{s.meta}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Skill ticker */}
      <div className="overflow-hidden bg-ink py-4 text-ink-on" aria-label="Skills you can test">
        <div className="flex gap-10 whitespace-nowrap px-5 font-display text-lg font-semibold">
          {ticker.map((t) => (
            <span key={t} className="flex items-center gap-10">
              {t} <span className="text-signal" aria-hidden>✳</span>
            </span>
          ))}
        </div>
      </div>

      {/* How it works */}
      <section id="how-it-works" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-20 sm:px-8">
        <span className="font-mono text-xs tracking-wider text-ink-muted">HOW IT WORKS</span>
        <h2 className="mt-3 max-w-2xl font-display text-4xl font-semibold tracking-[-0.025em] sm:text-5xl">
          From claim to proof in three steps.
        </h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {steps.map((s) => (
            <article key={s.n} className="flex flex-col gap-4 rounded-3xl border-[1.5px] border-ink bg-white p-6">
              <span className={`w-fit rounded-full border-[1.5px] border-ink ${s.tone} px-3 py-1 font-mono text-sm`}>{s.n}</span>
              <h3 className="font-display text-2xl font-semibold tracking-[-0.02em]">{s.title}</h3>
              <p className="leading-relaxed text-ink-muted">{s.body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* For recruiters */}
      <section className="bg-signal-soft">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-2">
          <div className="flex flex-col gap-4">
            <span className="font-mono text-xs tracking-wider text-signal-deep">FOR RECRUITERS</span>
            <h2 className="font-display text-4xl font-semibold tracking-[-0.025em] sm:text-5xl">
              Hiring? Check a skill in seconds.
            </h2>
            <p className="max-w-xl text-lg leading-relaxed text-ink-2">
              Soon you'll be able to paste a candidate's passport link and see what was tested, the score and whether the
              credential is still valid. No sign-up needed.
            </p>
          </div>
          <div className="flex flex-col justify-center gap-3 rounded-3xl border-[1.5px] border-ink bg-white p-6">
            <span className="w-fit rounded-full bg-paper px-3 py-1 text-xs font-semibold">Coming soon</span>
            <div className="font-display text-xl font-semibold">Public credential check</div>
            <p className="text-ink-muted">
              Each passed test will get its own public page with the score, what was tested and its status.
            </p>
          </div>
        </div>
      </section>

      {/* Final call to action */}
      <section className="bg-ink text-ink-on">
        <div className="mx-auto flex max-w-7xl flex-col items-start gap-6 px-5 py-20 sm:px-8 md:flex-row md:items-center md:justify-between">
          <h2 className="font-display text-4xl font-bold tracking-[-0.03em] sm:text-5xl">
            Your next resume is a <span className="font-accent font-normal italic text-signal">passport.</span>
          </h2>
          <button
            onClick={() => onNavigate('skills')}
            className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-ink-on bg-signal px-6 py-3.5 font-semibold text-ink shadow-[4px_4px_0_#F6F3EC]"
          >
            Start your first test <ArrowRight size={18} aria-hidden />
          </button>
        </div>
      </section>

      <footer className="mx-auto flex max-w-7xl flex-wrap justify-between gap-3 px-5 py-8 text-sm text-ink-muted sm:px-8">
        <span>FairPersona · verifiable skills</span>
        <a href="https://github.com/simply-anhadh/fairpersona" className="hover:text-ink">
          GitHub
        </a>
      </footer>
    </div>
  );
}
