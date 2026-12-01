// Login errors must say what actually went wrong: only real credential
// failures may show "Invalid email or password".
import { describe, it, expect } from "vitest"
import { mapAuthError } from "@/lib/mapAuthError"

const err = (message, code) => Object.assign(new Error(message), code ? { code } : {})

describe("mapAuthError (login)", () => {
  it("keeps the credential message for Firebase credential errors", () => {
    expect(mapAuthError(err("Firebase: Error (auth/invalid-credential).", "auth/invalid-credential"), "login")).toEqual({
      general: "Invalid email or password",
    })
  })

  it("shows the real reason when the account could not be loaded", () => {
    expect(mapAuthError(err("This account has been suspended. Please contact support."), "login")).toEqual({
      general: "This account has been suspended. Please contact support.",
    })
    expect(mapAuthError(err("Invalid or expired authentication token."), "login")).toEqual({
      general: "Invalid or expired authentication token.",
    })
  })

  it("shows the email-verification message as is", () => {
    const m = "Please verify your email first. Check your inbox for the verification link."
    expect(mapAuthError(err(m), "login")).toEqual({ general: m })
  })

  it("maps network and disabled-account errors", () => {
    expect(mapAuthError(err("x", "auth/network-request-failed"), "login").general).toMatch(/network/i)
    expect(mapAuthError(err("x", "auth/user-disabled"), "login").general).toMatch(/disabled/i)
  })

  it("never shows a raw Firebase message for unknown auth codes", () => {
    expect(mapAuthError(err("Firebase: Error (auth/something-new).", "auth/something-new"), "login")).toEqual({
      general: "Login failed. Please try again.",
    })
  })
})
