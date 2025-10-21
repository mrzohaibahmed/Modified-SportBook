"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "../../contexts/auth-context"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { AddGroundForm } from "@/components/owner/add-ground-form"
import { GroundCard } from "@/components/owner/ground-card"
import { BlockTimeModal } from "@/components/owner/block-time-modal"
import { BookingsModal } from "@/components/owner/bookings-modal"
import { EditProfileModal } from "@/components/profile/edit-profile-modal"

export default function OwnerDashboard() {
  const { user, logout } = useAuth()
  const router = useRouter()
  const [grounds, setGrounds] = useState([])
  const [showAddForm, setShowAddForm] = useState(false)
  const [selectedGroundForBookings, setSelectedGroundForBookings] = useState(null)
  const [selectedGroundForBlocking, setSelectedGroundForBlocking] = useState(null)
  const [bookings, setBookings] = useState([])
  const [showEditProfile, setShowEditProfile] = useState(false)
  const [editingGround, setEditingGround] = useState(null)

  // Fetch grounds from database
  useEffect(() => {
    const fetchGrounds = async () => {
      if (!user?.uid) return;
      
      try {
        const response = await fetch(`/api/grounds?ownerId=${user.uid}`);
        if (response.ok) {
          const groundsData = await response.json();
          console.log('Raw grounds data from API:', groundsData); // Debug log
          // Transform database fields to match interface
          const transformedGrounds = groundsData.map(ground => ({
            id: ground._id,
            name: ground.name,
            description: ground.description,
            address: ground.address,
            price: ground.pricePerHour,
            sportType: ground.sportType,
            courts: ground.numberOfCourts,
            images: ground.images,
            rating: ground.rating || 0,
            isActive: ground.isActive
          }));
          console.log('Transformed grounds data:', transformedGrounds); // Debug log
          setGrounds(transformedGrounds);
        } else {
          console.error('Failed to fetch grounds');
        }
      } catch (error) {
        console.error('Error fetching grounds:', error);
      }
    };

    fetchGrounds();
  }, [user?.uid])

  // Mock bookings for now (will be replaced with real booking system later)
  useEffect(() => {
    const mockBookings = [
      {
        id: "1",
        playerName: "John Smith",
        playerEmail: "john@example.com",
        date: "2024-01-15",
        startTime: "10:00",
        endTime: "11:00",
        court: 1,
        status: "confirmed",
        totalPrice: 25,
      },
      {
        id: "2",
        playerName: "Sarah Johnson",
        playerEmail: "sarah@example.com",
        date: "2024-01-15",
        startTime: "14:00",
        endTime: "16:00",
        court: 2,
        status: "confirmed",
        totalPrice: 50,
      },
    ]
    setBookings(mockBookings)
  }, [])

  useEffect(() => {
    if (user && user.role !== "owner") {
      router.push("/player-dashboard")
    }
  }, [user, router])

  if (!user || user.role !== "owner") {
    return null
  }

  const handleAddGround = async (groundData) => {
    try {
      if (editingGround) {
        // Update existing ground
        const response = await fetch('/api/grounds', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            id: editingGround.id,
            ownerId: user.uid,
            name: groundData.name,
            description: groundData.description,
            address: groundData.address,
            pricePerHour: groundData.price,
            numberOfCourts: groundData.courts,
            sportType: groundData.sportType,
            images: groundData.images || [],
          }),
        });

        if (response.ok) {
          const result = await response.json();
          const updatedGround = {
            id: result.ground._id,
            name: result.ground.name,
            description: result.ground.description,
            address: result.ground.address,
            price: result.ground.pricePerHour,
            sportType: result.ground.sportType,
            courts: result.ground.numberOfCourts,
            images: result.ground.images,
            rating: result.ground.rating || 0,
            isActive: result.ground.isActive
          };
          
          setGrounds(
            grounds.map((g) =>
              g.id === editingGround.id ? updatedGround : g
            )
          );
          setEditingGround(null);
        } else {
          console.error('Failed to update ground');
          alert('Failed to update ground. Please try again.');
        }
      } else {
        // Add new ground
        const response = await fetch('/api/grounds', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            ownerId: user.uid,
            name: groundData.name,
            description: groundData.description,
            address: groundData.address,
            pricePerHour: groundData.price,
            numberOfCourts: groundData.courts,
            sportType: groundData.sportType,
            images: groundData.images || [],
          }),
        });

        if (response.ok) {
          const result = await response.json();
          const newGround = {
            id: result.ground._id,
            name: result.ground.name,
            description: result.ground.description,
            address: result.ground.address,
            price: result.ground.pricePerHour,
            sportType: result.ground.sportType,
            courts: result.ground.numberOfCourts,
            images: result.ground.images,
            rating: result.ground.rating || 0,
            isActive: result.ground.isActive
          };
          setGrounds([...grounds, newGround]);
        } else {
          console.error('Failed to add ground');
          alert('Failed to add ground. Please try again.');
        }
      }
      setShowAddForm(false);
    } catch (error) {
      console.error('Error saving ground:', error);
      alert('An error occurred while saving the ground. Please try again.');
    }
  }

  const handleEditGround = (ground) => {
    setEditingGround(ground)
    setShowAddForm(true)
  }

  const handleDeleteGround = async (groundId) => {
    console.log('Attempting to delete ground with ID:', groundId); // Debug log
    if (!groundId) {
      console.error('Ground ID is undefined or null');
      alert('Error: Ground ID is missing. Please try again.');
      return;
    }
    
    if (confirm("Are you sure you want to delete this ground?")) {
      try {
        console.log('Making DELETE request to:', `/api/grounds?id=${groundId}`); // Debug log
        const response = await fetch(`/api/grounds?id=${groundId}`, {
          method: 'DELETE',
        });

        if (response.ok) {
          setGrounds(grounds.filter((g) => g.id !== groundId));
          console.log('Ground deleted successfully');
        } else {
          const errorData = await response.text();
          console.error('Failed to delete ground:', response.status, errorData);
          alert('Failed to delete ground. Please try again.');
        }
      } catch (error) {
        console.error('Error deleting ground:', error);
        alert('An error occurred while deleting the ground. Please try again.');
      }
    }
  }

  const handleViewBookings = (groundId) => {
    setSelectedGroundForBookings(groundId)
  }

  const handleBlockTime = (groundId) => {
    const ground = grounds.find((g) => g.id === groundId)
    if (ground) {
      setSelectedGroundForBlocking({ id: groundId, name: ground.name })
    }
  }

  const handleTimeBlock = (blockData) => {
    alert(
      `Time blocked successfully for ${blockData.date} from ${blockData.startTime} to ${blockData.endTime}`
    )
  }

  const handleUpdateProfile = (updatedUser) => {
    alert(
      `Profile updated successfully! Name: ${updatedUser.name}, Email: ${updatedUser.email}`
    )
  }

  const handleCancelForm = () => {
    setShowAddForm(false)
    setEditingGround(null)
  }

  const selectedGround = selectedGroundForBookings
    ? grounds.find((g) => g.id === selectedGroundForBookings)
    : null

  useEffect(() => {
    const fetchOwnerBookings = async () => {
      if (!user?.uid) return
      try {
        const res = await fetch(`/api/bookings?ownerId=${user.uid}`)
        if (res.ok) {
          const data = await res.json()
          setBookings(data.map(b => ({
            id: b._id,
            playerName: b.playerId, // could be expanded by joining later
            playerEmail: '', // placeholder unless we join
            date: b.date,
            startTime: b.startTime,
            endTime: b.endTime,
            court: b.court,
            status: b.status,
            totalPrice: b.totalPrice,
            groundId: b.groundId,
            groundName: b.groundName,
          })))
        }
      } catch (e) {
        console.error('Failed to load owner bookings', e)
      }
    }
    fetchOwnerBookings()
  }, [user?.uid])

  const groundBookings = selectedGroundForBookings
    ? bookings.filter((b) => b.groundId === selectedGroundForBookings)
    : []

  return (
    <div className="min-h-screen flex flex-col">
      <Header user={user} onLogout={logout} />
      <main className="flex-1 py-8 bg-muted-gray">
        <div className="container mx-auto px-4">
          <div className="mb-8">
            <div className="flex justify-between items-center">
              <div>
                <h1 className="text-3xl font-bold text-navy mb-2">
                  {user.name}'s Dashboard
                </h1>
                <p className="text-gray-600">
                  Manage your sports facilities and bookings
                </p>
              </div>
              <Button
                onClick={() => setShowEditProfile(true)}
                variant="outline"
                className="bg-transparent border-navy text-navy hover:bg-navy hover:text-white"
              >
                Edit Profile
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <Card>
              <CardContent className="p-6 text-center">
                <div className="text-3xl font-bold text-orange mb-2">
                  {grounds.length}
                </div>
                <div className="text-sm text-gray-600">Total Grounds</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6 text-center">
                <div className="text-3xl font-bold text-accent-blue mb-2">
                  {bookings.length}
                </div>
                <div className="text-sm text-gray-600">Total Bookings</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6 text-center">
                <div className="text-3xl font-bold text-accent-green mb-2">
                  PKR {bookings.reduce((sum, b) => sum + b.totalPrice, 0)}
                </div>
                <div className="text-sm text-gray-600">Total Revenue</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6 text-center">
                <div className="text-3xl font-bold text-accent-purple mb-2">
                  {grounds.reduce((sum, g) => sum + g.courts, 0)}
                </div>
                <div className="text-sm text-gray-600">Total Courts</div>
              </CardContent>
            </Card>
          </div>

          <div className="mb-8">
            <Button
              onClick={() => setShowAddForm(true)}
              className="bg-orange hover:bg-orange/90 text-white"
              size="lg"
            >
              + Add New Ground
            </Button>
          </div>

          {showAddForm && (
            <div className="mb-8">
              <AddGroundForm
                onAddGround={handleAddGround}
                onCancel={handleCancelForm}
                initialData={editingGround}
              />
            </div>
          )}

          <div>
            <h2 className="text-2xl font-bold text-navy mb-6">My Grounds</h2>
            {grounds.length === 0 ? (
              <Card>
                <CardContent className="p-12 text-center">
                  <div className="text-gray-500 mb-4">
                    <svg
                      className="w-16 h-16 mx-auto mb-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1}
                        d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-4m-5 0H3m2 0h4M9 7h6m-6 4h6m-6 4h6"
                      />
                    </svg>
                  </div>
                  <h3 className="text-xl font-semibold text-gray-700 mb-2">
                    No grounds added yet
                  </h3>
                  <p className="text-gray-500 mb-4">
                    Start by adding your first sports facility
                  </p>
                  <Button
                    onClick={() => setShowAddForm(true)}
                    className="bg-orange hover:bg-orange/90 text-white"
                  >
                    Add Your First Ground
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {grounds.map((ground) => (
                  <GroundCard
                    key={ground.id}
                    ground={ground}
                    onEdit={handleEditGround}
                    onDelete={handleDeleteGround}
                    onViewBookings={handleViewBookings}
                    onBlockTime={handleBlockTime}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
      <Footer />

      {selectedGroundForBookings && selectedGround && (
        <BookingsModal
          groundId={selectedGroundForBookings}
          groundName={selectedGround.name}
          bookings={groundBookings}
          onClose={() => setSelectedGroundForBookings(null)}
        />
      )}

      {selectedGroundForBlocking && (
        <BlockTimeModal
          groundId={selectedGroundForBlocking.id}
          groundName={selectedGroundForBlocking.name}
          ownerId={user.uid}
          onBlock={handleTimeBlock}
          onClose={() => setSelectedGroundForBlocking(null)}
        />
      )}

      {showEditProfile && user && (
        <EditProfileModal
          user={user}
          onUpdateProfile={handleUpdateProfile}
          onClose={() => setShowEditProfile(false)}
        />
      )}
    </div>
  )
}




