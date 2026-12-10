
import { useCallback, useEffect, useState } from "react";
import Maps from "./Maps";
import "./NewDelivery.css";

const API_BASE_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

const categories = [
  "Electronics",
  "Glassware / Fragile",
  "Documents",
  "Clothing",
  "Household",
  "Food / Perishables",
  "Industrial / Equipment",
  "Other",
];

const packageTypes = [
  "Carton Box",
  "Flyer / Polybag",
  "Document Envelope",
  "Wooden Crate",
];

const handlingOptions = [
  "Fragile / Glassware",
  "Electronics / Battery",
  "Handle With Care",
  "This Side Up",
  "Keep Dry",
  "Temperature Sensitive",
  "Heavy / Two-Person Lift",
];

function getSavedUser() {
  try {
    const saved =
      localStorage.getItem("deliveryUser") ||
      sessionStorage.getItem("deliveryUser");

    return saved ? JSON.parse(saved) : {};
  } catch {
    return {};
  }
}

function NewDelivery({ onSubmitted }) {
  const user = getSavedUser();

  const profileAddress = [
    user.address1,
    user.address2,
    user.address3,
    user.city,
    user.state,
    user.country,
    user.zipCode,
  ]
    .filter(Boolean)
    .join(", ");

  const hasProfileAddress = Boolean(
    user.address1 && user.city && user.state
  );

  const [pickupType, setPickupType] = useState(
    hasProfileAddress ? "profile" : "other"
  );
  const [pickupLocation, setPickupLocation] = useState(null);
  const [destinationLocation, setDestinationLocation] = useState(null);
  const [selectionTarget, setSelectionTarget] = useState("pickup");
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [savedAddressError, setSavedAddressError] = useState("");
  const [savedPickupAddressId, setSavedPickupAddressId] = useState("");

  const [form, setForm] = useState({
    pickupAddress: {
      address1: "",
      address2: "",
      city: "",
      state: "",
      country: "India",
      zipCode: "",
    },
    recipientName: "",
    recipientPhone: "",
    destinationAddress: {
      address1: "",
      address2: "",
      city: "",
      state: "",
      country: "India",
      zipCode: "",
    },
    pickupDate: "",
    pickupSlot: "",
    productReference: "",
    itemName: "",
    description: "",
    category: "",
    packageType: "",
    declaredValue: "",
    weight: "",
    length: "",
    width: "",
    height: "",
    additionalInstructions: "",
  });

  const [handling, setHandling] = useState([]);
  const [formMessage, setFormMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedTrackingId, setSubmittedTrackingId] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const token =
      localStorage.getItem("deliveryToken") ||
      sessionStorage.getItem("deliveryToken");

    const loadSavedAddresses = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/users/addresses`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.message || "Unable to load saved addresses.");
        }
        setSavedAddresses(Array.isArray(result.addresses) ? result.addresses : []);
      } catch (error) {
        if (error.name !== "AbortError") {
          setSavedAddressError(error.message || "Unable to load saved addresses.");
        }
      }
    };

    loadSavedAddresses();
    return () => controller.abort();
  }, []);

  const updateField = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const updateAddress = (addressType, field, value) => {
    setForm((previous) => ({
      ...previous,
      [addressType]: {
        ...previous[addressType],
        [field]: value,
      },
    }));
    if (addressType === "pickupAddress") setPickupLocation(null);
    if (addressType === "destinationAddress") setDestinationLocation(null);
  };

  const handleLocationSelected = useCallback(
    (location) => {
      if (selectionTarget === "pickup") {
        setPickupLocation(location);
        setPickupType("other");
        if (location.address) {
          setForm((previous) => ({
            ...previous,
            pickupAddress: { ...previous.pickupAddress, ...location.address },
          }));
        }
      } else {
        setDestinationLocation(location);
        if (location.address) {
          setForm((previous) => ({
            ...previous,
            destinationAddress: {
              ...previous.destinationAddress,
              ...location.address,
            },
          }));
        }
      }
      setFormMessage("");
    },
    [selectionTarget]
  );

  const toggleHandling = (option) => {
    setHandling((previous) =>
      previous.includes(option)
        ? previous.filter((item) => item !== option)
        : [...previous, option]
    );
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!pickupLocation || !destinationLocation) {
      setFormMessage(
        "Select both a pickup point and a destination point on the map."
      );
      return;
    }

    setSubmitting(true);
    setFormMessage("");

    try {
      const token =
        localStorage.getItem("deliveryToken") ||
        sessionStorage.getItem("deliveryToken");
      const selectedSavedAddress = savedAddresses.find(
        (address) => address._id === savedPickupAddressId
      );
      const response = await fetch(`${API_BASE_URL}/api/deliveries`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          pickup: {
            source: pickupType === "profile" ? "profile" : "custom",
            location: {
              lat: pickupLocation.position.lat,
              lng: pickupLocation.position.lng,
              placeId: pickupLocation.placeId,
            },
            ...(pickupType === "other"
              ? { address: form.pickupAddress }
              : pickupType === "saved"
              ? { address: selectedSavedAddress }
              : {}),
          },
          destination: {
            address: form.destinationAddress,
            location: {
              lat: destinationLocation.position.lat,
              lng: destinationLocation.position.lng,
              placeId: destinationLocation.placeId,
            },
            recipientName: form.recipientName,
            recipientPhone: form.recipientPhone,
          },
          schedule: {
            pickupDate: form.pickupDate,
            pickupSlot: form.pickupSlot,
          },
          parcel: {
            productReference: form.productReference,
            itemName: form.itemName,
            description: form.description,
            category: form.category,
            packageType: form.packageType,
            declaredValue:
              form.declaredValue === "" ? null : Number(form.declaredValue),
            weight: Number(form.weight),
            dimensions: {
              length: form.length === "" ? null : Number(form.length),
              width: form.width === "" ? null : Number(form.width),
              height: form.height === "" ? null : Number(form.height),
            },
            handling,
            additionalInstructions: form.additionalInstructions,
          },
        }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to submit the request.");
      }

      setSubmittedTrackingId(result.delivery.trackingId);
      setFormMessage(result.message || "Delivery request submitted.");
    } catch (error) {
      setFormMessage(error.message || "Unable to submit the request.");
    } finally {
      setSubmitting(false);
    }
  };

  const renderAddressFields = (type, title) => {
    const address = form[type];

    return (
      <div className="nd-address-fields">
        <h4>{title}</h4>

        <label>
          Address Line 1 *
          <input
            required
            value={address.address1}
            onChange={(e) =>
              updateAddress(type, "address1", e.target.value)
            }
            placeholder="House / Flat / Building / Street"
          />
        </label>

        <label>
          Address Line 2
          <input
            value={address.address2}
            onChange={(e) =>
              updateAddress(type, "address2", e.target.value)
            }
            placeholder="Area / Landmark (optional)"
          />
        </label>

        <div className="nd-field-grid">
          <label>
            City *
            <input
              required
              value={address.city}
              onChange={(e) =>
                updateAddress(type, "city", e.target.value)
              }
              placeholder="City"
            />
          </label>

          <label>
            State *
            <input
              required
              value={address.state}
              onChange={(e) =>
                updateAddress(type, "state", e.target.value)
              }
              placeholder="State"
            />
          </label>

          <label>
            Country *
            <input
              required
              value={address.country}
              onChange={(e) =>
                updateAddress(type, "country", e.target.value)
              }
            />
          </label>

          <label>
            PIN Code *
            <input
              required
              value={address.zipCode}
              onChange={(e) =>
                updateAddress(type, "zipCode", e.target.value)
              }
              placeholder="PIN Code"
              inputMode="numeric"
              maxLength={10}
            />
          </label>
        </div>
      </div>
    );
  };

  return (
    <div className="nd-page">
      <div className="nd-heading">
        <div>
          <span className="nd-eyebrow">SHIPMENT MANAGEMENT</span>
          <h1>Create a Delivery</h1>
          <p>Enter your parcel details and arrange a pickup.</p>
        </div>
        <div className="nd-heading-icon">＋</div>
      </div>

      <form onSubmit={handleSubmit} className="nd-form">

        {/* PICKUP */}
        <section className="nd-card">
          <div className="nd-section-heading">
            <span className="nd-step">01</span>
            <div>
              <h3>Pickup Details</h3>
              <p>Where should our delivery agent collect the parcel?</p>
            </div>
          </div>

          <div className="nd-choice-grid">
            <label className={`nd-choice ${pickupType === "profile" ? "selected" : ""}`}>
              <input
                type="radio"
                name="pickupType"
                value="profile"
                checked={pickupType === "profile"}
                disabled={!hasProfileAddress}
                onChange={() => {
                  setPickupType("profile");
                  setPickupLocation(null);
                }}
              />
              <span className="nd-choice-icon">⌂</span>
              <span>
                <strong>Use my registered address</strong>
                <small>Pickup from your account address</small>
              </span>
            </label>

            <button
              type="button"
              className="nd-choice nd-location-shortcut"
              onClick={() => {
                setSelectionTarget("pickup");
                document
                  .getElementById("nd-location-map")
                  ?.scrollIntoView({ behavior: "smooth", block: "center" });
              }}
            >
              <span className="nd-choice-icon">⌖</span>
              <span>
                <strong>Use my current location</strong>
                <small>Choose the current-location control on the map</small>
              </span>
            </button>

            <label className={`nd-choice ${pickupType === "other" ? "selected" : ""}`}>
              <input
                type="radio"
                name="pickupType"
                value="other"
                checked={pickupType === "other"}
                onChange={() => {
                  setPickupType("other");
                  setPickupLocation(null);
                }}
              />
              <span className="nd-choice-icon">⌖</span>
              <span>
                <strong>Choose another pickup location</strong>
                <small>Enter an address or use map selection when available</small>
              </span>
            </label>

            <label
              className={`nd-choice ${pickupType === "saved" ? "selected" : ""}${
                savedAddresses.length === 0 ? " nd-choice-disabled" : ""
              }`}
            >
              <input
                type="radio"
                name="pickupType"
                value="saved"
                checked={pickupType === "saved"}
                disabled={savedAddresses.length === 0}
                onChange={() => {
                  setPickupType("saved");
                  setPickupLocation(null);
                }}
              />
              <span className="nd-choice-icon">⌑</span>
              <span>
                <strong>Use a saved address</strong>
                <small>
                  {savedAddresses.length
                    ? `${savedAddresses.length} saved ${
                        savedAddresses.length === 1 ? "address" : "addresses"
                      }`
                    : "Save an address in Address Book first"}
                </small>
              </span>
            </label>
          </div>

          {savedAddressError && (
            <p className="nd-form-message error" role="alert">
              {savedAddressError}
            </p>
          )}

          {pickupType === "profile" && hasProfileAddress && (
            <div className="nd-profile-address">
              <strong>{user.firstName || "Your"}'s registered address</strong>
              <p>{profileAddress}</p>
              <small>Confirm that this is where the parcel can be collected.</small>
            </div>
          )}

          {pickupType === "other" &&
            <>
              {renderAddressFields("pickupAddress", "Alternative Pickup Address")}
            </>}

          {pickupType === "saved" && (
            <div className="nd-profile-address">
              <label>
                Saved pickup address *
                <select
                  required
                  value={savedPickupAddressId}
                  onChange={(event) => setSavedPickupAddressId(event.target.value)}
                >
                  <option value="">Select a saved address</option>
                  {savedAddresses.map((address) => (
                    <option key={address._id} value={address._id}>
                      {address.label}
                    </option>
                  ))}
                </select>
              </label>
              {savedAddresses
                .filter((address) => address._id === savedPickupAddressId)
                .map((address) => (
                  <p key={address._id}>
                    {[address.address1, address.address2, address.address3, address.city, address.state, address.country, address.zipCode]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                ))}
            </div>
          )}
        </section>

        {/* DESTINATION */}
        <section className="nd-card">
          <div className="nd-section-heading">
            <span className="nd-step">02</span>
            <div>
              <h3>Delivery Destination</h3>
              <p>Enter the recipient's address or choose the destination on a map.</p>
            </div>
          </div>

          <div className="nd-field-grid">
            <label>
              Recipient Name *
              <input
                required
                value={form.recipientName}
                onChange={(e) => updateField("recipientName", e.target.value)}
                placeholder="Full name"
              />
            </label>

            <label>
              Recipient Phone *
              <input
                required
                type="tel"
                value={form.recipientPhone}
                onChange={(e) => updateField("recipientPhone", e.target.value)}
                placeholder="Contact number"
              />
            </label>
          </div>

          {renderAddressFields(
            "destinationAddress",
            "Recipient's Delivery Address"
          )}
          <section className="nd-location-picker" id="nd-location-map">
            <div className="nd-location-picker-heading">
              <div>
                <h4>Confirm pickup and destination points</h4>
                <p>
                  Search for an address, use GPS, or click the map. Select each
                  point separately.
                </p>
              </div>
              <div className="nd-location-targets">
                <button
                  type="button"
                  className={selectionTarget === "pickup" ? "active" : ""}
                  aria-pressed={selectionTarget === "pickup"}
                  onClick={() => setSelectionTarget("pickup")}
                >
                  Pickup {pickupLocation ? "✓" : ""}
                </button>
                <button
                  type="button"
                  className={selectionTarget === "destination" ? "active" : ""}
                  aria-pressed={selectionTarget === "destination"}
                  onClick={() => setSelectionTarget("destination")}
                >
                  Destination {destinationLocation ? "✓" : ""}
                </button>
              </div>
            </div>
            <Maps
              className="nd-location-map"
              selectionMode
              selectionTarget={selectionTarget}
              onLocationSelected={handleLocationSelected}
              markers={[
                pickupLocation && {
                  id: "pickup",
                  position: pickupLocation.position,
                  title: "Pickup location",
                  label: "P",
                  variant: "pickup",
                },
                destinationLocation && {
                  id: "destination",
                  position: destinationLocation.position,
                  title: "Destination",
                  label: "D",
                  variant: "destination",
                },
              ].filter(Boolean)}
            />
            {(!pickupLocation || !destinationLocation) && (
              <p className="nd-location-hint" role="status">
                Select both points before submitting your delivery request.
              </p>
            )}
          </section>
        </section>

        {/* PICKUP SCHEDULE */}
        <section className="nd-card">
          <div className="nd-section-heading">
            <span className="nd-step">03</span>
            <div>
              <h3>Pickup Schedule</h3>
              <p>Choose when the agent can collect your parcel.</p>
            </div>
          </div>

          <div className="nd-field-grid">
            <label>
              Preferred Pickup Date *
              <input
                required
                type="date"
                min={new Date().toISOString().split("T")[0]}
                value={form.pickupDate}
                onChange={(e) => updateField("pickupDate", e.target.value)}
              />
            </label>

            <label>
              Preferred Time Slot *
              <select
                required
                value={form.pickupSlot}
                onChange={(e) => updateField("pickupSlot", e.target.value)}
              >
                <option value="">Select a time slot</option>
                <option value="09:00-12:00">09:00 AM – 12:00 PM</option>
                <option value="12:00-15:00">12:00 PM – 03:00 PM</option>
                <option value="15:00-18:00">03:00 PM – 06:00 PM</option>
                <option value="18:00-20:00">06:00 PM – 08:00 PM</option>
              </select>
            </label>
          </div>
        </section>

        {/* PARCEL */}
        <section className="nd-card">
          <div className="nd-section-heading">
            <span className="nd-step">04</span>
            <div>
              <h3>Parcel Information</h3>
              <p>Tell us what you are sending.</p>
            </div>
          </div>

          <label>
            Product Reference ID
            <input
              value={form.productReference}
              onChange={(e) => updateField("productReference", e.target.value)}
              placeholder="Optional e-commerce order / SKU reference"
            />
          </label>

          <div className="nd-field-grid">
            <label>
              Item Name *
              <input
                required
                value={form.itemName}
                onChange={(e) => updateField("itemName", e.target.value)}
                placeholder="Example: Laptop, Documents, Clothes"
              />
            </label>

            <label>
              Category *
              <select
                required
                value={form.category}
                onChange={(e) => updateField("category", e.target.value)}
              >
                <option value="">Select category</option>
                {categories.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>

            <label>
              Package Type *
              <select
                required
                value={form.packageType}
                onChange={(e) => updateField("packageType", e.target.value)}
              >
                <option value="">Select package type</option>
                {packageTypes.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>

            <label>
              Declared Value (₹)
              <input
                type="number"
                min="0"
                value={form.declaredValue}
                onChange={(e) => updateField("declaredValue", e.target.value)}
                placeholder="Optional"
              />
            </label>

            <label>
              Actual Weight (kg) *
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                value={form.weight}
                onChange={(e) => updateField("weight", e.target.value)}
                placeholder="Example: 2.5"
              />
            </label>
          </div>

          <div className="nd-dimensions">
            <h4>Package Dimensions (cm)</h4>
            <div className="nd-field-grid nd-three-columns">
              <label>
                Length
                <input
                  type="number"
                  min="0"
                  value={form.length}
                  onChange={(e) => updateField("length", e.target.value)}
                  placeholder="L"
                />
              </label>
              <label>
                Width
                <input
                  type="number"
                  min="0"
                  value={form.width}
                  onChange={(e) => updateField("width", e.target.value)}
                  placeholder="W"
                />
              </label>
              <label>
                Height
                <input
                  type="number"
                  min="0"
                  value={form.height}
                  onChange={(e) => updateField("height", e.target.value)}
                  placeholder="H"
                />
              </label>
            </div>
          </div>

          <label>
            Item Description
            <textarea
              rows="3"
              value={form.description}
              onChange={(e) => updateField("description", e.target.value)}
              placeholder="Describe the parcel contents..."
            />
          </label>
        </section>

        {/* HANDLING */}
        <section className="nd-card">
          <div className="nd-section-heading">
            <span className="nd-step">05</span>
            <div>
              <h3>Handling Instructions</h3>
              <p>Select any special handling requirements.</p>
            </div>
          </div>

          <div className="nd-handling-grid">
            {handlingOptions.map((option) => (
              <label key={option} className="nd-check-option">
                <input
                  type="checkbox"
                  checked={handling.includes(option)}
                  onChange={() => toggleHandling(option)}
                />
                <span>{option}</span>
              </label>
            ))}
          </div>

          <label className="nd-instructions">
            Additional Instructions
            <textarea
              rows="3"
              value={form.additionalInstructions}
              onChange={(e) => updateField("additionalInstructions", e.target.value)}
              placeholder="Any other instructions for the delivery agent..."
            />
          </label>
        </section>

        <section className="nd-card">
          <div className="nd-section-heading">
            <span className="nd-step">06</span>
            <div>
              <h3>Package Photo</h3>
              <p>Photo attachments are not part of this booking stage.</p>
            </div>
          </div>

          <p className="nd-photo-note">
            Your request will include the addresses, schedule and parcel details above.
          </p>
        </section>

        <div className="nd-submit-area">
          {formMessage && (
            <div
              className={`nd-form-message ${
                submittedTrackingId ? "success" : "error"
              }`}
              role={submittedTrackingId ? "status" : "alert"}
            >
              {formMessage}
              {submittedTrackingId && (
                <strong className="nd-tracking-id">
                  Tracking ID: {submittedTrackingId}
                </strong>
              )}
            </div>
          )}

          <button
            type="submit"
            className="nd-submit-btn"
            disabled={submitting || Boolean(submittedTrackingId)}
          >
            {submitting
              ? "Submitting..."
              : submittedTrackingId
              ? "Request Submitted"
              : "Submit Delivery Request →"}
          </button>
          {submittedTrackingId ? (
            <button
              type="button"
              className="nd-view-orders-btn"
              onClick={() => onSubmitted && onSubmitted()}
            >
              View My Orders
            </button>
          ) : (
            <p>Your request will be sent to the admin for review.</p>
          )}
        </div>
      </form>
    </div>
  );
}

export default NewDelivery;
