import { useEffect, useState } from 'react';
import { doc, getDoc, Timestamp } from 'firebase/firestore';
import { db } from '../config/firebase';
import { availableSkills } from '../utils/skillsData';

interface Credential {
  holderName: string;
  skillId: string;
  skillName: string;
  score: number;
  passThreshold: number;
  issuedAt: Timestamp;
}

type State =
  | { kind: 'loading' }
  | { kind: 'found'; credential: Credential }
  | { kind: 'missing' }
  | { kind: 'error' };

interface VerifyPageProps {
  credentialId: string;
  onNavigate: (page: string) => void;
}

/** Public page anyone can open to check a credential issued by the server. */
export function VerifyPage({ credentialId, onNavigate }: VerifyPageProps) {
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    let cancelled = false;
    setState({ kind: 'loading' });
    getDoc(doc(db, 'credentials', credentialId))
      .then((snap) => {
        if (cancelled) return;
        setState(snap.exists() ? { kind: 'found', credential: snap.data() as Credential } : { kind: 'missing' });
      })
      .catch(() => !cancelled && setState({ kind: 'error' }));
    return () => {
      cancelled = true;
    };
  }, [credentialId]);

  return (
    <div className="min-h-screen bg-paper px-4 py-16 text-ink">
      <div className="mx-auto max-w-xl">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-ink-muted">Credential check</p>

        {state.kind === 'loading' && <p className="mt-6 text-lg text-ink-muted">Checking this credential…</p>}

        {state.kind === 'found' && <FoundCard credential={state.credential} credentialId={credentialId} />}

        {(state.kind === 'missing' || state.kind === 'error') && (
          <div className="mt-6 rounded-[20px] border-[1.5px] border-ink bg-white p-8 shadow-hard">
            <h1 className="font-display text-3xl font-bold tracking-[-0.02em]">
              {state.kind === 'missing' ? 'No credential found' : "We couldn't check this credential"}
            </h1>
            <p className="mt-3 text-ink-muted">
              {state.kind === 'missing'
                ? 'This link does not match a credential issued by FairPersona. Ask the person to share the link from their passport again.'
                : 'Check your connection and reload the page.'}
            </p>
          </div>
        )}

        <button
          onClick={() => onNavigate('home')}
          className="mt-8 rounded-full border-[1.5px] border-ink bg-white px-5 py-2.5 font-semibold shadow-hard-sm"
        >
          What is FairPersona?
        </button>
      </div>
    </div>
  );
}

function FoundCard({ credential, credentialId }: { credential: Credential; credentialId: string }) {
  const icon = availableSkills.find((s) => s.id === credential.skillId)?.icon;
  const issued = credential.issuedAt?.toDate?.();

  return (
    <article className="mt-6 rotate-[-1deg] rounded-[24px] border-[1.5px] border-ink bg-stamp-mint p-8 shadow-hard">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-ink bg-white px-3 py-1 font-mono text-xs text-ink">
          <span className="text-verified" aria-hidden>✓</span> Verified by FairPersona
        </span>
        {icon && <span className="text-3xl" aria-hidden>{icon}</span>}
      </div>

      <h1 className="mt-6 font-display text-4xl font-bold leading-tight tracking-[-0.03em]">{credential.skillName}</h1>
      <p className="mt-1 font-accent text-xl italic text-ink-2">held by {credential.holderName}</p>

      <dl className="mt-8 grid grid-cols-3 gap-4 border-t-[1.5px] border-ink pt-6">
        <div>
          <dt className="font-mono text-[11px] uppercase text-ink-2">Score</dt>
          <dd className="font-display text-3xl font-bold">{credential.score}</dd>
        </div>
        <div>
          <dt className="font-mono text-[11px] uppercase text-ink-2">Pass mark</dt>
          <dd className="font-display text-3xl font-bold">{credential.passThreshold}</dd>
        </div>
        <div>
          <dt className="font-mono text-[11px] uppercase text-ink-2">Issued</dt>
          <dd className="mt-2 text-sm font-semibold">{issued ? issued.toLocaleDateString(undefined, { dateStyle: 'medium' }) : '—'}</dd>
        </div>
      </dl>

      <p className="mt-6 text-sm text-ink-2">
        FairPersona graded this test on its own server. The score comes from timed multiple choice questions.
      </p>
      <p className="mt-2 font-mono text-[11px] text-ink-2">ID {credentialId}</p>
    </article>
  );
}
