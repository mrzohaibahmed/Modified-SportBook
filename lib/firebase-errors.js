export function getFirebaseErrorMessage(error) {
  const code = error?.code || ""

  switch (code) {
    case "auth/email-already-in-use":
      return "This email address is already registered."

    case "auth/invalid-email":
      return "Please enter a valid email address."

    case "auth/user-not-found":
      return "No account found with this email."

    case "auth/wrong-password":
      return "Incorrect password. Please try again."

    case "auth/weak-password":
      return "Password should be at least 6 characters."

    case "auth/too-many-requests":
      return "Too many attempts. Please try again later."

    default:
      return "Something went wrong. Please try again."
  }
}
