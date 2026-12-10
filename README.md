# DeliveryTrack

See [Technical Documentation](./TECHNICAL_DOCUMENTATION.md) for the architecture, API overview, requirement coverage audit, and known gaps.

## Run the application

The React app uses Create React App and sends registration requests to the Express API at `http://localhost:5000` by default.

1. Copy `server/.env.example` to `server/.env` and set `MONGO_URI` and a long random `JWT_SECRET`.
2. Start the backend from `server` with `npm install` followed by `npm run dev`. It connects to MongoDB before listening on port `5000`.
3. Copy the project-root `.env.example` to `.env.local`, set a restricted browser Maps key, and use the same Google OAuth Web client ID as `GOOGLE_CLIENT_ID` in `server/.env`.
4. Start the React app from the project root with `npm install` followed by `npm start`.

The registration endpoint is `POST /api/users/register`. Set `REACT_APP_API_URL` in the React environment if the API is hosted at a different origin, and set `CLIENT_URL` in `server/.env` to the frontend origin.

### Production deployment

The Vercel deployment serves the React frontend; it does not run the Express API or MongoDB. Deploy `server` as a Node service on a host that supports long-running processes and Socket.IO (for example, Render), and use a hosted MongoDB database such as Atlas. A local MongoDB instance and its users are not automatically available to the deployed backend.

Set `REACT_APP_API_URL` in Vercel to the deployed backend origin, then redeploy the frontend because Create React App reads this value at build time. On the backend host, set `MONGO_URI`, a strong `JWT_SECRET`, `CLIENT_URL` to `https://deliverytrackrealtimereliverytracki.vercel.app`, and `GOOGLE_CLIENT_ID` if Google sign-in is enabled. Set the same Google client ID as `REACT_APP_GOOGLE_CLIENT_ID` in Vercel. Start the backend with `npm start` from the `server` directory.

### Password reset and Google sign-in setup

Password reset uses Gmail SMTP, which is separate from Google sign-in. Enable 2-Step Verification on the sender Google account and create a Google App Password; put the sender address in `GMAIL_USER` and the App Password in `GMAIL_APP_PASSWORD` in `server/.env`. Do not use your normal Gmail password or commit `.env` files.

For Google sign-in, create an OAuth 2.0 Web application client in Google Cloud. Add `http://localhost:3000` (and your deployed frontend origin) as an allowed JavaScript origin. Put that client ID in both `GOOGLE_CLIENT_ID` in `server/.env` and `REACT_APP_GOOGLE_CLIENT_ID` in `.env.local`. The backend verifies the Google credential; the OAuth client ID is public, but Gmail credentials and `JWT_SECRET` must remain server-only.

Google Maps is rendered through the shared `src/Pages/Maps.jsx` component and the live-delivery map wrapper. Enable the Maps JavaScript API and Routes API (with billing) for the restricted browser key to display driving paths. Agents confirm pickup before starting GPS updates over authenticated Socket.IO; assigned customers and administrators can view the moving truck marker and route toward the destination. The crosshair control centers the map on the viewer's current GPS location. The agent must keep the dashboard open and resume GPS sharing after reloading or navigating away.

## Delivery request workflow

Customers can submit a delivery request from **New Delivery** and view its tracking ID, current status, and status history in **My Orders**. Admins review requests in **Delivery Requests** and confirm or reject them. Approved agents can accept confirmed requests by supplying an estimated delivery time, then mark their assigned delivery as delivered.

The authenticated customer API is:

- `POST /api/deliveries` — create a request with pickup, destination, schedule, and parcel details.
- `GET /api/deliveries` — list the signed-in customer's requests.
- `POST /api/deliveries/:deliveryId/cancel` — cancel an eligible request within one hour of creation. Only `Pending`, `Confirmed`, and `Accepted` requests can be cancelled.
- `GET /api/users/addresses` — list saved customer addresses.
- `POST /api/users/addresses` — save an address.
- `PUT /api/users/addresses/:addressId` and `DELETE /api/users/addresses/:addressId` — update or remove a saved address.

The authenticated admin API is:

- `GET /api/admin/deliveries` — list customer requests.
- `PUT /api/admin/deliveries/:deliveryId/review` with `{"status":"Confirmed"}` or `{"status":"Rejected"}` — review a pending request.

Admins can assign a confirmed request to an approved agent using `PUT /api/admin/deliveries/:deliveryId/assign` with `agentId` and a future `estimatedDeliveryAt`. Approved agents can also accept a confirmed unassigned request using `POST /api/agent/deliveries/:deliveryId/accept`. An assigned agent confirms pickup using `POST /api/agent/deliveries/:deliveryId/pickup`, starts GPS tracking using `POST /api/agent/deliveries/:deliveryId/start`, then marks it delivered using `POST /api/agent/deliveries/:deliveryId/complete`.

Admins can open **Reports** or call `GET /api/admin/reports` for delivery totals, pending and active counts, average completion time, delivery success rate, and deliveries per agent. Success rate is delivered divided by delivered, failed, and cancelled outcomes; average completion is measured from request creation to the delivered status event. On-time performance and customer satisfaction are not yet measured.

The public home page is available at `/`; `/signup` offers sign-in and registration links. Customer, agent, and admin workspaces use responsive layouts with a mobile navigation drawer. Delivery status progresses through `Pending → Confirmed → Accepted → Picked Up → In Transit → Delivered`; admins can assign approved agents manually, and approved agents can still self-accept confirmed unassigned work. Admin Assignments shows accepted, picked-up, in-transit, and completed deliveries. Password-reset links are one-time, hashed in MongoDB, and expire after 15 minutes. Google sign-in verifies a Google-issued credential; new accounts can choose Customer or Agent, while existing accounts keep their stored role. Admin is not selectable through public sign-in. Both integrations remain unavailable until their corresponding environment values are configured. Customer, admin, and agent Notifications pages remain in-app feeds; they do not send delivery notifications by email or push. Admin notification categories and dashboard appearance are saved as local admin preferences. Agents can upload a profile photo; the client resizes it to a JPEG data URL stored in their MongoDB user document.

This project was bootstrapped with [Create React App](https://github.com/facebook/create-react-app).

## Available Scripts

In the project directory, you can run:

### `npm start`

Runs the app in the development mode.\
Open [http://localhost:3000](http://localhost:3000) to view it in your browser.

The page will reload when you make changes.\
You may also see any lint errors in the console.

### `npm test`

Launches the test runner in the interactive watch mode.\
See the section about [running tests](https://facebook.github.io/create-react-app/docs/running-tests) for more information.

### `npm run build`

Builds the app for production to the `build` folder.\
It correctly bundles React in production mode and optimizes the build for the best performance.

The build is minified and the filenames include the hashes.\
Your app is ready to be deployed!

See the section about [deployment](https://facebook.github.io/create-react-app/docs/deployment) for more information.

### `npm run eject`

**Note: this is a one-way operation. Once you `eject`, you can't go back!**

If you aren't satisfied with the build tool and configuration choices, you can `eject` at any time. This command will remove the single build dependency from your project.

Instead, it will copy all the configuration files and the transitive dependencies (webpack, Babel, ESLint, etc) right into your project so you have full control over them. All of the commands except `eject` will still work, but they will point to the copied scripts so you can tweak them. At this point you're on your own.

You don't have to ever use `eject`. The curated feature set is suitable for small and middle deployments, and you shouldn't feel obligated to use this feature. However we understand that this tool wouldn't be useful if you couldn't customize it when you are ready for it.

## Learn More

You can learn more in the [Create React App documentation](https://facebook.github.io/create-react-app/docs/getting-started).

To learn React, check out the [React documentation](https://reactjs.org/).

### Code Splitting

This section has moved here: [https://facebook.github.io/create-react-app/docs/code-splitting](https://facebook.github.io/create-react-app/docs/code-splitting)

### Analyzing the Bundle Size

This section has moved here: [https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size](https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size)

### Making a Progressive Web App

This section has moved here: [https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app](https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app)

### Advanced Configuration

This section has moved here: [https://facebook.github.io/create-react-app/docs/advanced-configuration](https://facebook.github.io/create-react-app/docs/advanced-configuration)

### Deployment

This section has moved here: [https://facebook.github.io/create-react-app/docs/deployment](https://facebook.github.io/create-react-app/docs/deployment)

### `npm run build` fails to minify

This section has moved here: [https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify](https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify)
