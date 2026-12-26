import { ref, computed } from "vue";
import { defineStore } from "pinia";
import { FirebaseError } from "firebase/app";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { auth } from "../lib/firebase";

function getAuthErrorMessage(error: unknown): string {
  if (!(error instanceof FirebaseError)) {
    return "Kuch galat ho gaya. Dobara try karo.";
  }

  switch (error.code) {
    case "auth/popup-closed-by-user":
      return "Login popup band ho gaya. Dobara try karo.";
    case "auth/cancelled-popup-request":
      return "";
    case "auth/popup-blocked":
      return "Browser ne popup block kar diya. Popups allow karke dobara try karo.";
    case "auth/unauthorized-domain":
      return "Yeh domain Firebase Auth ke Authorized domains mein added nahi hai.";
    case "auth/network-request-failed":
      return "Network error: internet connection check karo.";
    default:
      return error.message;
  }
}

export const useAuthStore = defineStore("auth", () => {
  const user = ref<User | null>(null);
  const isReady = ref(false);
  const isLoading = ref(false);
  const errorMessage = ref("");

  const isAuthenticated = computed(() => user.value !== null);
  let readyPromise: Promise<void> | null = null;

  function waitUntilReady(): Promise<void> {
    if (readyPromise) return readyPromise;

    readyPromise = new Promise((resolve) => {
      onAuthStateChanged(auth, (currentUser) => {
        user.value = currentUser;
        if (!isReady.value) {
          isReady.value = true;
          resolve();
        }
      });
    });

    return readyPromise;
  }

  async function loginWithGoogle(): Promise<boolean> {
    isLoading.value = true;
    errorMessage.value = "";

    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    try {
      await signInWithPopup(auth, provider);
      return true;
    } catch (error) {
      errorMessage.value = getAuthErrorMessage(error);
      return false;
    } finally {
      isLoading.value = false;
    }
  }

  async function logout(): Promise<void> {
    errorMessage.value = "";
    try {
      await signOut(auth);
    } catch (error) {
      errorMessage.value = getAuthErrorMessage(error);
    }
  }

  function clearError(): void {
    errorMessage.value = "";
  }

  return {
    user,
    isReady,
    isLoading,
    errorMessage,
    isAuthenticated,
    waitUntilReady,
    loginWithGoogle,
    logout,
    clearError,
  };
});
