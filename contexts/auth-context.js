"use client";

import { createContext, useContext, useState, useEffect, useRef } from "react";
import { auth } from "@/lib/firebase";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  sendPasswordResetEmail,
  sendEmailVerification,
  deleteUser,
} from "firebase/auth";
import { showError, showSuccess } from "@/lib/toast";
import { authFetch, getAuthToken } from "@/lib/api-client";
import { uploadCnicImage, dataUrlToBlob } from "@/lib/storage-upload";

const AuthContext = createContext(undefined);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const signupInProgressRef = useRef(false);

  // 📧 Send verification email
  const sendVerificationEmailSafely = async (firebaseUser) => {
    try {
      // Check if window is available (client-side only)
      if (typeof window === "undefined") {
        console.error("sendEmailVerification can only be called on the client side");
        return false;
      }

      const actionCodeSettings = {
        url: `${window.location.origin}/login`,
        handleCodeInApp: false,
      };

      await sendEmailVerification(firebaseUser, actionCodeSettings);
      return true;
    } catch (err) {
      console.error("Verification email failed:", err);
      // Provide more specific error information
      if (err.code === "auth/too-many-requests") {
        console.error("Too many verification emails sent. Please wait before requesting another.");
      }
      return false;
    }
  };

  // ✅ Save user to MongoDB
  const saveUserToMongo = async (userData) => {
    const res = await authFetch("/api/users", {
      method: "POST",
      body: JSON.stringify(userData),
    });

    if (!res.ok) {
      let detail = "Failed to save user in MongoDB";
      try {
        const errBody = await res.json();
        if (errBody?.message) detail = errBody.message;
      } catch {
        // ignore non-JSON body
      }
      throw new Error(detail);
    }

    return res.json();
  };

  // Creates the MongoDB profile for a just-created (not yet verified)
  // Firebase user. Uses the new user's own token directly rather than
  // authFetch(): onAuthStateChanged signs unverified users out as soon as
  // they appear, so auth.currentUser may already be null here.
  const createProfileForNewUser = async (firebaseUser, profile) => {
    const token = await firebaseUser.getIdToken();
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(profile),
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      const error = new Error(errBody?.message || "Failed to create your account. Please try again.");
      error.status = res.status;
      throw error;
    }
    return res.json();
  };

  const clearLegacyPendingSignup = () => {
    [
      "pending_user_role",
      "pending_user_name",
      "pending_user_cnic",
      "pending_user_cnic_front",
      "pending_user_cnic_back",
    ].forEach((key) => localStorage.removeItem(key));
  };

  // ✅ Fetch user from MongoDB
  const fetchUserFromMongo = async (uid) => {
    try {
      const res = await authFetch(`/api/users/${uid}`);
      if (res.ok) return await res.json();
      return null;
    } catch {
      return null;
    }
  };

  // 🟢 SIGNUP
  const signup = async ({ email, password, name, role, cnic, cnicFrontImage, cnicBackImage }) => {
    setIsLoading(true);
    // The new account is unverified; keep the session listener from signing
    // it out until signup has finished uploading and creating the profile.
    signupInProgressRef.current = true;
    try {
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      await updateProfile(userCredential.user, { displayName: name });

      const firebaseUser = userCredential.user;

      // Create the MongoDB profile (role, owner CNIC documents) right away,
      // server-side. Previously this waited in this browser's localStorage
      // until the first verified login, so verifying and logging in on
      // another device silently turned owners into players.
      try {
        let ownerFields = {};
        if (role === "owner") {
          // CNIC photos go straight to private Firebase Storage; only their
          // storage paths are saved in the profile.
          const [frontPath, backPath] = await Promise.all([
            uploadCnicImage(dataUrlToBlob(cnicFrontImage), firebaseUser.uid, "front"),
            uploadCnicImage(dataUrlToBlob(cnicBackImage), firebaseUser.uid, "back"),
          ]);
          ownerFields = { cnic, cnicFrontImage: frontPath, cnicBackImage: backPath };
        }
        await createProfileForNewUser(firebaseUser, { name, role, ...ownerFields });
      } catch (profileError) {
        // 409 = an older profile with this email exists (e.g. the user
        // re-registered after their previous Firebase account was deleted).
        // The server only re-links it once the email is verified, which the
        // first verified login does automatically -- so keep this account.
        if (profileError.status !== 409) {
          // Otherwise don't leave a Firebase account without a profile
          // behind -- remove it so the user can simply sign up again.
          try {
            await deleteUser(firebaseUser);
          } catch {
            // ignore; the login flow can still create the profile later
          }
          throw profileError;
        }
      }

      // Send verification email
      const sent = await sendVerificationEmailSafely(firebaseUser);
      if (!sent) {
        await signOut(auth);
        throw new Error("Failed to send verification email. Please try again.");
      }

      clearLegacyPendingSignup();

      // Force logout until verification
      await signOut(auth);

      return {
        message: "Verification email sent! Please check your inbox and verify your email before logging in.",
        verificationSent: true,
        email: email,
      };
    } catch (error) {
      console.error("Signup Error:", error);
      // Clean up on error
      try {
        await signOut(auth);
      } catch (signOutError) {
        // Ignore signout errors
      }
      const wrapped = new Error(error.message || "Signup failed. Please try again.");
      if (error?.code) wrapped.code = error.code;
      throw wrapped;
    } finally {
      signupInProgressRef.current = false;
      setIsLoading(false);
    }
  };

  // 🟡 LOGIN
  const login = async ({ email, password }) => {
    setIsLoading(true);
    let signedIn = false;
    try {
      const userCredential = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );
      signedIn = true;

      const firebaseUser = userCredential.user;

      // ❗ BLOCK if email not verified
      if (!firebaseUser.emailVerified) {
        // Resend verification email
        const sent = await sendVerificationEmailSafely(firebaseUser);
        await signOut(auth);
        const message = sent 
          ? "Please verify your email first. A new verification email has been sent to your inbox."
          : "Please verify your email first. Check your inbox for the verification link.";
        throw new Error(message);
      }

      // The server only accepts tokens whose email is verified. A token
      // minted before the user clicked the verification link still says
      // "unverified", so force a fresh one.
      await firebaseUser.getIdToken(true);

      // Fetch from MongoDB. 404 means no profile yet (accounts from before
      // profiles were created at signup) and is handled below; any other
      // failure is a real error -- surface it instead of guessing a role.
      let userFromDb = null;
      const profileRes = await authFetch(`/api/users/${firebaseUser.uid}`);
      if (profileRes.ok) {
        userFromDb = await profileRes.json();
      } else if (profileRes.status !== 404) {
        const body = await profileRes.json().catch(() => ({}));
        throw new Error(
          body?.message || `Could not load your account (error ${profileRes.status}). Please try again.`
        );
      }

      // Profiles are created at signup. This fallback only covers accounts
      // that signed up before that change (their role may still be waiting
      // in this browser's localStorage).
      if (!userFromDb) {
        const pendingRole =
          localStorage.getItem("pending_user_role") || "player";

        const pendingName =
          localStorage.getItem("pending_user_name") || "";

        const userPayload = {
          uid: firebaseUser.uid,
          name: firebaseUser.displayName || pendingName,
          email: firebaseUser.email,
          role: pendingRole,
        };

        if (pendingRole === "owner") {
          userPayload.cnic = localStorage.getItem("pending_user_cnic") || "";
          userPayload.cnicFrontImage = localStorage.getItem("pending_user_cnic_front") || "";
          userPayload.cnicBackImage = localStorage.getItem("pending_user_cnic_back") || "";
        }

        userFromDb = await saveUserToMongo(userPayload);
        clearLegacyPendingSignup();
      }

      const loggedInUser = {
        uid: firebaseUser.uid,
        name: firebaseUser.displayName || userFromDb?.name,
        email: firebaseUser.email,
        role: userFromDb?.role || "player",
      };

      setUser(loggedInUser);
      localStorage.setItem("sportbook_user", JSON.stringify(loggedInUser));
      localStorage.setItem("userRole", loggedInUser.role);

      return loggedInUser;
    } catch (error) {
      console.error("Login Error:", error);
      // Firebase accepted the password but finishing the login failed: sign
      // back out so the app isn't left logged in with a guessed role.
      if (signedIn && auth.currentUser) {
        try {
          await signOut(auth);
        } catch {
          // ignore
        }
      }
      // Keep Firebase's error code so the form can show the right message.
      const wrapped = new Error(error.message || "Login failed. Please try again.");
      if (error?.code) wrapped.code = error.code;
      throw wrapped;
    } finally {
      setIsLoading(false);
    }
  };

  // 🔴 LOGOUT
  const logout = async () => {
    try {
      await signOut(auth);
      setUser(null);
      localStorage.removeItem("sportbook_user");
      localStorage.removeItem("userRole");
    } catch (error) {
      console.error("Logout Error:", error);
    }
  };

  // 🟣 PASSWORD RESET
  const resetPassword = async (email) => {
    try {
      await sendPasswordResetEmail(auth, email);
      showSuccess("Password reset email sent! Check your inbox.");
      return true;
    } catch (error) {
      console.error("Password Reset Error:", error);
      showError(error?.message || "Failed to send password reset email.");
      return false;
    }
  };

  // 📧 RESEND VERIFICATION EMAIL
  const resendVerificationEmail = async (email, password) => {
    setIsLoading(true);
    try {
      // Sign in temporarily to get the user
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const firebaseUser = userCredential.user;

      // Check if already verified
      if (firebaseUser.emailVerified) {
        await signOut(auth);
        throw new Error("Your email is already verified. You can log in now.");
      }

      // Send verification email
      const sent = await sendVerificationEmailSafely(firebaseUser);
      
      // Sign out after sending
      await signOut(auth);

      if (!sent) {
        throw new Error("Failed to send verification email. Please try again.");
      }

      return {
        message: "Verification email sent! Please check your inbox.",
        verificationSent: true,
      };
    } catch (error) {
      console.error("Resend Verification Error:", error);
      throw new Error(error.message || "Failed to resend verification email.");
    } finally {
      setIsLoading(false);
    }
  };

  // 🔄 SESSION CHECK
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        // ❗ Prevent unverified session (except while signup itself is
        // still uploading documents for the brand-new account)
        if (!firebaseUser.emailVerified) {
          if (signupInProgressRef.current) return;
          await signOut(auth);
          setUser(null);
          setIsLoading(false);
          return;
        }

        const mongoUser = await fetchUserFromMongo(firebaseUser.uid);

        // The session may have changed while the profile was loading (e.g. a
        // failed login signed back out); don't resurrect a stale user.
        if (auth.currentUser?.uid !== firebaseUser.uid) return;

        const userData = {
          uid: firebaseUser.uid,
          name: firebaseUser.displayName || mongoUser?.name,
          email: firebaseUser.email,
          role: mongoUser?.role || "player",
        };

        setUser(userData);
        localStorage.setItem("sportbook_user", JSON.stringify(userData));
      } else {
        setUser(null);
        localStorage.removeItem("sportbook_user");
        localStorage.removeItem("userRole");
      }

      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const updateUserName = async (name) => {
    const firebaseUser = auth.currentUser;
    if (!firebaseUser) {
      throw new Error("You must be signed in to update your profile.");
    }
    const trimmed = String(name).trim();
    if (!trimmed) {
      throw new Error("Name is required.");
    }

    await updateProfile(firebaseUser, { displayName: trimmed });

    const res = await authFetch(`/api/users/${firebaseUser.uid}`, {
      method: "PATCH",
      body: JSON.stringify({ name: trimmed }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || "Failed to save your name.");
    }

    const mongoUser = await res.json();
    const role =
      mongoUser?.role ||
      (typeof window !== "undefined" ? localStorage.getItem("userRole") : null) ||
      "player";
    const userData = {
      uid: firebaseUser.uid,
      name: mongoUser?.name || trimmed,
      email: firebaseUser.email,
      role,
    };
    setUser(userData);
    localStorage.setItem("sportbook_user", JSON.stringify(userData));
    localStorage.setItem("userRole", role);
    return userData;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        signup,
        login,
        logout,
        resetPassword,
        resendVerificationEmail,
        updateUserName,
        isLoading,
        // Exposes the current Firebase ID token for callers that need it
        // directly. Prefer importing authFetch/apiFetch from
        // "@/lib/api-client" for API calls -- this is here for parity and
        // for any non-fetch use (e.g. attaching the token to a WebSocket).
        // Never cache or persist the returned token yourself.
        getIdToken: getAuthToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
