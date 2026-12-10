
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import LiveDeliveryMap from "../components/LiveDeliveryMap";
import Hamburger from "../components/hamburger";
import "./Customer.css";
import NewDelivery from "./NewDelivery";

const API_BASE_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

function Customer() {
  const navigate = useNavigate();
  const [activePage, setActivePage] = useState("Home");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState("");
  const [ordersReload, setOrdersReload] = useState(0);
  const [cancellingOrderId, setCancellingOrderId] = useState("");
  const [cancellationError, setCancellationError] = useState("");
  const [cancellationMessage, setCancellationMessage] = useState("");
  const [addresses, setAddresses] = useState([]);
  const [addressesLoading, setAddressesLoading] = useState(false);
  const [addressesError, setAddressesError] = useState("");
  const [addressMessage, setAddressMessage] = useState("");
  const [addressSaving, setAddressSaving] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState("");
  const [addressForm, setAddressForm] = useState({
    label: "",
    address1: "",
    address2: "",
    address3: "",
    city: "",
    state: "",
    country: "India",
    zipCode: "",
  });

  const savedUser =
    localStorage.getItem("deliveryUser") ||
    sessionStorage.getItem("deliveryUser");

  let user = {};

  try {
    user = savedUser ? JSON.parse(savedUser) : {};
  } catch {
    user = {};
  }

  const [profile, setProfile] = useState(user);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  const customerName = profile.firstName || user.firstName || "Customer";

  useEffect(() => {
    const controller = new AbortController();
    const token =
      localStorage.getItem("deliveryToken") ||
      sessionStorage.getItem("deliveryToken");

    const loadOrders = async () => {
      setOrdersLoading(true);
      setOrdersError("");
      try {
        const response = await fetch(`${API_BASE_URL}/api/deliveries`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          signal: controller.signal,
        });
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.message || "Unable to load your orders.");
        }

        setOrders(Array.isArray(result.deliveries) ? result.deliveries : []);
      } catch (error) {
        if (error.name !== "AbortError") {
          setOrdersError(error.message || "Unable to load your orders.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setOrdersLoading(false);
        }
      }
    };

    loadOrders();
    return () => controller.abort();
  }, [activePage, ordersReload]);

  useEffect(() => {
    if (activePage !== "Address Book") return undefined;

    const controller = new AbortController();
    const token =
      localStorage.getItem("deliveryToken") ||
      sessionStorage.getItem("deliveryToken");

    const loadAddresses = async () => {
      setAddressesLoading(true);
      setAddressesError("");
      try {
        const response = await fetch(`${API_BASE_URL}/api/users/addresses`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.message || "Unable to load saved addresses.");
        }
        setAddresses(Array.isArray(result.addresses) ? result.addresses : []);
      } catch (error) {
        if (error.name !== "AbortError") {
          setAddressesError(error.message || "Unable to load saved addresses.");
        }
      } finally {
        if (!controller.signal.aborted) setAddressesLoading(false);
      }
    };

    loadAddresses();
    return () => controller.abort();
  }, [activePage]);

  useEffect(() => {
    if (activePage !== "My Profile") return undefined;

    const controller = new AbortController();
    const token =
      localStorage.getItem("deliveryToken") ||
      sessionStorage.getItem("deliveryToken");

    const loadProfile = async () => {
      setProfileLoading(true);
      setProfileError("");
      try {
        const response = await fetch(`${API_BASE_URL}/api/users/profile`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.message || "Unable to load your profile.");
        }
        if (result.user) setProfile(result.user);
      } catch (error) {
        if (error.name !== "AbortError") {
          setProfileError(error.message || "Unable to load your profile.");
        }
      } finally {
        if (!controller.signal.aborted) setProfileLoading(false);
      }
    };

    loadProfile();
    return () => controller.abort();
  }, [activePage]);

  const saveProfile = async (event) => {
    event.preventDefault();
    setProfileSaving(true);
    setProfileError("");
    setProfileMessage("");
    try {
      const token =
        localStorage.getItem("deliveryToken") ||
        sessionStorage.getItem("deliveryToken");
      const response = await fetch(`${API_BASE_URL}/api/users/profile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(profile),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Unable to update your profile.");
      }

      setProfile(result.user);
      const storage = localStorage.getItem("deliveryToken")
        ? localStorage
        : sessionStorage;
      storage.setItem("deliveryUser", JSON.stringify(result.user));
      setProfileMessage(result.message || "Profile updated successfully.");
    } catch (error) {
      setProfileError(error.message || "Unable to update your profile.");
    } finally {
      setProfileSaving(false);
    }
  };

  const menuItems = [
    { name: "Home", icon: "⌂" },
    { name: "My Orders", icon: "▣" },
    { name: "Track Package", icon: "⌖" },
    { name: "New Delivery", icon: "+" },
    { name: "Address Book", icon: "⌑" },
    { name: "Notifications", icon: "♧" },
  ];

  const logout = () => {
    localStorage.removeItem("deliveryToken");
    localStorage.removeItem("deliveryUser");
    sessionStorage.removeItem("deliveryToken");
    sessionStorage.removeItem("deliveryUser");
    navigate("/login");
  };

  const cancelOrder = async (order) => {
    setCancellingOrderId(order._id);
    setCancellationError("");
    setCancellationMessage("");
    try {
      const token =
        localStorage.getItem("deliveryToken") ||
        sessionStorage.getItem("deliveryToken");
      const response = await fetch(
        `${API_BASE_URL}/api/deliveries/${order._id}/cancel`,
        {
          method: "POST",
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      );
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Unable to cancel this delivery.");
      }
      setOrders((current) =>
        current.map((item) =>
          item._id === result.delivery._id ? result.delivery : item
        )
      );
      setCancellationMessage(result.message);
    } catch (error) {
      setCancellationError(error.message || "Unable to cancel this delivery.");
    } finally {
      setCancellingOrderId("");
    }
  };

  const handleDeliveryStatus = (update) => {
    setOrders((current) =>
      current.map((order) =>
        order._id === update.deliveryId
          ? {
              ...order,
              status: update.status,
              liveLocation: update.liveLocation || order.liveLocation,
            }
          : order
      )
    );
  };

  const handleAddressSubmit = async (event) => {
    event.preventDefault();
    setAddressSaving(true);
    setAddressesError("");
    setAddressMessage("");

    try {
      const token =
        localStorage.getItem("deliveryToken") ||
        sessionStorage.getItem("deliveryToken");
      const response = await fetch(
        `${API_BASE_URL}/api/users/addresses${
          editingAddressId ? `/${editingAddressId}` : ""
        }`,
        {
          method: editingAddressId ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(addressForm),
        }
      );
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Unable to save this address.");
      }

      setAddresses((current) =>
        editingAddressId
          ? current.map((address) =>
              address._id === result.address._id ? result.address : address
            )
          : [...current, result.address]
      );
      setAddressMessage(result.message);
      setEditingAddressId("");
      setAddressForm({
        label: "",
        address1: "",
        address2: "",
        address3: "",
        city: "",
        state: "",
        country: "India",
        zipCode: "",
      });
    } catch (error) {
      setAddressesError(error.message || "Unable to save this address.");
    } finally {
      setAddressSaving(false);
    }
  };

  const editAddress = (address) => {
    setEditingAddressId(address._id);
    setAddressForm({
      label: address.label || "",
      address1: address.address1 || "",
      address2: address.address2 || "",
      address3: address.address3 || "",
      city: address.city || "",
      state: address.state || "",
      country: address.country || "",
      zipCode: address.zipCode || "",
    });
    setAddressMessage("");
  };

  const deleteAddress = async (addressId) => {
    setAddressesError("");
    setAddressMessage("");
    try {
      const token =
        localStorage.getItem("deliveryToken") ||
        sessionStorage.getItem("deliveryToken");
      const response = await fetch(
        `${API_BASE_URL}/api/users/addresses/${addressId}`,
        {
          method: "DELETE",
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      );
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Unable to delete this address.");
      }
      setAddresses((current) =>
        current.filter((address) => address._id !== addressId)
      );
      setAddressMessage(result.message);
      if (editingAddressId === addressId) {
        setEditingAddressId("");
        setAddressForm({
          label: "",
          address1: "",
          address2: "",
          address3: "",
          city: "",
          state: "",
          country: "India",
          zipCode: "",
        });
      }
    } catch (error) {
      setAddressesError(error.message || "Unable to delete this address.");
    }
  };

  const resetAddressForm = () => {
    setEditingAddressId("");
    setAddressForm({
      label: "",
      address1: "",
      address2: "",
      address3: "",
      city: "",
      state: "",
      country: "India",
      zipCode: "",
    });
  };

  const canCancelOrder = (order) => {
    const requestAge = order.createdAt
      ? Date.now() - new Date(order.createdAt).getTime()
      : -1;
    return (
      requestAge >= 0 &&
      requestAge <= 60 * 60 * 1000 &&
      ["Pending", "Confirmed", "Accepted"].includes(order.status)
    );
  };

  const notificationEvents = orders
    .flatMap((order) =>
      (order.statusHistory || []).map((entry, index) => ({
        ...entry,
        key: `${order._id}-${entry.status}-${entry.changedAt}-${index}`,
        trackingId: order.trackingId,
        itemName: order.parcel?.itemName,
      }))
    )
    .sort(
      (first, second) =>
        new Date(second.changedAt || 0) - new Date(first.changedAt || 0)
    );

  const renderAddressBook = () => (
    <>
      <div className="customer-heading">
        <div>
          <span className="customer-eyebrow">SAVED LOCATIONS</span>
          <h1>Address Book</h1>
          <p>Save addresses for faster delivery requests.</p>
        </div>
      </div>
      {addressesError && (
        <p className="customer-load-error" role="alert">{addressesError}</p>
      )}
      {addressMessage && (
        <p className="customer-inline-success" role="status">{addressMessage}</p>
      )}
      <div className="customer-address-layout">
        <form className="customer-panel customer-address-form" onSubmit={handleAddressSubmit}>
          <h3>{editingAddressId ? "Edit saved address" : "Add a saved address"}</h3>
          <label>
            Address label *
            <input
              required
              maxLength={50}
              value={addressForm.label}
              onChange={(event) =>
                setAddressForm((current) => ({ ...current, label: event.target.value }))
              }
              placeholder="Home, Office, Warehouse"
            />
          </label>
          <label>
            Address line 1 *
            <input
              required
              value={addressForm.address1}
              onChange={(event) =>
                setAddressForm((current) => ({ ...current, address1: event.target.value }))
              }
            />
          </label>
          <label>
            Address line 2
            <input
              value={addressForm.address2}
              onChange={(event) =>
                setAddressForm((current) => ({ ...current, address2: event.target.value }))
              }
            />
          </label>
          <label>
            Address line 3
            <input
              value={addressForm.address3}
              onChange={(event) =>
                setAddressForm((current) => ({ ...current, address3: event.target.value }))
              }
            />
          </label>
          <div className="customer-address-fields">
            {["city", "state", "country", "zipCode"].map((field) => (
              <label key={field}>
                {field === "zipCode" ? "ZIP / PIN code" : `${field[0].toUpperCase()}${field.slice(1)}`} *
                <input
                  required
                  value={addressForm[field]}
                  onChange={(event) =>
                    setAddressForm((current) => ({
                      ...current,
                      [field]: event.target.value,
                    }))
                  }
                />
              </label>
            ))}
          </div>
          <div className="customer-address-actions">
            <button type="submit" className="customer-primary-btn" disabled={addressSaving}>
              {addressSaving ? "Saving..." : editingAddressId ? "Update address" : "Save address"}
            </button>
            {editingAddressId && (
              <button type="button" className="customer-outline-btn" onClick={resetAddressForm}>
                Cancel edit
              </button>
            )}
          </div>
        </form>

        <section className="customer-address-list">
          {addressesLoading ? (
            <div className="customer-panel customer-orders-empty">Loading saved addresses...</div>
          ) : addresses.length === 0 ? (
            <div className="customer-panel customer-orders-empty">
              <h3>No saved addresses yet</h3>
              <p>Add an address to reuse it for future deliveries.</p>
            </div>
          ) : (
            addresses.map((address) => (
              <article className="customer-panel customer-address-card" key={address._id}>
                <div>
                  <h3>{address.label}</h3>
                  <p>
                    {[address.address1, address.address2, address.address3, address.city, address.state, address.country, address.zipCode]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                </div>
                <div className="customer-address-actions">
                  <button type="button" className="customer-outline-btn" onClick={() => editAddress(address)}>
                    Edit
                  </button>
                  <button type="button" className="customer-danger-btn" onClick={() => deleteAddress(address._id)}>
                    Delete
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
      </div>
    </>
  );

  const renderNotifications = () => (
    <>
      <div className="customer-heading">
        <div>
          <span className="customer-eyebrow">DELIVERY UPDATES</span>
          <h1>Notifications</h1>
          <p>Updates from your delivery status timelines.</p>
        </div>
        <button
          type="button"
          className="customer-outline-btn"
          onClick={() => setOrdersReload((current) => current + 1)}
          disabled={ordersLoading}
        >
          {ordersLoading ? "Refreshing..." : "Refresh"}
        </button>
      </div>
      {ordersError && (
        <p className="customer-load-error" role="alert">{ordersError}</p>
      )}
      {notificationEvents.length === 0 ? (
        <section className="customer-panel customer-orders-empty">
          <h3>No delivery updates yet</h3>
          <p>Status updates will appear here as your requests progress.</p>
        </section>
      ) : (
        <div className="customer-notification-list">
          {notificationEvents.map((event) => (
            <article className="customer-panel customer-notification-card" key={event.key}>
              <div>
                <strong>{event.status} · {event.trackingId}</strong>
                <p>{event.remarks || event.itemName || "Your delivery status changed."}</p>
              </div>
              <time>
                {event.changedAt ? new Date(event.changedAt).toLocaleString() : ""}
              </time>
            </article>
          ))}
        </div>
      )}
    </>
  );

  const renderProfile = () => (
    <>
      <div className="customer-heading">
        <div>
          <span className="customer-eyebrow">ACCOUNT</span>
          <h1>My Profile</h1>
          <p>Keep your contact and address details up to date.</p>
        </div>
      </div>
      <section className="customer-panel customer-account-panel">
        {profileLoading ? (
          <p>Loading your profile...</p>
        ) : (
          <form className="customer-account-form" onSubmit={saveProfile}>
            <div className="customer-account-fields">
              {[
                ["firstName", "First name"],
                ["lastName", "Last name"],
                ["email", "Email address"],
                ["phone", "Phone number"],
                ["address1", "Address line 1"],
                ["address2", "Address line 2"],
                ["address3", "Address line 3"],
                ["city", "City"],
                ["state", "State"],
                ["country", "Country"],
                ["zipCode", "ZIP / PIN code"],
              ].map(([field, label]) => (
                <label key={field}>
                  {label}
                  <input
                    name={field}
                    type={field === "email" ? "email" : "text"}
                    required={!["address2", "address3"].includes(field)}
                    value={profile[field] || ""}
                    onChange={(event) =>
                      setProfile((current) => ({
                        ...current,
                        [field]: event.target.value,
                      }))
                    }
                  />
                </label>
              ))}
            </div>
            {profileError && <p className="customer-load-error" role="alert">{profileError}</p>}
            {profileMessage && <p className="customer-inline-success" role="status">{profileMessage}</p>}
            <button className="customer-primary-btn" type="submit" disabled={profileSaving || profileLoading}>
              {profileSaving ? "Saving..." : "Save profile"}
            </button>
          </form>
        )}
      </section>
    </>
  );

  const placeholder = (title, description) => (
    <section className="customer-panel customer-placeholder">
      <div className="customer-empty-icon">◷</div>
      <h3>{title}</h3>
      <p>{description}</p>
      <span>Coming soon</span>
    </section>
  );

  const renderOrders = (trackingOnly = false) => (
    <>
      <div className="customer-heading">
        <div>
          <span className="customer-eyebrow">
            {trackingOnly ? "STATUS TIMELINE" : "DELIVERY REQUESTS"}
          </span>
          <h1>{trackingOnly ? "Track Package" : "My Orders"}</h1>
          <p>
            {trackingOnly
              ? "View the latest recorded status for your delivery requests."
              : "Review your submitted requests and their current status."}
          </p>
        </div>
        <div className="customer-order-actions">
          <button
            type="button"
            className="customer-outline-btn"
            onClick={() => setOrdersReload((current) => current + 1)}
            disabled={ordersLoading}
          >
            {ordersLoading ? "Refreshing..." : "Refresh"}
          </button>
          <button
            className="customer-primary-btn"
            onClick={() => setActivePage("New Delivery")}
          >
            + New Delivery
          </button>
        </div>
      </div>

      {trackingOnly && (
        <section className="customer-panel customer-tracking-map-panel">
          <h3>Delivery map</h3>
          <p>Assigned agent locations update while a delivery is in transit.</p>
          <LiveDeliveryMap
            deliveries={orders}
            className="customer-tracking-map"
            onDeliveryStatus={handleDeliveryStatus}
          />
        </section>
      )}

      {ordersError && (
        <p className="customer-load-error" role="alert">
          {ordersError}
        </p>
      )}
      {cancellationError && (
        <p className="customer-load-error" role="alert">
          {cancellationError}
        </p>
      )}
      {cancellationMessage && (
        <p className="customer-inline-success" role="status">
          {cancellationMessage}
        </p>
      )}
      {ordersLoading ? (
        <section className="customer-panel customer-orders-empty">
          <p>Loading your delivery requests...</p>
        </section>
      ) : orders.length === 0 ? (
        <section className="customer-panel customer-orders-empty">
          <div className="customer-empty-icon">▣</div>
          <h3>No delivery requests yet</h3>
          <p>Your submitted requests and status history will appear here.</p>
        </section>
      ) : (
        <div className="customer-order-list">
          {orders.map((order) => (
            <article className="customer-panel customer-order-card" key={order._id}>
              <div className="customer-order-heading">
                <div>
                  <span className="customer-order-label">TRACKING ID</span>
                  <h3>{order.trackingId}</h3>
                </div>
                <span
                  className={`customer-order-status status-${order.status
                    .toLowerCase()
                    .replace(/\s+/g, "-")}`}
                >
                  {order.status}
                </span>
              </div>

              <div className="customer-order-details">
                <div>
                  <span>Parcel</span>
                  <strong>{order.parcel?.itemName || "Delivery request"}</strong>
                </div>
                <div>
                  <span>Pickup</span>
                  <strong>
                    {[
                      order.pickup?.address?.city,
                      order.pickup?.address?.state,
                    ]
                      .filter(Boolean)
                      .join(", ") || "—"}
                  </strong>
                </div>
                <div>
                  <span>Destination</span>
                  <strong>
                    {[
                      order.destination?.address?.city,
                      order.destination?.address?.state,
                    ]
                      .filter(Boolean)
                      .join(", ") || "—"}
                  </strong>
                </div>
                <div>
                  <span>Pickup date</span>
                  <strong>
                    {order.schedule?.pickupDate
                      ? new Date(order.schedule.pickupDate).toLocaleDateString()
                      : "—"}
                  </strong>
                </div>
                <div>
                  <span>Delivery agent</span>
                  <strong>
                    {order.assignedAgent
                      ? `${order.assignedAgent.firstName || ""} ${
                          order.assignedAgent.lastName || ""
                        }`.trim()
                      : "Not assigned yet"}
                  </strong>
                </div>
                <div>
                  <span>Estimated delivery</span>
                  <strong>
                    {order.estimatedDeliveryAt
                      ? new Date(order.estimatedDeliveryAt).toLocaleString()
                      : "Not available yet"}
                  </strong>
                </div>
              </div>

              {canCancelOrder(order) && (
                <div className="customer-cancel-actions">
                  <small>Cancellation is available for one hour after this request was created.</small>
                  <button
                    type="button"
                    className="customer-danger-btn"
                    onClick={() => cancelOrder(order)}
                    disabled={cancellingOrderId === order._id}
                  >
                    {cancellingOrderId === order._id ? "Cancelling..." : "Cancel delivery"}
                  </button>
                </div>
              )}

              <div className="customer-order-timeline">
                <h4>Status history</h4>
                <ol>
                  {(order.statusHistory || []).map((entry, index) => (
                    <li key={`${entry.status}-${entry.changedAt}-${index}`}>
                      <span className="customer-timeline-dot" />
                      <div>
                        <strong>{entry.status}</strong>
                        <span>
                          {entry.changedAt
                            ? new Date(entry.changedAt).toLocaleString()
                            : ""}
                        </span>
                        {entry.remarks && <p>{entry.remarks}</p>}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );

  const renderHome = () => (
    <>
      <div className="customer-heading">
        <div>
          <span className="customer-eyebrow">CUSTOMER PORTAL</span>
          <h1>Hello, {customerName}!</h1>
          <p>Welcome to your DeliveryTrack account.</p>
        </div>
        <button
          className="customer-primary-btn"
          onClick={() => setActivePage("New Delivery")}
        >
          + New Delivery
        </button>
      </div>

      <div className="customer-stats">
        <div className="customer-stat-card">
          <span>▣</span>
          <p>Total Orders</p>
          <h2>{orders.length}</h2>
        </div>
        <div className="customer-stat-card">
          <span>🚚</span>
          <p>In Transit</p>
          <h2>{orders.filter((order) => order.status === "In Transit").length}</h2>
        </div>
        <div className="customer-stat-card">
          <span>✓</span>
          <p>Delivered</p>
          <h2>{orders.filter((order) => order.status === "Delivered").length}</h2>
        </div>
        <div className="customer-stat-card">
          <span>◷</span>
          <p>Pending</p>
          <h2>{orders.filter((order) => order.status === "Pending").length}</h2>
        </div>
      </div>

      {ordersError && (
        <p className="customer-load-error" role="alert">
          {ordersError}
        </p>
      )}

      <div className="customer-home-grid">
        <section className="customer-panel recent-orders">
          <div className="customer-panel-heading">
            <div>
              <h3>Recent Deliveries</h3>
              <p>Your latest parcel activity</p>
            </div>
            <button onClick={() => setActivePage("My Orders")}>
              View all →
            </button>
          </div>

          {ordersLoading ? (
            <div className="customer-empty-state">
              <p>Loading your orders...</p>
            </div>
          ) : orders.length === 0 ? (
            <div className="customer-empty-state">
              <div className="customer-empty-icon">▣</div>
              <h4>No deliveries yet</h4>
              <p>Your delivery requests and parcel updates will appear here.</p>
            </div>
          ) : (
            <div className="customer-recent-orders">
              {orders.slice(0, 3).map((order) => (
                <button
                  className="customer-recent-order"
                  key={order._id}
                  onClick={() => setActivePage("My Orders")}
                >
                  <span>
                    <strong>{order.parcel?.itemName || "Delivery request"}</strong>
                    <small>{order.trackingId}</small>
                  </span>
                  <span className="customer-order-status">{order.status}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="customer-panel tracking-preview">
          <div className="customer-panel-heading">
            <div>
              <h3>Track a Package</h3>
              <p>Follow your parcel journey</p>
            </div>
          </div>

          <LiveDeliveryMap
            deliveries={orders}
            className="customer-map-canvas"
            onDeliveryStatus={handleDeliveryStatus}
          />

          <button
            className="customer-outline-btn"
            onClick={() => setActivePage("Track Package")}
          >
            Open Tracking
          </button>
        </section>
      </div>

      <section className="customer-panel customer-quick-panel">
        <div>
          <h3>Need to send a parcel?</h3>
          <p>Create a delivery request and let DeliveryTrack handle the journey.</p>
        </div>
        <button
          className="customer-primary-btn"
          onClick={() => setActivePage("New Delivery")}
        >
          Create Request →
        </button>
      </section>
    </>
  );

  const renderContent = () => {
    switch (activePage) {
      case "Home":
        return renderHome();
      case "My Orders":
        return renderOrders();
      case "Track Package":
        return renderOrders(true);
      case "New Delivery":
        return (
          <NewDelivery
            onSubmitted={() => setActivePage("My Orders")}
          />
        );
      case "Address Book":
        return renderAddressBook();
      case "Notifications":
        return renderNotifications();
      case "My Profile":
        return renderProfile();
      case "Settings":
        return placeholder(
          "Settings",
          "Manage your account preferences."
        );
      default:
        return renderHome();
    }
  };

  return (
    <div className={`customer-layout${mobileMenuOpen ? " mobile-menu-open" : ""}`}>
      <aside
        className="customer-sidebar"
        onClick={() => setMobileMenuOpen(false)}
      >
        <div className="customer-brand">
          <div className="customer-brand-mark">DT</div>
          <span>DeliveryTrack</span>
        </div>

        <div className="customer-user">
          <div className="customer-avatar">
            {customerName.charAt(0).toUpperCase()}
          </div>
          <div>
            <h3>{customerName}</h3>
            <p>Customer Account</p>
          </div>
        </div>

        <p className="customer-menu-label">MENU</p>

        <nav className="customer-navigation">
          {menuItems.map((item) => (
            <button
              key={item.name}
              className={`customer-nav-item ${
                activePage === item.name ? "active" : ""
              }`}
              onClick={() => setActivePage(item.name)}
            >
              <span>{item.icon}</span>
              {item.name}
            </button>
          ))}
        </nav>

        <div className="customer-sidebar-bottom">
          <button
            className="customer-nav-item"
            onClick={() => setActivePage("My Profile")}
          >
            <span>♙</span>
            My Profile
          </button>

          <button className="customer-nav-item" onClick={logout}>
            <span>↪</span>
            Logout
          </button>
        </div>
      </aside>

      <button
        type="button"
        className="mobile-nav-backdrop"
        aria-label="Close navigation menu"
        onClick={() => setMobileMenuOpen(false)}
        tabIndex={mobileMenuOpen ? 0 : -1}
      />

      <main className="customer-main">
        <header className="customer-topbar">
          <div className="customer-topbar-left">
            <Hamburger
              open={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
            />
            <div>
              DELIVERYTRACK <span>/</span> {activePage}
            </div>
          </div>
          <div className="customer-topbar-user">
            <span className="customer-online-dot"></span>
            {customerName}
          </div>
        </header>

        <div className="customer-content">
          {renderContent()}
        </div>
      </main>
    </div>
  );
}

export default Customer;
