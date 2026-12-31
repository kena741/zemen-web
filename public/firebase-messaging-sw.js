importScripts(
	"https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js",
);
importScripts(
	"https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js",
);

const config = new URL(self.location.href).searchParams;

firebase.initializeApp({
	apiKey: config.get("apiKey"),
	projectId: config.get("projectId"),
	messagingSenderId: config.get("messagingSenderId"),
	appId: config.get("appId"),
});

const messaging = firebase.messaging();
messaging.onBackgroundMessage(() => {});
