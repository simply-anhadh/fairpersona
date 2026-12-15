# FairPersona: skills you can prove

FairPersona turns skill tests into a **Skill Passport**: take a timed test, pass it, and collect a stamp on a profile you can show to others. The longer-term aim is verifiable skill credentials that recruiters can check, instead of trusting a resume.

This README describes what is in this repository today. The status table below separates what works, what is a demo, and what is planned.

---

## Status

| Area | State | Notes |
| --- | --- | --- |
| Sign up and sign in (email and password) | Works | Firebase Authentication, profile stored in Firestore |
| Firestore security rules | Works, tested | Owner-only profile reads; score, XP and certification fields can't be written from the browser |
| Skill tests (14 skills) | Works | 8 multiple choice questions per skill, shuffled per attempt, scored in the browser |
| Written, code and file questions | Practice only | Answers are saved but not scored yet |
| Skill Passport and landing page | Works | New "passport and stamps" design |
| Passing results | Self-check | Saved on the device, not verified. The answer key ships in the browser bundle, so scores can't be trusted as credentials yet |
| Server-side grading | Planned | Needs Firebase Cloud Functions |
| Public credential check page | Planned | Depends on server-side grading |
| Wallet connect | Demo | MetaMask connection; targets Polygon Mumbai, which has been shut down |
| NFT minting, IPFS | Not built | No smart contract or IPFS upload in this repo |
| Personas, chat, leaderboard, community | Demo | Sample data in `src/utils/mockData.ts` |

---

## Tech stack

- **App:** React 18, TypeScript, Vite 5, Tailwind CSS 3, Framer Motion, React Three Fiber
- **State:** zustand
- **Auth and data:** Firebase Authentication and Cloud Firestore
- **Wallet:** ethers v6 with MetaMask
- **Tests:** Vitest, plus `@firebase/rules-unit-testing` on the Firestore emulator

## Project layout

```
src/
  pages/        Landing, Passport (ProfilePage), skill tests, results and demo pages
  components/   Navbar, layout, auth modal, wallet button, 3D scene
  data/         Question bank for every skill
  utils/        Test generation and grading, skills list, demo data
  services/     Firebase auth and wallet helpers
  store/        zustand store
firestore.rules Database security rules
tests/          Unit tests and Firestore rules tests
```

## Getting started

```bash
git clone https://github.com/simply-anhadh/fairpersona.git
cd fairpersona
npm install
cp .env.example .env   # then fill in your Firebase web app settings
npm run dev
```

Only Firebase web settings belong in `.env`. Vite copies every `VITE_` variable into the public JavaScript bundle, so never put API keys for OpenAI, Pinata or any other paid service there.

## Checks

```bash
npm run typecheck    # TypeScript
npm run lint         # ESLint
npm test             # unit tests
npm run test:rules   # Firestore rules tests (needs Java for the emulator)
npm run build        # production build
```

## Roadmap

- Grade tests on a server so passing results become verified stamps
- Public page where anyone can check a credential
- Score written and code answers against a rubric
- Recruiter view
- Mobile app, proctoring and more languages

Built for the OpenXAI Global AI Accelerator.
