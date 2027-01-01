# ClickMark24 Backend

REST API for the ClickMark24 admin panel, delivery pages, customer app and vendor app (`vendor_app/`).
Node.js + Express 5 · MongoDB (Mongoose) · Firebase Admin SDK (verifies sign-in tokens) · Cloudinary or local disk for images · zod validation.

The admin and delivery web pages (`frontend/`) still run on mock data. This API uses the **same data shapes and IDs** as `frontend/src/data/mockData.js` (`id`, `categoryId`, `deliveryPersonId`, order numbers like `CM24048`, `history[]`...), so switching `frontend/src/context/DataContext.jsx` to the API later is mostly a matter of replacing each action with a `fetch`.

---

## Quick start (no accounts needed)

```powershell
cd backend
npm install
copy .env.example .env
npm run dev
```

With the defaults in `.env.example` (`MONGODB_URI=memory`), `npm run dev` starts a throw-away in-memory MongoDB and loads the demo data. Everything is lost on restart. The first run downloads a MongoDB binary (about 100 MB).

To call the API without Firebase, set `AUTH_DEV_BYPASS=true` in `.env` and send an `x-dev-role` header:

```powershell
curl.exe -H "x-dev-role: admin" http://localhost:5000/api/admin/dashboard
curl.exe -H "x-dev-role: delivery" -H "x-dev-user-id: d-1" http://localhost:5000/api/delivery/orders
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Starts the API and restarts it when a file changes (`node --watch`) |
| `npm start` | Starts the API (production) |
| `npm run seed` | **Deletes** the data in `MONGODB_URI` and loads the demo data (asks first; `npm run seed -- --yes` skips the question) |
| `npm test` | Runs the API tests against an in-memory MongoDB |

## What you need to provide

| What | Where to get it | `.env` keys |
|---|---|---|
| **MongoDB Atlas connection string** | Atlas → your cluster → Connect → Drivers. Create a database user, and allow your server's IP in Network Access. | `MONGODB_URI` |
| **Firebase service-account key** (JSON) | Firebase console → Project settings → **Service accounts** → *Generate new private key*. This is a **different file** from `customer_app/android/app/google-services.json`, which is only the Android app's config and can't verify tokens. Keep the JSON out of git (for example in `backend/secrets/`, which is gitignored). | `FIREBASE_SERVICE_ACCOUNT_PATH`, **or** `FIREBASE_PROJECT_ID` + `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY` |
| **Cloudinary keys** (only if `UPLOAD_DRIVER=cloudinary`) | Cloudinary console → Settings → API Keys | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` |

In Firebase → Authentication → Sign-in method, enable **Phone** (customers) and **Email/Password** (admin and delivery staff).

## Environment variables

See [.env.example](.env.example) for all of them, with comments.

| Key | Default | Notes |
|---|---|---|
| `PORT` | `5000` | |
| `NODE_ENV` | `development` | `production` disables the dev bypass and `MONGODB_URI=memory` |
| `MONGODB_URI` | none (required) | Atlas URI, or `memory` for local testing |
| `CORS_ORIGIN` | `http://localhost:5173` | Comma-separated list of allowed web origins |
| `FIREBASE_*` | none | See above |
| `UPLOAD_DRIVER` | `local` | `local` saves files in `backend/uploads/`, served at `/uploads/...`; `cloudinary` uploads to Cloudinary |
| `UPLOAD_MAX_MB` | `5` | |
| `PUBLIC_BASE_URL` | request host | Base URL used in links to local uploads |
| `CLOUDINARY_*` | none | `CLOUDINARY_FOLDER` defaults to `clickmark24` |
| `SEED_ADMIN_EMAIL` | `admin@clickmark24.test` | Email of the admin account the seed creates |
| `TZ_OFFSET_MINUTES` | `330` (India) | Sets where "today" starts for the dashboard and date filters |
| `AUTH_DEV_BYPASS` | `false` | Dev only, see below |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | none | Razorpay API keys. Online payment is offered only when both are set |
| `RAZORPAY_WEBHOOK_SECRET` | none | Secret of the Razorpay webhook (see *Online payment* below) |

## Authentication and roles

Every user (customer, delivery person, vendor, admin) is one `User` document with a `role`: `admin`, `delivery`, `vendor` or `customer`.

1. The app signs in with the Firebase client SDK and sends `Authorization: Bearer <Firebase ID token>`.
2. The API verifies the token with the Firebase Admin SDK and finds the `User`:
   - by the Firebase UID it saved before; otherwise
   - **admin / delivery / vendor**: by email. The account must already exist (seed, *Delivery Staff → Add* or *Vendors → Add*). The UID is saved on first sign-in.
   - **customer**: by phone number. A new customer is created on their first OTP sign-in.
3. Route groups check the role with `requireAuth` + `requireRole(...)` from `src/middleware/auth.js`: `/api/admin/*` admin only, `/api/delivery/*` delivery only, `/api/vendor/*` vendor only (except `POST /api/vendor/apply`), `/api/customer/*` see the Customer API section. A wrong role gets `403`. Blocked customers and inactive staff get `403`.

**First admin login:** run `npm run seed` with `SEED_ADMIN_EMAIL` set to your admin email (or add an `admin` user in MongoDB). Then create that email/password user in Firebase → Authentication → Users and sign in.

**Vendor logins:** *Vendors → Create login* (`POST /api/admin/vendors/:id/create-login`, approved vendors only) works the same way. For a quick test login with a password, `LOGIN_PASSWORD=... node src/seed/addVendorLogin.js email "Shop" "Name" phone` (with `DOTENV_CONFIG_PATH` pointing at the right env file).

**Delivery logins:** *Delivery Staff → Create login* (`POST /api/admin/delivery-staff/:id/create-login`) creates the Firebase user and returns a password-setup link to send to the delivery person.

**Admin password change** happens in the browser with the Firebase client SDK (`updatePassword`). The API never handles passwords.

### Dev auth bypass

Set `AUTH_DEV_BYPASS=true` (ignored when `NODE_ENV=production`) and send `x-dev-role: admin|delivery|vendor|customer`. Add `x-dev-user-id: d-1` to act as a specific user; without it the first active user with that role is used. Keep it off on any server that others can reach.

## Order status flow

```
Placed → Accepted → Preparing → Picked Up → Out for Delivery → Delivered
   └→ Rejected (admin)      └→ Cancelled (admin, from Accepted or Preparing)
```

| Who | Allowed moves |
|---|---|
| Admin | Placed → Accepted / Rejected · Accepted → Preparing / Cancelled · Preparing → Picked Up / Cancelled · Picked Up → Out for Delivery · Out for Delivery → Delivered |
| Delivery person (own orders only) | Preparing → Picked Up → Out for Delivery → Delivered |

Any other move returns `409`. *Picked Up* and later steps need an assigned delivery person. Rejected and cancelled orders lose their delivery person, and closed orders can't be reassigned. Every change adds `{ status, at, by, byUserId, note? }` to `history`. The update only applies if the status hasn't changed in the meantime, so two people clicking at once can't both succeed.

Customers can cancel their own order only while it is still *Placed* (`Placed → Cancelled`, by `Customer`; see the Customer API section). This still needs client confirmation (open question 2 in `docs/screen-list.md`).

Orders placed from the customer app go through `buildOrder()` in `src/services/orders.js`. It prices items from the database, refuses disabled or out-of-stock items (`409`), and checks that the store is open (`409`) and the minimum order value (`400`). Delivery is free at or above `freeDeliveryAbove`. Admin phone orders skip the open/minimum checks.

## Responses and errors

- Objects use `id`, never `_id`. Lists that page return `{ items, total, page, limit, ... }` with `page` (default 1) and `limit` (default 50, max 1000) query params.
- Errors: `{ "error": { "message": "...", "details": [ { "field": "body.price", "message": "..." } ] } }` with `400` invalid input · `401` not signed in · `403` wrong role or blocked · `404` not found · `409` conflict (illegal status change, out of stock, store closed...) · `503` Firebase or Cloudinary not configured.

---

## Endpoints

Base URL: `http://localhost:5000`. 🔓 = public, 🛡 = admin, 🛵 = delivery, 🏪 = vendor.

### Health

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/api/health` | 🔓 | `{ ok, db, devAuthBypass }` |

### Admin: dashboard (A2)

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/api/admin/dashboard?days=7` | 🛡 | `orders { total, byStatus, new, active }`, `today { orders, byStatus, revenue }`, `customers { total, newToday }`, `enquiries { total, New, Contacted, Closed }`, `sales[]` (delivered value per day for the last `days` days), `recentOrders[]` (5, with `deliveryPersonName`) |

### Admin: orders (A3, A4)

| Method | Path | Auth | Body / query |
|---|---|---|---|
| GET | `/api/admin/orders` | 🛡 | Query: `status` (one or comma list), `date` = `all·today·yesterday·7d·30d`, `from`, `to` (ISO), `q` (order ID, name or phone), `customerId`, `deliveryPersonId` (`none` = unassigned), `sort` = `newest·oldest·amount_desc·amount_asc`, `page`, `limit`. Returns `{ items, total, page, limit, counts }`, where `counts` is per status for the status tabs |
| GET | `/api/admin/orders/:id` | 🛡 | `{ order, customer, deliveryPerson }` |
| POST | `/api/admin/orders` | 🛡 | Phone or walk-in order: `{ customerId?, customerName, phone, address: { label?, house, area or line, city?, state?, pincode? }, notes?, items: [{ productId, qty, size? }] }`. Prices come from the database |
| POST | `/api/admin/orders/:id/accept` | 🛡 | `{ note? }` |
| POST | `/api/admin/orders/:id/reject` | 🛡 | `{ note? }` (reason) |
| PATCH | `/api/admin/orders/:id/status` | 🛡 | `{ status, note? }` (must follow the flow) |
| PATCH | `/api/admin/orders/:id/assign` | 🛡 | `{ deliveryPersonId }` (assign or change), or `null` to unassign before pickup |
| DELETE | `/api/admin/orders/:id` | 🛡 | |
| DELETE | `/api/admin/orders` | 🛡 | Bulk: `{ ids: [...] }` |

### Admin: categories (A5)

| Method | Path | Auth | Body / query |
|---|---|---|---|
| GET | `/api/admin/categories?q=&active=` | 🛡 | Sorted by `sortOrder`. Each item has `productCount` |
| GET | `/api/admin/categories/:id` | 🛡 | |
| POST | `/api/admin/categories` | 🛡 | `{ name, emoji?, image?, description?, active?, sortOrder? }` (`sortOrder` defaults to last) |
| PUT | `/api/admin/categories/:id` | 🛡 | Any of the fields above |
| PATCH | `/api/admin/categories/:id/status` | 🛡 | `{ active }` (enable or disable) |
| POST | `/api/admin/categories/reorder` | 🛡 | `{ ids: [...] }` in the new order; sets `sortOrder` to 1, 2, 3... |
| DELETE | `/api/admin/categories/:id` | 🛡 | Its products stay, with `categoryId: null` |

### Admin: products (A6, A7)

| Method | Path | Auth | Body / query |
|---|---|---|---|
| GET | `/api/admin/products` | 🛡 | Query: `q`, `categoryId` (`none` = no category), `available`, `active`, `sort` = `newest·oldest·price_asc·price_desc·name`, `page`, `limit`. Returns `{ items, total, page, limit, stats: { total, active, outOfStock } }` |
| GET | `/api/admin/products/:id` | 🛡 | |
| POST | `/api/admin/products` | 🛡 | `{ name, categoryId, price, mrp?, description?, images?, sizes?, sponsored?, deliveryIncluded?, available?, active? }`, see below |
| PUT | `/api/admin/products/:id` | 🛡 | Any of the fields above |
| PATCH | `/api/admin/products/:id/availability` | 🛡 | `{ available }` (In Stock or Out of Stock) |
| PATCH | `/api/admin/products/:id/stock` | 🛡 | `{ stock }` pieces left (Inventory page). `0` makes the product Out of Stock, more makes it In Stock, `null` stops counting. Marking a product with 0 pieces In Stock elsewhere is `409` |
| PATCH | `/api/admin/products/:id/status` | 🛡 | `{ active }` (enable or disable) |
| POST | `/api/admin/products/:id/duplicate` | 🛡 | Copies the product as "Name (copy)" |
| POST | `/api/admin/products/:id/image` | 🛡 | `multipart/form-data` with field `image` (JPG, PNG or WebP, ≤ 5 MB). Sets `image` |
| DELETE | `/api/admin/products/:id` | 🛡 | |

- `images`: up to 6 photo URLs. `image` is always the first one (older app versions read and send only `image`).
- `sizes`: `[{ name, price, available }]`, for example S, M, XL or 1, 2, 3. `price: null` = the product's own price.
- `sponsored` (admin only): listed first in the app with a "Sponsored" badge.
- `deliveryIncluded` (admin only): the delivery charge is already in the price. No charge is added when every product in the cart has it.

### Admin: uploads

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/api/admin/uploads?folder=categories` | 🛡 | `multipart/form-data` with field `image`. Returns `{ url }`. Use it for category images, or for a new product before it is saved |

### Admin: customers (A8, A9)

| Method | Path | Auth | Body / query |
|---|---|---|---|
| GET | `/api/admin/customers` | 🛡 | Query: `q` (name or mobile), `active`, `joined` = `all·today·7d·30d`, `page`, `limit`. Each item has `orderCount`, `totalSpent`, `lastOrderAt`, plus `stats: { total, active, newLast30Days }` |
| GET | `/api/admin/customers/:id` | 🛡 | `{ customer, orders, stats: { orderCount, totalSpent, avgOrderValue } }` |
| PUT | `/api/admin/customers/:id` | 🛡 | `{ name?, email?, addresses? }`. Each address has `label, name, phone, house, area` or `line`, `city, state, pincode, isDefault`. Exactly one becomes the default: the marked one, else the first |
| PATCH | `/api/admin/customers/:id/block` | 🛡 | `{ blocked: true \| false }` |

### Admin: delivery staff (A10)

| Method | Path | Auth | Body / query |
|---|---|---|---|
| GET | `/api/admin/delivery-staff?q=&active=&area=` | 🛡 | Each item has `assignedOrders` (open) and `completedDeliveries` |
| GET | `/api/admin/delivery-staff/:id` | 🛡 | Adds `recentOrders` |
| POST | `/api/admin/delivery-staff` | 🛡 | `{ name, phone, email, area?, active? }` |
| PUT | `/api/admin/delivery-staff/:id` | 🛡 | Any of the fields above. Deactivating also disables their Firebase login |
| POST | `/api/admin/delivery-staff/:id/create-login` | 🛡 | Creates the Firebase email user and returns `{ staff, passwordSetupLink }`. Needs Firebase |
| DELETE | `/api/admin/delivery-staff/:id` | 🛡 | `409` while they have open orders |

### Admin: franchise enquiries (A11)

| Method | Path | Auth | Body / query |
|---|---|---|---|
| GET | `/api/admin/enquiries` | 🛡 | Query: `status` = `New·Contacted·Closed`, `city`, `q` (name, mobile or city), `date`, `page`, `limit`. Returns `{ items, total, page, limit, counts }` |
| GET | `/api/admin/enquiries/:id` | 🛡 | |
| PATCH | `/api/admin/enquiries/:id` | 🛡 | `{ status?, notes? }` |
| DELETE | `/api/admin/enquiries/:id` | 🛡 | |

### Admin: banners, combo offers, coupons, support chat

| Method | Path | Auth | Body / query |
|---|---|---|---|
| GET, POST | `/api/admin/banners` | 🛡 | `{ image, displayOrder?, active?, categoryId? }`: home-screen pictures, lowest `displayOrder` first |
| PUT, DELETE | `/api/admin/banners/:id` | 🛡 | Any of those fields |
| GET, POST | `/api/admin/combos` | 🛡 | `{ title, price, pickCount, productIds, startDate, endDate, active?, image? }`: pick `pickCount` different products for `price`. Dates are `YYYY-MM-DD`, both included |
| PUT, DELETE | `/api/admin/combos/:id` | 🛡 | Any of those fields |
| GET, POST | `/api/admin/coupons` | 🛡 | `{ title, code, discountType: "percentage"\|"flat", discountValue, minimumOrder?, expiryDate, active?, notify? }`. `notify: true` sends a push to every customer. The list adds `usedCount` |
| PATCH, DELETE | `/api/admin/coupons/:id` | 🛡 | `{ active }` (pause / resume) |
| GET | `/api/admin/support` | 🛡 | Conversations, newest first: `[{ customer, last, unread }]`. Customers, delivery staff and vendors write here: `customer.role` says who. `:id` below is that person's id |
| GET | `/api/admin/support/unread` | 🛡 | `{ chats }` with unread messages |
| GET, POST | `/api/admin/support/:id` | 🛡 | The messages / send `{ text }`, or `multipart/form-data` with `text` and / or `image`. Customers and vendors get a push |
| POST | `/api/admin/support/:id/read` | 🛡 | Marks the customer's messages as seen |

### Admin: reviews, notifications, cancel requests

| Method | Path | Auth | Body / query |
|---|---|---|---|
| GET | `/api/admin/reviews` | 🛡 | Query: `q`, `rating` (1 to 5), `page`, `limit`. Returns `{ items, total, counts, average }` |
| PATCH, DELETE | `/api/admin/reviews/:id` | 🛡 | `{ hidden }`: hidden reviews don't show in the app and don't count in the product's rating |
| GET, POST | `/api/admin/notifications` | 🛡 | `{ title, message, type: "info"\|"offer"\|"alert", audience: "customers"\|"delivery"\|"vendors"\|"everyone", expiresAt? }` (`audience` defaults to customers). Sending pushes to the apps of that audience; delivery staff see it under the bell on their page |
| PUT, DELETE | `/api/admin/notifications/:id` | 🛡 | Changes the list in the app; phones are not notified again |
| POST | `/api/admin/orders/:id/cancel-request` | 🛡 | `{ approve, note? }`: answers a customer's cancel request. Approving cancels the order |
| POST | `/api/admin/orders/:id/refunded` | 🛡 | Marks a cancelled, paid order as refunded. The money itself is sent back in the Razorpay dashboard |


- **Stock** (`services/stock.js`): `stock: null` (the default) is not counted. Orders take from a counted product and put it back when they are cancelled or rejected. An order already paid online is placed even if the stock ran out meanwhile.
- **Coupons** (`services/coupons.js`): once per customer; a cancelled or rejected order gives the use back. `BIRTHDAY` and referral codes work while they are switched on in the settings.
- **Combos** (`services/combos.js`): each pick becomes a normal order item with `comboName`; the combo price is split over the picks in whole rupees, so stock and vendor commission work as usual.
- The admin panel asks for new chat messages every few seconds; there is no websocket.

### Admin: settings and profile (A12)

| Method | Path | Auth | Body |
|---|---|---|---|
| GET | `/api/admin/settings` | 🛡 | `{ storeName, logo, phone, email, address, storeLat, storeLng, deliveryRadiusKm, minOrderValue, minOrderSlabs[{ upToKm, minOrder, cutoffTime }], isDeliveryChargeEnabled, deliveryCharge, deliveryChargeSlabs[{ upToKm, amount, cod, online }], riderPayoutSlabs[{ upToKm, amount }], surcharges[{ name, amount, cod, online }], enabledPaymentMethods{ cod, online }, isReferralEnabled, referralRewardFriend, referralRewardReferrer, isBirthdayOfferEnabled, birthdayCouponAmount, deliveryChargeMode, commissionPercent, freeDeliveryAbove, openingTime, closingTime, isOpen, onlinePaymentsReady }` |
| PUT | `/api/admin/settings` | 🛡 | Any of those fields (`HH:mm` times, 10-digit phone). `deliveryChargeMode`: `excluded` (added at checkout) or `included` (in the prices, never added). `commissionPercent`: default vendor commission, 0 to 100. Distance rules are in `src/lib/charges.js`; `minOrderValue` / `deliveryCharge` apply while there are no rows. Referral and birthday coupons: `src/services/coupons.js` |
| POST | `/api/admin/settings/logo` | 🛡 | `multipart/form-data` with field `image`. Sets `logo` |
| GET | `/api/admin/profile` | 🛡 | The signed-in admin |
| PUT | `/api/admin/profile` | 🛡 | `{ name?, phone? }` (email and password are changed in Firebase) |

### Admin: vendors

Vendors are shops / partners selling their own products through ClickMark24 (they use the Flutter app in `vendor_app/`). `approval` is `pending` (applied, or waiting), `approved` or `rejected`. A vendor that is switched off (`active: false`) or not approved has **all its products hidden** from customers and they can't be ordered; products with no vendor (`vendorId: null`, ClickMark24's own) are never affected.

| Method | Path | Auth | Body / query |
|---|---|---|---|
| GET | `/api/admin/vendors?q=&active=&approval=` | 🛡 | `{ items, stats: { pending, approved, rejected } }`. Each item adds `productCount`, `activeProductCount`, `orderCount`, `openOrderCount`, `commissionRate` (the rate in use) and `earnings: { sales, commission, payable }` of delivered orders |
| GET | `/api/admin/vendors/:id` | 🛡 | Adds `products` and `recentOrders` |
| POST | `/api/admin/vendors` | 🛡 | `{ name, shopName, phone, email, area?, active?, commissionPercent? }` (`null` = default rate from the settings). Created as `approved` |
| PUT | `/api/admin/vendors/:id` | 🛡 | Any of the fields above (email only before a login exists). Switching off also disables the Firebase login |
| PATCH | `/api/admin/vendors/:id/status` | 🛡 | `{ active }`: switch the vendor (and all its products) on / off |
| PATCH | `/api/admin/vendors/:id/approval` | 🛡 | `{ approval: "approved" \| "rejected" \| "pending" }` |
| POST | `/api/admin/vendors/:id/create-login` | 🛡 | Approved vendors only. `{ password? }`. Creates the Firebase email user and returns `{ vendor, passwordSetupLink }`. With a password (8+ characters) the login works at once and the link is `null`. Call it again without one for a new link. Needs Firebase |
| DELETE | `/api/admin/vendors/:id` | 🛡 | `409` if it has products or orders (switch it off instead) |

Admin products also carry vendors: `GET /api/admin/products` items (and single products) have `vendor: { id, name, shopName, active, approval }` or `null`; filter with `vendorId=<id>` or `vendorId=none`; set or clear `vendorId` in `POST` / `PUT`. When an admin switches a vendor's product off (`PATCH /:id/status { active: false }`), `disabledByAdmin` is set and the vendor can't switch it back on; switching it on clears it.

### Vendor app

| Method | Path | Auth | Body / query |
|---|---|---|---|
| POST | `/api/vendor/apply` | 🔓 | `{ name, shopName, phone, email, area?, message? }`: "Become a vendor". Creates a `pending` vendor; `409` if the email is taken |
| GET | `/api/vendor/me` | 🏪 | The signed-in vendor (also works while pending / rejected, so the app can show the status) |

Everything below needs an **approved** vendor (`403` otherwise).

| Method | Path | Auth | Body / query |
|---|---|---|---|
| PUT | `/api/vendor/me` | 🏪 | `{ name?, phone?, shopName?, area? }` |
| GET | `/api/vendor/summary` | 🏪 | `{ products: { total, active, outOfStock, disabledByAdmin }, orders: { open, total }, earnings: { sales, commission, payable, commissionPercent } }` (earnings: delivered orders) |
| GET | `/api/vendor/categories` | 🏪 | Enabled categories to choose from |
| GET | `/api/vendor/products?q=&active=&available=` | 🏪 | My products, newest first |
| GET | `/api/vendor/products/:id` | 🏪 | `404` if not mine |
| POST | `/api/vendor/products` | 🏪 | `{ name, categoryId, price, mrp?, description?, images?, sizes?, available?, stock?, active? }`. Gets `vendorId` = me |
| PUT | `/api/vendor/products/:id` | 🏪 | Any of those fields. `active: true` is `409` while `disabledByAdmin` |
| PATCH | `/api/vendor/products/:id/status` | 🏪 | `{ active }` show / hide (same `409` rule) |
| PATCH | `/api/vendor/products/:id/availability` | 🏪 | `{ available }` in stock / out of stock |
| PATCH | `/api/vendor/products/:id/stock` | 🏪 | `{ stock: 12 \| 0 \| null }`: pieces left, the same count as Admin → Inventory. `0` = out of stock, `null` = not counted |
| GET | `/api/vendor/reviews?page=&limit=` | 🏪 | Visible reviews of my products: `{ items: [{ id, productId, productName, name, rating, text, createdAt }], total, average, page, limit }` |
| POST | `/api/vendor/uploads` | 🏪 | `multipart/form-data` field `image` → `{ url }` (Cloudinary or local, `lib/upload.js`) |
| POST | `/api/vendor/products/:id/image` | 🏪 | `multipart/form-data` field `image`. Sets `image` |
| GET | `/api/vendor/orders?scope=active\|all&status=&page=&limit=` | 🏪 | Orders that include my products, newest first: `{ items, total, page, limit }`. Each item has only **my** items: `{ id, status, createdAt, customerName, paymentMethod, notes, items, itemCount, amount, commission, payable, cancelRequest { status, reason } \| null, rider { name, phone } \| null, history[{ status, at }] }` (no customer phone or address; `rider` only while the order is open) |
| GET | `/api/vendor/orders/:id` | 🏪 | Same shape. `404` if it has none of my products |

Orders remember each item's vendor (`items[].vendorId`, copied at order time) and the list of vendors in `vendorIds`. Each vendor item also keeps `commissionPercent` and `commission` from order time, so later rate changes don't affect old orders; customers and delivery staff never see them. Vendors can't change order status; ClickMark24 runs the order as usual.

### Notices, support chat and push for delivery staff and vendors

The same routes as the customer app's, under `/api/delivery` and `/api/vendor` (vendors: also while waiting for approval): `GET`, `POST /support`, `GET /support/unread`, `POST /support/read`, `GET /notifications`, `GET /notifications/unread` (`{ unread, latest }`), `POST /notifications/read`. Vendors also have `PUT`, `DELETE /push-token`.

Besides announcements, `/notifications` lists notices the server writes for one person (`src/services/notices.js`, kept 60 days):

| For | When |
|---|---|
| Delivery person | An order is assigned to them, given to someone else, or cancelled; the customer asks to cancel, and the admin declines |
| Vendor | A new, cancelled or delivered order with their products; the customer asks to cancel, and the admin declines; a counted product reaches 3 or 0 pieces; a new review; the admin switches a product off or on, or approves the shop |

### Delivery person (D1–D4)

| Method | Path | Auth | Body / query |
|---|---|---|---|
| GET | `/api/delivery/me` | 🛵 | The signed-in delivery person (includes `online`) |
| PATCH | `/api/delivery/me/online` | 🛵 | `{ online: true \| false }`, the dashboard's Online / Offline switch. Returns the updated person |
| GET | `/api/delivery/summary` | 🛵 | Dashboard and history numbers: `{ date, online, active: { total, assigned, pickedUp, outForDelivery }, today: { delivered, codCollected, earnings }, totalDelivered, totalEarnings }`. `assigned` = not picked up yet. "Today" counts by delivery time (store timezone) |
| GET | `/api/delivery/orders?scope=active` | 🛵 | Open orders assigned to me, oldest first. Optional `status=Picked Up\|Out for Delivery` for the tabs, `q` to search |
| GET | `/api/delivery/orders?scope=history&days=30` | 🛵 | My delivered orders, newest delivery first, each with `deliveredAt`. `date=YYYY-MM-DD` (store-local day) instead of `days`; `q` matches order ID, customer name or phone. Filters on the delivery time, not the order time |
| GET | `/api/delivery/orders/:id` | 🛵 | `{ order, items, customer, pickup: { storeName, phone, address }, vendors[{ id, shopName, phone, area }], codAmount, deliveredAt }`. `items` adds each product's `image`, `category { id, name, emoji }` and `vendor` (the shop it comes from, or `null`). `404` if not mine |
| PATCH | `/api/delivery/orders/:id/status` | 🛵 | `{ status: "Picked Up" \| "Out for Delivery" \| "Delivered", note? }`. Only Preparing → Picked Up → Out for Delivery → Delivered; anything else `409` |

### Customer app

Mounted at `/api/customer`. See **Customer API** at the end of this file.

---

## Data model (MongoDB collections)

| Collection | `_id` (shown as `id`) | Main fields |
|---|---|---|
| `users` | `u-…` customer, `d-…` delivery, `v-…` vendor, `adm-…` admin | `role`, `firebaseUid`, `name`, `phone`, `email`, `active`, `addresses[{ id, label, name, phone, house, area, line, city, state, pincode, isDefault }]` (customer), `area`, `loginCreated`, `online` (delivery), `shopName`, `approval`, `note` (vendor), `title` (admin), `joinedAt` |
| `categories` | `cat-…` | `name`, `emoji`, `image`, `description`, `active`, `sortOrder` |
| `products` | `p-…` | `name`, `categoryId`, `price`, `description`, `image`, `available`, `stock` (`null` = not counted), `active`, `createdAt`, `vendorId` (null = ClickMark24's own), `disabledByAdmin` |
| `orders` | `CM24049`… | `customerId`, `customerName`, `phone`, `address` (same fields as a saved address; `line` is always set, built from `house, area` when missing), `notes`, `items[{ productId, name, size, comboName, price, qty, vendorId, commissionPercent, commission }]`, `vendorIds`, `subtotal`, `deliveryCharge`, `surcharges[{ name, amount }]`, `distanceKm`, `riderPayout` (hidden from customers), `couponCode`, `discount`, `referrerId`, `stockTaken`, `total`, `paymentMethod: COD\|Online`, `paymentStatus: pending\|paid\|failed\|refunded`, `razorpayOrderId`, `razorpayPaymentId`, `paidAt`, `status`, `deliveryPersonId`, `history[{ status, at, by, byUserId, note }]`, `createdAt` |
| `enquiries` | `e-…` | `name`, `phone`, `city`, `state`, `message`, `status`, `notes`, `createdAt` |
| `settings` | `store` (single document) | See *settings* above |
| `checkouts` | `co-…` | Online payments in progress: the priced cart, `amount` (paise), `razorpayOrderId`, `razorpayPaymentId`, `status: created\|paid\|failed`, `orderId` once placed |
| `banners`, `combooffers`, `coupons`, `supportmessages` | `b-…`, `cb-…`, `cp-…`, `m-…` | See *banners, combo offers, coupons, support chat* above |
| `reviews`, `notifications` | | See *reviews, notifications, cancel requests* above. Products keep `rating` and `ratingCount`; orders keep `cancelRequest`; users keep `notificationsReadAt` |
| `counters` | `order` | Next order number |

Order items keep the product name and price from when the order was placed, so later price changes don't alter old orders. The admin panel shows the one-line `line` of an address.

## Project layout

```
backend/
  src/
    server.js            start-up (connects DB, loads demo data for MONGODB_URI=memory)
    app.js               Express app, route mounting
    config/env.js        all .env settings
    db.js                MongoDB connection
    lib/                 errors, Firebase, uploads, order flow, timezone helpers
    middleware/          auth + role guard, zod validation, central error handler
    models/              Mongoose models
    routes/admin/*.js    admin API
    routes/delivery.js   delivery API
    routes/customer.js   customer API (/api/customer)
    services/orders.js   status changes, assignment, order pricing
    seed/                demo data (copy of frontend mockData.js) + seed script
  tests/                 node:test + supertest + mongodb-memory-server
  uploads/               local image uploads (gitignored)
```

---

## Customer API

_Written by the customer-backend session. Mounted at `/api/customer` (`src/routes/customer.js`)._

Used by the Flutter customer app (`customer_app/`). Code: `src/routes/customer.js` and `src/routes/customer/*`. Tests: `tests/customer.test.js`.

**Sign-in.** The app signs in with Firebase phone OTP and sends `Authorization: Bearer <Firebase ID token>`. On the first sign-in the server creates the customer from the token's phone number. Blocked customers get `403`. For local testing with `AUTH_DEV_BYPASS=true`, send `x-dev-role: customer` and `x-dev-user-id: u-1` instead.

### Public (no sign-in)

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/store` | Store name, phone, open/closed, timings, `minOrderValue`, `minOrderSlabs`, `deliveryCharge`, `deliveryChargeSlabs`, `surcharges`, `storeLat`, `storeLng`, `deliveryChargeMode`, `freeDeliveryAbove`, `paymentMethods: ["COD"]` |
| GET | `/categories` | Active categories by sort order, each with `productCount` |
| GET | `/products?categoryId=&q=&inStock=true&sort=popular\|price_asc\|price_desc\|name` | Enabled products in active categories. Out-of-stock items are included (`available: false`) unless `inStock=true` |
| GET | `/banners` | Active banners in order: `[{ id, image, categoryId }]` |
| GET | `/combos` | Running combo offers with enough products in stock: `[{ id, title, price, pickCount, image, endDate, productIds }]` |
| GET | `/products/:id/reviews` | Newest visible reviews: `[{ id, name, rating, text, createdAt }]`. Products carry `rating` and `ratingCount` |
| GET | `/products/:id` | One product plus `related` (up to 6 from the same category). Disabled → `404` |

### Signed in as a customer

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/me` | `{ id, name, phone, email, birthDate, joinedAt, profileComplete, addresses }` |
| PUT | `/me` | `{ name, email?, birthDate? }`. The phone comes from the OTP login and can't be changed; `birthDate` can be set once |
| GET | `/addresses` | Saved addresses; exactly one has `isDefault: true` |
| POST | `/addresses` | `{ label, name, phone, house, area, city, state, pincode, isDefault? }` → `201` with the address. The first one becomes the default |
| PUT | `/addresses/:addressId` | Replace an address |
| PATCH | `/addresses/:addressId/default` | Make it the default; returns the list |
| DELETE | `/addresses/:addressId` | Returns the list; if the default is deleted the first remaining address becomes default |
| POST | `/orders` | Place a Cash on Delivery order, see below → `201` |
| POST | `/orders/online` | Same body; starts a Razorpay payment → `201 { checkoutId, keyId, razorpayOrderId, amount (paise), currency, total, name, phone, email }`. `503` when Razorpay isn't set up |
| POST | `/orders/online/verify` | `{ razorpay_order_id, razorpay_payment_id, razorpay_signature }` → `201` with the placed, paid order. Bad signature → `400` |
| POST | `/orders/online/failed` | `{ razorpay_order_id, reason? }`: the app reports a failed or cancelled payment |
| GET | `/orders?scope=all\|active\|completed\|cancelled&q=&page=&limit=` | `{ orders, total, page, limit }`, newest first. `q` matches the order ID or an item name |
| GET | `/orders/:id` | Details and tracking: `history[]` and `deliveryPerson: { id, name, phone }` once assigned. Someone else's order → `404` |
| POST | `/orders/:id/cancel` | `{ reason? }`. Only while the order is `Placed`; afterwards `409` ("call the store") |
| POST | `/enquiries` | Franchise enquiry `{ name, phone, email?, city, state?, address?, investment?, message? }` → `201 { id, referenceId, status }` |
| GET | `/coupons` | Coupons I can still use |
| POST | `/coupons/check` | `{ code, subtotal }` → `{ code, title, discount, ... }`, or `400` with the reason |
| GET | `/coupons/referral` | `{ enabled, code, friendGets, youGet }` |
| GET, POST | `/support` | My support chat / send `{ text }` or multipart `text` + `image` |
| GET | `/support/unread` | `{ unread }` replies |
| POST | `/support/read` | Marks the replies as seen |
| POST | `/orders/:id/cancel-request` | `{ reason? }`: ask the store to cancel an `Accepted` or `Preparing` order (`canRequestCancel`). The answer is in the order's `cancelRequest: { status: pending\|approved\|declined, reason, note, at }` |
| GET, POST | `/reviews` | My reviews (`?orderId=`) / rate a product of a delivered order: `{ orderId, productId, rating: 1..5, text? }`. Sending it again changes the review |
| GET | `/notifications` | News from the store: `[{ id, title, message, type, expiresAt, createdAt, read }]` |
| GET | `/notifications/unread` | `{ unread }` |
| POST | `/notifications/read` | Marks them all as seen |
| GET | `/enquiries` | The customer's own enquiries and their status |

**Placing an order.** Body: `{ items: [{ productId, qty, size? }], combos?: [{ comboId, qty, picks: [{ productId, size? }] }], couponCode?, addressId, notes? }`, or `address: {...}` instead of `addressId` for an unsaved address. The server:
- takes prices from the database (prices sent by the app are ignored);
- needs `size` for products with sizes, and uses that size's price;
- refuses disabled or out-of-stock items with `409` and a list of the items;
- refuses with `409` while the store is closed, and with `400` below `minOrderValue`;
- adds `deliveryCharge`, which is free when the item total reaches `freeDeliveryAbove`, the store's `deliveryChargeMode` is `included`, or every product has `deliveryIncluded`.

Receiver name and phone come from the address, else from the profile. Every order JSON includes `canCancel`.

**Online payment (Razorpay).** `GET /store` lists `paymentMethods: ["COD", "Online"]` when the Razorpay keys are set.
1. `POST /orders/online` prices the cart exactly like a COD order and creates a Razorpay order for that amount. No order exists yet.
2. The app opens Razorpay Checkout with `keyId`, `razorpayOrderId` and `amount`.
3. On success the app sends Razorpay's three values to `/orders/online/verify`. The server checks
   `HMAC-SHA256(razorpay_order_id + "|" + razorpay_payment_id, RAZORPAY_KEY_SECRET)` and only then creates the order
   (`paymentMethod: Online`, `paymentStatus: paid`, status `Placed`).
4. Webhook `POST /api/payments/razorpay/webhook` (no sign-in; `X-Razorpay-Signature` checked over the raw body with
   `RAZORPAY_WEBHOOK_SECRET`) handles `payment.captured` (places the order if the app never called verify, after
   checking the amount) and `payment.failed`. Both paths are idempotent: one checkout gives one order, whatever arrives first or twice.

COD orders get `paymentStatus: paid` when they are marked Delivered. A paid online order that is cancelled or rejected
is refunded by hand from the Razorpay dashboard (the admin page shows a note).

**Not stored yet.** The Enquiry model has no email, address or investment fields, so these are added to the enquiry's `message` text. Favourites, MRP and product tags stay in the app for now.

