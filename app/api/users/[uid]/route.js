// app/api/users/[uid]/route.js
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";
import { requireOwnership, AuthError } from "@/lib/auth/server-auth";
import Booking from "@/models/Booking";
import Ground from "@/models/Ground";
import Review from "@/models/Review";
import Conversation from "@/models/Conversation";
import Reservation from "@/models/Reservation";
import { getAdminAuth, getAdminBucket } from "@/lib/firebase-admin";
import { getLocalDateString } from "@/lib/booking-datetime";
import { reportError } from "@/lib/monitoring";

// A user may read their own profile; an admin may read anyone's.
export async function GET(req, { params }) {
  try {
    const { uid } = params;
    await requireOwnership(req, uid);
    await connectToDatabase();
    const user = await User.findOne({ uid }).lean();
    if (!user) return new Response(JSON.stringify({ message: "User not found" }), { status: 404 });
    return new Response(JSON.stringify(user), { status: 200 });
  } catch (error) {
    if (error instanceof AuthError) {
      return new Response(JSON.stringify({ message: error.message }), { status: error.status });
    }
    console.error("GET /api/users/[uid] error:", error);
    return new Response(JSON.stringify({ message: "Failed to load user" }), { status: 500 });
  }
}

/** Update profile fields that are allowed to change (name only; email is immutable here). */
export async function PATCH(req, { params }) {
  try {
    const { uid } = params;
    await requireOwnership(req, uid);

    const body = await req.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";

    if (!name) {
      return new Response(JSON.stringify({ message: "Name is required" }), { status: 400 });
    }

    await connectToDatabase();
    const updated = await User.findOneAndUpdate(
      { uid },
      { $set: { name } },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) {
      return new Response(JSON.stringify({ message: "User not found" }), { status: 404 });
    }

    return new Response(JSON.stringify(updated), { status: 200 });
  } catch (error) {
    if (error instanceof AuthError) {
      return new Response(JSON.stringify({ message: error.message }), { status: error.status });
    }
    console.error("PATCH /api/users/[uid] error:", error);
    return new Response(JSON.stringify({ message: "Failed to update user" }), { status: 500 });
  }
}

const DELETED_NAME = "Deleted user";
const ACTIVE_BOOKING = { status: { $in: ["confirmed", "pending"] } };

/**
 * DELETE /api/users/:uid -- delete your own account (or an admin deleting one).
 *
 * Personal data is erased (name, email, CNIC and documents, Firebase login).
 * Bookings and payment records are KEPT, anonymised, because they are
 * financial records the business must retain; they only reference the
 * account by its id. Owners' grounds are taken offline.
 */
export async function DELETE(req, { params }) {
  try {
    const { uid } = params;
    await requireOwnership(req, uid);
    await connectToDatabase();

    const user = await User.findOne({ uid }).lean();
    if (!user) return new Response(JSON.stringify({ message: "User not found" }), { status: 404 });
    if (user.role === "admin") {
      return new Response(JSON.stringify({ message: "Admin accounts can't be deleted here." }), { status: 400 });
    }

    const today = getLocalDateString();
    const upcomingAsPlayer = await Booking.countDocuments({ playerId: uid, date: { $gte: today }, ...ACTIVE_BOOKING });
    if (upcomingAsPlayer > 0) {
      return new Response(
        JSON.stringify({ message: "Please cancel your upcoming bookings before deleting your account." }),
        { status: 409 }
      );
    }
    const upcomingOnOwnGrounds = await Booking.countDocuments({ ownerId: uid, date: { $gte: today }, ...ACTIVE_BOOKING });
    if (upcomingOnOwnGrounds > 0) {
      return new Response(
        JSON.stringify({
          message: "Your grounds still have upcoming bookings. Contact support to close your account.",
        }),
        { status: 409 }
      );
    }

    // Erase personal data but keep the record so bookings stay consistent.
    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          name: DELETED_NAME,
          email: `deleted-${user._id}@deleted.invalid`,
          favoriteGrounds: [],
          suspended: true,
          deletedAt: new Date(),
        },
        $unset: { cnic: 1, cnicFrontImage: 1, cnicBackImage: 1 },
      }
    );
    await Promise.all([
      Review.updateMany({ playerId: uid }, { $set: { playerName: DELETED_NAME } }),
      Conversation.updateMany({ playerId: uid }, { $set: { playerName: DELETED_NAME } }),
      Conversation.updateMany({ ownerId: uid }, { $set: { ownerName: DELETED_NAME } }),
      Reservation.deleteMany({ playerId: uid }),
      Ground.updateMany(
        { ownerId: uid },
        { $set: { isActive: false }, $unset: { businessRegistrationCertificate: 1, utilityBillCopy: 1 } }
      ),
    ]);

    // Best effort: remove private files and the Firebase login.
    try {
      const bucket = getAdminBucket();
      await Promise.all([
        bucket.deleteFiles({ prefix: `owners/${uid}/` }),
        bucket.deleteFiles({ prefix: `grounds/${uid}/documents/` }),
      ]);
    } catch (error) {
      reportError(error, { message: "Could not delete stored files for deleted account", uid });
    }
    try {
      await getAdminAuth().deleteUser(uid);
    } catch (error) {
      if (error?.code !== "auth/user-not-found") {
        reportError(error, { message: "Could not delete Firebase login for deleted account", uid });
      }
    }

    return new Response(JSON.stringify({ message: "Your account has been deleted." }), { status: 200 });
  } catch (error) {
    if (error instanceof AuthError) {
      return new Response(JSON.stringify({ message: error.message }), { status: error.status });
    }
    reportError(error, { message: "DELETE /api/users/[uid] failed" });
    return new Response(JSON.stringify({ message: "Failed to delete account" }), { status: 500 });
  }
}
