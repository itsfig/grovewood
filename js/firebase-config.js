/* Firebase project settings for accounts and cloud saves (from the Firebase console: Settings > Your apps).
   These are safe to be public: who can read and write what is decided by the Firestore rules, not by hiding these.
   Set FIREBASE_CONFIG to null to turn accounts off. GROVEWOOD_SITE is the game's own address, shown on hosts
   that can't do accounts (like the claude.ai preview). */
window.FIREBASE_CONFIG = {
  apiKey: 'AIzaSyB6M4H76HXyk8T-9Gd2fHMf86VP3j-OtIw',
  authDomain: 'grovewood-71e04.firebaseapp.com',
  projectId: 'grovewood-71e04',
  storageBucket: 'grovewood-71e04.firebasestorage.app',
  messagingSenderId: '1019742452283',
  appId: '1:1019742452283:web:e2f9872f39c15896843a1e',
};
window.GROVEWOOD_SITE = 'https://itsfig.github.io/grovewood/';
/* The move to IdleGlade.com: when true, the old address (github.io) shows "We've moved" and helps players bring their progress */
window.GAME_MOVED = false;
