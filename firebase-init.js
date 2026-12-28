import { firebaseConfig } from './firebase-config.js';

const FIREBASE_VERSION = '13.5.1';
const FIREBASE_CDN = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;

async function initializeFirebaseServices() {
  const [appSdk, authSdk, firestoreSdk] = await Promise.all([
    import(`${FIREBASE_CDN}/firebase-app.js`),
    import(`${FIREBASE_CDN}/firebase-auth.js`),
    import(`${FIREBASE_CDN}/firebase-firestore.js`)
  ]);
  const app = appSdk.initializeApp(firebaseConfig);
  const auth = authSdk.getAuth(app);
  let db;
  let persistenceError = null;

  try {
    db = firestoreSdk.initializeFirestore(app, {
      localCache: firestoreSdk.persistentLocalCache({
        tabManager: firestoreSdk.persistentMultipleTabManager()
      })
    });
  } catch (error) {
    persistenceError = error;
    db = firestoreSdk.getFirestore(app);
  }

  window.firebaseServices = {
    auth,
    db,
    persistenceError,
    onAuthStateChanged: authSdk.onAuthStateChanged,
    GoogleAuthProvider: authSdk.GoogleAuthProvider,
    signInWithPopup: authSdk.signInWithPopup,
    signOut: authSdk.signOut,
    collection: firestoreSdk.collection,
    doc: firestoreSdk.doc,
    query: firestoreSdk.query,
    where: firestoreSdk.where,
    getDocs: firestoreSdk.getDocs,
    getDoc: firestoreSdk.getDoc,
    setDoc: firestoreSdk.setDoc,
    updateDoc: firestoreSdk.updateDoc,
    serverTimestamp: firestoreSdk.serverTimestamp,
    onSnapshot: firestoreSdk.onSnapshot,
    writeBatch: firestoreSdk.writeBatch
  };
}

try {
  await initializeFirebaseServices();
} catch (error) {
  console.error('Firebase SDK 初始化失敗。', error);
  window.firebaseServicesError = error;
}

await import('./app.js');
