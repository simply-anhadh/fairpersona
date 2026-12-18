import { useMemo } from 'react';
import { Check, Copy } from 'lucide-react';
import toast from 'react-hot-toast';
import { useStore } from '../store/useStore';
import { availableSkills } from '../utils/skillsData';
import type { SkillCertification } from '../types';

interface ProfilePageProps {
  onNavigate?: (page: string) => void;
}

const stampTones = ['bg-stamp-butter', 'bg-stamp-lilac', 'bg-stamp-sky', 'bg-stamp-mint'];
const stampTilts = ['-rotate-2', 'rotate-[1.5deg]', '-rotate-1', 'rotate-2'];

function shortAddress(address?: string) {
  if (!address) return '';
  return address.length > 12 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address;
}

export function ProfilePage({ onNavigate }: ProfilePageProps) {
  const { user, isConnected, userCertifications } = useStore();

  // Certifications can come from the saved profile or from tests passed this session.
  const certifications = useMemo<SkillCertification[]>(() => {
    const byId = new Map<string, SkillCertification>();
    [...(user?.skillCertifications ?? []), ...userCertifications].forEach((c) => byId.set(c.id, c));
    return [...byId.values()].sort((a, b) => b.certifiedAt.localeCompare(a.certifiedAt));
  }, [user?.skillCertifications, userCertifications]);

  if (!user) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-paper px-5 text-ink">
        <div className="max-w-md rounded-3xl border-[1.5px] border-ink bg-white p-8 text-center shadow-hard">
          <div className="font-mono text-xs tracking-wider text-ink-muted">SKILL PASSPORT</div>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-[-0.02em]">Sign in to see your passport</h1>
          <p className="mt-3 text-ink-muted">
            Use Sign In at the top of the page. Your passport collects every skill test you pass.
          </p>
          {onNavigate && (
            <button
              onClick={() => onNavigate('skills')}
              className="mt-6 rounded-full border-[1.5px] border-ink bg-signal px-5 py-3 font-semibold shadow-hard-sm"
            >
              Browse skill tests
            </button>
          )}
        </div>
      </div>
    );
  }

  const certifiedSkillIds = new Set(certifications.map((c) => c.skillId));
  const skillById = new Map(availableSkills.map((s) => [s.id, s]));
  const walletLinked = isConnected && !!user.address;
  const passedAdvanced = certifications.some((c) => skillById.get(c.skillId)?.difficulty === 'advanced');

  const checklist = [
    { label: 'Create your account', done: true },
    { label: 'Pass your first skill test', done: certifications.length > 0 },
    { label: 'Pass an advanced test', done: passedAdvanced },
    { label: 'Connect a wallet', done: walletLinked },
  ];
  const strength = Math.round((checklist.filter((c) => c.done).length / checklist.length) * 100);

  const nextTests = availableSkills.filter((s) => !certifiedSkillIds.has(s.id)).slice(0, 3);
  const levelProgress = ((user.xp % 2000) / 2000) * 100;

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(user.carvId);
      toast.success('Passport ID copied');
    } catch {
      toast.error("Couldn't copy the ID");
    }
  };

  return (
    <div className="min-h-screen bg-paper font-sans text-ink">
      <div className="mx-auto flex max-w-6xl flex-col gap-7 px-5 py-8 sm:px-8">
        {/* Header */}
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="font-mono text-xs tracking-wider text-ink-muted">YOUR SKILL PASSPORT</div>
            <h1 className="mt-1.5 font-display text-4xl font-bold leading-tight tracking-[-0.03em] sm:text-5xl">
              Hi, <span className="font-accent font-normal italic text-signal-text">{user.username}.</span>
            </h1>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={copyId}
              className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-ink bg-white px-4 py-2.5 text-sm font-medium"
            >
              <Copy size={15} aria-hidden /> Copy passport ID
            </button>
            {onNavigate && (
              <button
                onClick={() => onNavigate('skills')}
                className="rounded-full border-[1.5px] border-ink bg-signal px-5 py-2.5 text-sm font-semibold shadow-hard-sm"
              >
                Take a test
              </button>
            )}
          </div>
        </header>

        {/* Summary + strength */}
        <div className="flex flex-wrap gap-5">
          <section
            aria-label="Passport summary"
            className="flex min-w-0 flex-[3_1_420px] flex-wrap items-center gap-7 rounded-3xl bg-ink p-7 text-ink-on"
          >
            <div className="flex-[1_1_170px]">
              <div className="text-sm text-ink-on-muted">Tests passed</div>
              <div className="font-display text-8xl font-extrabold leading-[0.95] tracking-[-0.045em]">
                {certifications.length}
              </div>
              <div className="mt-2 font-mono text-xs text-ink-on-muted">ID {user.carvId}</div>
            </div>
            <dl className="grid flex-[2_1_260px] grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <div>
                <dt className="text-ink-on-muted">Level</dt>
                <dd className="font-display text-2xl font-semibold">{user.level}</dd>
              </div>
              <div>
                <dt className="text-ink-on-muted">Reputation</dt>
                <dd className="font-display text-2xl font-semibold">{user.reputationScore}</dd>
              </div>
              <div className="col-span-2">
                <dt className="flex justify-between text-ink-on-muted">
                  <span>{user.xp.toLocaleString()} XP</span>
                  <span>Level {user.level + 1}</span>
                </dt>
                <dd className="mt-1.5 h-2 rounded bg-ink-2">
                  <div className="h-2 rounded bg-signal" style={{ width: `${levelProgress}%` }} />
                </dd>
              </div>
              <div className="col-span-2 text-ink-on-muted">
                Wallet{' '}
                <span className="font-mono text-ink-on">{walletLinked ? shortAddress(user.address) : 'not connected'}</span>
              </div>
            </dl>
          </section>

          <section
            aria-label="Profile strength"
            className="flex min-w-0 flex-[2_1_300px] flex-col gap-3.5 rounded-3xl border-[1.5px] border-line bg-white p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold">Profile strength</h2>
              <span className="text-xs text-ink-muted">Only you see this</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="h-2.5 flex-1 rounded bg-paper">
                <div className="h-2.5 rounded bg-verified" style={{ width: `${strength}%` }} />
              </div>
              <span className="font-semibold">{strength}%</span>
            </div>
            <ul className="flex flex-col gap-2.5 text-sm">
              {checklist.map((c) => (
                <li key={c.label} className="flex items-center gap-2.5">
                  {c.done ? (
                    <span className="flex h-5 w-5 flex-none items-center justify-center rounded-full bg-verified text-white">
                      <Check size={12} aria-hidden />
                    </span>
                  ) : (
                    <span className="h-5 w-5 flex-none rounded-full border-[1.5px] border-ink" />
                  )}
                  <span className={c.done ? 'text-ink-muted line-through' : 'font-medium'}>
                    {c.label}
                    <span className="sr-only">{c.done ? ' (done)' : ' (to do)'}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Credentials */}
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-3xl font-semibold tracking-[-0.02em]">Credentials</h2>
            <span className="text-sm text-ink-muted">
              {certifications.length === 1 ? '1 passed test' : `${certifications.length} passed tests`}
            </span>
          </div>
          {certifications.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border-[1.5px] border-dashed border-ink bg-white p-6">
              <div>
                <div className="font-display text-xl font-semibold">No credentials yet</div>
                <p className="mt-1 text-ink-muted">Pass a skill test and it shows up here as a stamp.</p>
              </div>
              {onNavigate && (
                <button
                  onClick={() => onNavigate('skills')}
                  className="rounded-full border-[1.5px] border-ink bg-signal px-5 py-2.5 font-semibold shadow-hard-sm"
                >
                  Pick a test
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-6 p-1.5">
              {certifications.map((c, i) => {
                const skill = skillById.get(c.skillId);
                return (
                  <article
                    key={c.id}
                    className={`${stampTones[i % stampTones.length]} ${stampTilts[i % stampTilts.length]} flex h-[196px] flex-col justify-between rounded-[20px] border-[1.5px] border-ink p-4 shadow-hard`}
                  >
                    <div className="flex items-center justify-between">
                      {c.verified ? (
                        <a href={`#verify/${c.id}`} className="font-mono text-[11px] underline underline-offset-2">
                          Verified · public link
                        </a>
                      ) : (
                        <span className="font-mono text-[11px]">Self-check</span>
                      )}
                      {skill && <span aria-hidden>{skill.icon}</span>}
                    </div>
                    <div>
                      <div className="font-display text-5xl font-bold leading-none tracking-[-0.03em]">{c.score}</div>
                      <div className="mt-1 font-semibold">{c.skillName || skill?.name || c.skillId}</div>
                    </div>
                    <div className="border-t-[1.5px] border-dashed border-ink pt-2 text-xs font-medium">
                      {skill ? `${skill.difficulty[0].toUpperCase()}${skill.difficulty.slice(1)} · ` : ''}
                      {new Date(c.certifiedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Suggested next tests */}
        {nextTests.length > 0 && (
          <section className="flex flex-col gap-4">
            <h2 className="font-display text-3xl font-semibold tracking-[-0.02em]">Tests you haven't taken</h2>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-4">
              {nextTests.map((s) => (
                <article key={s.id} className="flex flex-col gap-3 rounded-[20px] border-[1.5px] border-ink bg-white p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-semibold">{s.name}</h3>
                    <span className="rounded-full bg-paper px-2.5 py-1 text-xs font-medium capitalize">{s.difficulty}</span>
                  </div>
                  <p className="text-sm leading-relaxed text-ink-muted">{s.description}</p>
                  <div className="font-mono text-xs">
                    {s.estimatedTime} min · pass mark {s.passThreshold}
                  </div>
                  <a
                    href={`#test/${s.id}`}
                    className="w-fit border-b-[1.5px] border-ink py-1 text-sm font-medium hover:text-signal-text"
                  >
                    Start test
                  </a>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Badges and roles kept from the earlier profile */}
        {(user.badges.length > 0 || user.roles.length > 0) && (
          <section className="flex flex-wrap gap-2">
            {user.roles.map((role) => (
              <span key={role} className="rounded-full border-[1.5px] border-ink bg-white px-3 py-1 text-sm">
                {role}
              </span>
            ))}
            {user.badges.map((b) => (
              <span key={b.id} className="rounded-full bg-stamp-mint px-3 py-1 text-sm" title={`${b.rarity} badge`}>
                {b.icon} {b.name}
              </span>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
