const mongoose = require("mongoose");

const addressSchema = new mongoose.Schema(
  {
    address1: { type: String, required: true, trim: true },
    address2: { type: String, trim: true, default: "" },
    address3: { type: String, trim: true, default: "" },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true },
    zipCode: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const locationSchema = new mongoose.Schema(
  {
    lat: { type: Number, min: -90, max: 90, required: true },
    lng: { type: Number, min: -180, max: 180, required: true },
    placeId: { type: String, trim: true, maxlength: 200, default: "" },
  },
  { _id: false }
);

const liveLocationSchema = new mongoose.Schema(
  {
    lat: { type: Number, min: -90, max: 90, required: true },
    lng: { type: Number, min: -180, max: 180, required: true },
    accuracy: { type: Number, min: 0, max: 10000 },
    heading: { type: Number, min: 0, max: 360 },
    speed: { type: Number, min: 0 },
    updatedAt: { type: Date, required: true },
  },
  { _id: false }
);

const deliverySchema = new mongoose.Schema(
  {
    trackingId: { type: String, required: true, unique: true, index: true },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    assignedAgent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    estimatedDeliveryAt: { type: Date, default: null },
    liveLocation: { type: liveLocationSchema, default: undefined },
    pickup: {
      source: { type: String, enum: ["profile", "custom"], required: true },
      address: { type: addressSchema, required: true },
      location: { type: locationSchema, default: undefined },
    },
    destination: {
      address: { type: addressSchema, required: true },
      location: { type: locationSchema, default: undefined },
      recipientName: { type: String, required: true, trim: true },
      recipientPhone: { type: String, required: true, trim: true },
    },
    schedule: {
      pickupDate: { type: Date, required: true },
      pickupSlot: { type: String, required: true, trim: true },
    },
    parcel: {
      productReference: { type: String, trim: true, default: "" },
      itemName: { type: String, required: true, trim: true },
      description: { type: String, trim: true, default: "" },
      category: { type: String, required: true, trim: true },
      packageType: { type: String, required: true, trim: true },
      declaredValue: { type: Number, min: 0, default: null },
      weight: { type: Number, required: true, min: 0.01 },
      dimensions: {
        length: { type: Number, min: 0, default: null },
        width: { type: Number, min: 0, default: null },
        height: { type: Number, min: 0, default: null },
      },
      handling: [{ type: String, trim: true }],
      additionalInstructions: { type: String, trim: true, default: "" },
    },
    status: {
      type: String,
      enum: [
        "Pending",
        "Confirmed",
        "Rejected",
        "Assigned",
        "Accepted",
        "Declined",
        "Pickup Started",
        "Picked Up",
        "In Transit",
        "Delivered",
        "Failed",
        "Cancelled",
      ],
      default: "Pending",
      required: true,
    },
    statusHistory: [
      {
        status: {
          type: String,
          enum: [
            "Pending",
            "Confirmed",
            "Rejected",
            "Assigned",
            "Accepted",
            "Declined",
            "Pickup Started",
            "Picked Up",
            "In Transit",
            "Delivered",
            "Failed",
            "Cancelled",
          ],
          required: true,
        },
        changedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        changedAt: { type: Date, default: Date.now, required: true },
        remarks: { type: String, trim: true, default: "" },
      },
    ],
    reviewRemarks: { type: String, trim: true, default: "" },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports =
  mongoose.models.Delivery || mongoose.model("Delivery", deliverySchema);
