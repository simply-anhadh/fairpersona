# FairPersona: skills you can prove

FairPersona turns skill tests into a **Skill Passport**: take a timed test, pass it, and collect a stamp on a profile you can show to others. The longer-term aim is verifiable skill credentials that recruiters can check, instead of trusting a resume.

This README describes what is in this repository today. The status table below separates what works, what is a demo, and what is planned.

---

## Status

| Area | State | Notes |
| --- | --- | --- |
| Sign up and sign in (email and password) | Works | Firebase Authentication, profile stored in Firestore |
| Firestore security rules | Works, tested | Owner-only profile reads; score, XP and certification fields can't be written from the browser |
| Skill tests (14 skills) | Works | 8 multiple choice questions per skill, shuffled per attempt |
| Written, code and file questions | Practice only | Answers are saved but not scored yet |
| Skill Passport and landing page | Works | New "passport and stamps" design |
| Browser grading (default) | Self-check | Results are saved on the device and marked self-check. The answer key ships in the browser bundle, so these scores are not credentials |
| Server grading | Built and tested on the emulators, not deployed | `server/` is a small Node and Express server that keeps the answer key off the browser and issues a public credential for a pass. It runs on Firebase's free Spark plan plus any free Node host. Turn on with `VITE_GRADING_MODE=server` |
| Public credential check page | Built | `/#verify/<id>` shows a credential issued by the server |
| Wallet connect | Demo | MetaMask connection; targets Polygon Mumbai, which has been shut down |
| NFT minting, IPFS | Not built | No smart contract or IPFS upload in this repo |
| Personas, chat, leaderboard, community | Demo | Sample data in `src/utils/mockData.ts` |

---

## Tech stack

- **App:** React 18, TypeScript, Vite 5, Tailwind CSS 3, Framer Motion, React Three Fiber
- **State:** zustand
- **Auth and data:** Firebase Authentication and Cloud Firestore, on the free Spark plan
- **Grading server:** Node, Express 5 and the Firebase Admin SDK
- **Wallet:** ethers v6 with MetaMask
- **Tests:** Vitest, plus `@firebase/rules-unit-testing` on the Firestore emulator

## Project layout

```
src/
  pages/        Landing, Passport (ProfilePage), skill tests, results and demo pages
  components/   Navbar, layout, auth modal, wallet button, 3D scene
  data/         Question bank for every skill
  utils/        Test generation and grading, skills list, demo data
  services/     Firebase auth, server grading and wallet helpers
  store/        zustand store
server/         Grading server that grades tests and issues credentials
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

## Server grading

`server/` is an open-source Node and Express server with two routes. Both need a Firebase sign-in token.

- `POST /api/tests/start` builds a test, stores it with its answer key in `attempts/{id}` (no browser can read that collection) and sends back the questions only. One account can start 30 tests an hour.
- `POST /api/tests/submit` grades on the server. A pass within the time limit (plus two minutes) writes a public `credentials/{id}` record and adds a verified stamp to the user's profile.
- `GET /health` answers right away. The web app calls it on the skill tests page so a sleeping free server is awake by the time a test starts.
- The server uses the same question bank and grading code as the web app. `npm --prefix server run build` copies them into `server/src/shared/`.
- With `VITE_GRADING_MODE=server`, the web build swaps the local grader for a stub, so the question bank is not in the bundle.

It talks to Firestore with the Firebase Admin SDK, which works on the free Spark plan. Cloud Functions and the Blaze plan are not needed.

### Run it locally

```bash
npm --prefix server install
npm --prefix server run build
npx firebase emulators:start --only auth,firestore --project demo-fairpersona
# second terminal
FIREBASE_PROJECT_ID=demo-fairpersona FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 \
  FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 npm --prefix server start
# third terminal
VITE_USE_EMULATORS=true VITE_GRADING_MODE=server VITE_FIREBASE_PROJECT_ID=demo-fairpersona npm run dev
```

### Host it for free

`render.yaml` sets the server up on Render's free plan. Free servers sleep after about 15 minutes without traffic, so the first test after a quiet spell can take up to a minute to start. The test page says so while it waits.

1. In the Firebase console, open Project settings > Service accounts and generate a new private key. Keep the file private.
2. In Render, choose New > Blueprint and pick this repo. Paste the whole key file into `FIREBASE_SERVICE_ACCOUNT` when asked.
3. Set `ALLOWED_ORIGINS` to the web app's address if it isn't `https://fairpersona.web.app`.
4. Build the web app with `VITE_GRADING_MODE=server` and `VITE_GRADING_API_URL` set to the Render address.

Any other Node host works too. `server/Dockerfile` builds an image from the repo root: `docker build -f server/Dockerfile .`

Written, code and file answers are stored with the attempt but not scored yet.

## Checks

```bash
npm run typecheck    # TypeScript
npm run lint         # ESLint
npm test             # unit tests
npm run test:rules   # Firestore rules tests (needs Java for the emulator)
npm run test:server  # grading server on the Auth and Firestore emulators
npm run build        # production build
```

## Roadmap

- Host the grading server and switch the live site to it
- Score written and code answers against a rubric
- Recruiter view
- Mobile app, proctoring and more languages

Built for the OpenXAI Global AI Accelerator.
