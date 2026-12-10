import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import NewDelivery from "./NewDelivery";

jest.mock("./Maps", () => {
  const React = require("react");

  return {
    __esModule: true,
    default: ({ selectionTarget, onLocationSelected }) =>
      React.createElement(
        "button",
        {
          type: "button",
          onClick: () =>
            onLocationSelected(
              selectionTarget === "pickup"
                ? {
                    position: { lat: 12.9, lng: 77.5 },
                    placeId: "pickup-place",
                    formattedAddress: "12 Main Road, Pune, India",
                    address: {
                      address1: "12 Main Road",
                      city: "Pune",
                      state: "Maharashtra",
                      country: "India",
                      zipCode: "411001",
                    },
                  }
                : {
                    position: { lat: 19.07, lng: 72.87 },
                    placeId: "destination-place",
                    formattedAddress: "4 Park Street, Mumbai, India",
                    address: {
                      address1: "4 Park Street",
                      city: "Mumbai",
                      state: "Maharashtra",
                      country: "India",
                      zipCode: "400001",
                    },
                  }
            ),
        },
        `Select ${selectionTarget} map location`
      ),
  };
});

const originalFetch = global.fetch;

function selectMapLocations() {
  fireEvent.click(
    screen.getByRole("button", { name: /Select pickup map location/i })
  );
  fireEvent.click(screen.getByRole("button", { name: /^Destination/ }));
  fireEvent.click(
    screen.getByRole("button", { name: /Select destination map location/i })
  );
}

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  if (originalFetch) {
    global.fetch = originalFetch;
  } else {
    delete global.fetch;
  }
});

test("customer submits a delivery request with selected pickup and destination locations", async () => {
  localStorage.setItem("deliveryToken", "customer-test-token");
  localStorage.setItem(
    "deliveryUser",
    JSON.stringify({
      firstName: "Ravi",
      address1: "12 Main Road",
      city: "Pune",
      state: "Maharashtra",
      country: "India",
      zipCode: "411001",
    })
  );
  global.fetch = jest.fn((url) =>
    Promise.resolve(
      String(url).endsWith("/api/users/addresses")
        ? {
            ok: true,
            status: 200,
            json: () => Promise.resolve({ addresses: [] }),
          }
        : {
            ok: true,
            status: 201,
            json: () =>
              Promise.resolve({
                message: "Delivery request submitted.",
                delivery: { trackingId: "DT-TEST-TRACKING" },
              }),
          }
    )
  );

  render(<NewDelivery />);

  fireEvent.change(screen.getByLabelText(/Recipient Name/), {
    target: { value: "Asha Kumar" },
  });
  fireEvent.change(screen.getByLabelText(/Recipient Phone/), {
    target: { value: "9876543210" },
  });
  fireEvent.change(screen.getByLabelText("Address Line 1 *"), {
    target: { value: "4 Park Street" },
  });
  fireEvent.change(screen.getByLabelText("City *"), {
    target: { value: "Mumbai" },
  });
  fireEvent.change(screen.getByLabelText("State *"), {
    target: { value: "Maharashtra" },
  });
  fireEvent.change(screen.getByLabelText("Country *"), {
    target: { value: "India" },
  });
  fireEvent.change(screen.getByLabelText("PIN Code *"), {
    target: { value: "400001" },
  });
  fireEvent.change(screen.getByLabelText("Preferred Pickup Date *"), {
    target: {
      value: new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10),
    },
  });
  fireEvent.change(screen.getByLabelText("Preferred Time Slot *"), {
    target: { value: "09:00-12:00" },
  });
  fireEvent.change(screen.getByLabelText("Item Name *"), {
    target: { value: "Documents" },
  });
  fireEvent.change(screen.getByLabelText("Category *"), {
    target: { value: "Documents" },
  });
  fireEvent.change(screen.getByLabelText("Package Type *"), {
    target: { value: "Document Envelope" },
  });
  fireEvent.change(screen.getByLabelText("Actual Weight (kg) *"), {
    target: { value: "0.5" },
  });
  selectMapLocations();

  fireEvent.click(
    screen.getByRole("button", { name: /Submit Delivery Request/ })
  );

  await waitFor(() => {
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });
  const deliveryRequest = global.fetch.mock.calls.find(
    ([url]) => String(url).endsWith("/api/deliveries")
  );
  expect(deliveryRequest[1].headers.Authorization).toBe(
    "Bearer customer-test-token"
  );
  expect(JSON.parse(deliveryRequest[1].body)).toMatchObject({
    pickup: {
      source: "custom",
      location: { lat: 12.9, lng: 77.5, placeId: "pickup-place" },
    },
    destination: {
      recipientName: "Asha Kumar",
      address: { city: "Mumbai" },
      location: {
        lat: 19.07,
        lng: 72.87,
        placeId: "destination-place",
      },
    },
    parcel: { itemName: "Documents", weight: 0.5 },
  });
  expect(await screen.findByText(/DT-TEST-TRACKING/)).toBeInTheDocument();
});

test("customer must select both locations before submitting", async () => {
  global.fetch = jest.fn((url) =>
    Promise.resolve({
      ok: false,
      status: 400,
      json: () =>
        Promise.resolve(
          String(url).endsWith("/api/users/addresses")
            ? { addresses: [] }
            : { message: "Request details are incomplete." }
        ),
    })
  );
  const { container } = render(<NewDelivery />);

  fireEvent.click(
    screen.getByLabelText(/Choose another pickup location/)
  );
  fireEvent.submit(container.querySelector("form"));

  expect(
    await screen.findByText(
      "Select both a pickup point and a destination point on the map."
    )
  ).toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test("customer can use a saved address as a pickup location", async () => {
  const savedAddress = {
    _id: "saved-address-1",
    label: "Office",
    address1: "10 Market Road",
    city: "Pune",
    state: "Maharashtra",
    country: "India",
    zipCode: "411001",
  };
  localStorage.setItem("deliveryToken", "customer-test-token");
  global.fetch = jest.fn((url, options = {}) => {
    if (String(url).endsWith("/api/users/addresses")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ addresses: [savedAddress] }),
      });
    }
    return Promise.resolve({
      ok: true,
      status: 201,
      json: () =>
        Promise.resolve({
          message: "Delivery request submitted.",
          delivery: { trackingId: "DT-SAVED-ADDRESS" },
        }),
    });
  });

  const { container } = render(<NewDelivery />);
  const savedAddressChoice = await screen.findByLabelText(/Use a saved address/);
  await waitFor(() => expect(savedAddressChoice).toBeEnabled());
  fireEvent.click(savedAddressChoice);
  fireEvent.change(await screen.findByLabelText("Saved pickup address *"), {
    target: { value: savedAddress._id },
  });
  expect(
    screen.getByText("10 Market Road, Pune, Maharashtra, India, 411001")
  ).toBeInTheDocument();
  selectMapLocations();
  fireEvent.submit(container.querySelector("form"));

  await screen.findByText(/DT-SAVED-ADDRESS/);
  const deliveryRequest = global.fetch.mock.calls.find(
    ([url, options]) =>
      String(url).endsWith("/api/deliveries") && options.method === "POST"
  );
  expect(JSON.parse(deliveryRequest[1].body).pickup).toMatchObject({
    source: "custom",
    location: { lat: 12.9, lng: 77.5, placeId: "pickup-place" },
    address: {
      address1: "12 Main Road",
      city: "Pune",
      zipCode: "411001",
    },
  });
});
