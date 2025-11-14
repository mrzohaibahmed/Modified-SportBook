"use client";

import { createContext, useContext, useState, useEffect } from "react";
import { auth } from "@/lib/firebase";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
} from "firebase/auth";

// Password reset
import { sendPasswordResetEmail } from "firebase/auth"


const AuthContext = createContext(undefined);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // ✅ Helper: Sync user to MongoDB
  const saveUserToMongo = async (userData) => {
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(userData),
      });

      if (!res.ok) {
        console.error("MongoDB Sync Failed:", await res.text());
      }
    } catch (err) {
      console.error("MongoDB Sync Error:", err);
    }
  };

  // ✅ Helper: Fetch user role/details from MongoDB
  const fetchUserFromMongo = async (uid) => {
    try {
      const res = await fetch(`/api/users/${uid}`);
      if (res.ok) {
        return await res.json();
      } else {
        console.warn("User not found in MongoDB");
        return null;
      }
    } catch (err) {
      console.error("Fetch user from MongoDB failed:", err);
      return null;
    }
  };

  // 🟢 Signup with Firebase + MongoDB
  const signup = async ({ email, password, name, role }) => {
    setIsLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(userCredential.user, { displayName: name });

      const firebaseUser = userCredential.user;
      const newUser = {
        uid: firebaseUser.uid,
        name,
        email,
        role,
      };

      // ✅ Save user to MongoDB
      await saveUserToMongo(newUser);

      // ✅ Update local state
      setUser(newUser);
      localStorage.setItem("sportbook_user", JSON.stringify(newUser));
      localStorage.setItem("userRole", role);

      return newUser;
    } catch (error) {
      console.error("Signup Error:", error);
      throw new Error(error.message || "Signup failed");
    } finally {
      setIsLoading(false);
    }
  };

  // 🟡 Login with Firebase + MongoDB sync
  const login = async ({ email, password }) => {
    setIsLoading(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const firebaseUser = userCredential.user;

      // ✅ Fetch role/details from MongoDB
      const userFromDb = await fetchUserFromMongo(firebaseUser.uid);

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
      throw new Error(error.message || "Login failed");
    } finally {
      setIsLoading(false);
    }
  };

  // 🔴 Logout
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
  // 🟠 Password Reset

  // 🟣 Password Reset
const resetPassword = async (email) => {
  try {
    await sendPasswordResetEmail(auth, email)
    alert("Password reset email sent! Check your inbox.")
  } catch (error) {
    console.error("Password Reset Error:", error)
    alert(error.message || "Failed to send reset email.")
  }
}




  // 🔄 Check for Firebase session on mount
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        // Fetch latest user data from MongoDB
        const mongoUser = await fetchUserFromMongo(firebaseUser.uid);

        const userData = {
          uid: firebaseUser.uid,
          name: firebaseUser.displayName || mongoUser?.name,
          email: firebaseUser.email,
          role: mongoUser?.role || localStorage.getItem("userRole") || "player",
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

  return (
    <AuthContext.Provider value={{ user, login, signup, logout, resetPassword, isLoading }}>
      {!isLoading && children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
