import { fireEvent, render, screen } from "@testing-library/react";
import Agent from "./Agent";

const mockSocket = {
  connected: true,
  emit: jest.fn((event, payload, callback) => {
    if (typeof callback === "function") {
      callback({ ok: true, liveLocation: null });
    }
  }),
  on: jest.fn(),
  off: jest.fn(),
};

jest.mock("react-router-dom", () => {
  const navigate = jest.fn();
  return { useNavigate: () => navigate };
});

jest.mock("../components/DeliverySocketProvider", () => ({
  useDeliverySocket: () => mockSocket,
}));

const originalFetch = global.fetch;
const originalScrollIntoView = Element.prototype.scrollIntoView;
const originalGeolocation = Object.getOwnPropertyDescriptor(
  navigator,
  "geolocation"
);

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  if (originalFetch) {
    global.fetch = originalFetch;
  } else {
    delete global.fetch;
  }
  if (originalScrollIntoView) {
    Element.prototype.scrollIntoView = originalScrollIntoView;
  } else {
    delete Element.prototype.scrollIntoView;
  }
  if (originalGeolocation) {
    Object.defineProperty(navigator, "geolocation", originalGeolocation);
  } else {
    delete navigator.geolocation;
  }
  mockSocket.emit.mockClear();
});

test("the Driving Licence menu button scrolls to the licence section", async () => {
  localStorage.setItem("deliveryToken", "test-token");
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: () => Promise.resolve({ agentDetails: {} }),
  });
  Element.prototype.scrollIntoView = jest.fn();

  render(<Agent />);

  await screen.findByText(
    /Delivery assignments are available after your agent profile is approved/
  );
  fireEvent.click(screen.getByRole("button", { name: /Driving Licence/i }));

  expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({
    behavior: "smooth",
    block: "start",
  });
  expect(screen.getByRole("button", { name: /Driving Licence/i })).toHaveClass(
    "active"
  );

  localStorage.removeItem("deliveryToken");
});

test("the agent can refresh their notification after admin review", async () => {
  localStorage.setItem("deliveryToken", "test-token");
  global.fetch = jest
    .fn()
    .mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve({
          agentDetails: {
            approvalStatus: "Pending",
            drivingLicence: { verificationStatus: "Pending" },
          },
        }),
    })
    .mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve({
          agentDetails: {
            approvalStatus: "Approved",
            reviewedAt: "2026-12-02T10:00:00.000Z",
            drivingLicence: { verificationStatus: "Verified" },
          },
        }),
    })
    .mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ deliveries: [] }),
    });

  render(<Agent />);
  await screen.findByText("Verification request submitted");
  fireEvent.click(screen.getByRole("button", { name: "Refresh status" }));

  expect(await screen.findByText("Verification approved")).toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledTimes(3);
});

test("the agent profile photo loaded from the API is shown in the sidebar", async () => {
  localStorage.setItem("deliveryToken", "test-token");
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: () =>
      Promise.resolve({
        agentDetails: {},
        profileImage: "data:image/jpeg;base64,dGVzdA==",
      }),
  });

  render(<Agent />);

  expect(
    await screen.findByRole("img", { name: "Delivery Agent's profile" })
  ).toHaveAttribute("src", "data:image/jpeg;base64,dGVzdA==");
});

test("an approved agent can accept a confirmed delivery with an ETA", async () => {
  const confirmedDelivery = {
    _id: "delivery-1",
    trackingId: "DT-DELIVERY-1",
    status: "Confirmed",
    parcel: { itemName: "Documents" },
    destination: { address: { city: "Mumbai", state: "Maharashtra" } },
  };
  const acceptedDelivery = {
    ...confirmedDelivery,
    status: "Accepted",
    estimatedDeliveryAt: "2026-12-10T12:00:00.000Z",
  };
  const pickedUpDelivery = { ...acceptedDelivery, status: "Picked Up" };

  localStorage.setItem("deliveryToken", "test-token");
  global.fetch = jest.fn((url, options = {}) => {
    if (String(url).endsWith("/deliveries/delivery-1/accept")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            message: "Delivery accepted and estimated delivery time shared.",
            delivery: acceptedDelivery,
          }),
      });
    }
    if (String(url).endsWith("/deliveries/delivery-1/pickup")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            message: "Delivery marked as picked up.",
            delivery: pickedUpDelivery,
          }),
      });
    }

    if (String(url).endsWith("/deliveries")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ deliveries: [confirmedDelivery] }),
      });
    }

    return Promise.resolve({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve({ agentDetails: { approvalStatus: "Approved" } }),
    });
  });

  render(<Agent />);
  await screen.findByText("DT-DELIVERY-1");

  const eta = new Date(Date.now() + 60 * 60 * 1000 - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
  fireEvent.change(
    screen.getByLabelText("Estimated delivery by DT-DELIVERY-1"),
    { target: { value: eta } }
  );
  fireEvent.click(screen.getByRole("button", { name: "Accept delivery" }));

  expect(
    await screen.findByText(
      "Delivery accepted and estimated delivery time shared."
    )
  ).toBeInTheDocument();
  expect(screen.getByText("Accepted")).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Mark picked up" })
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Mark delivered" })
  ).not.toBeInTheDocument();
  const acceptRequest = global.fetch.mock.calls.find(
    ([url, options]) =>
      String(url).endsWith("/deliveries/delivery-1/accept") &&
      options.method === "POST"
  );
  expect(JSON.parse(acceptRequest[1].body).estimatedDeliveryAt).toBe(
    new Date(eta).toISOString()
  );

  fireEvent.click(screen.getByRole("button", { name: "Mark picked up" }));
  expect(
    await screen.findByText("Delivery marked as picked up.")
  ).toBeInTheDocument();
  expect(screen.getByText("Picked Up")).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Start delivery and share GPS" })
  ).toBeInTheDocument();
  expect(
    global.fetch.mock.calls.some(
      ([url, options]) =>
        String(url).endsWith("/deliveries/delivery-1/pickup") &&
        options.method === "POST"
    )
  ).toBe(true);

  localStorage.removeItem("deliveryToken");
});

test("the assigned agent can mark an in-transit delivery delivered", async () => {
  const acceptedDelivery = {
    _id: "delivery-2",
    trackingId: "DT-DELIVERY-2",
    status: "Accepted",
    estimatedDeliveryAt: "2026-12-10T12:00:00.000Z",
    parcel: { itemName: "Books" },
    statusHistory: [
      {
        status: "Accepted",
        changedAt: "2026-12-06T12:00:00.000Z",
        remarks: "Accepted by agent",
      },
    ],
  };
  const inTransitDelivery = {
    ...acceptedDelivery,
    status: "In Transit",
    statusHistory: [
      ...acceptedDelivery.statusHistory,
      {
        status: "In Transit",
        changedAt: "2026-12-06T12:30:00.000Z",
        remarks: "Agent started delivery and location sharing.",
      },
    ],
  };
  const deliveredDelivery = {
    ...inTransitDelivery,
    status: "Delivered",
    statusHistory: [
      ...inTransitDelivery.statusHistory,
      {
        status: "Delivered",
        changedAt: "2026-12-06T13:00:00.000Z",
        remarks: "Delivery marked complete by assigned agent.",
      },
    ],
  };

  localStorage.setItem("deliveryToken", "test-token");
  global.fetch = jest.fn((url, options = {}) => {
    if (String(url).endsWith("/deliveries/delivery-2/complete")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            message: "Delivery marked as delivered.",
            delivery: deliveredDelivery,
          }),
      });
    }
    if (String(url).endsWith("/deliveries")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ deliveries: [inTransitDelivery] }),
      });
    }
    return Promise.resolve({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve({ agentDetails: { approvalStatus: "Approved" } }),
    });
  });

  Element.prototype.scrollIntoView = jest.fn();
  render(<Agent />);
  await screen.findByText("DT-DELIVERY-2");
  fireEvent.click(screen.getByRole("button", { name: "Mark delivered" }));

  expect(
    await screen.findByText("Delivery marked as delivered.")
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Delivery History/i }));
  expect(await screen.findByText(/Completed:/)).toBeInTheDocument();

  const completionRequest = global.fetch.mock.calls.find(
    ([url, options]) =>
      String(url).endsWith("/deliveries/delivery-2/complete") &&
      options.method === "POST"
  );
  expect(completionRequest).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: "Start delivery and share GPS" })
  ).not.toBeInTheDocument();

  localStorage.removeItem("deliveryToken");
});

test("starting a picked-up delivery sends GPS and starts a location watch", async () => {
  const acceptedDelivery = {
    _id: "delivery-gps",
    trackingId: "DT-GPS-1",
    status: "Picked Up",
    estimatedDeliveryAt: "2026-12-10T12:00:00.000Z",
    parcel: { itemName: "Documents" },
  };
  const startedDelivery = {
    ...acceptedDelivery,
    status: "In Transit",
    liveLocation: { lat: 12.97, lng: 77.59 },
  };
  const geolocation = {
    getCurrentPosition: jest.fn((success) =>
      success({ coords: { latitude: 12.97, longitude: 77.59 } })
    ),
    watchPosition: jest.fn(() => 17),
    clearWatch: jest.fn(),
  };
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: geolocation,
  });
  mockSocket.emit.mockImplementation((event, payload, callback) => {
    if (typeof callback === "function") {
      callback({ ok: true, liveLocation: null });
    }
  });

  localStorage.setItem("deliveryToken", "test-token");
  global.fetch = jest.fn((url) => {
    if (String(url).endsWith("/deliveries/delivery-gps/start")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            message: "Delivery is in transit. Live location sharing is active.",
            delivery: startedDelivery,
          }),
      });
    }
    if (String(url).endsWith("/deliveries")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ deliveries: [acceptedDelivery] }),
      });
    }
    return Promise.resolve({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve({ agentDetails: { approvalStatus: "Approved" } }),
    });
  });

  const { unmount } = render(<Agent />);
  await screen.findByText("DT-GPS-1");
  fireEvent.click(
    screen.getByRole("button", { name: "Start delivery and share GPS" })
  );

  expect(await screen.findByText("GPS sharing active")).toBeInTheDocument();
  expect(geolocation.getCurrentPosition).toHaveBeenCalled();
  expect(geolocation.watchPosition).toHaveBeenCalled();
  expect(
    global.fetch.mock.calls.find(([url]) =>
      String(url).endsWith("/deliveries/delivery-gps/start")
    )
  ).toBeTruthy();
  expect(
    mockSocket.emit.mock.calls.some(
      ([event, payload]) =>
        event === "delivery:location" &&
        payload.deliveryId === "delivery-gps" &&
        payload.location.lat === 12.97
    )
  ).toBe(true);

  unmount();
  expect(geolocation.clearWatch).toHaveBeenCalledWith(17);
  localStorage.removeItem("deliveryToken");
});

test("truck selection captures its model and body type in the profile request", async () => {
  localStorage.setItem("deliveryToken", "test-token");
  global.fetch = jest.fn().mockImplementation((url, options = {}) => {
    if (options.method === "PUT") {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ agentDetails: {} }),
      });
    }

    return Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ agentDetails: {} }),
    });
  });

  render(<Agent />);
  await screen.findByLabelText(/Vehicle Type/i);

  fireEvent.change(screen.getByLabelText(/Vehicle Type/i), {
    target: { value: "Truck" },
  });
  fireEvent.change(screen.getByLabelText(/Truck Model/i), {
    target: { value: "Eicher Pro 2049" },
  });
  fireEvent.change(screen.getByLabelText(/Truck Body Type/i), {
    target: { value: "Closed Container / Box" },
  });
  fireEvent.change(screen.getByLabelText(/Vehicle Registration Number/i), {
    target: { value: "KA01AB1234" },
  });
  fireEvent.change(screen.getByLabelText(/Driving Licence Number/i), {
    target: { value: "DL-12345" },
  });
  fireEvent.change(screen.getByLabelText(/Name on Licence/i), {
    target: { value: "Test Agent" },
  });
  fireEvent.change(screen.getByLabelText(/Issuing State/i), {
    target: { value: "Karnataka" },
  });
  fireEvent.change(screen.getByLabelText(/Date of Issue/i), {
    target: { value: "2020-01-01" },
  });
  fireEvent.click(screen.getByRole("button", { name: /Submit for Verification/i }));

  await screen.findByText("Driving Licence details submitted successfully.");
  expect(screen.getByText("Verification request submitted")).toBeInTheDocument();
  const savedProfile = JSON.parse(global.fetch.mock.calls[1][1].body);
  expect(savedProfile.vehicleModel).toBe("Eicher Pro 2049");
  expect(savedProfile.truckBodyType).toBe("Closed Container / Box");

  localStorage.removeItem("deliveryToken");
});
