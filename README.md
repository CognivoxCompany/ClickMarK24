# ClickMark24

Chai and everyday-items ordering platform: order online, fast delivery.

## Project structure

```
ClickMarK24/
├── frontend/                 # One React app (Vite + Tailwind CSS)
│   └── src/
│       ├── pages/
│       │   ├── admin/        # Admin panel        → /admin
│       │   ├── customer/     # Customer web pages → /
│       │   └── delivery/     # Delivery boy pages → /delivery
│       ├── components/       # Shared UI + layout per section
│       ├── context/          # Auth, data store, cart
│       ├── data/             # Mock data (until backend is ready)
│       └── lib/              # Constants and helpers
├── backend/                  # Node.js + Express + MongoDB API
├── customer_app/             # Customer Android app (Flutter)
├── vendor_app/               # Vendor Android app (Flutter): vendors manage their products, see their orders
└── docs/                     # Screen list and development timeline
```

The customer Android app will be built in Flutter.

## Tech stack

| Part | Tech |
|---|---|
| Admin, delivery and customer web | React, Vite, Tailwind CSS |
| Customer Android app | Flutter |
| Backend | Node.js, Express |
| Database | MongoDB |
| Authentication | Firebase Auth |

## Run the frontend

```bash
cd frontend
npm install
npm run dev
```

Open:

- Customer: http://localhost:5173/
- Admin: http://localhost:5173/admin
- Delivery: http://localhost:5173/delivery

The app runs on mock data stored in the browser until the backend is ready. Demo logins are in `frontend/src/data/mockData.js`.
