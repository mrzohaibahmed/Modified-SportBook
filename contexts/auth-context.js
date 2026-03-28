// "use client";

// import { createContext, useContext, useState, useEffect } from "react";
// import { auth } from "@/lib/firebase";
// import {
//   createUserWithEmailAndPassword,
//   signInWithEmailAndPassword,
//   signOut,
//   onAuthStateChanged,
//   updateProfile,
// } from "firebase/auth";

// // Password reset
// import { sendPasswordResetEmail } from "firebase/auth"


// const AuthContext = createContext(undefined);

// export function AuthProvider({ children }) {
//   const [user, setUser] = useState(null);
//   const [isLoading, setIsLoading] = useState(true);

//   // ✅ Helper: Sync user to MongoDB
//   const saveUserToMongo = async (userData) => {
//     const res = await fetch("/api/users", {
//       method: "POST",
//       headers: { "Content-Type": "application/json" },
//       body: JSON.stringify(userData),
//     });

//     if (!res.ok) {
//       const errorText = await res.text();
//       console.error("MongoDB Sync Failed:", errorText);
//       throw new Error("Failed to save user in MongoDB");
//     }

//     return res.json();
//   };

//   // ✅ Helper: Fetch user role/details from MongoDB
//   const fetchUserFromMongo = async (uid) => {
//     try {
//       const res = await fetch(`/api/users/${uid}`);
//       if (res.ok) {
//         return await res.json();
//       } else {
//         if (res.status !== 404) {
//           console.warn("Error fetching user from MongoDB:", await res.text());
//         } else {
//           console.warn("User not found in MongoDB");
//         }
//         return null;
//       }
//     } catch (err) {
//       console.error("Fetch user from MongoDB failed:", err);
//       return null;
//     }
//   };

//   // 🟢 Signup with Firebase + MongoDB
//   const signup = async ({ email, password, name, role }) => {
//     setIsLoading(true);
//     try {
//       const userCredential = await createUserWithEmailAndPassword(
//         auth,
//         email,
//         password
//       );
//       await updateProfile(userCredential.user, { displayName: name });

//       const firebaseUser = userCredential.user;
//       const newUser = {
//         uid: firebaseUser.uid,
//         name,
//         email,
//         role,
//       };

//       // ✅ Save user to MongoDB
//       const savedUser = await saveUserToMongo(newUser);

//       // ✅ Use saved user (ensures we keep any defaults from schema)
//       const finalUser = {
//         uid: savedUser.uid,
//         name: savedUser.name || name,
//         email: savedUser.email || email,
//         role: savedUser.role || role,
//       };

//       // ✅ Update local state
//       setUser(finalUser);
//       localStorage.setItem("sportbook_user", JSON.stringify(finalUser));
//       localStorage.setItem("userRole", finalUser.role);

//       return finalUser;
//     } catch (error) {
//       console.error("Signup Error:", error);
//       throw new Error(error.message || "Signup failed");
//     } finally {
//       setIsLoading(false);
//     }
//   };

//   // 🟡 Login with Firebase + MongoDB sync
//   const login = async ({ email, password }) => {
//     setIsLoading(true);
//     try {
//       const userCredential = await signInWithEmailAndPassword(
//         auth,
//         email,
//         password
//       );
//       const firebaseUser = userCredential.user;

//       // ✅ Fetch role/details from MongoDB
//       let userFromDb = await fetchUserFromMongo(firebaseUser.uid);

//       // If user doesn't exist in Mongo (e.g. older accounts), try to create it now
//       if (!userFromDb) {
//         try {
//           const fallbackRole =
//             localStorage.getItem("userRole") || "player";
//           userFromDb = await saveUserToMongo({
//             uid: firebaseUser.uid,
//             name: firebaseUser.displayName || "",
//             email: firebaseUser.email,
//             role: fallbackRole,
//           });
//         } catch (err) {
//           console.error(
//             "Failed to auto-create user in MongoDB after login:",
//             err
//           );
//         }
//       }

//       const loggedInUser = {
//         uid: firebaseUser.uid,
//         name: firebaseUser.displayName || userFromDb?.name,
//         email: firebaseUser.email,
//         role:
//           userFromDb?.role ||
//           localStorage.getItem("userRole") ||
//           "player",
//       };

//       setUser(loggedInUser);
//       localStorage.setItem("sportbook_user", JSON.stringify(loggedInUser));
//       localStorage.setItem("userRole", loggedInUser.role);

//       return loggedInUser;
//     } catch (error) {
//       console.error("Login Error:", error);
//       throw new Error(error.message || "Login failed");
//     } finally {
//       setIsLoading(false);
//     }
//   };

//   // 🔴 Logout
//   const logout = async () => {
//     try {
//       await signOut(auth);
//       setUser(null);
//       localStorage.removeItem("sportbook_user");
//       localStorage.removeItem("userRole");
//     } catch (error) {
//       console.error("Logout Error:", error);
//     }
//   };
//   // 🟠 Password Reset

//   // 🟣 Password Reset
// const resetPassword = async (email) => {
//   try {
//     await sendPasswordResetEmail(auth, email)
//     alert("Password reset email sent! Check your inbox.")
//   } catch (error) {
//     console.error("Password Reset Error:", error)
//     alert(error.message || "Failed to send reset email.")
//   }
// }




//   // 🔄 Check for Firebase session on mount
//   useEffect(() => {
//     const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
//       if (firebaseUser) {
//         // Fetch latest user data from MongoDB
//         const mongoUser = await fetchUserFromMongo(firebaseUser.uid);

//         const userData = {
//           uid: firebaseUser.uid,
//           name: firebaseUser.displayName || mongoUser?.name,
//           email: firebaseUser.email,
//           role: mongoUser?.role || localStorage.getItem("userRole") || "player",
//         };

//         setUser(userData);
//         localStorage.setItem("sportbook_user", JSON.stringify(userData));
//       } else {
//         setUser(null);
//         localStorage.removeItem("sportbook_user");
//         localStorage.removeItem("userRole");
//       }
//       setIsLoading(false);
//     });

//     return () => unsubscribe();
//   }, []);

//   return (
//     <AuthContext.Provider value={{ user, login, signup, logout, resetPassword, isLoading }}>
//       {!isLoading && children}
//     </AuthContext.Provider>
//   );
// }

// export function useAuth() {
//   const context = useContext(AuthContext);
//   if (context === undefined) {
//     throw new Error("useAuth must be used within an AuthProvider");
//   }
//   return context;
// }


"use client";

import { createContext, useContext, useState, useEffect } from "react";
import { auth } from "@/lib/firebase";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  sendPasswordResetEmail,
  sendEmailVerification,
} from "firebase/auth";

const AuthContext = createContext(undefined);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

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
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(userData),
    });

    if (!res.ok) {
      throw new Error("Failed to save user in MongoDB");
    }

    return res.json();
  };

  // ✅ Fetch user from MongoDB
  const fetchUserFromMongo = async (uid) => {
    try {
      const res = await fetch(`/api/users/${uid}`);
      if (res.ok) return await res.json();
      return null;
    } catch {
      return null;
    }
  };

  // 🟢 SIGNUP
  const signup = async ({ email, password, name, role }) => {
    setIsLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      await updateProfile(userCredential.user, { displayName: name });

      const firebaseUser = userCredential.user;

      // Send verification email
      const sent = await sendVerificationEmailSafely(firebaseUser);
      if (!sent) {
        await signOut(auth);
        throw new Error("Failed to send verification email. Please try again.");
      }

      // Save pending data locally until verified login
      localStorage.setItem("pending_user_role", role);
      localStorage.setItem("pending_user_name", name);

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
      throw new Error(error.message || "Signup failed. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // 🟡 LOGIN
  const login = async ({ email, password }) => {
    setIsLoading(true);
    try {
      const userCredential = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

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

      // Fetch from MongoDB
      let userFromDb = await fetchUserFromMongo(firebaseUser.uid);

      // First verified login → create Mongo record
      if (!userFromDb) {
        const pendingRole =
          localStorage.getItem("pending_user_role") || "player";

        const pendingName =
          localStorage.getItem("pending_user_name") || "";

        userFromDb = await saveUserToMongo({
          uid: firebaseUser.uid,
          name: firebaseUser.displayName || pendingName,
          email: firebaseUser.email,
          role: pendingRole,
        });

        localStorage.removeItem("pending_user_role");
        localStorage.removeItem("pending_user_name");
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
      throw new Error(error.message || "Login failed. Please try again.");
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
      alert("Password reset email sent! Check your inbox.");
    } catch (error) {
      console.error("Password Reset Error:", error);
      alert(error.message || "Failed to send password reset email.");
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
        // ❗ Prevent unverified session
        if (!firebaseUser.emailVerified) {
          await signOut(auth);
          setUser(null);
          setIsLoading(false);
          return;
        }

        const mongoUser = await fetchUserFromMongo(firebaseUser.uid);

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

    const res = await fetch(`/api/users/${firebaseUser.uid}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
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
        isLoading 
      }}
    >
      {!isLoading && children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
