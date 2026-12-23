# IdleGlade

A mobile-first idle fantasy RPG: your character chops, mines, smiths, cooks and fights on their own, with gear you can see them wear.

**Play:** https://itsfig.github.io/grovewood/

- Progress saves in your browser. Sign in under Settings (Google or email) to keep it in your account and play on any device.
- Art, music ("Lanterns in the Pines", "Hearthstone Trail", "Dragon's Keep") and game design by Fig.
- Feedback: the Feedback button in the game opens the Discord.

SERVER (Firebase Cloud Functions, since 0.1.66)
The functions/ folder is IdleGlade's server: it checks saves, gives the game the real time, and sends notifications.
GitHub deploys it by itself (.github/workflows/functions.yml) whenever functions/ or js/data.js changes.
It needs one repository secret, FIREBASE_SERVICE_ACCOUNT: the key file of a Google Cloud service account allowed to
deploy functions. Until the server is deployed, the game saves straight to accounts as it did before.
To try the save checks: cd functions && node test.js
