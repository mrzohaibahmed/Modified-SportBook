import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";
import { getAdminAuth } from "@/lib/firebase-admin";
import { dynamic, jsonNoStore } from "@/lib/api-no-store";
import { requireAdmin, AuthError } from "@/lib/auth/server-auth";
import { reportError } from "@/lib/monitoring";

export { dynamic };

// PATCH /api/admin/users/:id   (id = the user's MongoDB _id)
// Body: { suspended: boolean, reason?: string }
//
// Suspending blocks the account on every signed-in API call immediately
// (lib/auth/server-auth.js checks the flag on each request), disables the
// Firebase login and signs the user out of all devices.
export async function PATCH(request, { params }) {
  try {
    const { uid: adminUid } = await requireAdmin(request);
    const { id } = params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return jsonNoStore({ message: "Invalid user id" }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));
    if (typeof body.suspended !== "boolean") {
      return jsonNoStore({ message: "suspended (boolean) is required" }, { status: 400 });
    }
    const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 500) : "";

    await connectToDatabase();
    const target = await User.findById(id).lean();
    if (!target) return jsonNoStore({ message: "User not found" }, { status: 404 });
    if (target.uid === adminUid) {
      return jsonNoStore({ message: "You can't suspend your own account." }, { status: 400 });
    }
    if (target.role === "admin") {
      return jsonNoStore({ message: "Admin accounts can't be suspended here." }, { status: 400 });
    }

    const update = body.suspended
      ? { $set: { suspended: true, suspendedAt: new Date(), suspendedReason: reason } }
      : { $set: { suspended: false }, $unset: { suspendedAt: 1, suspendedReason: 1 } };
    const updated = await User.findByIdAndUpdate(id, update, { new: true }).lean();

    // Best effort: the MongoDB flag already blocks the account; these also
    // stop the user signing in to Firebase and end existing sessions.
    try {
      const auth = getAdminAuth();
      await auth.updateUser(target.uid, { disabled: body.suspended });
      if (body.suspended) await auth.revokeRefreshTokens(target.uid);
    } catch (error) {
      if (error?.code !== "auth/user-not-found") {
        reportError(error, { message: "Could not update Firebase login for suspended user", userId: id });
      }
    }

    return jsonNoStore(
      {
        message: body.suspended ? "Account suspended." : "Account reactivated.",
        user: { id: String(updated._id), status: updated.suspended ? "suspended" : "active" },
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return jsonNoStore({ message: error.message }, { status: error.status });
    }
    reportError(error, { message: "Error updating user suspension" });
    return jsonNoStore({ message: "Failed to update user" }, { status: 500 });
  }
}
