import { fireEvent, render, screen } from "@testing-library/react";
import Admin from "./Admin";

jest.mock("react-router-dom", () => {
  const navigate = jest.fn();
  return { useNavigate: () => navigate };
});

const originalFetch = global.fetch;

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  if (originalFetch) {
    global.fetch = originalFetch;
  } else {
    delete global.fetch;
  }
});

test("admin can inspect and approve a pending agent verification request", async () => {
  const pendingAgent = {
    _id: "agent-1",
    firstName: "Asha",
    lastName: "Kumar",
    email: "asha@example.test",
    phone: "9876543210",
    agentDetails: {
      approvalStatus: "Pending",
      submittedAt: "2026-12-01T10:00:00.000Z",
      vehicleType: "Truck",
      vehicleModel: "Eicher Pro 2049",
      truckBodyType: "Closed Container / Box",
      vehicleNumber: "KA01AB1234",
      drivingLicence: {
        licenceNumber: "DL-12345",
        nameOnLicence: "Asha Kumar",
        issuingState: "Karnataka",
        dateOfIssue: "2020-01-01T00:00:00.000Z",
        verificationStatus: "Pending",
        vehicleClasses: ["HMV"],
      },
    },
  };
  const approvedAgent = {
    ...pendingAgent,
    agentDetails: {
      ...pendingAgent.agentDetails,
      approvalStatus: "Approved",
      reviewedAt: "2026-12-02T10:00:00.000Z",
      drivingLicence: {
        ...pendingAgent.agentDetails.drivingLicence,
        verificationStatus: "Verified",
      },
    },
  };

  localStorage.setItem("deliveryToken", "admin-test-token");
  global.fetch = jest.fn((url, options = {}) => {
    if (String(url).endsWith("/verification") && options.method === "PUT") {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            message: "Agent submission approved.",
            agent: approvedAgent,
          }),
      });
    }

    if (String(url).endsWith("/api/admin/agents")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ agents: [pendingAgent] }),
      });
    }

    if (String(url).endsWith("/api/admin/stats")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            totalCustomers: 0,
            totalAgents: 1,
            pendingRequests: 1,
            activeDeliveries: 0,
          }),
      });
    }

    return Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ customers: [] }),
    });
  });

  render(<Admin />);
  fireEvent.click(screen.getByRole("button", { name: /Agent Requests/ }));

  fireEvent.click(await screen.findByRole("button", { name: "Review" }));
  expect(
    screen.getAllByText("Truck / Eicher Pro 2049").length
  ).toBeGreaterThan(1);
  expect(screen.getAllByText("DL-12345").length).toBeGreaterThan(0);

  fireEvent.click(screen.getByRole("button", { name: "Approve" }));
  expect(
    await screen.findByText("Agent submission approved.")
  ).toBeInTheDocument();

  const reviewRequest = global.fetch.mock.calls.find(
    ([url, options]) =>
      String(url).endsWith("/verification") && options.method === "PUT"
  );
  expect(JSON.parse(reviewRequest[1].body)).toEqual({
    status: "Approved",
    adminRemarks: "",
  });

  localStorage.removeItem("deliveryToken");
});

test("admin can confirm a pending customer delivery request", async () => {
  const pendingDelivery = {
    _id: "delivery-1",
    trackingId: "DT-DELIVERY-1",
    customer: { firstName: "Ravi", lastName: "Shah", email: "ravi@example.test" },
    pickup: {
      source: "profile",
      address: { address1: "12 Main Road", city: "Pune", state: "Maharashtra" },
    },
    destination: {
      recipientName: "Asha",
      recipientPhone: "9876543210",
      address: { address1: "4 Park Street", city: "Mumbai", state: "Maharashtra" },
    },
    schedule: { pickupDate: "2026-12-10T00:00:00.000Z", pickupSlot: "09:00-12:00" },
    parcel: { itemName: "Documents", category: "Documents", packageType: "Document Envelope", weight: 0.5 },
    status: "Pending",
    statusHistory: [{ status: "Pending", changedAt: "2026-12-05T10:00:00.000Z", remarks: "Delivery request submitted" }],
  };
  const confirmedDelivery = {
    ...pendingDelivery,
    status: "Confirmed",
    reviewRemarks: "Delivery request confirmed by admin.",
    statusHistory: [
      ...pendingDelivery.statusHistory,
      { status: "Confirmed", changedAt: "2026-12-05T11:00:00.000Z" },
    ],
  };

  localStorage.setItem("deliveryToken", "admin-test-token");
  global.fetch = jest.fn((url, options = {}) => {
    if (String(url).endsWith("/delivery-1/review") && options.method === "PUT") {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            message: "Delivery request confirmed.",
            delivery: confirmedDelivery,
          }),
      });
    }

    if (String(url).endsWith("/api/admin/deliveries")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ deliveries: [pendingDelivery] }),
      });
    }

    if (String(url).endsWith("/api/admin/agents")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ agents: [] }),
      });
    }

    if (String(url).endsWith("/api/admin/stats")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            totalCustomers: 1,
            totalAgents: 0,
            pendingRequests: 0,
            pendingDeliveryRequests: 1,
            activeDeliveries: 0,
          }),
      });
    }

    return Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ customers: [] }),
    });
  });

  render(<Admin />);
  fireEvent.click(
    screen.getByRole("button", { name: /Delivery Requests/ })
  );

  expect(await screen.findByText("DT-DELIVERY-1")).toBeInTheDocument();
  expect(screen.getByText("Ravi Shah")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

  expect(
    await screen.findByText("Delivery request confirmed.")
  ).toBeInTheDocument();
  expect(screen.getByText("Confirmed")).toBeInTheDocument();

  const reviewRequest = global.fetch.mock.calls.find(
    ([url, options]) =>
      String(url).endsWith("/delivery-1/review") && options.method === "PUT"
  );
  expect(JSON.parse(reviewRequest[1].body)).toEqual({ status: "Confirmed" });

  localStorage.removeItem("deliveryToken");
});

test("admin can monitor accepted assignments and review derived notifications", async () => {
  const delivery = {
    _id: "delivery-assigned",
    trackingId: "DT-ASSIGNED",
    status: "Accepted",
    estimatedDeliveryAt: "2026-12-10T12:00:00.000Z",
    customer: { firstName: "Ravi", lastName: "Shah" },
    assignedAgent: { firstName: "Asha", lastName: "Kumar" },
    parcel: { itemName: "Documents" },
    statusHistory: [
      {
        status: "Accepted",
        changedAt: "2026-12-06T12:00:00.000Z",
        remarks: "Accepted by agent",
      },
    ],
  };
  const agent = {
    _id: "agent-1",
    firstName: "Asha",
    lastName: "Kumar",
    agentDetails: {
      approvalStatus: "Approved",
      submittedAt: "2026-12-05T10:00:00.000Z",
    },
  };
  const inTransitDelivery = {
    ...delivery,
    _id: "delivery-in-transit",
    trackingId: "DT-IN-TRANSIT",
    status: "In Transit",
  };

  localStorage.setItem("deliveryToken", "admin-test-token");
  global.fetch = jest.fn((url) => {
    if (String(url).endsWith("/api/admin/deliveries")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ deliveries: [delivery, inTransitDelivery] }),
      });
    }
    if (String(url).endsWith("/api/admin/agents")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ agents: [agent] }),
      });
    }
    if (String(url).endsWith("/api/admin/stats")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            totalCustomers: 1,
            totalAgents: 1,
            pendingRequests: 0,
            pendingDeliveryRequests: 0,
          }),
      });
    }
    return Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ customers: [] }),
    });
  });

  render(<Admin />);
  fireEvent.click(screen.getByRole("button", { name: /Assignments/i }));
  expect(await screen.findByText("DT-ASSIGNED")).toBeInTheDocument();
  expect(screen.getByText("DT-IN-TRANSIT")).toBeInTheDocument();
  expect(screen.getAllByText("Asha Kumar").length).toBeGreaterThan(1);
  expect(screen.getAllByText("Ravi Shah").length).toBeGreaterThan(1);

  fireEvent.click(screen.getByRole("button", { name: /Notifications/i }));
  expect(
    await screen.findByText("Accepted · DT-ASSIGNED")
  ).toBeInTheDocument();
  expect(screen.getByText("Agent verification submitted")).toBeInTheDocument();
});

test("admin can review operational settings, choose a theme preview, and save their profile", async () => {
  const profile = {
    id: "admin-1",
    firstName: "Ada",
    lastName: "Admin",
    username: "ada",
    email: "ada@example.test",
    phone: "9876543210",
    address1: "1 Admin Road",
    address2: "",
    address3: "",
    city: "Pune",
    state: "Maharashtra",
    country: "India",
    zipCode: "411001",
    role: "Admin",
  };
  localStorage.setItem("deliveryToken", "admin-test-token");
  localStorage.setItem("deliveryUser", JSON.stringify(profile));
  global.fetch = jest.fn((url, options = {}) => {
    if (String(url).endsWith("/api/users/profile") && options.method === "PUT") {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            message: "Profile updated successfully.",
            user: { ...profile, firstName: "Ada Lovelace" },
          }),
      });
    }
    if (String(url).endsWith("/api/users/profile")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ user: profile }),
      });
    }
    if (String(url).endsWith("/api/admin/agents")) {
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ agents: [] }) });
    }
    if (String(url).endsWith("/api/admin/deliveries")) {
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ deliveries: [] }) });
    }
    if (String(url).endsWith("/api/admin/stats")) {
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({}) });
    }
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ customers: [] }) });
  });

  const { container } = render(<Admin />);
  fireEvent.click(screen.getByRole("button", { name: /Settings/ }));
  expect(screen.getByText("General")).toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: "Notifications" })
  ).toBeInTheDocument();
  expect(screen.getByText("Delivery")).toBeInTheDocument();
  expect(screen.getByText("Map & Tracking")).toBeInTheDocument();
  expect(screen.getByText("Security")).toBeInTheDocument();
  const deliveryNotifications = screen.getByRole("checkbox", {
    name: /Delivery updates/,
  });
  expect(deliveryNotifications).toBeChecked();
  fireEvent.click(deliveryNotifications);
  expect(deliveryNotifications).not.toBeChecked();
  expect(
    JSON.parse(localStorage.getItem("deliveryAdminNotifications")).deliveries
  ).toBe(false);
  fireEvent.click(screen.getByRole("radio", { name: /Forest/ }));
  expect(screen.getByRole("radio", { name: /Forest/ })).toBeChecked();
  expect(container.querySelector(".admin-layout")).toHaveAttribute(
    "data-theme",
    "forest"
  );
  expect(localStorage.getItem("deliveryAdminTheme")).toBe("forest");
  expect(screen.getByText(/applied immediately/)).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: /My Profile/ }));
  const firstName = await screen.findByLabelText("First name");
  expect(firstName).toHaveValue("Ada");
  fireEvent.change(firstName, { target: { value: "Ada Lovelace" } });
  fireEvent.click(screen.getByRole("button", { name: "Save profile" }));

  expect(
    await screen.findByText("Profile updated successfully.")
  ).toBeInTheDocument();
  const updateRequest = global.fetch.mock.calls.find(
    ([url, options]) =>
      String(url).endsWith("/api/users/profile") && options.method === "PUT"
  );
  expect(JSON.parse(updateRequest[1].body).firstName).toBe("Ada Lovelace");
});

test("admin can assign a confirmed request to an approved agent", async () => {
  const confirmedDelivery = {
    _id: "delivery-assign",
    trackingId: "DT-ASSIGN",
    status: "Confirmed",
    customer: { firstName: "Ravi", lastName: "Shah" },
    destination: { address: { city: "Mumbai" } },
    parcel: { itemName: "Documents" },
  };
  const agent = {
    _id: "agent-approved",
    firstName: "Asha",
    lastName: "Kumar",
    role: "Agent",
    agentDetails: { approvalStatus: "Approved" },
  };
  const assignedDelivery = {
    ...confirmedDelivery,
    status: "Accepted",
    assignedAgent: { firstName: "Asha", lastName: "Kumar" },
    estimatedDeliveryAt: "2027-01-15T12:00:00.000Z",
  };

  localStorage.setItem("deliveryToken", "admin-test-token");
  global.fetch = jest.fn((url, options = {}) => {
    if (String(url).endsWith("/delivery-assign/assign") && options.method === "PUT") {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            message: "Delivery assigned to the selected agent.",
            delivery: assignedDelivery,
          }),
      });
    }
    if (String(url).endsWith("/api/admin/deliveries")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ deliveries: [confirmedDelivery] }),
      });
    }
    if (String(url).endsWith("/api/admin/agents")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ agents: [agent] }),
      });
    }
    if (String(url).endsWith("/api/admin/stats")) {
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({}) });
    }
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ customers: [] }) });
  });

  render(<Admin />);
  fireEvent.click(screen.getByRole("button", { name: /Delivery Requests/ }));
  await screen.findByText("DT-ASSIGN");
  await screen.findByRole("option", { name: "Asha Kumar" });
  fireEvent.change(screen.getByLabelText("Agent for DT-ASSIGN"), {
    target: { value: "agent-approved" },
  });
  const eta = new Date(Date.now() + 60 * 60 * 1000 - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
  fireEvent.change(screen.getByLabelText("Estimated delivery for DT-ASSIGN"), {
    target: { value: eta },
  });
  fireEvent.click(screen.getByRole("button", { name: "Assign delivery" }));

  expect(
    await screen.findByText("Delivery assigned to the selected agent.")
  ).toBeInTheDocument();
  const assignmentRequest = global.fetch.mock.calls.find(
    ([url, options]) =>
      String(url).endsWith("/delivery-assign/assign") && options.method === "PUT"
  );
  expect(JSON.parse(assignmentRequest[1].body)).toEqual({
    agentId: "agent-approved",
    estimatedDeliveryAt: new Date(eta).toISOString(),
  });
});

test("admin can view delivery KPI and agent workload reports", async () => {
  localStorage.setItem("deliveryToken", "admin-test-token");
  global.fetch = jest.fn((url) => {
    if (String(url).endsWith("/api/admin/reports")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            summary: {
              totalDeliveries: 12,
              pendingRequests: 2,
              activeDeliveries: 3,
              deliveredCount: 6,
              averageCompletionMinutes: 45,
              successRate: 86,
            },
            agentPerformance: [
              {
                agentId: "agent-1",
                firstName: "Asha",
                lastName: "Kumar",
                totalAssigned: 6,
                active: 2,
                delivered: 4,
              },
            ],
          }),
      });
    }
    if (String(url).endsWith("/api/admin/agents")) {
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ agents: [] }) });
    }
    if (String(url).endsWith("/api/admin/deliveries")) {
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ deliveries: [] }) });
    }
    if (String(url).endsWith("/api/admin/stats")) {
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({}) });
    }
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ customers: [] }) });
  });

  render(<Admin />);
  fireEvent.click(screen.getByRole("button", { name: /Reports/ }));
  expect(await screen.findByText("Total deliveries")).toBeInTheDocument();
  expect(screen.getByText("12")).toBeInTheDocument();
  expect(screen.getByText("45 min")).toBeInTheDocument();
  expect(screen.getByText("86%")).toBeInTheDocument();
  expect(screen.getByText("Asha Kumar")).toBeInTheDocument();
});
