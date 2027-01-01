// First admin only:  GOOGLE_CLOUD_PROJECT=your-id node scripts/make-admin.mjs you@example.com
// Needs `gcloud auth application-default login` once. Run it from the functions folder's node_modules:  cd functions && node ../scripts/make-admin.mjs ...
import { createRequire } from 'node:module';
const require = createRequire(process.cwd() + '/');
const { initializeApp } = require('firebase-admin/app'), { getAuth } = require('firebase-admin/auth');
initializeApp();
const u = await getAuth().getUserByEmail(process.argv[2]);
await getAuth().setCustomUserClaims(u.uid, { role: 'admin' });
console.log('admin:', u.email, '. Log out and in again to use it.');
