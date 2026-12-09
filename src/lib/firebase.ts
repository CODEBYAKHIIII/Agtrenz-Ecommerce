import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: 'AIzaSyDbYgm3f01mfvzaELDOCzaYi4gNpEkdUWI',
  authDomain: 'agtrenz-13d35.firebaseapp.com',
  projectId: 'agtrenz-13d35',
  storageBucket: 'agtrenz-13d35.firebasestorage.app',
  messagingSenderId: '1089659313972',
  appId: '1:1089659313972:web:49045a22c500e1051a0f61',
};

export const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(firebaseApp);
