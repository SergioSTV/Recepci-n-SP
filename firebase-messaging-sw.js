importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-messaging-compat.js');

// These values are injected from firebase-applet-config.json
firebase.initializeApp({
  apiKey: "AIzaSyDvFaZnnmykT22zEHiqQMkpq7HsqEJkUvA",
  authDomain: "gen-lang-client-0502793594.firebaseapp.com",
  projectId: "gen-lang-client-0502793594",
  storageBucket: "gen-lang-client-0502793594.firebasestorage.app",
  messagingSenderId: "201975071080",
  appId: "1:201975071080:web:eb6afa351989a2f20b56dd"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Received background message ', payload);
  const notificationTitle = payload.notification.title;
  const notificationOptions = {
    body: payload.notification.body,
    icon: '/favicon.ico'
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});
