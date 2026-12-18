import { createApp } from './app';
import { connectFirebase } from './firebase';

// FIREBASE_SERVICE_ACCOUNT holds the service account JSON. Keep it in the
// host's secret settings, never in the repo.
const { db, auth } = connectFirebase({
  serviceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT,
  projectId: process.env.FIREBASE_PROJECT_ID,
});

const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? 'http://localhost:3000')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const port = Number(process.env.PORT ?? 8787);
createApp({ db, auth, allowedOrigins }).listen(port, () => {
  console.log(`FairPersona grading server on port ${port}`);
});
