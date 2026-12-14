/* ===== DELINIX settings ===== */
// 1) Firebase values (Firebase console la irundhu). Maathalana DEMO mode.
const firebaseConfig = {
  apiKey: "AIzaSyBNwt1IbKHWSDm4pBKuxIWiwnw8OdbHfmY",
  authDomain: "delinix.firebaseapp.com",
  projectId: "delinix",
  storageBucket: "delinix.firebasestorage.app",
  messagingSenderId: "677828602443",
  appId: "1:677828602443:web:53cdd2aa8c4184dbf93bce"
};
// 2) Unga (owner) 10 digit mobile number. Intha number-la login panna mattum Admin Panel open aagum.
const ADMIN_PHONE = "8903072008";

const DEMO = firebaseConfig.apiKey.startsWith("YOUR_");
if (!DEMO && !firebase.apps.length) firebase.initializeApp(firebaseConfig);
