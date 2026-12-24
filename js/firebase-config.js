/* Firebase project settings for accounts and cloud saves (from the Firebase console: Settings > Your apps).
   These are safe to be public: who can read and write what is decided by the Firestore rules, not by hiding these.
   Set FIREBASE_CONFIG to null to turn accounts off. GROVEWOOD_SITE is the game's own address, shown on hosts
   that can't do accounts (like the claude.ai preview). */
window.FIREBASE_CONFIG = {
  apiKey: 'AIzaSyB6M4H76HXyk8T-9Gd2fHMf86VP3j-OtIw',
  /* 0.1.104c: on our own site Google says "to continue to idleglade.com" (tools/site-worker.js passes those pages on to Firebase).
     Apps added to the Home Screen keep the old address: there, a pop-up from our own site can take over the game's window.
     The address must be on the OAuth client's list of redirect URIs in Google Cloud, or Google refuses */
  authDomain: location.hostname === 'idleglade.com' && !(navigator.standalone || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches) ? 'idleglade.com' : 'grovewood-71e04.firebaseapp.com',
  projectId: 'grovewood-71e04',
  storageBucket: 'grovewood-71e04.firebasestorage.app',
  messagingSenderId: '1019742452283',
  appId: '1:1019742452283:web:e2f9872f39c15896843a1e',
};
window.GROVEWOOD_SITE = 'https://idleglade.com/';
/* The move to IdleGlade.com: when true, the old address (github.io) shows "We've moved" and helps players bring their progress */
window.GAME_MOVED = true;
