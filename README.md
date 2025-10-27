# David Drive — Local Ride Booking (Maps integration)

This is a small demo that provides an interactive ride-booking UI with a map-based pickup selector and a tiny local backend for storing bookings.

What I changed
- Added a map and pickup selection UI to `drive.html` and styles in `hawah.css`.
- Implemented mapping with Leaflet + OpenStreetMap and Nominatim-based search/reverse-geocoding in `lu.js`.
- Scaffolded an Express backend (`server.js`) that saves bookings to `bookings.json` and added a simple admin UI at `admin.html`.

Quick setup (run locally)
1. Open PowerShell in the project folder and install dependencies, then start the server:

```powershell
cd 'C:\Users\ADMIN\OneDrive\Desktop\david drive'
npm install
npm start
```

2. Open http://localhost:3000 in your browser. The site must be served over HTTP (not file://) so POST/GET work correctly.

How the map works (Leaflet + OSM)
- The app uses Leaflet for map rendering and tile layers from OpenStreetMap (no API key required).
- Clicking the map drops a draggable marker and reverse-geocodes the address using Nominatim; values are stored in hidden lat/lng inputs.
- The pickup input uses a datalist populated by Nominatim search results for lightweight autocomplete.

Server endpoints
- POST /api/bookings — save a booking (used by the booking form)
- GET /api/bookings — list bookings (used by the admin page)
- DELETE /api/bookings/:id — delete a booking by id (admin action)

Admin UI
- Open `/admin.html` (for example http://localhost:3000/admin.html) to view saved bookings and delete them.

Notes and next steps
- Nominatim is free but has usage policies and rate limits; for production use consider a hosted or paid geocoding/indexing solution.
- The Express server stores data in `bookings.json`. For production use, replace with a database and add authentication/authorization for admin endpoints.
- If you prefer Google Maps instead, I can revert the frontend and insert your API key (requires Maps/Places enabled and billing setup).

Notifications (SendGrid email)
If you want email notifications when someone visits the site, the server includes a simple SendGrid integration.

Environment variables to set (recommended method)
- SENDGRID_API_KEY — your SendGrid API key
- SENDGRID_FROM — sender email (verified on SendGrid), e.g. no-reply@yourdomain.com
- SENDGRID_TO — recipient email for notifications
- NOTIFY_INTERVAL_MIN — minimum minutes between notifications from the same IP/path (default 10)

Example (PowerShell temporary env vars):
```powershell
$env:SENDGRID_API_KEY = 'SG.xxxxx'
$env:SENDGRID_FROM = 'no-reply@yourdomain.com'
$env:SENDGRID_TO = 'you@domain.com'
npm start
```

Notes:
- The server middleware only sends notifications for GET requests that accept `text/html` (page loads) and rate-limits by IP+path to avoid spam.
- For production, set these env vars in your host's environment configuration rather than in source.

If you'd like, I can:
- Add a simple admin login and a UI to export bookings as CSV.
- Add server-side validation and unit tests for the endpoints.

---

Last updated: 2025-10-27
# David Drive — Local Ride Booking (Maps integration)

This project sample adds a simple online ride booking UI with Google Maps pickup selection.

What I changed
- Added a map container and reworked the booking form in `drive.html` so users can pick a pickup point by clicking the map or using autocomplete.
- Implemented `initMap` and pickup/destination Autocomplete logic in `lu.js` (uses Places and Geocoding).
- Added styles for the map and layout to `hawah.css`.

Setup (no API key required — uses Leaflet + OpenStreetMap)
This project now uses Leaflet and OpenStreetMap (Nominatim) so you don't need a Google Maps API key.

How it works
- The page initializes a Leaflet map (centered on Accra by default). Click on the map to drop a draggable marker; the pickup input is filled with the reverse-geocoded address (via Nominatim) and hidden lat/lng fields are set.
- The pickup input has a lightweight autocomplete (datalist) powered by Nominatim search.
- Submitting the booking form shows a confirmation message (simulated booking) including pickup coordinates and posts to the local server at `/api/bookings` if available.

Notes and next steps
- This is a front-end demo only. For real bookings, POST the booking payload to a backend to store and dispatch drivers.
- Protect your API key: restrict it by HTTP referrer and use server-side components for sensitive operations.
- Add validation and rate-limiting on the backend. Consider payment integration and real-time driver tracking.

If you want, I can wire a tiny Express server to receive booking requests and save them to a JSON file or SQLite DB for testing.

Server (optional) — how to run locally
1. In your project folder open a terminal and run:

```powershell
npm install
npm start
```

2. The server will serve the site at http://localhost:3000 and accept POST requests at `/api/bookings` to save bookings in `bookings.json`.

Notes:
-- When using the server, open the site at http://localhost:3000 (not via file://) so the booking POSTs succeed.
