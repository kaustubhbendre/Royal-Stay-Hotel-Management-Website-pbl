/* ============================================================================
   Royal Stay — Data Layer & Seed Inventory
   Uses localStorage so rooms, bookings, accounts & inquiries persist cleanly
   even on static GitHub Pages hosting (mirrors database/schema.sql).
   ============================================================================ */

const STORAGE_KEY = "royal_stay_db_v1";

function offsetDate(daysFromToday) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  return d.toISOString().slice(0, 10);
}

const DEFAULT_ROOMS = [
  {
    id: 1,
    number: "101",
    name: "Royal Deluxe King",
    category: "Deluxe",
    price: 4999,
    maxGuests: 2,
    bedType: "1 King Bed",
    areaSqft: 420,
    floor: "Floor 1",
    amenities: ["Free Wi-Fi", "Breakfast", "Smart TV", "Rain Shower", "City View"],
    description: "Warm walnut interiors, crisp Egyptian cotton bedding, and skyline views crafted for restful stays.",
    image: "assets/room-deluxe.jpg",
    status: "Available",
  },
  {
    id: 2,
    number: "201",
    name: "Executive Skyline Suite",
    category: "Executive",
    price: 8499,
    maxGuests: 3,
    bedType: "1 King Bed + Lounge",
    areaSqft: 680,
    floor: "Floor 2",
    amenities: ["Free Wi-Fi", "Breakfast", "Mini Bar", "Work Desk", "Balcony", "Airport Transfer"],
    description: "Spacious suite with a private living lounge, brass accents, and panoramic evening city views.",
    image: "assets/room-executive.jpg",
    status: "Available",
  },
  {
    id: 3,
    number: "301",
    name: "Grand Family Twin Suite",
    category: "Family",
    price: 6999,
    maxGuests: 4,
    bedType: "2 Queen Beds",
    areaSqft: 580,
    floor: "Floor 3",
    amenities: ["Free Wi-Fi", "Breakfast", "Smart TV", "Bathtub", "Kids Friendly"],
    description: "Bright, serene suite tailored for families with twin queen beds and a sunlit seating corner.",
    image: "assets/room-family.jpg",
    status: "Available",
  },
  {
    id: 4,
    number: "401",
    name: "Imperial Penthouse",
    category: "Suite",
    price: 12999,
    maxGuests: 4,
    bedType: "1 King Bed + Living Room",
    areaSqft: 1050,
    floor: "Penthouse",
    amenities: ["Free Wi-Fi", "Breakfast", "Private Lounge", "Jacuzzi", "Butler Service", "Airport Transfer"],
    description: "Our flagship penthouse suite blending understated luxury, panoramic views, and dedicated concierge care.",
    image: "assets/room-executive.jpg",
    status: "Available",
  },
  {
    id: 5,
    number: "102",
    name: "Classic Courtyard Room",
    category: "Standard",
    price: 3299,
    maxGuests: 2,
    bedType: "1 Queen Bed",
    areaSqft: 310,
    floor: "Floor 1",
    amenities: ["Free Wi-Fi", "Air Conditioning", "Work Desk", "Coffee Maker"],
    description: "Calm, comfortable sanctuary ideal for solo business travelers and short weekend getaways.",
    image: "assets/room-deluxe.jpg",
    status: "Available",
  },
  {
    id: 6,
    number: "302",
    name: "Heritage Garden Family Room",
    category: "Family",
    price: 6499,
    maxGuests: 4,
    bedType: "2 Queen Beds",
    areaSqft: 540,
    floor: "Floor 3",
    amenities: ["Free Wi-Fi", "Breakfast", "Garden View", "Smart TV", "Extra Wardrobe"],
    description: "Thoughtfully arranged family room offering generous storage, natural light, and peaceful ambiance.",
    image: "assets/room-family.jpg",
    status: "Available",
  },
];

// Demo password hashes computed with SHA-256 (salted) inside js/app.js on boot.
function createSeedData() {
  return {
    rooms: DEFAULT_ROOMS,
    users: [
      {
        id: "u-admin",
        name: "Hotel Admin",
        email: "admin@royalstay.com",
        phone: "+91 98200 11223",
        role: "admin",
        passwordHash: "seeded:admin",
      },
      {
        id: "u-guest",
        name: "Priya Sharma",
        email: "guest@royalstay.com",
        phone: "+91 98200 44556",
        role: "guest",
        passwordHash: "seeded:guest",
      },
    ],
    bookings: [
      {
        id: "RS-2026-1001",
        roomId: 2,
        roomName: "Executive Skyline Suite",
        roomNumber: "201",
        guestName: "Priya Sharma",
        guestEmail: "guest@royalstay.com",
        guestPhone: "+91 98200 44556",
        checkIn: offsetDate(2),
        checkOut: offsetDate(5),
        guests: 2,
        nights: 3,
        subtotal: 25497,
        tax: 3060,
        total: 28557,
        paymentMethod: "UPI",
        specialRequest: "High floor preferred, late check-in around 8 PM.",
        status: "Confirmed",
        createdAt: new Date().toISOString(),
      },
      {
        id: "RS-2026-1002",
        roomId: 1,
        roomName: "Royal Deluxe King",
        roomNumber: "101",
        guestName: "Rohan Kulkarni",
        guestEmail: "rohan.k@example.com",
        guestPhone: "+91 98111 22334",
        checkIn: offsetDate(-1),
        checkOut: offsetDate(2),
        guests: 2,
        nights: 3,
        subtotal: 14997,
        tax: 1800,
        total: 16797,
        paymentMethod: "Card",
        specialRequest: "Extra pillows please.",
        status: "Checked-In",
        createdAt: new Date().toISOString(),
      },
    ],
    inquiries: [
      {
        id: "INQ-101",
        name: "Ananya Desai",
        email: "ananya.d@example.com",
        subject: "Corporate Retreat Booking",
        message: "Do you offer group discounts for 8 rooms during March?",
        status: "New",
        createdAt: new Date().toISOString(),
      },
    ],
    nextRoomId: 7,
    nextBookingSeq: 1003,
  };
}

function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Fall back to fresh seed data if storage is unavailable or corrupted.
  }
  const seed = createSeedData();
  saveStore(seed);
  return seed;
}

function saveStore(store) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore quota errors gracefully.
  }
}
