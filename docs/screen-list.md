# ClickMark24 — Screen List (MVP)

Scope: *Chai & Everyday Items Ordering App — Developer Requirement Brief*.
Stack: Flutter (customer app) · React + Tailwind (admin panel + delivery page) · Node.js/Express · MongoDB · Firebase Auth.

Legend: **Core** = needed for the MVP · *Optional* = small extra, can be dropped to save time.

---

## A. Customer Android app (Flutter) — 17 screens

| # | Screen | Key elements | Priority |
|---|---|---|---|
| C1 | Splash | ClickMark24 logo, auth check → Home or Login | Core |
| C2 | Login — phone number | +91 phone input, "Send OTP" (Firebase phone auth) | Core |
| C3 | OTP verification | 6-digit OTP, resend timer, auto-read on Android | Core |
| C4 | Profile setup | Name (and optional email) on first login | Core |
| C5 | Home | Category tiles (Chai, Tea, Coffee, Snacks, Others), popular items, "Become a Franchise Partner" banner, cart badge | Core |
| C6 | Product list (by category) | Image, name, price, available / out of stock, quick "Add" button | Core |
| C7 | Search | Search products by name | *Optional* |
| C8 | Product details | Large image, description, price, quantity selector, Add to cart | Core |
| C9 | Cart | Items, +/- quantity, remove, subtotal, delivery charge (if any), total | Core |
| C10 | Checkout | Name, phone, selected address, order notes, payment = Cash on Delivery, Place Order | Core |
| C11 | Address list / add-edit address | Saved addresses, add/edit/delete, set default | Core |
| C12 | Order placed | Success message, order ID, "Track order" | Core |
| C13 | My orders | Order history with status chips | Core |
| C14 | Order details / tracking | Items, total, address, status timeline (Placed → Accepted → Preparing → Out for Delivery → Delivered) | Core |
| C15 | Profile | Name, phone, addresses link, franchise link, logout | Core |
| C16 | Franchise enquiry form | Applicant name, phone, city/location, message, Submit | Core |
| C17 | Franchise enquiry submitted | Confirmation message (can be a dialog) | Core |

Shared states (not separate screens): loading, empty cart, empty orders, no internet, error retry.

---

## B. Admin web panel (React + Tailwind) — 12 screens

| # | Screen | Key elements | Priority |
|---|---|---|---|
| A1 | Admin login | Email + password (Firebase), role check | Core |
| A2 | Dashboard | Today's orders by status, new orders alert, new franchise enquiries count | Core |
| A3 | Orders list | Filter by status/date, search by order ID/phone, new-order highlight | Core |
| A4 | Order details | Items, customer, address, notes; Accept / Reject; update status; assign or change delivery person; status history | Core |
| A5 | Categories | List, add/edit (modal), enable/disable, delete, sort order | Core |
| A6 | Products list | Filter by category, price, availability toggle, enable/disable, delete | Core |
| A7 | Add / edit product | Name, category, description, price, image upload, availability | Core |
| A8 | Customers list | Name, phone, number of orders, joined date | Core |
| A9 | Customer details | Profile, addresses, previous orders | Core |
| A10 | Delivery staff | List, add (creates Firebase login), edit, deactivate | Core |
| A11 | Franchise enquiries | List with filter (New / Contacted / Closed), detail drawer, status update | Core |
| A12 | Admin settings | Change password, store details (name, phone, delivery charge) | *Optional* |

---

## C. Delivery person page (React, mobile-first web) — 4 screens

| # | Screen | Key elements | Priority |
|---|---|---|---|
| D1 | Delivery login | Email/phone + password (account created by admin) | Core |
| D2 | Assigned orders | Only orders assigned to this person, grouped by status | Core |
| D3 | Delivery order details | Pickup details, customer name, tap-to-call phone, address (open in Google Maps link), items, COD amount to collect; buttons: Picked Up → Out for Delivery → Delivered | Core |
| D4 | Delivered history | Today's / past completed deliveries | *Optional* |

---

## Totals

| App | Core | Optional | Total |
|---|---|---|---|
| Customer app | 16 | 1 | 17 |
| Admin panel | 11 | 1 | 12 |
| Delivery page | 3 | 1 | 4 |
| **All** | **30** | **3** | **33** |

---

## Order status flow (proposed, needs client confirmation)

The brief lists customer statuses (Placed, Accepted, Preparing, Out for Delivery, Delivered) and delivery statuses (Picked Up, Out for Delivery, Delivered) separately. Proposed single flow:

```
Placed → Accepted → Preparing → Picked Up → Out for Delivery → Delivered
   └→ Rejected (by admin)      └→ Cancelled (by admin)
```

- The customer app shows "Picked Up" as "Out for Delivery" if a simpler view is preferred.
- Delivery person can only move: Picked Up → Out for Delivery → Delivered.

## Points to confirm with the client

1. Is the status flow above acceptable, including Rejected and Cancelled?
2. Can a customer cancel an order themselves (e.g. before Accepted)?
3. Is there a delivery charge or minimum order value?
4. Store opening hours: should ordering be blocked when the store is closed?
5. Does the delivery person log in with email/password or phone OTP?
6. Are the optional screens (Search, Admin settings, Delivered history) wanted in v1?
