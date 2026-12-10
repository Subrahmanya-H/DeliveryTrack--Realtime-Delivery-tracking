# Real-Time Delivery Tracking & Order Management System

## 1. Purpose and current scope

DeliveryTrack is a browser-based delivery request, assignment, and tracking application for customers, delivery agents, and administrators. It is a web application, not a native Android or iOS app. The customer and staff dashboards are responsive and provide mobile navigation.

The current implementation uses React, Express, MongoDB through Mongoose, Socket.IO, and Google Maps Platform. This document describes the code as it exists, including incomplete requirements; it is not a claim that every proposed requirement is implemented.

## 2. Architecture

- **Frontend:** Create React App, React Router, CSS, and `@vis.gl/react-google-maps`.
- **Backend:** Node.js and Express REST API.
- **Database:** MongoDB. Mongoose models are `User` and `Delivery`.
- **Authentication:** JWT bearer tokens for password and Google sign-in; the API reloads the user and checks the current database role on protected requests.
- **Real time:** Socket.IO, authenticated delivery rooms, and an administrator room.
- **Maps:** Google Maps JavaScript API, Places/geocoding features, and browser geolocation. A valid browser API key is required for map features.

The server connects to MongoDB before it starts accepting requests. The main entry points are `src/App.js` and `server/server.js`.

## 3. Application routes

| Route | Purpose |
| --- | --- |
| `/` | Public company landing page |
| `/signup` | Sign-in or registration choices |
| `/login` | Username/email and password login |
| `/forgot-password` | Request a one-time email reset link |
| `/reset-password` | Set a new password from a valid reset link |
| `/register` | Customer or delivery-agent registration |
| `/customer/dashboard` | Customer orders, tracking, addresses, profile |
| `/agent/dashboard` | Agent assignments, tracking, verification, profile |
| `/Admin/dashboard` | Admin overview, requests, agents, assignments, tracking, settings |

Password-reset pages and API endpoints are implemented, but Gmail SMTP must be configured before email requests can be delivered. Google sign-in also requires a Google OAuth Web client ID.

## 4. Main workflows

### Google sign-in and account roles

1. A new Google sign-in can select Customer or Agent before the account is created; Customer is selected by default.
2. The backend accepts only Customer or Agent for new accounts. Existing accounts retain their database role when linked or signed in, and Admin cannot be selected through public sign-in.
3. Agent accounts complete profile and verification details for administrator review before working as delivery agents.

### Customer

1. Register and sign in.
2. Create a delivery request with pickup, destination, schedule, parcel, and recipient information.
3. Use a saved address or create/update/delete saved addresses.
4. See request history, tracking ID, status history, estimated delivery, and the live agent location when available.
5. Cancel an eligible request within one hour of creation while it is `Pending`, `Confirmed`, or `Accepted`.

### Delivery agent

1. Register with the Agent role and submit vehicle and driving-licence details.
2. Wait for an administrator to approve the agent profile.
3. Receive a delivery assigned by an admin, or accept a confirmed unassigned request, with an estimated delivery time.
4. Mark the parcel as picked up, then start the delivery; the agent's browser requests GPS access and sends locations while it is in transit.
5. Mark an in-transit delivery as delivered.
6. Upload a profile photo. The client resizes it to JPEG and the API stores its data URL in the agent's MongoDB `User.profileImage` field.

### Administrator

Administrators can review delivery requests, assign confirmed requests to approved agents, approve/reject agent verification, view customers and agents, monitor delivery assignments and live locations, and see an active-delivery count. The Reports page summarizes delivery totals, average completion time, success rate, and deliveries per agent. The settings page includes descriptive operational settings, browser-local notification category switches, and a small set of browser-local dashboard themes.

## 5. Delivery lifecycle and tracking

The implemented delivery path is:

`Pending → Confirmed → Accepted → Picked Up → In Transit → Delivered`

An administrator can reject a `Pending` request or assign a `Confirmed` request to an approved agent. Approved agents can also accept a confirmed unassigned request. Assignment is atomic and only one agent can claim a request. The assigned agent confirms pickup before GPS tracking starts. An eligible customer can cancel within the one-hour cancellation window. The model also declares additional statuses (`Assigned`, `Declined`, `Pickup Started`, and `Failed`) that are not currently driven by the main UI/API workflow.

Pickup slots are validated by the API against four fixed values: `09:00-12:00`, `12:00-15:00`, `15:00-18:00`, and `18:00-20:00`.

### Socket.IO events

- `delivery:join` validates delivery access before joining a tracking room.
- `delivery:leave` leaves a room.
- `delivery:location` accepts an update only from the approved agent assigned to an in-transit delivery. Updates are limited to one every three seconds per socket and are saved as the delivery's latest location.
- `delivery:status` is sent to the delivery room and administrator room for status changes.
- `delivery:created` notifies the administrator room of a new request.

Location access is restricted to the delivery's customer, assigned approved agent, and administrators. Location history is not stored as a time-series; the delivery document stores the latest live location and a status-history array.

## 6. Data model

### `User`

Stores first/last name, unique email and username, optional phone/address fields, role, hashed password, GPS consent, saved addresses, and agent profile fields. Google-only accounts store a unique provider subject; password reset stores only a hashed one-time token and expiry. Reset increments `tokenVersion` so issued versioned sessions become invalid. Agent details include vehicle information, driving-licence data, verification status, availability, and approval status. `profileImage` stores a resized JPEG data URL for agent profile photos.

### `Delivery`

Stores a unique tracking ID, customer and optional assigned-agent references, pickup and destination addresses/coordinates, recipient details, pickup schedule, parcel details, status, estimated delivery time, latest live location, review remarks, and timestamped status history.

Coordinates are validated for latitude/longitude bounds. Location updates include an update time and can include accuracy, heading, and speed.

## 7. HTTP API overview

Protected endpoints require `Authorization: Bearer <JWT>`. Role restrictions are applied by the Express route middleware.

### Authentication and accounts

| Method | Endpoint | Access |
| --- | --- | --- |
| `POST` | `/api/users/register` | Public; Customer or Agent registration |
| `POST` | `/api/auth/login` | Public |
| `POST` | `/api/auth/google` | Public; verifies a Google ID token on the server |
| `POST` | `/api/auth/forgot-password` | Public; rate-limited and sends a reset email when configured |
| `POST` | `/api/auth/reset-password` | Public; atomically consumes a one-time reset token |
| `GET`, `PUT` | `/api/users/profile` | Customer or Admin |
| `GET`, `POST` | `/api/users/addresses` | Customer |
| `PUT`, `DELETE` | `/api/users/addresses/:addressId` | Customer |
| `GET` | `/api/users/customers` | Admin |

### Customer deliveries

| Method | Endpoint | Access |
| --- | --- | --- |
| `POST` | `/api/deliveries` | Customer |
| `GET` | `/api/deliveries` | Customer |
| `POST` | `/api/deliveries/:deliveryId/cancel` | Customer |

### Agent

| Method | Endpoint | Access |
| --- | --- | --- |
| `GET`, `PUT` | `/api/agent/profile` | Agent |
| `PATCH` | `/api/agent/profile/photo` | Agent |
| `GET` | `/api/agent/deliveries` | Approved Agent |
| `POST` | `/api/agent/deliveries/:deliveryId/accept` | Approved Agent |
| `POST` | `/api/agent/deliveries/:deliveryId/pickup` | Assigned approved Agent |
| `POST` | `/api/agent/deliveries/:deliveryId/start` | Assigned approved Agent after pickup |
| `POST` | `/api/agent/deliveries/:deliveryId/complete` | Assigned approved Agent |

### Administrator

| Method | Endpoint | Access |
| --- | --- | --- |
| `GET` | `/api/admin/customers`, `/api/admin/agents`, `/api/admin/deliveries`, `/api/admin/stats` | Admin |
| `PUT` | `/api/admin/agents/:agentId/verification` | Admin |
| `PUT` | `/api/admin/deliveries/:deliveryId/review` | Admin |
| `PUT` | `/api/admin/deliveries/:deliveryId/assign` | Admin |
| `GET` | `/api/admin/reports` | Admin |

## 8. Requirements coverage audit

| Requirement | Status | Notes |
| --- | --- | --- |
| Create and view delivery orders | **Covered** | Customers submit requests and view their orders/history. |
| Live delivery tracking | **Covered with setup dependency** | Requires Google Maps configuration, an approved assigned agent, GPS permission, and an open agent dashboard during tracking. |
| Transparent status updates | **Covered** | Status history and Socket.IO updates are used in the dashboards. |
| Delivery-agent assignments and status updates | **Covered** | Admins can assign confirmed requests to approved agents; approved agents can also self-accept an unassigned request. |
| Agent location sharing | **Covered with setup dependency** | Browser GPS + authenticated Socket.IO; no native background tracking. |
| Admin user/order management | **Partial** | Admin can review deliveries, assign agents, and review agent verification; user deletion is not implemented. |
| Admin live monitoring | **Covered with setup dependency** | Admin map displays saved stops/latest live locations when coordinates and the Maps key are available. |
| Admin settings | **Partial** | Theme and notification-category switches apply locally in the current browser. General, delivery, map, and security details are informational, not centrally editable settings. |
| Performance reports | **Partial** | Admin reports show total, pending, active and delivered counts, average completion duration, success rate, and assignments per agent. |
| On-time rate, tracking accuracy, customer satisfaction | **Not implemented** | No ETA-versus-delivery KPI, tracking accuracy metric, ratings, or satisfaction survey is present. |
| In-app notifications | **Partial** | Feeds are derived from delivery history and agent review events; no email, SMS, or push notifications are sent. Admin category switches are saved in that browser only. |
| Responsive desktop/mobile UI | **Covered for web** | Responsive layouts and mobile hamburger navigation are provided; this is not a native mobile application. |
| Secure authentication and role checks | **Partial** | JWT and backend role guards exist; reset tokens are hashed, expire in 15 minutes, are consumed atomically, and increment token version. Google ID tokens are verified server-side. Gmail and Google OAuth environment configuration is still required; no MFA or refresh-token flow is implemented. |
| High-volume scalability and high availability | **Not verified/implemented** | No load testing, deployment topology, horizontal scaling, or HA/failover configuration is included. |
| Payments, invoicing, route optimization, third-party logistics | **Out of scope** | No implementation found. |

## 9. Known gaps and recommended next work

1. **Configure auth providers:** Add Gmail App Password credentials and the Google OAuth Web client ID to local/deployment environment variables. Gmail SMTP and Google sign-in are separate integrations; no secrets belong in source control.
2. **Extend reporting:** Define on-time thresholds, time-zone rules, tracking accuracy, and customer satisfaction collection before adding those KPIs. Current success rate is delivered/(delivered + failed + cancelled); average duration runs from request creation to its delivered status event.
3. **Production readiness:** Configure deployment secrets, restricted Maps keys, HTTPS, database backups, monitoring, distributed rate limiting, and load/availability testing. The current development setup does not prove the non-functional scaling/availability targets.

## 10. Configuration and local run

Backend configuration in `server/.env`:

- `MONGO_URI` — required MongoDB connection string.
- `MONGO_DB_NAME` — optional database name; defaults to `delivery_tracking`.
- `JWT_SECRET` — required for authentication and authenticated sockets.
- `CLIENT_URL` — optional additional allowed frontend origin.
- `PORT` — optional; defaults to `5000`.
- `GOOGLE_CLIENT_ID` — Google OAuth Web client ID used to verify Google ID tokens.
- `GMAIL_USER` and `GMAIL_APP_PASSWORD` — Gmail sender account and its App Password for reset email.

Frontend configuration in `.env.local`:

- `REACT_APP_API_URL` — optional API origin; defaults to `http://localhost:5000`.
- `REACT_APP_GOOGLE_MAPS_API_KEY` — browser key for Google Maps features.
- `REACT_APP_GOOGLE_CLIENT_ID` — same Google OAuth Web client ID as the backend.

Run the backend from `server` with `npm install` and `npm run dev`. Run the frontend from the project root with `npm install` and `npm start`.

## 11. Verification

The project has focused React tests for the Home, Admin, Agent, Customer, and New Delivery flows. Run `npm test -- --watchAll=false --runInBand` from the frontend project root and `npm run build` for a production compilation. Backend syntax checks can be run with `node --check` on the changed server files.
