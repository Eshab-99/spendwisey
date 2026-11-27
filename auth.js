// =========================================
// SPENDWISEY - LOGIN (Firebase Authentication)
// =========================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/12.17.1/firebase-app.js";
import {
    getAuth,
    onAuthStateChanged,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signInWithPopup,
    GoogleAuthProvider,
    updateProfile,
    signOut,
    EmailAuthProvider,
    reauthenticateWithCredential,
    updatePassword,
    sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/12.17.1/firebase-auth.js";

// 1.  FIREBASE CONFIG HERE
// (Firebase console > Project settings > Your apps > Web app)
const firebaseConfig = {
  apiKey: "AIzaSyB8Ohfe7P--3jlgjtDJAK_Y2TYaZykuWA8",
  authDomain: "spend-wisely-921e4.firebaseapp.com",
  projectId: "spend-wisely-921e4",
  storageBucket: "spend-wisely-921e4.firebasestorage.app",
  messagingSenderId: "852090995942",
  appId: "1:852090995942:web:c8024829f0a89e8eee2727",
  measurementId: "G-0V01DH9E16"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// Select HTML elements
const authForm = document.getElementById("authForm");
const authSubtitle = document.getElementById("authSubtitle");
const nameGroup = document.getElementById("nameGroup");
const authName = document.getElementById("authName");
const authEmail = document.getElementById("authEmail");
const authPassword = document.getElementById("authPassword");
const authError = document.getElementById("authError");
const authSubmit = document.getElementById("authSubmit");
const googleBtn = document.getElementById("googleBtn");
const switchText = document.getElementById("switchText");
const switchMode = document.getElementById("switchMode");
const logoutBtn = document.getElementById("logoutBtn");
const forgotLink = document.getElementById("forgotPassword");

// "login" or "signup"
let mode = "login";

// Show the right text for login or signup
function updateMode() {
    authError.textContent = "";

    if (mode === "login") {
        authSubtitle.textContent = "Log in to manage your money";
        authSubmit.textContent = "Log In";
        switchText.textContent = "Don't have an account?";
        switchMode.textContent = "Sign up";
        nameGroup.style.display = "none";
    } else {
        authSubtitle.textContent = "Create your free account";
        authSubmit.textContent = "Create Account";
        switchText.textContent = "Already have an account?";
        switchMode.textContent = "Log in";
        nameGroup.style.display = "flex";
    }
    forgotLink.style.display = mode === "login" ? "block" : "none";
}

switchMode.addEventListener("click", function(event) {
    event.preventDefault();
    mode = mode === "login" ? "signup" : "login";
    updateMode();
});

// Turn Firebase error codes into simple messages
function friendlyError(error) {
    switch (error.code) {
        case "auth/invalid-email":
            return "Please enter a valid email.";
        case "auth/missing-password":
            return "Please enter your password.";
        case "auth/weak-password":
            return "Password must be at least 6 characters.";
        case "auth/email-already-in-use":
            return "This email already has an account. Try logging in.";
        case "auth/invalid-credential":
        case "auth/wrong-password":
        case "auth/user-not-found":
            return "Wrong email or password.";
        case "auth/too-many-requests":
            return "Too many tries. Please wait and try again.";
        case "auth/popup-closed-by-user":
            return "Google sign-in was closed. Please try again.";
        case "auth/unauthorized-domain":
            return "This website address is not allowed in Firebase yet.";
        case "auth/operation-not-allowed":
            return "This login method is not turned on in Firebase yet.";
        case "auth/network-request-failed":
            return "No internet connection. Please check and try again.";
        case "auth/invalid-api-key":
            return "The Firebase config in auth.js is wrong.";
                    case "auth/missing-email":
            return "Please enter your email.";
        case "auth/requires-recent-login":
            return "Please log in again, then try once more.";
        default:
            return "Something went wrong (" + error.code + "). Please try again.";
    }
}

// Login or signup with email and password
authForm.addEventListener("submit", async function(event) {
    event.preventDefault();
    authError.textContent = "";

    const email = authEmail.value.trim();
    const password = authPassword.value;

    try {
        if (mode === "signup") {
            const result = await createUserWithEmailAndPassword(auth, email, password);

            const name = authName.value.trim();
            if (name) {
                await updateProfile(result.user, { displayName: name });
            }
        } else {
            await signInWithEmailAndPassword(auth, email, password);
        }

        authForm.reset();
    } catch (error) {
        authError.textContent = friendlyError(error);
    }
});

// Login with Google
googleBtn.addEventListener("click", async function() {
    authError.textContent = "";

    try {
        await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (error) {
        authError.textContent = friendlyError(error);
    }
});

// Logout
logoutBtn.addEventListener("click", function() {
    signOut(auth);
});

// Lets script.js get a fresh token
window.getAuthToken = async function() {
    if (!auth.currentUser) return null;
    return await auth.currentUser.getIdToken();
};
// Forgot password on the login screen
let resetBusy = false;

forgotLink.addEventListener("click", async function(event) {
    event.preventDefault();
    if (resetBusy) return;

    authError.textContent = "";

    const email = authEmail.value.trim();

    if (!email) {
        authError.textContent = "Type your email above first, then click Forgot password.";
        return;
    }

    resetBusy = true;

    try {
        await sendPasswordResetEmail(auth, email);
        alert("If this email has an account, a reset link was sent. Check your inbox and spam folder.");
    } catch (error) {
        authError.textContent = friendlyError(error);
    } finally {
        resetBusy = false;
    }
});

// Helpers for profile.js
window.changeUserPassword = async function(currentPassword, newPassword) {
    const user = auth.currentUser;
    if (!user || !user.email) throw new Error("Not logged in");

    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
    await updatePassword(user, newPassword);
};

window.sendResetEmail = function(email) {
    return sendPasswordResetEmail(auth, email);
};

window.authErrorMessage = friendlyError;


// Runs when someone logs in or logs out (also when the page loads)
onAuthStateChanged(auth, function(user) {
    if (user) {
        document.body.classList.remove("logged-out");

        const name = user.displayName || user.email.split("@")[0];

        window.dispatchEvent(new CustomEvent("userchange", {
    detail: {
        uid: user.uid,
        name: name,
        email: user.email,
        hasPassword: user.providerData.some(function(p) {
            return p.providerId === "password";
        })
    }
}));
    } else {
        document.body.classList.add("logged-out");

        window.dispatchEvent(new CustomEvent("userchange", {
            detail: null
        }));
    }
});

updateMode();