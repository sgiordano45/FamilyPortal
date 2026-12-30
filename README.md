# Family portal

An installable web app for one household: shopping lists by aisle, to-dos, dog care, calendar, recipes, meals, and portals you add yourself. GitHub Pages serves `public/`, and Firebase does sign-in, data and the server work.

With no Firebase config it runs as a demo that saves only in the browser.

## Set up

1. **Firebase project.** Use a new project, because deploying here replaces that project's Firestore rules. Put it on the Blaze plan. Create a Firestore database, turn on Google sign-in under Authentication, and add a web app.
2. **Config.** Paste the web app config into `public/firebase-config.js`. Under Cloud Messaging, generate a Web Push certificate and paste its key as `vapidKey`.
3. **Authorized domain.** Under Authentication > Settings, add `sgiordano45.github.io`.
4. **Google Calendar.** In the same project in Google Cloud, enable the Google Calendar API. In Google Auth Platform choose the **Personal** audience, then create a web OAuth client with the redirect address `https://us-east1-<project>.cloudfunctions.net/googleCallback`. Personal lets only the account that created it connect, so share your partner's calendars with that account.
5. **Email.** In Resend, create a key with sending access only.
6. **Deploy the server.**
   ```
   npm install && npm install --prefix functions
   npx firebase login
   npx firebase use --add
   npx firebase functions:secrets:set GOOGLE_CLIENT_SECRET
   npx firebase functions:secrets:set RESEND_KEY
   npx firebase deploy --only firestore:rules,functions
   ```
   It asks for the portal's address (`https://sgiordano45.github.io/FamilyPortal/`), the OAuth client ID and the sender address.
7. **Deploy the site.** In the repository's Settings > Pages, set the source to GitHub Actions, then push to `main` or run the workflow by hand from the Actions tab.
8. **Open it right away** and set up the household. The first person to sign in creates it and lists who can get in. After that, everyone else is refused.
9. On each iPhone: Share > Add to Home Screen, open it from there, then turn on notifications and Siri in Settings.

## Work on it

| | |
|---|---|
| `npm test` | Voice phrases, aisles, dates, digests, recipes |
| `npm run test:server` | Access rules and functions, in the Firestore emulator (needs Java 25) |
| `npm run test:app` | Two signed-in browsers sharing a list (needs Chrome) |
| `npm run vendor` | Rebuilds the bundled Firebase SDK after an upgrade |

There is no build step. `public/js/shared` is used by both the app and the functions.
