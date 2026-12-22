// Reuses the Broadgate Firebase authentication account but stores Christmas separately.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js';
import { getDatabase, ref } from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-database.js';

export const firebaseConfig={
 apiKey:'AIzaSyAN1HwtDSq26-UPPFXMBImaXUdPnDIUPj0',
 authDomain:'broadgate-pub-golf.firebaseapp.com',
 databaseURL:'https://broadgate-pub-golf-default-rtdb.europe-west1.firebasedatabase.app',
 projectId:'broadgate-pub-golf',
 storageBucket:'broadgate-pub-golf.firebasestorage.app',
 messagingSenderId:'623279040911',
 appId:'1:623279040911:web:6c5fe0e31da766c7afc3fa'
};
export const REF_UID='gRcDNNx5uVeDNuy0gBzumMBgCJr1';
export const EVENT_PATH='events/christmas-2026';
export const app=initializeApp(firebaseConfig);
export const db=getDatabase(app);
export const eventRef=ref(db,EVENT_PATH);
