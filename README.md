# SportBook

SportBook is a full-stack indoor sports facility booking platform. Players can discover grounds, book courts, pay online, and leave reviews. Ground owners manage listings, availability, and payouts. Admins oversee verification, bookings, and platform revenue.

Built with **Next.js 14**, **Firebase Authentication**, **MongoDB**, and **Stripe Connect**.

## Features

### For players
- Browse and filter sports grounds (Cricket, Football, Badminton, Tennis, and more)
- Real-time slot availability with temporary holds during checkout
- Online payments via Stripe Checkout
- Favorites, booking history, and post-booking reviews
- AI-powered slot recommendations based on history, demand, weather, and availability
- In-app messaging with ground owners
- Built-in chatbot for common questions

### For ground owners
- Add and manage ground listings with photos, pricing, and court count
- Block time slots and view incoming bookings
- Stripe Connect onboarding for automated payouts (90% owner / 10% platform split)
- Optional dynamic pricing for same-day bookings (weather and peak-hour surges)
- Owner dashboard with reviews and booking management

### For admins
- Verify pending ground listings and owner documents
- Platform overview: users, bookings, and revenue analytics
- Manage players and owners

## Tech stack

| Layer | Technology |
| --- | --- |
| Framework | [Next.js 14](https://nextjs.org/) (App Router) |
| UI | React 18, Tailwind CSS 4, [shadcn/ui](https://ui.shadcn.com/) (Radix UI) |
| Auth | [Firebase Authentication](https://firebase.google.com/docs/auth) |
| Database | [MongoDB Atlas](https://www.mongodb.com/atlas) with Mongoose |
| Payments | [Stripe Connect](https://stripe.com/connect) |
| Maps | Leaflet, Geoapify geocoding |
| Email | Nodemailer (SMTP) |
| Deployment | [Vercel](https://vercel.com/) with cron jobs |

## User roles

| Role | Access |
| --- | --- |
| **Player** | Browse grounds, book slots, pay, review, message owners |
| **Owner** | Manage grounds, block times, receive payouts via Stripe Connect |
| **Admin** | Verify grounds/owners, view platform analytics and all bookings |

Roles are stored in MongoDB and assigned at signup (`player`, `owner`, or `admin`).

## Project structure

```
SportsBook/
├── app/                    # Next.js App Router pages and API routes
│   ├── api/                # REST API endpoints
│   ├── booking/            # Booking flow
│   ├── admin-dashboard/    # Admin panel
│   ├── owner-dashboard/    # Owner panel
│   ├── player-dashboard/   # Player panel
│   └── ...
├── components/             # React components (UI, booking, admin, chat, etc.)
├── contexts/               # React context providers (auth)
├── hooks/                  # Custom React hooks
├── lib/                    # Shared utilities (Firebase, MongoDB, Stripe, email, AI)
├── models/                 # Mongoose schemas
├── public/                 # Static assets
└── vercel.json             # Vercel cron configuration
```

## Prerequisites

- **Node.js** 18+
- **npm**, **pnpm**, or **yarn**
- A [Firebase](https://console.firebase.google.com/) project with Email/Password auth enabled
- A [MongoDB Atlas](https://www.mongodb.com/atlas) cluster
- A [Stripe](https://stripe.com/) account (test mode for development)
- Optional: [OpenWeatherMap](https://openweathermap.org/api) API key (recommendations & dynamic pricing)
- Optional: [Geoapify](https://www.geoapify.com/) API key (address geocoding on ground forms)

## Getting started

### 1. Clone and install

```bash
git clone <repository-url>
cd SportsBook
npm install
```

### 2. Configure environment variables

Create a `.env.local` file in the project root:

```env
# MongoDB
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/sportbook

# Firebase (client-side — prefix with NEXT_PUBLIC_)
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=

# App URL (used for Stripe redirects and email links)
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Stripe
STRIPE_SECRET_KEY=sk_test_...
STRIPE_CURRENCY=usd

# Currency display (ground prices are stored in PKR; Stripe charges in USD)
NEXT_PUBLIC_USD_TO_PKR_RATE=278

# Geocoding (ground address lookup)
NEXT_PUBLIC_GEOAPIFY_API_KEY=

# Weather (AI recommendations & dynamic pricing)
WEATHER_API_KEY=
WEATHER_CITY=Lahore,PK

# Email (optional — booking confirmations)
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
SMTP_FROM_EMAIL=

# Cron job auth (required on Vercel for scheduled tasks)
CRON_SECRET=
```

> **Note:** Never commit `.env.local` or real API keys. The file is already listed in `.gitignore`.

### 3. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 4. Build for production

```bash
npm run build
npm start
```

## Environment variables reference

| Variable | Required | Description |
| --- | --- | --- |
| `MONGODB_URI` | Yes | MongoDB Atlas connection string |
| `NEXT_PUBLIC_FIREBASE_*` | Yes | Firebase web app configuration |
| `NEXT_PUBLIC_APP_URL` | Yes | Public base URL of the app |
| `STRIPE_SECRET_KEY` | Yes (for payments) | Stripe secret key |
| `STRIPE_CURRENCY` | No | Checkout currency (default: `usd`) |
| `NEXT_PUBLIC_USD_TO_PKR_RATE` | No | PKR → USD conversion rate for Stripe |
| `NEXT_PUBLIC_GEOAPIFY_API_KEY` | No | Address search when adding grounds |
| `WEATHER_API_KEY` | No | Hourly weather for recommendations and dynamic pricing |
| `WEATHER_CITY` | No | City for weather lookups (default: `Lahore,PK`) |
| `SMTP_*` | No | SMTP settings for transactional email |
| `CRON_SECRET` | Yes (production) | Protects cron API routes on Vercel |

## Payments (Stripe Connect)

SportBook uses Stripe Connect so payments are split automatically:

- **90%** → ground owner's connected Stripe account
- **10%** → platform account

**Owner setup:** When a user signs up as an owner, a Stripe Connect account is created and linked to their profile. Existing owners created before Stripe integration may need to complete Connect onboarding from the owner dashboard or have a `stripeAccountId` set in MongoDB.

**Testing:** Use Stripe test mode with card `4242 4242 4242 4242` (any future expiry, any CVC). Stripe requires a minimum charge of **$0.50 USD**.

Ground prices are stored in **PKR** and converted to USD at checkout using the configured exchange rate.

## AI slot recommendations

The recommendation engine (`lib/recommendation/slot-recommender.js`) scores available time slots using:

- Player booking history
- Peak-hour demand (last ~30 days)
- Hourly weather forecast
- Court availability ratio

Top-scoring slots show a **Recommended** badge in the booking UI. Interaction events (shown, selected, booked) are logged and a weekly cron job (`/api/cron/recommendation-weights`) adjusts scoring weights from outcomes.

## API overview

Key API routes under `app/api/`:

| Route | Purpose |
| --- | --- |
| `/api/grounds` | List and manage sports grounds |
| `/api/bookings` | Create and fetch bookings |
| `/api/availability` | Slot availability for a ground/date |
| `/api/reservations/hold` | Temporary slot holds during checkout |
| `/api/stripe/create-checkout-session` | Start Stripe Checkout |
| `/api/stripe/confirm` | Confirm payment and finalize booking |
| `/api/recommendations/slots` | AI slot recommendations |
| `/api/reviews` | Ground reviews |
| `/api/messages`, `/api/conversations` | Owner–player messaging |
| `/api/chatbot` | Chatbot responses |
| `/api/admin/*` | Admin-only endpoints |

## Deployment

The project is configured for [Vercel](https://vercel.com/):

1. Push the repository to GitHub and import it in Vercel.
2. Add all environment variables from `.env.local` in the Vercel project settings.
3. Set `NEXT_PUBLIC_APP_URL` to your production domain.
4. Set `CRON_SECRET` — Vercel cron jobs call `/api/cron/recommendation-weights` weekly (Sundays at 02:00 UTC) as defined in `vercel.json`.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start development server |
| `npm run build` | Production build |
| `npm start` | Start production server |
| `npm run lint` | Run ESLint |

## Data models

MongoDB collections (Mongoose models in `models/`):

- **User** — profile, role, Stripe account, favorites
- **Ground** — facility details, pricing, location, images
- **Booking** — confirmed reservations
- **Reservation** — temporary slot holds
- **TimeBlock** — owner-blocked time slots
- **Review** — player ratings and comments
- **Conversation / Message** — in-app messaging
- **RecommendationInteraction / RecommendationWeight** — AI recommendation learning

## License

Private project. All rights reserved.
