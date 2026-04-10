// import { NextResponse } from "next/server";
// import { connectToDatabase } from "@/lib/mongodb"
// import Ground from "@/models/Ground";

// export async function GET(request) {
//   await dbConnect();
//   const { searchParams } = new URL(request.url);
//   const ownerId = searchParams.get("ownerId");

//   const query = ownerId ? { ownerId } : {};
//   const grounds = await Ground.find(query);
//   return NextResponse.json(grounds);
// }

// export async function POST(request) {
//   await connectToDatabase();
//   const body = await request.json();
//   const {
//     ownerId,
//     name,
//     description,
//     address,
//     pricePerHour,
//     numberOfCourts,
//     sportType,
//     images,
//   } = body;

//   if (!ownerId || !name || !address || !pricePerHour || !sportType) {
//     return NextResponse.json({ message: "Missing required fields" }, { status: 400 });
//   }

//   const newGround = new Ground({
//     ownerId,
//     name,
//     description,
//     address,
//     pricePerHour,
//     numberOfCourts,
//     sportType,
//     images,
//   });

//   await newGround.save();
//   return NextResponse.json(
//     { message: "Ground added successfully", ground: newGround },
//     { status: 201 }
//   );
// }


// app/api/grounds/route.js
// import { NextResponse } from "next/server";
// import { connectToDatabase } from "@/lib/mongodb";
// import Ground from "@/models/Ground";

// export async function GET(request) {
//   await connectToDatabase();
//   const { searchParams } = new URL(request.url);
//   const ownerId = searchParams.get("ownerId");
//   const query = ownerId ? { ownerId } : {};
//   const grounds = await Ground.find(query);
//   return NextResponse.json(grounds);
// }

// export async function POST(request) {
//   await connectToDatabase();

//   try {
//     const body = await request.json();
//     console.log("📩 Received Ground Data:", body); // ✅ Debug log

//     const {
//       ownerId,
//       name,
//       description,
//       address,
//       pricePerHour,
//       numberOfCourts,
//       sportType,
//       images,
//     } = body;

//     // ✅ Validate all required fields
//     if (!ownerId || !name || !address || !pricePerHour || !sportType) {
//       console.log("❌ Missing fields:", {
//         ownerId,
//         name,
//         address,
//         pricePerHour,
//         sportType,
//       });
//       return NextResponse.json(
//         { message: "Missing required fields" },
//         { status: 400 }
//       );
//     }

//     const newGround = new Ground({
//       ownerId,
//       name,
//       description,
//       address,
//       pricePerHour,
//       numberOfCourts,
//       sportType,
//       images,
//     });

//     await newGround.save();

//     return NextResponse.json(
//       { message: "Ground added successfully", ground: newGround },
//       { status: 201 }
//     );
//   } catch (error) {
//     console.error("❌ Error in POST /api/grounds:", error);
//     return NextResponse.json(
//       { message: "Server error", error: error.message },
//       { status: 500 }
//     );
//   }
// }



// import { NextResponse } from "next/server";
// import { connectToDatabase } from "@/lib/mongodb";
// import Ground from "@/models/Ground";

// export async function GET(request) {
//   await connectToDatabase();
//   const { searchParams } = new URL(request.url);
//   const ownerId = searchParams.get("ownerId");
//   const query = ownerId ? { ownerId } : {};
//   const grounds = await Ground.find(query);
//   return NextResponse.json(grounds);
// }

// export async function POST(request) {
//   await connectToDatabase();

//   try {
//     const body = await request.json();
//     console.log("📩 Received Ground Data:", body);

//     const {
//       ownerId,
//       name,
//       description,
//       address,
//       pricePerHour,
//       numberOfCourts,
//       sportType,
//       images,
//     } = body;

//     if (!ownerId || !name || !address || !pricePerHour || !sportType) {
//       console.log("❌ Missing fields:", {
//         ownerId,
//         name,
//         address,
//         pricePerHour,
//         sportType,
//       });
//       return NextResponse.json(
//         { message: "Missing required fields" },
//         { status: 400 }
//       );
//     }

//     const newGround = new Ground({
//       ownerId,
//       name,
//       description,
//       address,
//       pricePerHour,
//       numberOfCourts,
//       sportType,
//       images,
//     });

//     await newGround.save();

//     return NextResponse.json(
//       { message: "Ground added successfully", ground: newGround },
//       { status: 201 }
//     );
//   } catch (error) {
//     console.error("❌ Error in POST /api/grounds:", error);
//     return NextResponse.json(
//       { message: "Server error", error: error.message },
//       { status: 500 }
//     );
//   }
// }

// // ✅ DELETE handler (add this below POST)
// export async function DELETE(request) {
//   try {
//     await connectToDatabase();

//     const { searchParams } = new URL(request.url);
//     const id = searchParams.get("id");

//     if (!id) {
//       return NextResponse.json(
//         { message: "Ground ID is required" },
//         { status: 400 }
//       );
//     }

//     const deletedGround = await Ground.findByIdAndDelete(id);

//     if (!deletedGround) {
//       return NextResponse.json(
//         { message: "Ground not found" },
//         { status: 404 }
//       );
//     }

//     return NextResponse.json(
//       { message: "Ground deleted successfully" },
//       { status: 200 }
//     );
//   } catch (error) {
//     console.error("❌ Error deleting ground:", error);
//     return NextResponse.json(
//       { message: "Server error", error: error.message },
//       { status: 500 }
//     );
//   }
// }


// import { NextResponse } from "next/server";
// import { connectToDatabase } from "@/lib/mongodb";
// import Ground from "@/models/Ground";

// // ✅ GET - Fetch grounds
// export async function GET(request) {
//   await connectToDatabase();
//   const { searchParams } = new URL(request.url);
//   const ownerId = searchParams.get("ownerId");
//   const query = ownerId ? { ownerId } : {};
//   const grounds = await Ground.find(query);
//   return NextResponse.json(grounds);
// }

// // ✅ POST - Add a new ground
// export async function POST(request) {
//   await connectToDatabase();

//   try {
//     const body = await request.json();
//     const {
//       ownerId,
//       name,
//       description,
//       address,
//       pricePerHour,
//       numberOfCourts,
//       sportType,
//       images,
//     } = body;

//     if (!ownerId || !name || !address || !pricePerHour || !sportType) {
//       return NextResponse.json(
//         { message: "Missing required fields" },
//         { status: 400 }
//       );
//     }

//     const newGround = new Ground({
//       ownerId,
//       name,
//       description,
//       address,
//       pricePerHour,
//       numberOfCourts,
//       sportType,
//       images,
//     });

//     await newGround.save();

//     return NextResponse.json(
//       { message: "Ground added successfully", ground: newGround },
//       { status: 201 }
//     );
//   } catch (error) {
//     console.error("❌ Error in POST /api/grounds:", error);
//     return NextResponse.json(
//       { message: "Server error", error: error.message },
//       { status: 500 }
//     );
//   }
// }

// // ✅ PUT - Edit an existing ground
// export async function PUT(request) {
//   try {
//     await connectToDatabase();
//     const body = await request.json();
//     const { id, ...updateData } = body;

//     if (!id) {
//       return NextResponse.json({ message: "Ground ID is required" }, { status: 400 });
//     }

//     const updatedGround = await Ground.findByIdAndUpdate(id, updateData, {
//       new: true,
//     });

//     if (!updatedGround) {
//       return NextResponse.json({ message: "Ground not found" }, { status: 404 });
//     }

//     return NextResponse.json(
//       { message: "Ground updated successfully", ground: updatedGround },
//       { status: 200 }
//     );
//   } catch (error) {
//     console.error("❌ Error updating ground:", error);
//     return NextResponse.json(
//       { message: "Server error", error: error.message },
//       { status: 500 }
//     );
//   }
// }

// // ✅ DELETE - Delete a ground
// export async function DELETE(request) {
//   try {
//     await connectToDatabase();
//     const { searchParams } = new URL(request.url);
//     const id = searchParams.get("id");

//     if (!id) {
//       return NextResponse.json(
//         { message: "Ground ID is required" },
//         { status: 400 }
//       );
//     }

//     const deletedGround = await Ground.findByIdAndDelete(id);

//     if (!deletedGround) {
//       return NextResponse.json(
//         { message: "Ground not found" },
//         { status: 404 }
//       );
//     }

//     return NextResponse.json(
//       { message: "Ground deleted successfully" },
//       { status: 200 }
//     );
//   } catch (error) {
//     console.error("❌ Error deleting ground:", error);
//     return NextResponse.json(
//       { message: "Server error", error: error.message },
//       { status: 500 }
//     );
//   }
// }




import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Ground from "@/models/Ground";
import Booking from "@/models/Booking";

const LAHORE_LAT_MIN = 31.15;
const LAHORE_LAT_MAX = 31.75;
const LAHORE_LNG_MIN = 74.10;
const LAHORE_LNG_MAX = 74.60;

function isLahoreAddress(address = "", latitude, longitude) {
  const textMatch = /lahore/i.test(String(address));
  const lat = Number(latitude);
  const lng = Number(longitude);
  const coordsMatch =
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= LAHORE_LAT_MIN &&
    lat <= LAHORE_LAT_MAX &&
    lng >= LAHORE_LNG_MIN &&
    lng <= LAHORE_LNG_MAX;
  return textMatch || coordsMatch;
}

// ✅ GET - Fetch all grounds or owner-specific grounds
export async function GET(request) {
  try {
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const ownerId = searchParams.get("ownerId");
    const id = searchParams.get("id");

    if (id) {
      const ground = await Ground.findById(id);
      if (!ground) {
        return NextResponse.json({ message: "Ground not found" }, { status: 404 });
      }
      return NextResponse.json(ground, { status: 200 });
    }

    const query = ownerId ? { ownerId } : {};
    const grounds = await Ground.find(query);

    return NextResponse.json(grounds, { status: 200 });
  } catch (error) {
    console.error("❌ Error fetching grounds:", error);
    return NextResponse.json(
      { message: "Failed to fetch grounds", error: error.message },
      { status: 500 }
    );
  }
}

// ✅ POST - Add a new ground
export async function POST(request) {
  try {
    await connectToDatabase();

    const body = await request.json();
    const {
      ownerId,
      name,
      description,
      address,
      latitude,
      longitude,
      pricePerHour,
      numberOfCourts,
      sportType,
      images,
    } = body;

    if (!ownerId || !name || !address || !pricePerHour || !sportType) {
      return NextResponse.json(
        { message: "Missing required fields" },
        { status: 400 }
      );
    }

    if (!isLahoreAddress(address, latitude, longitude)) {
      return NextResponse.json(
        { message: "Only Lahore addresses are allowed." },
        { status: 400 }
      );
    }

    const newGround = await Ground.create({
      ownerId,
      name,
      description,
      address,
      latitude,
      longitude,
      pricePerHour,
      numberOfCourts,
      sportType,
      images,
      // New grounds must be approved by admin before going live
      isActive: false,
    });

    return NextResponse.json(
      { message: "Ground added successfully", ground: newGround },
      { status: 201 }
    );
  } catch (error) {
    console.error("❌ Error adding ground:", error);
    return NextResponse.json(
      { message: "Server error", error: error.message },
      { status: 500 }
    );
  }
}

// ✅ PUT - Update an existing ground
export async function PUT(request) {
  try {
    await connectToDatabase();

    const body = await request.json();
    const { id, ownerId: bodyOwnerId, ...rest } = body;

    if (!id) {
      return NextResponse.json(
        { message: "Ground ID is required" },
        { status: 400 }
      );
    }

    const existing = await Ground.findById(id);
    if (!existing) {
      return NextResponse.json({ message: "Ground not found" }, { status: 404 });
    }

    if (bodyOwnerId && bodyOwnerId !== existing.ownerId) {
      return NextResponse.json(
        { message: "Unauthorized: cannot update another owner's ground" },
        { status: 403 }
      );
    }

    const patch = {};
    const assignIfValid = (key, val, predicate) => {
      if (val === undefined) return;
      if (predicate(val)) patch[key] = val;
    };

    assignIfValid("name", rest.name, (v) => typeof v === "string" && v.trim().length > 0);
    if (rest.description !== undefined) patch.description = rest.description;
    assignIfValid("address", rest.address, (v) => typeof v === "string" && v.trim().length > 0);
    if (typeof rest.latitude === "number" && Number.isFinite(rest.latitude)) patch.latitude = rest.latitude;
    if (typeof rest.longitude === "number" && Number.isFinite(rest.longitude)) patch.longitude = rest.longitude;
    if (typeof rest.pricePerHour === "number" && Number.isFinite(rest.pricePerHour) && rest.pricePerHour > 0) {
      patch.pricePerHour = rest.pricePerHour;
    }
    const nCourts = Number(rest.numberOfCourts);
    if (rest.numberOfCourts !== undefined && Number.isFinite(nCourts) && nCourts >= 1) {
      patch.numberOfCourts = Math.floor(nCourts);
    }
    assignIfValid("sportType", rest.sportType, (v) => typeof v === "string" && v.trim().length > 0);
    if (Array.isArray(rest.images)) patch.images = rest.images;

    const nextAddress = patch.address ?? existing.address;
    const nextLatitude = patch.latitude ?? existing.latitude;
    const nextLongitude = patch.longitude ?? existing.longitude;
    if (!isLahoreAddress(nextAddress, nextLatitude, nextLongitude)) {
      return NextResponse.json(
        { message: "Only Lahore addresses are allowed." },
        { status: 400 }
      );
    }

    if (Object.keys(patch).length === 0) {
      return NextResponse.json(
        { message: "No valid fields to update", ground: existing },
        { status: 200 }
      );
    }

    const updatedGround = await Ground.findByIdAndUpdate(
      id,
      { $set: patch },
      { new: true, runValidators: true }
    );

    return NextResponse.json(
      { message: "Ground updated successfully", ground: updatedGround },
      { status: 200 }
    );
  } catch (error) {
    console.error("❌ Error updating ground:", error);
    return NextResponse.json(
      { message: "Server error", error: error.message },
      { status: 500 }
    );
  }
}

// ✅ DELETE - Delete a ground by ID (via query param)
export async function DELETE(request) {
  try {
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    
    console.log("🔍 DELETE request received with ID:", id); // Debug log

    if (!id) {
      console.log("❌ No ID provided in DELETE request");
      return NextResponse.json(
        { message: "Ground ID is required" },
        { status: 400 }
      );
    }

    console.log("🔄 Attempting to delete ground with ID:", id);

    const existingGround = await Ground.findById(id);
    if (!existingGround) {
      return NextResponse.json({ message: "Ground not found" }, { status: 404 });
    }

    const bookingCount = await Booking.countDocuments({
      groundId: id,
      status: { $nin: ["cancelled"] },
    });
    if (bookingCount > 0) {
      return NextResponse.json(
        { message: "Cannot delete ground with active bookings" },
        { status: 400 }
      );
    }

    const deletedGround = await Ground.findByIdAndDelete(id);

    if (!deletedGround) {
      return NextResponse.json({ message: "Ground not found" }, { status: 404 });
    }

    console.log("✅ Ground deleted successfully:", deletedGround._id);
    return NextResponse.json(
      { message: "Ground deleted successfully" },
      { status: 200 }
    );
  } catch (error) {
    console.error("❌ Error deleting ground:", error);
    return NextResponse.json(
      { message: "Server error", error: error.message },
      { status: 500 }
    );
  }
}
