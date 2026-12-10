import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import LiveDeliveryMap from "../components/LiveDeliveryMap";
import { useDeliverySocket } from "../components/DeliverySocketProvider";
import Hamburger from "../components/hamburger";
import "./Agent.css";

const API_URL = `${(
  process.env.REACT_APP_API_URL || "http://localhost:5000"
).replace(/\/$/, "")}/api/agent`;
const getToken = () =>
  localStorage.getItem("deliveryToken") ||
  sessionStorage.getItem("deliveryToken");

const dateValue = (value) => {
  if (!value) return "";
  return String(value).substring(0, 10);
};

const initialForm = {
  vehicleType: "",
  vehicleModel: "",
  truckBodyType: "",
  vehicleNumber: "",
  preferredArea: "",
  licenceNumber: "",
  nameOnLicence: "",
  dateOfBirth: "",
  issuingState: "",
  issuingRTO: "",
  licenceAddress: "",
  dateOfIssue: "",
  nonTransportValidity: "",
  transportValidity: "",
  vehicleClasses: [],
};

function Agent() {
  const navigate = useNavigate();
  const socket = useDeliverySocket();

  const savedUser =
    localStorage.getItem("deliveryUser") ||
    sessionStorage.getItem("deliveryUser");

  let user = {};

  try {
    user = savedUser ? JSON.parse(savedUser) : {};
  } catch {
    user = {};
  }

  const name = user.firstName || "Delivery Agent";

  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshingStatus, setRefreshingStatus] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [profileError, setProfileError] = useState("");
  const [profileImage, setProfileImage] = useState("");
  const [photoSaving, setPhotoSaving] = useState(false);
  const [activeSection, setActiveSection] = useState("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [approvalStatus, setApprovalStatus] =
    useState("ProfileIncomplete");
  const [verificationStatus, setVerificationStatus] =
    useState("NotSubmitted");
  const [reviewMetadata, setReviewMetadata] = useState({
    submittedAt: null,
    reviewedAt: null,
    adminRemarks: "",
  });
  const [deliveries, setDeliveries] = useState([]);
  const [deliveriesLoading, setDeliveriesLoading] = useState(false);
  const [deliveriesError, setDeliveriesError] = useState("");
  const [deliveryMessage, setDeliveryMessage] = useState("");
  const [deliveryActionId, setDeliveryActionId] = useState("");
  const [estimatedTimes, setEstimatedTimes] = useState({});
  const [trackingIds, setTrackingIds] = useState([]);
  const locationWatchIds = useRef(new Map());
  const lastLocationSentAt = useRef(new Map());

  useEffect(
    () => () => {
      locationWatchIds.current.forEach((watchId) =>
        navigator.geolocation?.clearWatch(watchId)
      );
      locationWatchIds.current.clear();
    },
    []
  );

  const navigateToSection = (sectionId) => {
    setActiveSection(sectionId);
    const target =
      document.getElementById(`agent-${sectionId}`) ||
      document.getElementById("agent-vehicle");
    target?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const logout = useCallback(() => {
    localStorage.removeItem("deliveryToken");
    localStorage.removeItem("deliveryUser");
    sessionStorage.removeItem("deliveryToken");
    sessionStorage.removeItem("deliveryUser");
    navigate("/login");
  }, [navigate]);

  const loadProfile = useCallback(
    async (initialLoad = false) => {
      if (initialLoad) setLoading(true);
      setProfileError("");

      try {
        const token = getToken();

        if (!token) {
          navigate("/login");
          return;
        }

        const response = await fetch(`${API_URL}/profile`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (response.status === 401 || response.status === 403) {
          logout();
          return;
        }

        if (!response.ok) {
          throw new Error(data.message || "Unable to load profile.");
        }

        const details = data.agentDetails || {};
        setProfileImage(data.profileImage || "");
        const dl = details.drivingLicence || {};

        setForm({
          vehicleType: details.vehicleType || "",
          vehicleModel: details.vehicleModel || "",
          truckBodyType: details.truckBodyType || "",
          vehicleNumber: details.vehicleNumber || "",
          preferredArea: details.preferredArea || "",
          licenceNumber: dl.licenceNumber || details.licenceNumber || "",
          nameOnLicence: dl.nameOnLicence || "",
          dateOfBirth: dateValue(dl.dateOfBirth),
          issuingState: dl.issuingState || "",
          issuingRTO: dl.issuingRTO || "",
          licenceAddress: dl.licenceAddress || "",
          dateOfIssue: dateValue(dl.dateOfIssue),
          nonTransportValidity: dateValue(dl.nonTransportValidity),
          transportValidity: dateValue(dl.transportValidity),
          vehicleClasses: dl.vehicleClasses || [],
        });
        setApprovalStatus(
          details.approvalStatus || "ProfileIncomplete"
        );
        setVerificationStatus(
          dl.verificationStatus || "NotSubmitted"
        );
        setReviewMetadata({
          submittedAt: details.submittedAt || null,
          reviewedAt: details.reviewedAt || null,
          adminRemarks: dl.adminRemarks || "",
        });
      } catch (err) {
        setProfileError(err.message);
      } finally {
        if (initialLoad) setLoading(false);
      }
    },
    [logout, navigate]
  );

  useEffect(() => {
    loadProfile(true);
  }, [loadProfile]);

  const loadAssignments = useCallback(async () => {
    if (approvalStatus !== "Approved") {
      setDeliveries([]);
      setDeliveriesLoading(false);
      return;
    }

    setDeliveriesLoading(true);
    setDeliveriesError("");

    try {
      const token = getToken();
      if (!token) {
        navigate("/login");
        return;
      }

      const response = await fetch(`${API_URL}/deliveries`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        logout();
        return;
      }
      if (!response.ok) {
        throw new Error(data.message || "Unable to load deliveries.");
      }

      setDeliveries(Array.isArray(data.deliveries) ? data.deliveries : []);
    } catch (err) {
      setDeliveriesError(err.message || "Unable to load deliveries.");
    } finally {
      setDeliveriesLoading(false);
    }
  }, [approvalStatus, logout, navigate]);

  useEffect(() => {
    loadAssignments();
  }, [loadAssignments]);

  const refreshAgentStatus = async () => {
    setRefreshingStatus(true);
    await loadProfile();
    setRefreshingStatus(false);
  };

  const acceptDelivery = async (delivery) => {
    const estimatedDeliveryAt = estimatedTimes[delivery._id];
    if (!estimatedDeliveryAt) {
      setDeliveriesError("Choose an estimated delivery time first.");
      return;
    }

    setDeliveryActionId(delivery._id);
    setDeliveriesError("");
    setDeliveryMessage("");

    try {
      const token = getToken();
      if (!token) {
        navigate("/login");
        return;
      }

      const response = await fetch(
        `${API_URL}/deliveries/${delivery._id}/accept`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            estimatedDeliveryAt: new Date(estimatedDeliveryAt).toISOString(),
          }),
        }
      );
      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        logout();
        return;
      }
      if (!response.ok) {
        throw new Error(data.message || "Unable to accept this delivery.");
      }

      setDeliveries((current) =>
        current.map((item) =>
          item._id === data.delivery._id ? data.delivery : item
        )
      );
      setDeliveryMessage(data.message);
    } catch (err) {
      setDeliveriesError(err.message || "Unable to accept this delivery.");
    } finally {
      setDeliveryActionId("");
    }
  };

  const markDeliveryComplete = async (delivery) => {
    setDeliveryActionId(delivery._id);
    setDeliveriesError("");
    setDeliveryMessage("");
    try {
      const token = getToken();
      if (!token) {
        navigate("/login");
        return;
      }

      const response = await fetch(
        `${API_URL}/deliveries/${delivery._id}/complete`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const data = await response.json();
      if (response.status === 401 || response.status === 403) {
        logout();
        return;
      }
      if (!response.ok) {
        throw new Error(data.message || "Unable to complete this delivery.");
      }

      setDeliveries((current) =>
        current.map((item) =>
          item._id === data.delivery._id ? data.delivery : item
        )
      );
      const watchId = locationWatchIds.current.get(delivery._id);
      if (watchId != null) navigator.geolocation?.clearWatch(watchId);
      locationWatchIds.current.delete(delivery._id);
      lastLocationSentAt.current.delete(delivery._id);
      setTrackingIds((current) =>
        current.filter((deliveryId) => deliveryId !== delivery._id)
      );
      setDeliveryMessage(data.message);
    } catch (err) {
      setDeliveriesError(err.message || "Unable to complete this delivery.");
    } finally {
      setDeliveryActionId("");
    }
  };

  const markDeliveryPickedUp = async (delivery) => {
    setDeliveryActionId(delivery._id);
    setDeliveriesError("");
    setDeliveryMessage("");
    try {
      const token = getToken();
      if (!token) {
        navigate("/login");
        return;
      }

      const response = await fetch(
        `${API_URL}/deliveries/${delivery._id}/pickup`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const data = await response.json();
      if (response.status === 401 || response.status === 403) {
        logout();
        return;
      }
      if (!response.ok) {
        throw new Error(data.message || "Unable to update this delivery.");
      }

      setDeliveries((current) =>
        current.map((item) =>
          item._id === data.delivery._id ? data.delivery : item
        )
      );
      setDeliveryMessage(data.message);
    } catch (err) {
      setDeliveriesError(err.message || "Unable to update this delivery.");
    } finally {
      setDeliveryActionId("");
    }
  };

  const startDelivery = async (delivery) => {
    if (!navigator.geolocation) {
      setDeliveriesError("This browser does not support GPS location sharing.");
      return;
    }
    if (!socket) {
      setDeliveriesError(
        "Realtime tracking is unavailable. Reopen the Agent dashboard and try again."
      );
      return;
    }
    if (!socket.connected) {
      setDeliveriesError(
        "Realtime tracking is connecting. Wait a moment, then try again."
      );
      return;
    }

    setDeliveryActionId(delivery._id);
    setDeliveriesError("");
    setDeliveryMessage("");

    try {
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          resolve,
          reject,
          { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
        );
      });
      const { coords } = position;
      const initialLocation = {
        lat: coords.latitude,
        lng: coords.longitude,
        accuracy: coords.accuracy,
        heading: coords.heading,
        speed: coords.speed,
      };

      if (delivery.status === "Picked Up") {
        const token = getToken();
        const response = await fetch(
          `${API_URL}/deliveries/${delivery._id}/start`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ location: initialLocation }),
          }
        );
        const data = await response.json();
        if (response.status === 401 || response.status === 403) {
          logout();
          return;
        }
        if (!response.ok) {
          throw new Error(data.message || "Unable to start this delivery.");
        }
        setDeliveries((current) =>
          current.map((item) =>
            item._id === data.delivery._id ? data.delivery : item
          )
        );
        setDeliveryMessage(data.message);
      }

      await new Promise((resolve, reject) => {
        const timeout = setTimeout(
          () => reject(new Error("Realtime connection timed out.")),
          10000
        );
        socket.emit("delivery:join", { deliveryId: delivery._id }, (joined) => {
          if (!joined?.ok) {
            clearTimeout(timeout);
            reject(
              new Error(joined?.message || "Unable to join delivery tracking.")
            );
            return;
          }

          socket.emit(
            "delivery:location",
            { deliveryId: delivery._id, location: initialLocation },
            (saved) => {
              clearTimeout(timeout);
              if (!saved?.ok) {
                reject(
                  new Error(saved?.message || "Unable to share GPS location.")
                );
                return;
              }

              const previousWatchId = locationWatchIds.current.get(
                delivery._id
              );
              if (previousWatchId != null) {
                navigator.geolocation.clearWatch(previousWatchId);
              }

              lastLocationSentAt.current.set(delivery._id, Date.now());
              let watchId;
              watchId = navigator.geolocation.watchPosition(
                ({ coords: currentCoords }) => {
                  if (!socket.connected) return;
                  const now = Date.now();
                  const lastSentAt =
                    lastLocationSentAt.current.get(delivery._id) || 0;
                  if (now - lastSentAt < 3500) return;
                  lastLocationSentAt.current.set(delivery._id, now);
                  socket.emit(
                    "delivery:location",
                    {
                      deliveryId: delivery._id,
                      location: {
                        lat: currentCoords.latitude,
                        lng: currentCoords.longitude,
                        accuracy: currentCoords.accuracy,
                        heading: currentCoords.heading,
                        speed: currentCoords.speed,
                      },
                    },
                    (acknowledgement) => {
                      if (!acknowledgement?.ok) {
                        setDeliveriesError(
                          acknowledgement?.message ||
                            "Unable to share the latest GPS location."
                        );
                        return;
                      }
                      const latestLocation = {
                        lat: currentCoords.latitude,
                        lng: currentCoords.longitude,
                        accuracy: currentCoords.accuracy,
                        heading: currentCoords.heading,
                        speed: currentCoords.speed,
                        updatedAt: new Date().toISOString(),
                      };
                      setDeliveries((current) =>
                        current.map((item) =>
                          item._id === delivery._id
                            ? { ...item, liveLocation: latestLocation }
                            : item
                        )
                      );
                    }
                  );
                },
                (watchError) => {
                  if (watchId != null) {
                    navigator.geolocation.clearWatch(watchId);
                  }
                  setDeliveriesError(
                    watchError.code === watchError.PERMISSION_DENIED
                      ? "GPS access was denied. Allow location access to continue sharing."
                      : "GPS updates stopped. Resume location sharing to try again."
                  );
                  locationWatchIds.current.delete(delivery._id);
                  setTrackingIds((current) =>
                    current.filter((deliveryId) => deliveryId !== delivery._id)
                  );
                },
                { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
              );
              locationWatchIds.current.set(delivery._id, watchId);
              setTrackingIds((current) =>
                current.includes(delivery._id)
                  ? current
                  : [...current, delivery._id]
              );
              resolve();
            }
          );
        });
      });
    } catch (err) {
      setDeliveriesError(
        err.code === 1
          ? "Allow location access in your browser to start GPS sharing."
          : err.message || "Unable to start GPS sharing."
      );
    } finally {
      setDeliveryActionId("");
    }
  };

  const handleDeliveryStatus = (update) => {
    if (update.status !== "In Transit") {
      const watchId = locationWatchIds.current.get(update.deliveryId);
      if (watchId != null) navigator.geolocation?.clearWatch(watchId);
      locationWatchIds.current.delete(update.deliveryId);
      lastLocationSentAt.current.delete(update.deliveryId);
      setTrackingIds((current) =>
        current.filter((deliveryId) => deliveryId !== update.deliveryId)
      );
    }
    setDeliveries((current) =>
      current.map((delivery) =>
        delivery._id === update.deliveryId
          ? {
              ...delivery,
              status: update.status,
              liveLocation: update.liveLocation || delivery.liveLocation,
            }
          : delivery
      )
    );
  };

  const availableDeliveries = deliveries.filter(
    (delivery) =>
      ["Confirmed", "Accepted", "Picked Up", "In Transit"].includes(delivery.status)
  );
  const completedDeliveries = deliveries.filter(
    (delivery) => delivery.status === "Delivered"
  );
  const deliveryNotifications = deliveries
    .flatMap((delivery) =>
      (delivery.statusHistory || [])
        .filter((entry) =>
          delivery.status === "Confirmed"
            ? entry.status === "Confirmed"
            : ["Accepted", "Picked Up", "In Transit", "Delivered"].includes(entry.status)
        )
        .map((entry, index) => ({
          ...entry,
          key: `${delivery._id}-${entry.status}-${entry.changedAt}-${index}`,
          trackingId: delivery.trackingId,
        }))
    )
    .sort(
      (first, second) =>
        new Date(second.changedAt || 0) - new Date(first.changedAt || 0)
    );

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
      ...(name === "vehicleType" && value !== "Truck"
        ? { vehicleModel: "", truckBodyType: "" }
        : {}),
    }));
  };

  const handleClassChange = (e) => {
    const { value, checked } = e.target;

    setForm((prev) => ({
      ...prev,
      vehicleClasses: checked
        ? [...prev.vehicleClasses, value]
        : prev.vehicleClasses.filter((item) => item !== value),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const token = getToken();

      if (!token) {
        navigate("/login");
        return;
      }

      const payload = {
        vehicleType: form.vehicleType,
        vehicleModel: form.vehicleModel,
        truckBodyType: form.truckBodyType,
        vehicleNumber: form.vehicleNumber,
        preferredArea: form.preferredArea,

        drivingLicence: {
          licenceNumber: form.licenceNumber,
          nameOnLicence: form.nameOnLicence,
          dateOfBirth: form.dateOfBirth || null,
          issuingState: form.issuingState,
          issuingRTO: form.issuingRTO,
          licenceAddress: form.licenceAddress,
          dateOfIssue: form.dateOfIssue || null,
          nonTransportValidity:
            form.nonTransportValidity || null,
          transportValidity:
            form.transportValidity || null,
          vehicleClasses: form.vehicleClasses,
        },
      };

      const response = await fetch(`${API_URL}/profile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        logout();
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Unable to save details.");
      }

      setApprovalStatus(
        data.agentDetails?.approvalStatus || "Pending"
      );

      setVerificationStatus(
        data.agentDetails?.drivingLicence?.verificationStatus ||
          "Pending"
      );
      setReviewMetadata({
        submittedAt: data.agentDetails?.submittedAt || new Date().toISOString(),
        reviewedAt: data.agentDetails?.reviewedAt || null,
        adminRemarks:
          data.agentDetails?.drivingLicence?.adminRemarks || "",
      });

      setMessage("Driving Licence details submitted successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const statusLabel = (value) =>
    value.replace(/([a-z])([A-Z])/g, "$1 $2");

  const saveProfilePhoto = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setProfileError("Choose a JPG, PNG, or WebP profile photo.");
      return;
    }

    setProfileError("");
    setPhotoSaving(true);
    try {
      const source = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Unable to read this image."));
        reader.readAsDataURL(file);
      });
      const image = new Image();
      image.src = source;
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error("Unable to process this image."));
      });
      const scale = Math.min(1, 512 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Image processing is unavailable.");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const imageData = canvas.toDataURL("image/jpeg", 0.82);
      const response = await fetch(`${API_URL}/profile/photo`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({ profileImage: imageData }),
      });
      const data = await response.json();
      if (response.status === 401 || response.status === 403) {
        logout();
        return;
      }
      if (!response.ok) {
        throw new Error(data.message || "Unable to save your profile photo.");
      }
      setProfileImage(data.profileImage);
    } catch (photoError) {
      setProfileError(photoError.message || "Unable to save your profile photo.");
    } finally {
      setPhotoSaving(false);
    }
  };

  return (
    <div className={`agent-layout${mobileMenuOpen ? " mobile-menu-open" : ""}`}>
      <aside
        className="agent-sidebar"
        onClick={() => setMobileMenuOpen(false)}
      >
        <div className="agent-brand">
          <span>DT</span>
          DeliveryTrack
        </div>

        <div className="agent-profile">
          {profileImage ? (
            <img className="agent-avatar agent-avatar-image" src={profileImage} alt={`${name}'s profile`} />
          ) : (
            <div className="agent-avatar">{name.charAt(0).toUpperCase()}</div>
          )}
          <div>
            <h3>{name}</h3>
            <p>Delivery Agent</p>
          </div>
        </div>

        <p className="agent-menu-label">WORKSPACE</p>

        <button
          type="button"
          className={`agent-menu${activeSection === "overview" ? " active" : ""}`}
          onClick={() => navigateToSection("overview")}
        >
          ⌂ &nbsp; Overview
        </button>
        <button
          type="button"
          className={`agent-menu${activeSection === "assignments" ? " active" : ""}`}
          onClick={() => navigateToSection("assignments")}
        >
          ▣ &nbsp; My Assignments
        </button>
        <button
          type="button"
          className={`agent-menu${activeSection === "history" ? " active" : ""}`}
          onClick={() => navigateToSection("history")}
        >
          ▤ &nbsp; Delivery History
        </button>
        <button
          type="button"
          className={`agent-menu${activeSection === "notifications" ? " active" : ""}`}
          onClick={() => navigateToSection("notifications")}
        >
          ♧ &nbsp; Notifications
        </button>

        <p className="agent-menu-label">MY ACCOUNT</p>

        <button
          type="button"
          className={`agent-menu${activeSection === "profile" ? " active" : ""}`}
          onClick={() => navigateToSection("profile")}
        >
          ♙ &nbsp; My Profile
        </button>
        <button
          type="button"
          className={`agent-menu${activeSection === "vehicle" ? " active" : ""}`}
          onClick={() => navigateToSection("vehicle")}
        >
          ▣ &nbsp; Vehicle Details
        </button>
        <button
          type="button"
          className={`agent-menu${activeSection === "licence" ? " active" : ""}`}
          onClick={() => navigateToSection("licence")}
        >
          ▤ &nbsp; Driving Licence
        </button>

        <div className="agent-sidebar-bottom">
          <button type="button" className="agent-menu" onClick={logout}>
            ↪ &nbsp; Logout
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

      <main className="agent-main">
        <header className="agent-topbar">
          <div className="agent-topbar-left">
            <Hamburger
              open={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
            />
            <span>DELIVERYTRACK / AGENT PORTAL</span>
          </div>
          <span>Welcome, {name}</span>
        </header>

        <div className="agent-content">
          <div className="agent-heading" id="agent-overview">
            <div>
              <span className="agent-eyebrow">AGENT WORKSPACE</span>
              <h1>Agent Dashboard</h1>
              <p>Your delivery activity and account overview.</p>
            </div>

            <span className="agent-status">
              {statusLabel(approvalStatus)}
            </span>
          </div>

          <div className="agent-stats">
            <div>
              <p>Assigned Deliveries</p>
              <h2>{deliveries.filter((delivery) =>
                ["Accepted", "Picked Up", "In Transit"].includes(delivery.status)
              ).length}</h2>
            </div>
            <div>
              <p>Completed Deliveries</p>
              <h2>{completedDeliveries.length}</h2>
            </div>
            <div>
              <p>Pending Assignments</p>
              <h2>{deliveries.filter((delivery) => delivery.status === "Confirmed").length}</h2>
            </div>
          </div>

          <div className="agent-panels">
            <section className="agent-panel" id="agent-assignments">
              <div className="agent-assignment-heading">
                <div>
                  <h3>My Assignments</h3>
                  <p>
                    Review confirmed requests, then accept with an estimated
                    delivery time.
                  </p>
                </div>
                {approvalStatus === "Approved" && (
                  <button
                    type="button"
                    className="agent-status-refresh"
                    onClick={loadAssignments}
                    disabled={deliveriesLoading}
                  >
                    {deliveriesLoading ? "Refreshing..." : "Refresh"}
                  </button>
                )}
              </div>

              {deliveriesError && (
                <p className="agent-form-error" role="alert">
                  {deliveriesError}
                </p>
              )}
              {deliveryMessage && (
                <p className="agent-form-success" role="status">
                  {deliveryMessage}
                </p>
              )}
              {approvalStatus !== "Approved" ? (
                <div className="agent-empty">
                  Delivery assignments are available after your agent profile
                  is approved.
                </div>
              ) : deliveriesLoading && deliveries.length === 0 ? (
                <div className="agent-empty">Loading delivery assignments...</div>
              ) : availableDeliveries.length === 0 ? (
                <div className="agent-empty">No assignments available yet.</div>
              ) : (
                <div className="agent-assignment-list">
                  {availableDeliveries.map((delivery) => (
                    <article
                      className="agent-assignment-card"
                      key={delivery._id}
                    >
                      <div className="agent-assignment-card-heading">
                        <strong>{delivery.trackingId}</strong>
                        <span className="agent-status">{delivery.status}</span>
                      </div>
                      <p>
                        Parcel: {delivery.parcel?.itemName || "Delivery request"}
                        {delivery.customer?.firstName
                          ? ` · Customer: ${delivery.customer.firstName} ${
                              delivery.customer.lastName || ""
                            }`.trim()
                          : ""}
                      </p>
                      <p>
                        Destination:{" "}
                        {[
                          delivery.destination?.address?.city,
                          delivery.destination?.address?.state,
                        ]
                          .filter(Boolean)
                          .join(", ") || "—"}
                      </p>
                      {delivery.status === "Accepted" ? (
                        <>
                          <p>
                            Estimated delivery:{" "}
                            {delivery.estimatedDeliveryAt
                              ? new Date(
                                  delivery.estimatedDeliveryAt
                                ).toLocaleString()
                              : "Not provided"}
                          </p>
                          <p>Confirm the parcel is in your possession before starting tracking.</p>
                          <button
                            type="button"
                            className="agent-accept-button"
                            onClick={() => markDeliveryPickedUp(delivery)}
                            disabled={deliveryActionId === delivery._id}
                          >
                            {deliveryActionId === delivery._id
                              ? "Updating..."
                              : "Mark picked up"}
                          </button>
                        </>
                      ) : delivery.status === "Picked Up" ? (
                        <>
                          <p>
                            Estimated delivery:{" "}
                            {delivery.estimatedDeliveryAt
                              ? new Date(
                                  delivery.estimatedDeliveryAt
                                ).toLocaleString()
                              : "Not provided"}
                          </p>
                          <button
                            type="button"
                            className="agent-accept-button"
                            onClick={() => startDelivery(delivery)}
                            disabled={deliveryActionId === delivery._id}
                          >
                            {deliveryActionId === delivery._id
                              ? "Starting..."
                              : "Start delivery and share GPS"}
                          </button>
                        </>
                      ) : delivery.status === "In Transit" ? (
                        <>
                          <p>
                            Estimated delivery:{" "}
                            {delivery.estimatedDeliveryAt
                              ? new Date(
                                  delivery.estimatedDeliveryAt
                                ).toLocaleString()
                              : "Not provided"}
                          </p>
                          <button
                            type="button"
                            className="agent-accept-button"
                            onClick={() => startDelivery(delivery)}
                            disabled={
                              deliveryActionId === delivery._id ||
                              trackingIds.includes(delivery._id)
                            }
                          >
                            {trackingIds.includes(delivery._id)
                              ? "GPS sharing active"
                              : deliveryActionId === delivery._id
                                ? "Starting..."
                                : "Resume GPS sharing"}
                          </button>
                          <button
                            type="button"
                            className="agent-accept-button"
                            onClick={() => markDeliveryComplete(delivery)}
                            disabled={deliveryActionId === delivery._id}
                          >
                            {deliveryActionId === delivery._id
                              ? "Completing..."
                              : "Mark delivered"}
                          </button>
                        </>
                      ) : (
                        <form
                          className="agent-accept-form"
                          onSubmit={(event) => {
                            event.preventDefault();
                            acceptDelivery(delivery);
                          }}
                        >
                          <label>
                            Estimated delivery by
                            <input
                              type="datetime-local"
                              aria-label={`Estimated delivery by ${delivery.trackingId}`}
                              value={estimatedTimes[delivery._id] || ""}
                              onChange={(event) =>
                                setEstimatedTimes((current) => ({
                                  ...current,
                                  [delivery._id]: event.target.value,
                                }))
                              }
                              required
                            />
                          </label>
                          <button
                            type="submit"
                            className="agent-accept-button"
                            disabled={deliveryActionId === delivery._id}
                          >
                            {deliveryActionId === delivery._id ? "Accepting..." : "Accept delivery"}
                          </button>
                        </form>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="agent-panel" id="agent-profile">
              <h3>Profile Verification</h3>
              <p>Your registration and licence review status.</p>
              <div className="agent-photo-control">
                <div>
                  <strong>Profile photo</strong>
                  <p>Add a photo so your delivery profile is recognizable.</p>
                </div>
                <label className="agent-status-refresh">
                  {photoSaving ? "Saving photo..." : profileImage ? "Change photo" : "Upload photo"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={saveProfilePhoto}
                    disabled={photoSaving}
                  />
                </label>
              </div>
              {profileError && (
                <p className="agent-form-error" role="alert">{profileError}</p>
              )}

              <div className="agent-detail-row">
                <span>Vehicle Type</span>
                <strong>{form.vehicleType || "Not submitted"}</strong>
              </div>

              {form.vehicleType === "Truck" && (
                <>
                  <div className="agent-detail-row">
                    <span>Truck Model</span>
                    <strong>{form.vehicleModel || "Not submitted"}</strong>
                  </div>
                  <div className="agent-detail-row">
                    <span>Truck Body</span>
                    <strong>{form.truckBodyType || "Not submitted"}</strong>
                  </div>
                </>
              )}

              <div className="agent-detail-row">
                <span>Vehicle Number</span>
                <strong>{form.vehicleNumber || "Not submitted"}</strong>
              </div>

              <div className="agent-detail-row">
                <span>Driving Licence</span>
                <strong>{form.licenceNumber || "Not submitted"}</strong>
              </div>

              <div className="agent-detail-row">
                <span>DL Verification</span>
                <strong>{statusLabel(verificationStatus)}</strong>
              </div>

              <div className="agent-detail-row">
                <span>Agent Approval</span>
                <strong>{statusLabel(approvalStatus)}</strong>
              </div>
            </section>
          </div>

          <section className="agent-panel agent-tracking" id="agent-history">
            <h3>Delivery History</h3>
            <p>Your completed deliveries will appear here.</p>
            {completedDeliveries.length === 0 ? (
              <div className="agent-empty">
                No completed deliveries available yet.
              </div>
            ) : (
              <div className="agent-assignment-list">
                {completedDeliveries.map((delivery) => {
                  const deliveredEvent = (delivery.statusHistory || [])
                    .filter((entry) => entry.status === "Delivered")
                    .slice(-1)[0];
                  return (
                    <article className="agent-assignment-card" key={delivery._id}>
                      <div className="agent-assignment-card-heading">
                        <strong>{delivery.trackingId}</strong>
                        <span className="agent-status">Delivered</span>
                      </div>
                      <p>Parcel: {delivery.parcel?.itemName || "Delivery request"}</p>
                      <p>
                        Completed:{" "}
                        {deliveredEvent?.changedAt
                          ? new Date(deliveredEvent.changedAt).toLocaleString()
                          : "—"}
                      </p>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section
            className="agent-panel agent-tracking"
            id="agent-notifications"
          >
            <h3>Notifications</h3>
            <p>Updates about your agent verification request.</p>
            <div className="agent-notification" role="status">
              <strong>
                {verificationStatus === "Pending"
                  ? "Verification request submitted"
                  : verificationStatus === "Verified"
                  ? "Verification approved"
                  : verificationStatus === "Rejected"
                  ? "Changes requested"
                  : "No verification request yet"}
              </strong>
              <p>
                {verificationStatus === "Pending"
                  ? "Your details are waiting for an administrator to review."
                  : verificationStatus === "Verified"
                  ? "Your driving licence and agent profile have been approved."
                  : verificationStatus === "Rejected"
                  ? "Your submission was not approved. Review the administrator's remarks and update your details."
                  : "Submit your vehicle and driving licence details to start verification."}
              </p>
              {reviewMetadata.submittedAt && (
                <small>
                  Submitted{" "}
                  {new Date(reviewMetadata.submittedAt).toLocaleString()}
                </small>
              )}
              {reviewMetadata.reviewedAt && (
                <small>
                  Reviewed{" "}
                  {new Date(reviewMetadata.reviewedAt).toLocaleString()}
                </small>
              )}
              {reviewMetadata.adminRemarks && (
                <p>
                  <strong>Administrator remarks:</strong>{" "}
                  {reviewMetadata.adminRemarks}
                </p>
              )}
              {profileError && (
                <p className="agent-form-error" role="alert">
                  {profileError}
                </p>
              )}
            </div>
            <button
              type="button"
              className="agent-status-refresh"
              onClick={refreshAgentStatus}
              disabled={refreshingStatus}
            >
              {refreshingStatus ? "Refreshing..." : "Refresh status"}
            </button>
            <button
              type="button"
              className="agent-status-refresh"
              onClick={loadAssignments}
              disabled={deliveriesLoading || approvalStatus !== "Approved"}
            >
              {deliveriesLoading ? "Refreshing..." : "Refresh delivery updates"}
            </button>
            <h4 className="agent-notification-subheading">Delivery updates</h4>
            {deliveryNotifications.length === 0 ? (
              <div className="agent-empty agent-notification-empty">
                No delivery updates yet.
              </div>
            ) : (
              <div className="agent-assignment-list">
                {deliveryNotifications.map((notification) => (
                  <article className="agent-notification" key={notification.key}>
                    <strong>
                      {notification.status} · {notification.trackingId}
                    </strong>
                    <p>{notification.remarks || "Delivery status updated."}</p>
                    <small>
                      {notification.changedAt
                        ? new Date(notification.changedAt).toLocaleString()
                        : ""}
                    </small>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="agent-panel agent-tracking">
            <h3>Delivery Tracking</h3>
            <p>
              Start a delivery to share your live GPS position with its
              customer and the admin team.
            </p>
            <LiveDeliveryMap
              deliveries={deliveries.filter((delivery) =>
                ["Accepted", "Picked Up", "In Transit"].includes(delivery.status)
              )}
              className="agent-map-canvas"
              onDeliveryStatus={handleDeliveryStatus}
            />
          </section>

          {/* Driving Licence Form */}
          <section
            className="agent-panel agent-licence-panel"
            id="agent-vehicle"
          >
            <div className="agent-form-heading">
              <div>
                <span className="agent-eyebrow">ACCOUNT VERIFICATION</span>
                <h2>Driving Licence & Vehicle Details</h2>
                <p>
                  Enter your details exactly as printed on your
                  Driving Licence.
                </p>
              </div>
              <span className="agent-status">
                {statusLabel(verificationStatus)}
              </span>
            </div>

            {loading ? (
              <div className="agent-empty">Loading your profile...</div>
            ) : (
              <form onSubmit={handleSubmit}>
                <h3>Vehicle Information</h3>

                <div className="agent-form-grid">
                  <label>
                    Vehicle Type *
                    <select
                      name="vehicleType"
                      value={form.vehicleType}
                      onChange={handleChange}
                      required
                    >
                      <option value="">Select vehicle</option>
                      <option value="Bike">Bike</option>
                      <option value="Scooter">Scooter</option>
                      <option value="Car">Car</option>
                      <option value="Van">Van</option>
                      <option value="Truck">Truck</option>
                    </select>
                  </label>

                  {form.vehicleType === "Truck" && (
                    <>
                      <label>
                        Truck Model *
                        <select
                          name="vehicleModel"
                          value={form.vehicleModel}
                          onChange={handleChange}
                          required
                        >
                          <option value="">Select truck model</option>
                          <optgroup label="Eicher">
                            <option value="Eicher Pro 2049">Pro 2049</option>
                            <option value="Eicher Pro 2095XP">Pro 2095XP</option>
                            <option value="Eicher Pro 3015">Pro 3015</option>
                            <option value="Eicher Pro 6019">Pro 6019</option>
                            <option value="Eicher Pro 6028">Pro 6028</option>
                            <option value="Eicher Pro 6035">Pro 6035</option>
                          </optgroup>
                          <optgroup label="Tata Motors">
                            <option value="Tata 709g LPT">709g LPT</option>
                            <option value="Tata 1109g LPT">1109g LPT</option>
                            <option value="Tata 1512 LPT">1512 LPT</option>
                            <option value="Tata Ultra">Ultra series</option>
                            <option value="Tata LPT 1916">LPT 1916</option>
                            <option value="Tata Signa 1918.K">Signa 1918.K</option>
                            <option value="Tata Signa 2818.T">Signa 2818.T</option>
                            <option value="Tata Signa 3518.T">Signa 3518.T</option>
                          </optgroup>
                          <optgroup label="Ashok Leyland">
                            <option value="Ashok Leyland Ecomet 1015 HE">Ecomet 1015 HE</option>
                            <option value="Ashok Leyland Ecomet 1215">Ecomet 1215</option>
                            <option value="Ashok Leyland Ecomet 1615 HE">Ecomet 1615 HE</option>
                            <option value="Ashok Leyland AVTR 1920">AVTR 1920</option>
                            <option value="Ashok Leyland AVTR 2820">AVTR 2820</option>
                            <option value="Ashok Leyland AVTR 3520">AVTR 3520</option>
                          </optgroup>
                          <optgroup label="Mahindra">
                            <option value="Mahindra Furio 7">Furio 7</option>
                            <option value="Mahindra Furio 11">Furio 11</option>
                            <option value="Mahindra Furio 14">Furio 14</option>
                            <option value="Mahindra Blazo X 28">Blazo X 28</option>
                            <option value="Mahindra Blazo X 35">Blazo X 35</option>
                          </optgroup>
                          <optgroup label="BharatBenz">
                            <option value="BharatBenz 1015R">1015R</option>
                            <option value="BharatBenz 1217C">1217C</option>
                            <option value="BharatBenz 1617R">1617R</option>
                            <option value="BharatBenz 1923C">1923C</option>
                            <option value="BharatBenz 2823R">2823R</option>
                            <option value="BharatBenz 3523R">3523R</option>
                          </optgroup>
                          <option value="Other">Other / Not listed</option>
                        </select>
                      </label>

                      <label>
                        Truck Body Type *
                        <select
                          name="truckBodyType"
                          value={form.truckBodyType}
                          onChange={handleChange}
                          required
                        >
                          <option value="">Select body type</option>
                          <option value="Closed Container / Box">
                            Closed Container / Box
                          </option>
                          <option value="High-Side Deck / Open-Body">
                            High-Side Deck / Open-Body
                          </option>
                          <option value="Reefer / Refrigerated">
                            Reefer / Refrigerated
                          </option>
                          <option value="Flatbed">Flatbed</option>
                          <option value="Curtain-Sider">Curtain-Sider</option>
                        </select>
                      </label>
                    </>
                  )}

                  <label>
                    Vehicle Registration Number *
                    <input
                      name="vehicleNumber"
                      value={form.vehicleNumber}
                      onChange={handleChange}
                      placeholder="e.g. KA01AB1234"
                      required
                    />
                  </label>

                  <label className="agent-full-width">
                    Preferred Working Area
                    <input
                      name="preferredArea"
                      value={form.preferredArea}
                      onChange={handleChange}
                      placeholder="e.g. Bengaluru North"
                    />
                  </label>
                </div>

                {form.vehicleType === "Truck" && (
                  <p className="agent-form-help">
                    Trucks support regional and long-haul freight; bikes and
                    vans are also commonly used for last-mile delivery. Check
                    your registration and licence endorsements for your
                    vehicle's weight and use.
                  </p>
                )}

                <h3 id="agent-licence">Driving Licence Information</h3>

                <div className="agent-form-grid">
                  <label>
                    Driving Licence Number *
                    <input
                      name="licenceNumber"
                      value={form.licenceNumber}
                      onChange={handleChange}
                      placeholder="Enter DL number"
                      required
                    />
                  </label>

                  <label>
                    Name on Licence *
                    <input
                      name="nameOnLicence"
                      value={form.nameOnLicence}
                      onChange={handleChange}
                      placeholder="Full name as printed"
                      required
                    />
                  </label>

                  <label>
                    Date of Birth
                    <input
                      type="date"
                      name="dateOfBirth"
                      value={form.dateOfBirth}
                      onChange={handleChange}
                    />
                  </label>

                  <label>
                    Issuing State *
                    <input
                      name="issuingState"
                      value={form.issuingState}
                      onChange={handleChange}
                      placeholder="e.g. Karnataka"
                      required
                    />
                  </label>

                  <label>
                    Issuing RTO
                    <input
                      name="issuingRTO"
                      value={form.issuingRTO}
                      onChange={handleChange}
                      placeholder="RTO name or code"
                    />
                  </label>

                  <label>
                    Date of Issue (DOI) *
                    <input
                      type="date"
                      name="dateOfIssue"
                      value={form.dateOfIssue}
                      onChange={handleChange}
                      required
                    />
                  </label>

                  <label>
                    Non-Transport Validity
                    <input
                      type="date"
                      name="nonTransportValidity"
                      value={form.nonTransportValidity}
                      onChange={handleChange}
                    />
                  </label>

                  <label>
                    Transport Validity
                    <input
                      type="date"
                      name="transportValidity"
                      value={form.transportValidity}
                      onChange={handleChange}
                    />
                  </label>

                  <label className="agent-full-width">
                    Licence Address
                    <textarea
                      name="licenceAddress"
                      value={form.licenceAddress}
                      onChange={handleChange}
                      rows="3"
                      placeholder="Address printed on the Driving Licence"
                    />
                  </label>
                </div>

                <h3>Class of Vehicle (COV)</h3>
                <p className="agent-form-help">
                  Select the classes endorsed on your licence.
                </p>

                <div className="agent-class-grid">
                  {[
                    ["MCWG", "Motorcycle with Gear"],
                    ["MCWOG", "Motorcycle without Gear"],
                    ["LMV", "Light Motor Vehicle"],
                    ["LMV-TR", "LMV Transport"],
                    ["HMV", "Heavy Motor Vehicle"],
                    ["HGMV", "Heavy Goods Motor Vehicle"],
                    ["HPMV", "Heavy Passenger Motor Vehicle"],
                    ["OTHER", "Other"],
                  ].map(([value, label]) => (
                    <label className="agent-class-option" key={value}>
                      <input
                        type="checkbox"
                        value={value}
                        checked={form.vehicleClasses.includes(value)}
                        onChange={handleClassChange}
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>

                {error && (
                  <p className="agent-form-error">{error}</p>
                )}

                {message && (
                  <p className="agent-form-success">{message}</p>
                )}

                <button
                  type="submit"
                  className="agent-submit-button"
                  disabled={saving}
                >
                  {saving ? "Submitting..." : "Submit for Verification"}
                </button>
              </form>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

export default Agent;