# Family portal

An installable web app for one household: shopping lists by aisle, to-dos, dog care, calendar, recipes, meals, and portals you add yourself. GitHub Pages serves `public/`, and Firebase does sign-in, data and the server work.

Live at https://sgiordano45.github.io/FamilyPortal/. Set `firebaseConfig` to `null` to run it as a demo that saves only in the browser.

## Who gets in

The first person to sign in owns the portal. They set up their household and list who is in it. In Settings they can also invite friends by Google email, and each friend starts a separate household. Households can't see each other. `firestore.rules` enforces all of this.

The owner of the Firebase project can still see everyone's data in the Firebase console, so tell friends that.

## Set up

1. **Firebase project** on the Blaze plan, with a Firestore database, Google sign-in, and `sgiordano45.github.io` under Authentication > Settings > Authorized domains. Use this project for nothing else, because deploying replaces its Firestore rules.
2. **Config** is in `public/firebase-config.js`.
3. **Access rules.** Paste `firestore.rules` into Firestore Database > Rules and publish, or run `npm run deploy:rules`.
4. **Sign in right away**, since the first person to do so becomes the owner.
5. **Site.** Settings > Pages > Source is GitHub Actions. Every push to `main` publishes.

Lists, to-dos, recipes and meals work from here. The server adds Siri, Google Calendar, recipe links and digests:

6. **Google Calendar.** In Google Cloud, enable the Google Calendar API for this project and create a web OAuth client with the redirect address `https://us-east1-familyportal-6334d.cloudfunctions.net/googleCallback`. Under Google Auth Platform > Audience, the status must be **In production**, since access expires after 7 days in Testing. Google shows an "unverified app" warning when someone connects, and allows 100 people in total until the app is verified. If this is the same client Firebase uses for sign-in and you replace its secret, also paste the new secret in Firebase under Authentication > Sign-in method > Google > Web SDK configuration, or sign-in fails with `auth/invalid-credential`.
7. **Email.** In Resend, create a key with sending access only.
8. **Deploy the server.**
   ```
   npm install --prefix functions
   npx firebase-tools@latest login
   npm run deploy:server
   ```
   The script names this project, so it can't deploy to whichever one you used last. It asks for the portal's address, the OAuth client ID and secret, the sender address and the Resend key. Answer `none` for a secret you don't have yet, then deploy again once you do.
9. On each iPhone: Share > Add to Home Screen, open it from there, then turn on notifications and Siri in Settings.

## Work on it

| | |
|---|---|
| `npm test` | Voice phrases, aisles, dates, digests, recipes |
| `npm run test:server` | Access rules and functions, in the Firestore emulator (needs Java 25) |
| `npm run test:app` | Two signed-in browsers sharing a list (needs Chrome) |
| `npm run vendor` | Rebuilds the bundled Firebase SDK after an upgrade |

There is no build step. `public/js/shared` is used by both the app and the functions.
