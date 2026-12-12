# ClickMark24 — Development Timeline (MVP)

Based on: *Developer Requirement Brief* and [screen-list.md](screen-list.md) (30 core screens).
Stack: Flutter · React + Tailwind · Node.js/Express · MongoDB · Firebase Auth.

**Estimate: about 8 weeks with 1 full-stack developer, or 5–6 weeks with 2 developers** (one Flutter, one backend + web).
Weeks are working weeks (5 days). The estimate assumes the client answers the open questions and provides content on time (see *Client dependencies*).

---

## Plan for 1 developer (8 weeks)

| Week | Phase | Work | Output |
|---|---|---|---|
| 0 (2–3 days) | Kickoff | Confirm open points, set up Firebase project, MongoDB Atlas, image storage, Git repo, hosting accounts; finalize brand colours and UI style | Signed-off scope, accounts ready |
| 1 | Backend foundation | Express project, Firebase token middleware, roles (customer/admin/delivery), MongoDB models (users, categories, products, orders, enquiries), image upload | Running API with auth |
| 2 | Backend APIs | Catalog CRUD, order placement (COD), status flow, delivery assignment, franchise enquiries, API docs | Complete API, Postman collection |
| 3 | Admin panel I | Login, layout, categories, products (add/edit/image/availability), orders list and order details | Admin can manage menu and orders |
| 4 | Admin panel II + delivery page | Assign delivery, customers, delivery staff, enquiries, dashboard; delivery login, assigned orders, status updates | **Demo 1:** admin + delivery web |
| 5 | Customer app I | Splash, phone OTP login, profile setup, home, product list, product details, cart | App browsing and cart working |
| 6 | Customer app II | Checkout, addresses, order placed, my orders, order tracking, profile, franchise enquiry | **Demo 2:** test APK to client |
| 7 | Integration and testing | End-to-end order flow across all three parts, bug fixes, UI polish, client testing feedback | Release candidate |
| 8 | Launch and handover | Deploy backend and admin web, Play Store release, load real menu, handover docs, credentials, DB backup | **Live MVP** |

## Plan for 2 developers (5–6 weeks)

| Week | Developer 1 (backend + web) | Developer 2 (Flutter) |
|---|---|---|
| 0 | Kickoff and accounts setup | Kickoff, app UI design in brand style |
| 1 | Backend foundation and auth | App skeleton, OTP login, home, product screens (mock data) |
| 2 | Backend APIs | Cart, checkout, addresses (mock data) |
| 3 | Admin panel I | Connect app to live API, orders and tracking |
| 4 | Admin panel II + delivery page | Profile, franchise enquiry, polish |
| 5 | Integration, testing, deployment | Integration, testing, Play Store submission |
| 6 | Buffer: fixes, Play Store review, handover | Buffer |

---

## Milestones

| Milestone | When (1 dev) | Client checks |
|---|---|---|
| M1: Scope sign-off | End of week 0 | Screen list, status flow, open questions answered |
| M2: Admin + delivery demo | End of week 4 | Menu management, order handling, delivery updates |
| M3: Test APK | End of week 6 | Full order flow on a real phone |
| M4: Go-live + handover | End of week 8 | Live app, admin access, documents |

## Client dependencies

These can delay the timeline if late:

| Item | Needed by |
|---|---|
| Answers to the open questions in screen-list.md | Week 0 |
| Product list: names, categories, prices, photos | Week 3 |
| Store details: address, phone, hours, delivery charge | Week 3 |
| Hosting and domain (or approval for suggested hosting) | Week 1 |
| Firebase project on Blaze (paid) plan for phone OTP | Week 5 |
| Google Play Developer account ($25 one-time) | Week 6 |
| Privacy policy URL and app store listing text/screenshots | Week 7 |
| Testers' phones for client testing | Week 6 |

**Play Store warning:** a new *personal* Google Play developer account must run a closed test with at least 12 testers for 14 days before it can publish to production. An *organization* account (needs a D-U-N-S number) skips this. Create the account early, or the launch moves by about 2 weeks.

## Suggested hosting (low cost)

| Part | Service |
|---|---|
| Backend API | Render, Railway or a small VPS |
| Database | MongoDB Atlas (free tier to start) |
| Admin panel + delivery page | Vercel or Netlify |
| Product images | Cloudinary (free tier) |
| Authentication | Firebase Auth |

## Not in this timeline

Anything listed under "Not included in the initial version" in the brief: iOS app, online payments, GPS tracking, multiple outlets, franchise dashboards, loyalty and coupons. These can be estimated as phase 2.
