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
    if (code === "auth/user-disabled") {
      return { general: "This account has been disabled. Please contact support." }
    }
    if (code === "auth/network-request-failed") {
      return { general: "Network error. Check your connection and try again." }
    }
    if (code.startsWith("auth/")) {
      return { general: "Login failed. Please try again." }
    }
    // Not a Firebase sign-in error (e.g. the account couldn't be loaded or the
    // email isn't verified yet): show the real reason, not "wrong password".
    return { general: err?.message || "Login failed. Please try again." }
  }

  if (type === "signup") {
    if (code === "auth/email-already-in-use") {
      return { email: "This email is already registered. Please log in or use a different email." }
    }
    if (code === "auth/weak-password") {
      return { password: "Password should be at least 6 characters" }
    }
    if (code === "auth/password-does-not-meet-requirements") {
      // Firebase can include a list like:
      // "Missing password requirements: [Password must contain ...]"
      const raw = String(err?.message || "")
      const m = raw.match(/\[([^\]]+)\]/)
      const items = m?.[1]
        ? m[1]
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : []
      if (items.length) {
        const friendly = items
          .map((s) =>
            s
              .replace(/^Password must contain\s*/i, "")
              .replace(/character$/i, "letter")
          )
          .join(", ")
        return { password: `Use a stronger password. Add: ${friendly}.` }
      }
      return {
        password:
          "Use a stronger password. It must include an uppercase letter, a lowercase letter, and a special character.",
      }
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
