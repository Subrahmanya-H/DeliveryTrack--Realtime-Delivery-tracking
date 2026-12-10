import { fireEvent, render, screen } from "@testing-library/react";
import Customer from "./Customer";

jest.mock("react-router-dom", () => ({
  useNavigate: () => jest.fn(),
}));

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

test("customer can save an address in the address book", async () => {
  localStorage.setItem("deliveryToken", "customer-token");
  global.fetch = jest.fn((url, options = {}) => {
    if (String(url).endsWith("/api/users/addresses") && options.method === "POST") {
      return Promise.resolve({
        ok: true,
        status: 201,
        json: () =>
          Promise.resolve({
            message: "Address saved.",
            address: {
              _id: "address-1",
              label: "Office",
              address1: "10 Market Road",
              city: "Pune",
              state: "Maharashtra",
              country: "India",
              zipCode: "411001",
            },
          }),
      });
    }
    if (String(url).endsWith("/api/users/addresses")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ addresses: [] }),
      });
    }
    return Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ deliveries: [] }),
    });
  });

  render(<Customer />);
  fireEvent.click(screen.getByRole("button", { name: /Address Book/i }));

  fireEvent.change(screen.getByLabelText(/Address label/i), {
    target: { value: "Office" },
  });
  fireEvent.change(screen.getByLabelText(/Address line 1/i), {
    target: { value: "10 Market Road" },
  });
  fireEvent.change(screen.getByLabelText(/^City/i), {
    target: { value: "Pune" },
  });
  fireEvent.change(screen.getByLabelText(/^State/i), {
    target: { value: "Maharashtra" },
  });
  fireEvent.change(screen.getByLabelText(/^Country/i), {
    target: { value: "India" },
  });
  fireEvent.change(screen.getByLabelText(/ZIP \/ PIN code/i), {
    target: { value: "411001" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save address" }));

  expect(await screen.findByText("Address saved.")).toBeInTheDocument();
  expect(await screen.findByText("Office")).toBeInTheDocument();
  const createRequest = global.fetch.mock.calls.find(
    ([url, options]) =>
      String(url).endsWith("/api/users/addresses") && options.method === "POST"
  );
  expect(JSON.parse(createRequest[1].body)).toMatchObject({
    label: "Office",
    city: "Pune",
    zipCode: "411001",
  });
});

test("customer can cancel a delivery created within the previous hour", async () => {
  const recentOrder = {
    _id: "delivery-1",
    trackingId: "DT-DELIVERY-1",
    status: "Confirmed",
    createdAt: new Date(Date.now() - 60 * 1000).toISOString(),
    parcel: { itemName: "Documents" },
    pickup: { address: { city: "Pune", state: "Maharashtra" } },
    destination: { address: { city: "Mumbai", state: "Maharashtra" } },
    statusHistory: [{ status: "Confirmed", changedAt: new Date().toISOString() }],
  };
  const cancelledOrder = {
    ...recentOrder,
    status: "Cancelled",
    statusHistory: [
      ...recentOrder.statusHistory,
      { status: "Cancelled", changedAt: new Date().toISOString() },
    ],
  };

  localStorage.setItem("deliveryToken", "customer-token");
  global.fetch = jest.fn((url, options = {}) => {
    if (String(url).endsWith("/delivery-1/cancel")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            message: "Delivery request cancelled.",
            delivery: cancelledOrder,
          }),
      });
    }
    return Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ deliveries: [recentOrder] }),
    });
  });

  render(<Customer />);
  fireEvent.click(screen.getByRole("button", { name: /My Orders/i }));
  await screen.findByText("DT-DELIVERY-1");
  fireEvent.click(screen.getByRole("button", { name: "Cancel delivery" }));

  expect(await screen.findByText("Delivery request cancelled.")).toBeInTheDocument();
  expect(screen.getAllByText("Cancelled").length).toBeGreaterThan(0);
});

test("customer cannot cancel a delivery after the one-hour window", async () => {
  const oldOrder = {
    _id: "delivery-old",
    trackingId: "DT-OLD",
    status: "Confirmed",
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    parcel: { itemName: "Documents" },
    statusHistory: [{ status: "Confirmed", changedAt: new Date().toISOString() }],
  };
  localStorage.setItem("deliveryToken", "customer-token");
  global.fetch = jest.fn(() =>
    Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ deliveries: [oldOrder] }),
    })
  );

  render(<Customer />);
  fireEvent.click(screen.getByRole("button", { name: /My Orders/i }));
  await screen.findByText("DT-OLD");

  expect(
    screen.queryByRole("button", { name: "Cancel delivery" })
  ).not.toBeInTheDocument();
});

test("customer can view and save their account profile", async () => {
  const savedProfile = {
    id: "customer-1",
    firstName: "Ravi",
    lastName: "Shah",
    email: "ravi@example.test",
    phone: "9876543210",
    address1: "12 Main Road",
    address2: "",
    address3: "",
    city: "Pune",
    state: "Maharashtra",
    country: "India",
    zipCode: "411001",
    role: "Customer",
  };
  localStorage.setItem("deliveryToken", "customer-token");
  global.fetch = jest.fn((url, options = {}) => {
    if (String(url).endsWith("/api/users/profile") && options.method === "PUT") {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            message: "Profile updated successfully.",
            user: { ...savedProfile, firstName: "Ravi Kumar" },
          }),
      });
    }
    if (String(url).endsWith("/api/users/profile")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ user: savedProfile }),
      });
    }
    return Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ deliveries: [] }),
    });
  });

  render(<Customer />);
  fireEvent.click(screen.getByRole("button", { name: /My Profile/i }));
  expect(await screen.findByLabelText("First name")).toHaveValue("Ravi");
  fireEvent.change(screen.getByLabelText("First name"), {
    target: { value: "Ravi Kumar" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save profile" }));

  expect(
    await screen.findByText("Profile updated successfully.")
  ).toBeInTheDocument();
  const updateRequest = global.fetch.mock.calls.find(
    ([url, options]) =>
      String(url).endsWith("/api/users/profile") && options.method === "PUT"
  );
  expect(JSON.parse(updateRequest[1].body).firstName).toBe("Ravi Kumar");
  expect(JSON.parse(localStorage.getItem("deliveryUser")).firstName).toBe(
    "Ravi Kumar"
  );
});
