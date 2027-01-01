# ClickMark24 Vendor (Flutter, Android)

App for vendors: shops and partners that sell their own products through ClickMark24.

- **Sign in** with email + password. The login is created by a ClickMark24 admin (web admin → *Vendors* → *Create Login*), who sends the vendor a link to set the password. *Forgot password?* sends a reset email.
- **Become a vendor**: an application form (no login needed). It shows up in the admin's *Vendors* page as *Pending*; the admin approves it and creates the login.
- **Home**: open / total orders, products shown, out of stock, and the latest open orders. The bell lists new and cancelled orders, low stock, reviews and news from ClickMark24.
- **Products**: add, edit, show / hide and in stock / out of stock. Each product has a picture (camera or gallery, uploaded to the backend → Cloudinary), name, category, price, MRP, description, and optionally the number of pieces in stock (the same count as the admin's *Inventory* page). A product ClickMark24 switched off can't be switched back on by the vendor.
- **Orders**: orders that include the vendor's products (open / all), with only the vendor's own items, the amount, the delivery partner (with a Call button) and the status timeline. A banner warns when the customer asked to cancel. ClickMark24 still runs and delivers the order.
- **Profile**: shop name, owner name, mobile, area; support chat with ClickMark24, reviews of the vendor's products; sign out.
- **Push notifications** need the Firebase settings below and the service account on the server. Without them the app still checks for news every 30 seconds while it is open.

API: `/api/vendor/*` on the backend (see `backend/README.md`, *Vendor app*).

## Firebase settings

The app uses the same Firebase project as the customer app, passed at build time from `firebase.env.json` (git-ignored):

```json
{
  "FIREBASE_API_KEY": "…",
  "FIREBASE_APP_ID": "…",
  "FIREBASE_PROJECT_ID": "…",
  "FIREBASE_SENDER_ID": "…",
  "FIREBASE_STORAGE_BUCKET": "…"
}
```

The values come from `customer_app/android/app/google-services.json` (`client[0].api_key[0].current_key`, `client[0].client_info.mobilesdk_app_id`, `project_info.project_id`, `project_info.project_number`, `project_info.storage_bucket`).

Before publishing on the Play Store: in Firebase → Project settings → *Add app* → Android, register `com.clickmark24.vendor`, and put that app's `mobilesdk_app_id` in `FIREBASE_APP_ID`. Email/Password sign-in must be enabled in Firebase → Authentication (it already is for admin and delivery logins).

## Run and build

```bash
cd vendor_app
flutter pub get

# Against the live API
flutter run --dart-define=API_URL=https://api.clickmark24.in --dart-define-from-file=firebase.env.json
flutter build apk --release --dart-define=API_URL=https://api.clickmark24.in --dart-define-from-file=firebase.env.json

# Against a local backend in demo mode (AUTH_DEV_BYPASS=true): "Sign in as demo vendor", no Firebase needed
flutter run --dart-define=API_URL=http://<this PC's IP>:5000 --dart-define=AUTH_MODE=dev
```

Release builds are signed with debug keys until an upload key is set up (see `customer_app/android/app/build.gradle.kts` for how the customer app does it).
