export function mapAuthError(err, type = "login") {
  const code = err?.code || ""

  if (type === "login") {
    if (code === "auth/invalid-credential") {
      return { general: "Invalid email or password" }
    }
    if (code === "auth/user-not-found") {
      return { email: "Email does not exist" }
    }
    if (code === "auth/wrong-password") {
      return { password: "Incorrect password" }
    }
    if (code === "auth/invalid-email") {
      return { email: "Invalid email format" }
    }
    if (code === "auth/too-many-requests") {
      return { general: "Too many attempts. Try again later" }
    }
    return { general: "Invalid email or password" }
  }

  if (type === "signup") {
    if (code === "auth/email-already-in-use") {
      return { email: "This email is already registered. Please log in or use a different email." }
    }
    if (code === "auth/weak-password") {
      return { password: "Password should be at least 6 characters" }
    }
    if (code === "auth/invalid-email") {
      return { email: "Invalid email format" }
    }
    const msg = String(err?.message || "").toLowerCase()
    if (msg.includes("email-already-in-use") || msg.includes("already in use")) {
      return { email: "This email is already registered. Please log in or use a different email." }
    }
    return { general: err?.message || "Signup failed. Please try again." }
  }

  return { general: "Something went wrong" }
}
