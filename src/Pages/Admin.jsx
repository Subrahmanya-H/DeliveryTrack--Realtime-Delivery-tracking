import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import LiveDeliveryMap from "../components/LiveDeliveryMap";
import { useDeliverySocket } from "../components/DeliverySocketProvider";
import Hamburger from "../components/hamburger";
import "./Admin.css";

const API_BASE_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

const themeOptions = [
  { value: "ocean", label: "Ocean", colors: ["#142b38", "#20a88a", "#e5f5f1"] },
  { value: "forest", label: "Forest", colors: ["#183c33", "#4f956f", "#edf5ef"] },
  { value: "slate", label: "Slate", colors: ["#334155", "#64748b", "#f1f5f9"] },
  { value: "light", label: "Light", colors: ["#ffffff", "#20a88a", "#f4f6f9"] },
];

const adminSettingsSections = [
  {
    title: "General",
    description: "Company contact information used by customers.",
    items: [
      ["Company", "DeliveryTrack"],
      ["Support email", "Configure in your deployment"],
      ["Contact number", "Configure in your deployment"],
    ],
  },
  {
    title: "Delivery",
    description: "Pickup and delivery rules currently used by the platform.",
    items: [
      ["Pickup slots", "Selected by customers when creating a delivery"],
      ["Cancellation window", "60 minutes after request creation"],
      ["Agent assignment", "Approved agents only"],
    ],
  },
  {
    title: "Notifications",
    description: "Operational events currently included in the admin feed.",
    items: [
      ["Delivery updates", "Status changes and new delivery requests"],
      ["Agent updates", "Verification submissions and review decisions"],
    ],
  },
  {
    title: "Map & Tracking",
    description: "Current map and live-location configuration.",
    items: [
      ["Map provider", "Google Maps JavaScript API"],
      ["Tracking availability", "Authenticated Socket.IO delivery rooms"],
      ["Location updates", "Agent GPS updates while delivery is in transit"],
    ],
  },
  {
    title: "Security",
    description: "Administrator authentication and session configuration.",
    items: [
      ["Admin access", "Authenticated Admin role required"],
      ["Session duration", "1 day · 7 days with Remember Me"],
      ["Password changes", "Email reset links; Gmail must be configured"],
    ],
  },
];

function Admin() {
  const navigate = useNavigate();
  const socket = useDeliverySocket();

  const [activePage, setActivePage] = useState("Dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profile, setProfile] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem("deliveryUser") ||
          sessionStorage.getItem("deliveryUser") ||
          "{}"
      );
    } catch {
      return {};
    }
  });
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  const [theme, setTheme] = useState(() => {
    const savedTheme = localStorage.getItem("deliveryAdminTheme");
    return themeOptions.some((option) => option.value === savedTheme)
      ? savedTheme
      : "ocean";
  });
  const [notificationCategories, setNotificationCategories] = useState(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("deliveryAdminNotifications") || "{}"
      );
      return {
        deliveries: saved.deliveries !== false,
        agents: saved.agents !== false,
      };
    } catch {
      return { deliveries: true, agents: true };
    }
  });
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [customers, setCustomers] = useState([]);
  const [agents, setAgents] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [assignmentDrafts, setAssignmentDrafts] = useState({});
  const [reportData, setReportData] = useState(null);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportsError, setReportsError] = useState("");
  const [dashboardStats, setDashboardStats] = useState(null);
  const [customersLoading, setCustomersLoading] = useState(true);
  const [agentsLoading, setAgentsLoading] = useState(true);
  const [deliveriesLoading, setDeliveriesLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [customersError, setCustomersError] = useState("");
  const [agentsError, setAgentsError] = useState("");
  const [deliveriesError, setDeliveriesError] = useState("");
  const [statsError, setStatsError] = useState("");
  const [selectedAgent, setSelectedAgent] = useState(null);
  const [reviewRemarks, setReviewRemarks] = useState("");
  const [reviewSaving, setReviewSaving] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [reviewMessage, setReviewMessage] = useState("");
  const [deliveryActionId, setDeliveryActionId] = useState("");
  const [deliveryReviewError, setDeliveryReviewError] = useState("");
  const [deliveryReviewMessage, setDeliveryReviewMessage] = useState("");

  const handleDeliveryStatus = useCallback((update) => {
    const updatedDeliveries = deliveries.map((delivery) =>
        delivery._id === update.deliveryId
          ? {
              ...delivery,
              status: update.status,
              liveLocation: update.liveLocation || delivery.liveLocation,
            }
          : delivery
    );
    setDeliveries(updatedDeliveries);
    setDashboardStats((currentStats) =>
      currentStats
        ? {
            ...currentStats,
            activeDeliveries: updatedDeliveries.filter((delivery) =>
              ["Accepted", "Picked Up", "In Transit"].includes(delivery.status)
            ).length,
          }
        : currentStats
    );
  }, [deliveries]);

  const renderAssignments = () => {
    const assignedDeliveries = deliveries.filter((delivery) =>
      ["Accepted", "Picked Up", "In Transit", "Delivered"].includes(delivery.status)
    );

    return (
      <>
        <div className="admin-page-heading">
          <div>
            <p className="admin-eyebrow">AGENT WORKLOAD</p>
            <h1>Assignments</h1>
            <p>Monitor every active agent assignment and recently completed delivery.</p>
          </div>
          <button
            type="button"
            className="admin-action-button"
            onClick={refreshDeliveries}
            disabled={deliveriesLoading}
          >
            {deliveriesLoading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
        {deliveriesError && (
          <p className="admin-load-error" role="alert">{deliveriesError}</p>
        )}
        {assignedDeliveries.length === 0 ? (
          <section className="admin-panel admin-empty-state">
            <h4>No assigned deliveries yet.</h4>
          </section>
        ) : (
          <section className="admin-assignment-list">
            {assignedDeliveries.map((delivery) => (
              <article className="admin-panel admin-assignment-card" key={delivery._id}>
                <div className="admin-delivery-heading">
                  <div>
                    <span className="admin-delivery-label">TRACKING ID</span>
                    <h3>{delivery.trackingId}</h3>
                  </div>
                  <span className={`customer-status delivery-status-${delivery.status.toLowerCase()}`}>
                    {delivery.status}
                  </span>
                </div>
                <div className="admin-assignment-details">
                  <div>
                    <span>Parcel</span>
                    <strong>{delivery.parcel?.itemName || "Delivery request"}</strong>
                  </div>
                  <div>
                    <span>Agent</span>
                    <strong>
                      {delivery.assignedAgent
                        ? `${delivery.assignedAgent.firstName || ""} ${
                            delivery.assignedAgent.lastName || ""
                          }`.trim()
                        : "—"}
                    </strong>
                  </div>
                  <div>
                    <span>Customer</span>
                    <strong>
                      {delivery.customer
                        ? `${delivery.customer.firstName || ""} ${
                            delivery.customer.lastName || ""
                          }`.trim()
                        : "—"}
                    </strong>
                  </div>
                  <div>
                    <span>Estimated delivery</span>
                    <strong>
                      {delivery.estimatedDeliveryAt
                        ? new Date(delivery.estimatedDeliveryAt).toLocaleString()
                        : "Not provided"}
                    </strong>
                  </div>
                </div>
              </article>
            ))}
          </section>
        )}
      </>
    );
  };

  const renderNotifications = () => {
    const deliveryEvents = deliveries.flatMap((delivery) =>
      (delivery.statusHistory || []).map((entry, index) => ({
        key: `${delivery._id}-${entry.status}-${entry.changedAt}-${index}`,
        title: `${entry.status} · ${delivery.trackingId}`,
        detail:
          entry.remarks ||
          delivery.parcel?.itemName ||
          "Delivery status updated.",
        changedAt: entry.changedAt,
      }))
    );
    const agentEvents = agents.flatMap((agent) => {
      const details = agent.agentDetails || {};
      const displayName =
        `${agent.firstName || ""} ${agent.lastName || ""}`.trim() ||
        agent.email;
      const events = [];
      if (details.submittedAt) {
        events.push({
          key: `${agent._id}-submitted`,
          title: "Agent verification submitted",
          detail: displayName,
          changedAt: details.submittedAt,
        });
      }
      if (details.reviewedAt) {
        events.push({
          key: `${agent._id}-reviewed`,
          title: `Agent verification ${details.approvalStatus?.toLowerCase() || "reviewed"}`,
          detail: displayName,
          changedAt: details.reviewedAt,
        });
      }
      return events;
    });
    const notifications = [
      ...(notificationCategories.deliveries ? deliveryEvents : []),
      ...(notificationCategories.agents ? agentEvents : []),
    ].sort(
      (first, second) =>
        new Date(second.changedAt || 0) - new Date(first.changedAt || 0)
    );

    return (
      <>
        <div className="admin-page-heading">
          <div>
            <p className="admin-eyebrow">SYSTEM ACTIVITY</p>
            <h1>Notifications</h1>
            <p>Delivery status changes and agent verification activity.</p>
          </div>
          <button
            type="button"
            className="admin-action-button"
            onClick={() => Promise.all([refreshDeliveries(), refreshAgents()])}
            disabled={deliveriesLoading || agentsLoading}
          >
            {deliveriesLoading || agentsLoading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
        {deliveriesError && (
          <p className="admin-load-error" role="alert">{deliveriesError}</p>
        )}
        {agentsError && (
          <p className="admin-load-error" role="alert">{agentsError}</p>
        )}
        {notifications.length === 0 ? (
          <section className="admin-panel admin-empty-state">
            <h4>No system notifications yet.</h4>
          </section>
        ) : (
          <section className="admin-notification-list">
            {notifications.map((notification) => (
              <article className="admin-panel admin-notification-card" key={notification.key}>
                <div>
                  <strong>{notification.title}</strong>
                  <p>{notification.detail}</p>
                </div>
                <time>
                  {notification.changedAt
                    ? new Date(notification.changedAt).toLocaleString()
                    : ""}
                </time>
              </article>
            ))}
          </section>
        )}
      </>
    );
  };

  const refreshAgents = async () => {
    const token =
      localStorage.getItem("deliveryToken") ||
      sessionStorage.getItem("deliveryToken");

    setAgentsLoading(true);
    setAgentsError("");

    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/agents`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to load admin data.");
      }

      const loadedAgents = Array.isArray(result.agents) ? result.agents : [];
      setAgents(loadedAgents);
      setDashboardStats((currentStats) =>
        currentStats
          ? {
              ...currentStats,
              pendingRequests: loadedAgents.filter(
                (agent) => agent.agentDetails?.approvalStatus === "Pending"
              ).length,
            }
          : currentStats
      );
    } catch (error) {
      setAgentsError(error.message || "Unable to load admin data.");
    } finally {
      setAgentsLoading(false);
    }
  };

  const refreshReports = async () => {
    const token =
      localStorage.getItem("deliveryToken") ||
      sessionStorage.getItem("deliveryToken");
    setReportsLoading(true);
    setReportsError("");
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/reports`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Unable to load delivery reports.");
      }
      setReportData(result);
    } catch (error) {
      setReportsError(error.message || "Unable to load delivery reports.");
    } finally {
      setReportsLoading(false);
    }
  };

  const assignDeliveryToAgent = async (delivery) => {
    const draft = assignmentDrafts[delivery._id] || {};
    if (!draft.agentId || !draft.estimatedDeliveryAt) {
      setDeliveryReviewError("Choose an approved agent and estimated delivery time.");
      return;
    }

    setDeliveryActionId(delivery._id);
    setDeliveryReviewError("");
    setDeliveryReviewMessage("");
    try {
      const token =
        localStorage.getItem("deliveryToken") ||
        sessionStorage.getItem("deliveryToken");
      const response = await fetch(
        `${API_BASE_URL}/api/admin/deliveries/${delivery._id}/assign`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            agentId: draft.agentId,
            estimatedDeliveryAt: new Date(draft.estimatedDeliveryAt).toISOString(),
          }),
        }
      );
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Unable to assign this delivery.");
      }
      setDeliveries((current) =>
        current.map((item) =>
          item._id === result.delivery._id ? result.delivery : item
        )
      );
      setDashboardStats((current) =>
        current
          ? {
              ...current,
              activeDeliveries: (current.activeDeliveries || 0) + 1,
            }
          : current
      );
      setDeliveryReviewMessage(result.message);
    } catch (error) {
      setDeliveryReviewError(error.message || "Unable to assign this delivery.");
    } finally {
      setDeliveryActionId("");
    }
  };

  const renderReports = () => {
    const summary = reportData?.summary;
    const metrics = [
      ["Total deliveries", summary?.totalDeliveries ?? "—"],
      ["Pending requests", summary?.pendingRequests ?? "—"],
      ["Active deliveries", summary?.activeDeliveries ?? "—"],
      ["Delivered", summary?.deliveredCount ?? "—"],
      [
        "Average completion",
        summary?.averageCompletionMinutes == null
          ? "—"
          : `${Math.round(summary.averageCompletionMinutes)} min`,
      ],
      [
        "Delivery success rate",
        summary?.successRate == null ? "—" : `${summary.successRate}%`,
      ],
    ];

    return (
      <>
        <div className="admin-page-heading">
          <div>
            <p className="admin-eyebrow">OPERATIONS</p>
            <h1>Performance Reports</h1>
            <p>Delivery totals, completion time, outcomes and agent workload.</p>
          </div>
          <button
            type="button"
            className="admin-action-button"
            onClick={refreshReports}
            disabled={reportsLoading}
          >
            {reportsLoading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
        {reportsError && <p className="admin-load-error" role="alert">{reportsError}</p>}
        {reportsLoading && !reportData ? (
          <section className="admin-panel admin-empty-state">Loading reports...</section>
        ) : reportData ? (
          <>
            <section className="admin-report-grid">
              {metrics.map(([label, value]) => (
                <article className="admin-panel admin-report-card" key={label}>
                  <span>{label}</span>
                  <strong>{value}</strong>
                </article>
              ))}
            </section>
            <section className="admin-panel admin-report-table">
              <h2>Deliveries per agent</h2>
              {reportData.agentPerformance?.length ? (
                <div className="table-responsive">
                  <table>
                    <thead>
                      <tr>
                        <th>Agent</th>
                        <th>Total assigned</th>
                        <th>Active</th>
                        <th>Delivered</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportData.agentPerformance.map((agent) => (
                        <tr key={agent.agentId}>
                          <td>{`${agent.firstName || ""} ${agent.lastName || ""}`.trim()}</td>
                          <td>{agent.totalAssigned}</td>
                          <td>{agent.active}</td>
                          <td>{agent.delivered}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p>No assigned deliveries are available for reporting yet.</p>
              )}
              <small>
                Success rate uses delivered, failed and cancelled deliveries as outcomes.
                Average time is measured from request creation to delivery completion.
              </small>
            </section>
          </>
        ) : (
          <section className="admin-panel admin-empty-state">
            <p>Reports are unavailable until the data can be loaded.</p>
          </section>
        )}
      </>
    );
  };

  const renderDeliveryRequests = () => (
    <>
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">CUSTOMER DELIVERIES</p>
          <h1>Delivery Requests</h1>
          <p>Review submitted delivery details and confirm or reject requests.</p>
        </div>
      </div>

      <section className="admin-panel">
        <div className="table-toolbar">
          <input
            type="search"
            placeholder="Search tracking ID, customer or parcel..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button
            type="button"
            className="admin-action-button"
            onClick={refreshDeliveries}
            disabled={deliveriesLoading}
          >
            {deliveriesLoading ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {deliveryReviewError && (
          <p className="admin-load-error" role="alert">
            {deliveryReviewError}
          </p>
        )}
        {deliveryReviewMessage && (
          <p className="admin-review-success" role="status">
            {deliveryReviewMessage}
          </p>
        )}

        {deliveriesLoading ? (
          <div className="admin-empty-state">
            <p>Loading delivery requests...</p>
          </div>
        ) : deliveriesError ? (
          <div className="admin-empty-state" role="alert">
            <p>{deliveriesError}</p>
          </div>
        ) : filteredDeliveries.length === 0 ? (
          <div className="admin-empty-state">
            <span>▣</span>
            <h4>
              {search
                ? "No delivery requests match your search."
                : "There are no delivery requests yet."}
            </h4>
          </div>
        ) : (
          <div className="admin-delivery-list">
            {filteredDeliveries.map((delivery) => {
              const customer = delivery.customer || {};
              const pickup = delivery.pickup?.address || {};
              const destination = delivery.destination || {};
              const destinationAddress = destination.address || {};
              const parcel = delivery.parcel || {};
              const assignmentDraft = assignmentDrafts[delivery._id] || {};
              const formatAddress = (address) =>
                [
                  address.address1,
                  address.address2,
                  address.city,
                  address.state,
                  address.country,
                  address.zipCode,
                ]
                  .filter(Boolean)
                  .join(", ");

              return (
                <article className="admin-delivery-card" key={delivery._id}>
                  <div className="admin-delivery-heading">
                    <div>
                      <span className="admin-delivery-label">TRACKING ID</span>
                      <h3>{delivery.trackingId}</h3>
                    </div>
                    <span
                      className={`customer-status delivery-status-${delivery.status
                        .toLowerCase()
                        .replace(/\s+/g, "-")}`}
                    >
                      {delivery.status}
                    </span>
                  </div>

                  <div className="admin-delivery-grid">
                    <div>
                      <h4>Customer</h4>
                      <p>
                        {`${customer.firstName || ""} ${
                          customer.lastName || ""
                        }`.trim() || "—"}
                      </p>
                      <small>{customer.email || ""}</small>
                    </div>
                    <div>
                      <h4>Pickup</h4>
                      <p>{formatAddress(pickup) || "—"}</p>
                      <small>
                        {delivery.pickup?.source === "profile"
                          ? "Registered address"
                          : "Custom address"}
                      </small>
                    </div>
                    <div>
                      <h4>Recipient and destination</h4>
                      <p>
                        {destination.recipientName || "—"}
                        {destination.recipientPhone
                          ? ` · ${destination.recipientPhone}`
                          : ""}
                      </p>
                      <small>{formatAddress(destinationAddress) || "—"}</small>
                    </div>
                    <div>
                      <h4>Pickup schedule</h4>
                      <p>
                        {delivery.schedule?.pickupDate
                          ? new Date(
                              delivery.schedule.pickupDate
                            ).toLocaleDateString()
                          : "—"}
                      </p>
                      <small>{delivery.schedule?.pickupSlot || ""}</small>
                    </div>
                    <div>
                      <h4>Parcel</h4>
                      <p>{parcel.itemName || "—"}</p>
                      <small>
                        {[parcel.category, parcel.packageType, `${parcel.weight || "—"} kg`]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    </div>
                  </div>

                  {parcel.description && (
                    <p className="admin-delivery-description">
                      {parcel.description}
                    </p>
                  )}
                  {parcel.productReference && (
                    <p className="admin-delivery-description">
                      Product reference: {parcel.productReference}
                    </p>
                  )}
                  {parcel.declaredValue != null && (
                    <p className="admin-delivery-description">
                      Declared value: ₹{parcel.declaredValue}
                    </p>
                  )}
                  {parcel.dimensions &&
                    Object.values(parcel.dimensions).some(
                      (dimension) => dimension != null
                    ) && (
                      <p className="admin-delivery-description">
                        Dimensions (cm):{" "}
                        {[
                          parcel.dimensions.length,
                          parcel.dimensions.width,
                          parcel.dimensions.height,
                        ]
                          .map((dimension) =>
                            dimension == null ? "—" : dimension
                          )
                          .join(" × ")}
                      </p>
                    )}
                  {parcel.handling?.length > 0 && (
                    <p className="admin-delivery-description">
                      Handling: {parcel.handling.join(", ")}
                    </p>
                  )}
                  {parcel.additionalInstructions && (
                    <p className="admin-delivery-description">
                      Instructions: {parcel.additionalInstructions}
                    </p>
                  )}
                  {delivery.assignedAgent && (
                    <p className="admin-delivery-description">
                      Accepted by:{" "}
                      {`${delivery.assignedAgent.firstName || ""} ${
                        delivery.assignedAgent.lastName || ""
                      }`.trim()}
                      {delivery.estimatedDeliveryAt && (
                        <>
                          {" · Estimated delivery: "}
                          {new Date(delivery.estimatedDeliveryAt).toLocaleString()}
                        </>
                      )}
                    </p>
                  )}
                  {delivery.reviewRemarks && (
                    <p className="admin-delivery-description">
                      Review note: {delivery.reviewRemarks}
                    </p>
                  )}

                  {delivery.status === "Pending" && (
                    <div className="admin-delivery-actions">
                      <button
                        type="button"
                        className="admin-action-button admin-confirm-button"
                        onClick={() =>
                          reviewDeliveryRequest(delivery, "Confirmed")
                        }
                        disabled={deliveryActionId === delivery._id}
                      >
                        {deliveryActionId === delivery._id
                          ? "Saving..."
                          : "Confirm"}
                      </button>
                      <button
                        type="button"
                        className="admin-action-button admin-reject-button"
                        onClick={() =>
                          reviewDeliveryRequest(delivery, "Rejected")
                        }
                        disabled={deliveryActionId === delivery._id}
                      >
                        Reject
                      </button>
                    </div>
                  )}
                  {delivery.status === "Confirmed" && (
                    <div className="admin-manual-assignment">
                      <h4>Assign an approved agent</h4>
                      <div className="admin-manual-assignment-fields">
                        <label>
                          Agent
                          <select
                            aria-label={`Agent for ${delivery.trackingId}`}
                            value={assignmentDraft.agentId || ""}
                            onChange={(event) =>
                              setAssignmentDrafts((current) => ({
                                ...current,
                                [delivery._id]: {
                                  ...current[delivery._id],
                                  agentId: event.target.value,
                                },
                              }))
                            }
                          >
                            <option value="">Select an agent</option>
                            {agents
                              .filter(
                                (agent) =>
                                  agent.role === "Agent" &&
                                  agent.agentDetails?.approvalStatus === "Approved"
                              )
                              .map((agent) => (
                                <option key={agent._id} value={agent._id}>
                                  {`${agent.firstName || ""} ${agent.lastName || ""}`.trim()}
                                </option>
                              ))}
                          </select>
                        </label>
                        <label>
                          Estimated delivery
                          <input
                            type="datetime-local"
                            aria-label={`Estimated delivery for ${delivery.trackingId}`}
                            value={assignmentDraft.estimatedDeliveryAt || ""}
                            onChange={(event) =>
                              setAssignmentDrafts((current) => ({
                                ...current,
                                [delivery._id]: {
                                  ...current[delivery._id],
                                  estimatedDeliveryAt: event.target.value,
                                },
                              }))
                            }
                          />
                        </label>
                        <button
                          type="button"
                          className="admin-action-button admin-confirm-button"
                          onClick={() => assignDeliveryToAgent(delivery)}
                          disabled={deliveryActionId === delivery._id}
                        >
                          {deliveryActionId === delivery._id ? "Assigning..." : "Assign delivery"}
                        </button>
                      </div>
                      {agents.filter(
                        (agent) =>
                          agent.role === "Agent" &&
                          agent.agentDetails?.approvalStatus === "Approved"
                      ).length === 0 && (
                        <p>No approved agents are available to assign.</p>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </>
  );

  const refreshDeliveries = useCallback(async () => {
    const token =
      localStorage.getItem("deliveryToken") ||
      sessionStorage.getItem("deliveryToken");

    setDeliveriesLoading(true);
    setDeliveriesError("");

    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/deliveries`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to load delivery requests.");
      }

      const loadedDeliveries = Array.isArray(result.deliveries)
        ? result.deliveries
        : [];
      setDeliveries(loadedDeliveries);
      setDashboardStats((currentStats) =>
        currentStats
          ? {
              ...currentStats,
              pendingDeliveryRequests: loadedDeliveries.filter(
                (delivery) => delivery.status === "Pending"
              ).length,
              activeDeliveries: loadedDeliveries.filter((delivery) =>
                ["Accepted", "Picked Up", "In Transit"].includes(delivery.status)
              ).length,
            }
          : currentStats
      );
    } catch (error) {
      setDeliveriesError(
        error.message || "Unable to load delivery requests."
      );
    } finally {
      setDeliveriesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!socket) return undefined;

    const handleDeliveryCreated = () => {
      refreshDeliveries();
    };
    socket.on("delivery:status", handleDeliveryStatus);
    socket.on("delivery:created", handleDeliveryCreated);
    return () => {
      socket.off("delivery:status", handleDeliveryStatus);
      socket.off("delivery:created", handleDeliveryCreated);
    };
  }, [handleDeliveryStatus, refreshDeliveries, socket]);

  useEffect(() => {
    const token =
      localStorage.getItem("deliveryToken") ||
      sessionStorage.getItem("deliveryToken");
    const controller = new AbortController();

    const loadAdminResource = async (
      path,
      onSuccess,
      onError,
      onComplete
    ) => {
      try {
        const response = await fetch(`${API_BASE_URL}${path}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          signal: controller.signal,
        });
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.message || "Unable to load admin data.");
        }

        onSuccess(result);
      } catch (error) {
        if (error.name !== "AbortError") {
          onError(error.message || "Unable to load admin data.");
        }
      } finally {
        if (!controller.signal.aborted) {
          onComplete();
        }
      }
    };

    loadAdminResource(
      "/api/admin/customers",
      (result) =>
        setCustomers(Array.isArray(result.customers) ? result.customers : []),
      setCustomersError,
      () => setCustomersLoading(false)
    );
    loadAdminResource(
      "/api/admin/agents",
      (result) => setAgents(Array.isArray(result.agents) ? result.agents : []),
      setAgentsError,
      () => setAgentsLoading(false)
    );
    loadAdminResource(
      "/api/admin/stats",
      (result) => setDashboardStats(result),
      setStatsError,
      () => setStatsLoading(false)
    );
    loadAdminResource(
      "/api/admin/deliveries",
      (result) =>
        setDeliveries(Array.isArray(result.deliveries) ? result.deliveries : []),
      setDeliveriesError,
      () => setDeliveriesLoading(false)
    );

    return () => controller.abort();
  }, []);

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

  const changeTheme = (nextTheme) => {
    setTheme(nextTheme);
    localStorage.setItem("deliveryAdminTheme", nextTheme);
  };

  const toggleNotificationCategory = (category) => {
    setNotificationCategories((current) => {
      const updated = { ...current, [category]: !current[category] };
      localStorage.setItem("deliveryAdminNotifications", JSON.stringify(updated));
      return updated;
    });
  };

  const renderProfile = () => (
    <>
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">ACCOUNT</p>
          <h1>My Profile</h1>
          <p>Update your administrator contact and address details.</p>
        </div>
      </div>
      <section className="admin-panel admin-account-panel">
        {profileLoading ? (
          <p>Loading your profile...</p>
        ) : (
          <form className="admin-account-form" onSubmit={saveProfile}>
            <div className="admin-account-fields">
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
            {profileError && <p className="admin-load-error" role="alert">{profileError}</p>}
            {profileMessage && <p className="admin-profile-success" role="status">{profileMessage}</p>}
            <button className="admin-action-button" type="submit" disabled={profileSaving || profileLoading}>
              {profileSaving ? "Saving..." : "Save profile"}
            </button>
          </form>
        )}
      </section>
    </>
  );

  const renderSettings = () => (
    <>
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">OPERATIONS</p>
          <h1>Settings</h1>
          <p>Review operational rules and workspace preferences.</p>
        </div>
      </div>
      <div className="admin-settings-grid">
        {adminSettingsSections.map((section) => (
          <section className="admin-panel admin-setting-card" key={section.title}>
            <div className="admin-setting-heading">
              <h2>{section.title}</h2>
              <p>{section.description}</p>
            </div>
            <dl className="admin-setting-list">
              {section.items.map(([label, value]) => (
                <div className="admin-setting-row" key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            {section.title === "Notifications" && (
              <div className="admin-notification-preferences">
                <label>
                  <span>
                    <strong>Delivery updates</strong>
                    <small>New requests and delivery status changes</small>
                  </span>
                  <input
                    type="checkbox"
                    checked={notificationCategories.deliveries}
                    onChange={() => toggleNotificationCategory("deliveries")}
                  />
                </label>
                <label>
                  <span>
                    <strong>Agent updates</strong>
                    <small>Agent verification submissions and decisions</small>
                  </span>
                  <input
                    type="checkbox"
                    checked={notificationCategories.agents}
                    onChange={() => toggleNotificationCategory("agents")}
                  />
                </label>
              </div>
            )}
          </section>
        ))}
        <section className="admin-panel admin-settings-panel">
          <div className="admin-setting-heading">
            <h2>Appearance</h2>
            <p>
              Apply a small set of accent and dashboard colour themes.
            </p>
          </div>
          <fieldset className="admin-theme-options">
            <legend>Theme preview</legend>
            {themeOptions.map(({ value, label, colors }) => (
              <label
                className={`admin-theme-option${
                  theme === value ? " selected" : ""
                }`}
                key={value}
              >
                <input
                  type="radio"
                  name="adminTheme"
                  value={value}
                  checked={theme === value}
                  onChange={() => changeTheme(value)}
                />
                <span>
                  <strong>{label}</strong>
                  <span className="admin-theme-swatch" aria-hidden="true">
                    {colors.map((color) => (
                      <i key={color} style={{ backgroundColor: color }} />
                    ))}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
          <p className="admin-settings-note">
            Your selection is applied immediately and saved on this device.
          </p>
        </section>
      </div>
    </>
  );

  const filteredCustomers = customers.filter((customer) => {
    const customerName = `${customer.firstName || ""} ${
      customer.lastName || ""
    }`;
    const matchesSearch = [
      customer._id,
      customerName,
      customer.email,
      customer.phone,
    ].some((value) =>
      String(value || "")
        .toLowerCase()
        .includes(search.toLowerCase())
    );
    return matchesSearch;
  });

  const filteredAgents = agents.filter((agent) => {
    const details = agent.agentDetails || {};
    const agentName = `${agent.firstName || ""} ${agent.lastName || ""}`;
    const matchesSearch = [
      agent._id,
      agentName,
      agent.email,
      agent.phone,
      details.vehicleType,
      details.vehicleNumber,
      details.vehicleModel,
      details.truckBodyType,
      details.licenceNumber,
      details.drivingLicence?.licenceNumber,
      details.preferredArea,
    ].some((value) =>
      String(value || "")
        .toLowerCase()
        .includes(search.toLowerCase())
    );
    const approvalStatus = details.approvalStatus || "ProfileIncomplete";
    const matchesFilter = filter === "All" || filter === approvalStatus;

    return matchesSearch && matchesFilter;
  });

  const filteredDeliveries = deliveries.filter((delivery) => {
    const customer = delivery.customer || {};
    const customerName = `${customer.firstName || ""} ${
      customer.lastName || ""
    }`;
    return [
      delivery.trackingId,
      delivery.status,
      customerName,
      customer.email,
      delivery.parcel?.itemName,
      delivery.destination?.recipientName,
      delivery.destination?.address?.city,
    ].some((value) =>
      String(value || "")
        .toLowerCase()
        .includes(search.toLowerCase())
    );
  });

  const recentRegistrations = [...customers, ...agents]
    .sort(
      (first, second) =>
        new Date(second.createdAt || 0) - new Date(first.createdAt || 0)
    )
    .slice(0, 6);

  const menuItems = [
    { name: "Dashboard", icon: "▦" },
    { name: "Customers", icon: "♙" },
    { name: "Agents", icon: "🚚" },
    { name: "Agent Requests", icon: "▤" },
    { name: "Delivery Requests", icon: "▣" },
    { name: "Assignments", icon: "⇄" },
    { name: "Reports", icon: "▤" },
    { name: "Live Tracking", icon: "⌖" },
    { name: "Notifications", icon: "♧" },
    { name: "Settings", icon: "⚙" },
  ];

  const handlePageChange = (page) => {
    setActivePage(page);
    setSearch("");
    setFilter("All");
    if (page === "Agents" || page === "Agent Requests") {
      refreshAgents();
    }
    if (page === "Delivery Requests") {
      refreshDeliveries();
    }
    if (page === "Reports") {
      refreshReports();
    }
  };

  const reviewDeliveryRequest = async (delivery, status) => {
    setDeliveryActionId(delivery._id);
    setDeliveryReviewError("");
    setDeliveryReviewMessage("");

    try {
      const token =
        localStorage.getItem("deliveryToken") ||
        sessionStorage.getItem("deliveryToken");
      const response = await fetch(
        `${API_BASE_URL}/api/admin/deliveries/${delivery._id}/review`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ status }),
        }
      );
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to review this request.");
      }

      setDeliveries((current) =>
        current.map((item) =>
          item._id === result.delivery._id ? result.delivery : item
        )
      );
      setDashboardStats((currentStats) =>
        currentStats
          ? {
              ...currentStats,
              pendingDeliveryRequests: Math.max(
                0,
                (currentStats.pendingDeliveryRequests || 0) - 1
              ),
            }
          : currentStats
      );
      setDeliveryReviewMessage(result.message);
    } catch (error) {
      setDeliveryReviewError(
        error.message || "Unable to review this request."
      );
    } finally {
      setDeliveryActionId("");
    }
  };

  const openAgentDetails = (agent) => {
    const details = agent.agentDetails || {};
    setSelectedAgent(agent);
    setReviewRemarks(details.drivingLicence?.adminRemarks || "");
    setReviewError("");
    setReviewMessage("");
  };

  const handleAgentReview = async (status) => {
    if (!selectedAgent) return;

    setReviewSaving(true);
    setReviewError("");
    setReviewMessage("");

    try {
      const token =
        localStorage.getItem("deliveryToken") ||
        sessionStorage.getItem("deliveryToken");
      const response = await fetch(
        `${API_BASE_URL}/api/admin/agents/${selectedAgent._id}/verification`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ status, adminRemarks: reviewRemarks }),
        }
      );
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to review this agent.");
      }

      setAgents((currentAgents) =>
        currentAgents.map((agent) =>
          agent._id === result.agent._id ? result.agent : agent
        )
      );
      setSelectedAgent(result.agent);
      setDashboardStats((currentStats) =>
        currentStats
          ? {
              ...currentStats,
              pendingRequests: Math.max(
                0,
                (currentStats.pendingRequests || 0) - 1
              ),
            }
          : currentStats
      );
      setReviewMessage(result.message);
    } catch (error) {
      setReviewError(error.message || "Unable to review this agent.");
    } finally {
      setReviewSaving(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("deliveryToken");
    localStorage.removeItem("deliveryUser");
    sessionStorage.removeItem("deliveryToken");
    sessionStorage.removeItem("deliveryUser");
    navigate("/login");
  };

  const renderDashboard = () => (
    <>
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">OVERVIEW</p>
          <h1>Dashboard</h1>
          <p>Welcome back, Administrator.</p>
        </div>
        <div className="admin-date">
          <span>ADMIN CONTROL PANEL</span>
        </div>
      </div>

      <div className="admin-stats-grid">
        <div className="admin-stat-card">
          <span className="stat-icon">♙</span>
          <p>Total Customers</p>
          <h2>
            {statsLoading
              ? "…"
              : Number.isFinite(dashboardStats?.totalCustomers)
              ? dashboardStats.totalCustomers
              : "—"}
          </h2>
          <span>Registered accounts</span>
        </div>

        <div className="admin-stat-card">
          <span className="stat-icon">🚚</span>
          <p>Delivery Agents</p>
          <h2>
            {statsLoading
              ? "…"
              : Number.isFinite(dashboardStats?.totalAgents)
              ? dashboardStats.totalAgents
              : "—"}
          </h2>
          <span>Registered agents</span>
        </div>

        <div className="admin-stat-card">
          <span className="stat-icon">▤</span>
          <p>Agent Requests</p>
          <h2>
            {statsLoading
              ? "…"
              : Number.isFinite(dashboardStats?.pendingRequests)
              ? dashboardStats.pendingRequests
              : "—"}
          </h2>
          <span>Awaiting review</span>
        </div>

        <div className="admin-stat-card">
          <span className="stat-icon">▣</span>
          <p>Delivery Requests</p>
          <h2>
            {statsLoading
              ? "…"
              : Number.isFinite(dashboardStats?.pendingDeliveryRequests)
              ? dashboardStats.pendingDeliveryRequests
              : "—"}
          </h2>
          <span>Awaiting admin review</span>
        </div>

        <div className="admin-stat-card">
          <span className="stat-icon">⌖</span>
          <p>Active Deliveries</p>
          <h2>
            {statsLoading
              ? "…"
              : Number.isFinite(dashboardStats?.activeDeliveries)
              ? dashboardStats.activeDeliveries
              : "—"}
          </h2>
          <span>Accepted or in transit</span>
        </div>
      </div>

      {statsError && (
        <p className="admin-load-error" role="alert">
          {statsError}
        </p>
      )}

      {!statsLoading && dashboardStats?.pendingDeliveryRequests > 0 && (
        <div className="admin-request-alert" role="status">
          <div>
            <strong>Delivery requests need review</strong>
            <p>
              {dashboardStats.pendingDeliveryRequests} delivery request
              {dashboardStats.pendingDeliveryRequests === 1 ? " is" : "s are"}{" "}
              waiting for confirmation.
            </p>
          </div>
          <button
            type="button"
            className="admin-action-button"
            onClick={() => handlePageChange("Delivery Requests")}
          >
            Review deliveries
          </button>
        </div>
      )}

      {!statsLoading && dashboardStats?.pendingRequests > 0 && (
        <div className="admin-request-alert" role="status">
          <div>
            <strong>Agent verification requests need review</strong>
            <p>
              {dashboardStats.pendingRequests} agent
              {dashboardStats.pendingRequests === 1 ? " has" : "s have"}{" "}
              submitted details for approval.
            </p>
          </div>
          <button
            type="button"
            className="admin-action-button"
            onClick={() => handlePageChange("Agent Requests")}
          >
            Review requests
          </button>
        </div>
      )}

      <div className="admin-dashboard-grid">
        <section className="admin-panel activity-panel">
          <div className="panel-heading">
            <div>
              <h3>Recent Activity</h3>
              <p>Latest updates across DeliveryTrack</p>
            </div>
          </div>
          {customersLoading || agentsLoading ? (
            <div className="admin-empty-state">
              <p>Loading recent registrations...</p>
            </div>
          ) : recentRegistrations.length === 0 ? (
            <div className="admin-empty-state">
              <span>◷</span>
              <h4>No activity yet</h4>
              <p>New registrations and delivery updates will appear here.</p>
            </div>
          ) : (
            <div className="admin-activity-list">
              {recentRegistrations.map((user) => (
                <div className="admin-activity-item" key={user._id}>
                  <div className="admin-activity-avatar">
                    {(user.firstName || user.email || "?")
                      .charAt(0)
                      .toUpperCase()}
                  </div>
                  <div className="admin-activity-details">
                    <strong>
                      {`${user.firstName || ""} ${user.lastName || ""}`.trim()}
                    </strong>
                    <span>{user.email}</span>
                  </div>
                  <span className="admin-activity-role">{user.role}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="admin-panel map-preview-panel">
          <div className="panel-heading">
            <div>
              <h3>Live Tracking</h3>
              <p>Delivery location overview</p>
            </div>
            <button
              className="text-action"
              onClick={() => handlePageChange("Live Tracking")}
            >
              View map →
            </button>
          </div>
          <LiveDeliveryMap
            deliveries={deliveries.filter((delivery) =>
              ["Accepted", "Picked Up", "In Transit"].includes(delivery.status)
            )}
            className="admin-map-canvas"
          />
        </section>
      </div>
    </>
  );

  const renderCustomers = () => (
    <>
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">USER MANAGEMENT</p>
          <h1>Customers</h1>
          <p>View and manage registered customer accounts.</p>
        </div>
      </div>

      <section className="admin-panel">
        <div className="table-toolbar">
          <input
            type="search"
            placeholder="Search customers..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="admin-table-wrapper">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Customer ID</th>
                <th>Customer Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Registered</th>
                <th>Account Type</th>
              </tr>
            </thead>
            <tbody>
              {customersLoading ? (
                <tr>
                  <td colSpan="6" className="table-empty">
                    Loading customers...
                  </td>
                </tr>
              ) : customersError ? (
                <tr>
                  <td colSpan="6" className="table-empty" role="alert">
                    {customersError}
                  </td>
                </tr>
              ) : filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan="6" className="table-empty">
                    {customers.length === 0
                      ? "No customers registered yet."
                      : "No customers match your search."}
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((customer) => (
                  <tr key={customer._id}>
                    <td>{customer._id}</td>
                    <td>{`${customer.firstName || ""} ${
                      customer.lastName || ""
                    }`.trim()}</td>
                    <td>{customer.email}</td>
                    <td>{customer.phone}</td>
                    <td>
                      {customer.createdAt
                        ? new Date(customer.createdAt).toLocaleDateString()
                        : "—"}
                    </td>
                    <td>
                      <span className="customer-status">{customer.role}</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );

  const renderAgents = () => (
    <>
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">DELIVERY MANAGEMENT</p>
          <h1>Delivery Agents</h1>
          <p>Review agent registrations, documents and availability.</p>
        </div>
      </div>

      <section className="admin-panel">
        <div className="table-toolbar">
          <input
            type="search"
            placeholder="Search agents..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="All">All Agents</option>
            <option value="ProfileIncomplete">Profile Incomplete</option>
            <option value="Pending">Pending Approval</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
            <option value="Suspended">Suspended</option>
          </select>
        </div>

        <div className="admin-table-wrapper">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Agent ID</th>
                <th>Agent Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Vehicle Type</th>
                <th>Truck Model</th>
                <th>Body Type</th>
                <th>Vehicle Number</th>
                <th>Licence Number</th>
                <th>Preferred Area</th>
                <th>Availability</th>
                <th>Approval</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {agentsLoading ? (
                <tr>
                  <td colSpan="13" className="table-empty">
                    Loading delivery agents...
                  </td>
                </tr>
              ) : agentsError ? (
                <tr>
                  <td colSpan="13" className="table-empty" role="alert">
                    {agentsError}
                  </td>
                </tr>
              ) : filteredAgents.length === 0 ? (
                <tr>
                  <td colSpan="13" className="table-empty">
                    {agents.length === 0
                      ? "No delivery agents registered yet."
                      : "No agents match your search."}
                  </td>
                </tr>
              ) : (
                filteredAgents.map((agent) => {
                  const details = agent.agentDetails || {};
                  const approvalStatus =
                    details.approvalStatus || "ProfileIncomplete";
                  const approvalLabel =
                    approvalStatus === "ProfileIncomplete"
                      ? "Profile Incomplete"
                      : approvalStatus;

                  return (
                    <tr key={agent._id}>
                      <td>{agent._id}</td>
                      <td>{`${agent.firstName || ""} ${
                        agent.lastName || ""
                      }`.trim()}</td>
                      <td>{agent.email}</td>
                      <td>{agent.phone}</td>
                      <td>{details.vehicleType || "—"}</td>
                      <td>{details.vehicleModel || "—"}</td>
                      <td>{details.truckBodyType || "—"}</td>
                      <td>{details.vehicleNumber || "—"}</td>
                      <td>{details.licenceNumber || "—"}</td>
                      <td>{details.preferredArea || "—"}</td>
                      <td>{details.availability || "Offline"}</td>
                      <td>
                        <span className="agent-status">{approvalLabel}</span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="admin-action-button"
                          onClick={() => openAgentDetails(agent)}
                        >
                          View details
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );

  const renderRequests = () => {
    const pendingAgents = filteredAgents.filter(
      (agent) => agent.agentDetails?.approvalStatus === "Pending"
    );

    return (
      <>
        <div className="admin-page-heading">
          <div>
            <p className="admin-eyebrow">AGENT VERIFICATION</p>
            <h1>Agent Requests</h1>
            <p>Review submitted vehicle and driving licence details.</p>
          </div>
        </div>

        <section className="admin-panel">
          <div className="table-toolbar">
            <input
              type="search"
              placeholder="Search pending agent requests..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button
              type="button"
              className="admin-action-button"
              onClick={refreshAgents}
              disabled={agentsLoading}
            >
              {agentsLoading ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Agent</th>
                  <th>Email</th>
                  <th>Vehicle</th>
                  <th>Licence Number</th>
                  <th>Submitted</th>
                  <th>Review Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {agentsLoading ? (
                  <tr>
                    <td colSpan="7" className="table-empty">
                      Loading agent requests...
                    </td>
                  </tr>
                ) : agentsError ? (
                  <tr>
                    <td colSpan="7" className="table-empty" role="alert">
                      {agentsError}
                    </td>
                  </tr>
                ) : pendingAgents.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="table-empty">
                      {search
                        ? "No pending requests match your search."
                        : "There are no pending agent requests."}
                    </td>
                  </tr>
                ) : (
                  pendingAgents.map((agent) => {
                    const details = agent.agentDetails || {};

                    return (
                      <tr key={agent._id}>
                        <td>
                          {`${agent.firstName || ""} ${
                            agent.lastName || ""
                          }`.trim()}
                        </td>
                        <td>{agent.email}</td>
                        <td>
                          {[details.vehicleType, details.vehicleModel]
                            .filter(Boolean)
                            .join(" / ") || "—"}
                        </td>
                        <td>
                          {details.drivingLicence?.licenceNumber ||
                            details.licenceNumber ||
                            "—"}
                        </td>
                        <td>
                          {details.submittedAt
                            ? new Date(details.submittedAt).toLocaleString()
                            : "—"}
                        </td>
                        <td>
                          <span className="agent-status">Pending</span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="admin-action-button"
                            onClick={() => openAgentDetails(agent)}
                          >
                            Review
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </>
    );
  };

  const renderContent = () => {
    switch (activePage) {
      case "Dashboard":
        return renderDashboard();
      case "Customers":
        return renderCustomers();
      case "Agents":
        return renderAgents();
      case "Agent Requests":
        return renderRequests();
      case "Delivery Requests":
        return renderDeliveryRequests();
      case "Assignments":
        return renderAssignments();
      case "Reports":
        return renderReports();
      case "Live Tracking":
        return (
          <>
            <div className="admin-page-heading">
              <div>
                <p className="admin-eyebrow">ADMINISTRATION</p>
                <h1>Live Tracking</h1>
                <p>View saved stops and live agent locations.</p>
              </div>
            </div>
            <section className="admin-panel">
              <h3>Delivery locations</h3>
              <p>Live agent locations update while a delivery is in transit.</p>
              <LiveDeliveryMap
                deliveries={deliveries}
                className="admin-live-map-canvas"
              />
            </section>
          </>
        );
      case "Notifications":
        return renderNotifications();
      case "Settings":
        return renderSettings();
      case "My Profile":
        return renderProfile();
      default:
        return renderDashboard();
    }
  };

  const selectedDetails = selectedAgent?.agentDetails || {};
  const selectedLicence = selectedDetails.drivingLicence || {};

  return (
    <div
      className={`admin-layout${mobileMenuOpen ? " mobile-menu-open" : ""}`}
      data-theme={theme}
    >
      <aside
        className="admin-sidebar"
        onClick={() => setMobileMenuOpen(false)}
      >
        <div className="admin-brand">
          <div className="admin-brand-mark">DT</div>
          <span>DeliveryTrack</span>
        </div>

        <div className="admin-sidebar-profile">
          <div className="admin-avatar">
            {(profile.firstName || "A").charAt(0).toUpperCase()}
          </div>
          <div>
            <h3>{`${profile.firstName || "Administrator"} ${
              profile.lastName || ""
            }`.trim()}</h3>
            <p>Admin Account</p>
          </div>
        </div>

        <p className="sidebar-section-label">MAIN MENU</p>

        <nav className="admin-navigation">
          {menuItems.map((item) => (
            <button
              key={item.name}
              className={`admin-nav-item ${
                activePage === item.name ? "active" : ""
              }`}
              onClick={() => handlePageChange(item.name)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.name}</span>
              {item.name === "Agent Requests" &&
                dashboardStats?.pendingRequests > 0 && (
                  <span className="admin-nav-badge">
                    {dashboardStats.pendingRequests}
                  </span>
                )}
              {item.name === "Delivery Requests" &&
                dashboardStats?.pendingDeliveryRequests > 0 && (
                  <span className="admin-nav-badge">
                    {dashboardStats.pendingDeliveryRequests}
                  </span>
                )}
            </button>
          ))}
        </nav>

        <div className="admin-sidebar-bottom">
          <button
            className={`admin-nav-item ${
              activePage === "My Profile" ? "active" : ""
            }`}
            onClick={() => handlePageChange("My Profile")}
          >
            <span className="nav-icon">♙</span>
            <span>My Profile</span>
          </button>

          <button className="admin-nav-item logout-item" onClick={handleLogout}>
            <span className="nav-icon">↪</span>
            <span>Logout</span>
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

      <main className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <Hamburger
              open={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
            />
            <div>
              <span className="topbar-label">DELIVERYTRACK</span>
              <span className="topbar-divider">/</span>
              <span>{activePage}</span>
            </div>
          </div>

          <div className="topbar-user">
            <span className="admin-status-dot"></span>
            <span>{profile.firstName || "Administrator"}</span>
          </div>
        </header>

        <div className="admin-content">{renderContent()}</div>
      </main>

      {selectedAgent && (
        <div
          className="agent-review-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedAgent(null);
            }
          }}
        >
          <section
            className="agent-review-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="agent-review-title"
          >
            <div className="agent-review-heading">
              <div>
                <p className="admin-eyebrow">AGENT SUBMISSION</p>
                <h2 id="agent-review-title">
                  {`${selectedAgent.firstName || ""} ${
                    selectedAgent.lastName || ""
                  }`.trim()}
                </h2>
                <p>{selectedAgent.email}</p>
              </div>
              <button
                type="button"
                className="agent-review-close"
                aria-label="Close agent details"
                onClick={() => setSelectedAgent(null)}
              >
                ×
              </button>
            </div>

            <dl className="agent-metadata">
              <div>
                <dt>Agent ID</dt>
                <dd>{selectedAgent._id}</dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd>{selectedAgent.phone || "—"}</dd>
              </div>
              <div>
                <dt>Submitted</dt>
                <dd>
                  {selectedDetails.submittedAt
                    ? new Date(selectedDetails.submittedAt).toLocaleString()
                    : "—"}
                </dd>
              </div>
              <div>
                <dt>Last reviewed</dt>
                <dd>
                  {selectedDetails.reviewedAt
                    ? new Date(selectedDetails.reviewedAt).toLocaleString()
                    : "—"}
                </dd>
              </div>
              <div>
                <dt>Vehicle</dt>
                <dd>
                  {[
                    selectedDetails.vehicleType,
                    selectedDetails.vehicleModel,
                  ]
                    .filter(Boolean)
                    .join(" / ") || "—"}
                </dd>
              </div>
              <div>
                <dt>Truck body type</dt>
                <dd>{selectedDetails.truckBodyType || "—"}</dd>
              </div>
              <div>
                <dt>Registration</dt>
                <dd>{selectedDetails.vehicleNumber || "—"}</dd>
              </div>
              <div>
                <dt>Preferred area</dt>
                <dd>{selectedDetails.preferredArea || "—"}</dd>
              </div>
              <div>
                <dt>Driving licence</dt>
                <dd>
                  {selectedLicence.licenceNumber ||
                    selectedDetails.licenceNumber ||
                    "—"}
                </dd>
              </div>
              <div>
                <dt>Name on licence</dt>
                <dd>{selectedLicence.nameOnLicence || "—"}</dd>
              </div>
              <div>
                <dt>Date of birth</dt>
                <dd>
                  {selectedLicence.dateOfBirth
                    ? new Date(
                        selectedLicence.dateOfBirth
                      ).toLocaleDateString()
                    : "—"}
                </dd>
              </div>
              <div>
                <dt>Issuing state / RTO</dt>
                <dd>
                  {[selectedLicence.issuingState, selectedLicence.issuingRTO]
                    .filter(Boolean)
                    .join(" / ") || "—"}
                </dd>
              </div>
              <div>
                <dt>Date of issue</dt>
                <dd>
                  {selectedLicence.dateOfIssue
                    ? new Date(
                        selectedLicence.dateOfIssue
                      ).toLocaleDateString()
                    : "—"}
                </dd>
              </div>
              <div>
                <dt>Licence validity</dt>
                <dd>
                  {[
                    selectedLicence.nonTransportValidity &&
                      `Non-transport: ${new Date(
                        selectedLicence.nonTransportValidity
                      ).toLocaleDateString()}`,
                    selectedLicence.transportValidity &&
                      `Transport: ${new Date(
                        selectedLicence.transportValidity
                      ).toLocaleDateString()}`,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "—"}
                </dd>
              </div>
              <div>
                <dt>Vehicle classes</dt>
                <dd>{selectedLicence.vehicleClasses?.join(", ") || "—"}</dd>
              </div>
              <div>
                <dt>Licence address</dt>
                <dd>{selectedLicence.licenceAddress || "—"}</dd>
              </div>
              <div>
                <dt>Verification status</dt>
                <dd>{selectedLicence.verificationStatus || "NotSubmitted"}</dd>
              </div>
            </dl>

            {reviewError && (
              <p className="admin-load-error" role="alert">
                {reviewError}
              </p>
            )}
            {reviewMessage && (
              <p className="agent-review-success" role="status">
                {reviewMessage}
              </p>
            )}

            {selectedDetails.approvalStatus === "Pending" && (
              <>
                <label className="agent-review-remarks">
                  Admin remarks
                  <textarea
                    value={reviewRemarks}
                    onChange={(event) => setReviewRemarks(event.target.value)}
                    maxLength={500}
                    rows={3}
                    placeholder="Required when rejecting a submission"
                  />
                </label>
                <div className="agent-review-actions">
                  <button
                    type="button"
                    className="agent-review-reject"
                    onClick={() => handleAgentReview("Rejected")}
                    disabled={reviewSaving || !reviewRemarks.trim()}
                  >
                    {reviewSaving ? "Saving..." : "Reject"}
                  </button>
                  <button
                    type="button"
                    className="agent-review-approve"
                    onClick={() => handleAgentReview("Approved")}
                    disabled={reviewSaving}
                  >
                    {reviewSaving ? "Saving..." : "Approve"}
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export default Admin;