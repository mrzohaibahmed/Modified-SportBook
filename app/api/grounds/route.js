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

    const newGround = await Ground.create({
      ownerId,
      name,
      description,
      address,
      pricePerHour,
      numberOfCourts,
      sportType,
      images,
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
    const { id, ...updateData } = body;

    if (!id) {
      return NextResponse.json(
        { message: "Ground ID is required" },
        { status: 400 }
      );
    }

    const updatedGround = await Ground.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    });

    if (!updatedGround) {
      return NextResponse.json(
        { message: "Ground not found" },
        { status: 404 }
      );
    }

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
    const deletedGround = await Ground.findByIdAndDelete(id);

    if (!deletedGround) {
      console.log("❌ Ground not found with ID:", id);
      return NextResponse.json(
        { message: "Ground not found" },
        { status: 404 }
      );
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
