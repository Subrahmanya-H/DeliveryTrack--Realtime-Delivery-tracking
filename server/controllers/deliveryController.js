const mongoose = require("mongoose");
const Delivery = require("../models/Delivery");
const { cleanLocation } = require("../utils/location");
const { emitDeliveryCreated, emitDeliveryStatus } = require("../sockets/deliveryEvents");

const pickupSlots = ["09:00-12:00", "12:00-15:00", "15:00-18:00", "18:00-20:00"];

const cleanAddress = (address = {}) => ({
  address1: typeof address.address1 === "string" ? address.address1.trim() : "",
  address2: typeof address.address2 === "string" ? address.address2.trim() : "",
  address3: typeof address.address3 === "string" ? address.address3.trim() : "",
  city: typeof address.city === "string" ? address.city.trim() : "",
  state: typeof address.state === "string" ? address.state.trim() : "",
  country: typeof address.country === "string" ? address.country.trim() : "",
  zipCode: typeof address.zipCode === "string" ? address.zipCode.trim() : "",
});

const isCompleteAddress = (address) =>
  ["address1", "city", "state", "country", "zipCode"].every(
    (field) => address[field]
  );

const createDelivery = async (req, res) => {
  const body = req.body || {};
  const pickupSource = body.pickup?.source;
  const pickupAddress =
    pickupSource === "profile"
      ? cleanAddress(req.user)
      : cleanAddress(body.pickup?.address);
  const destinationAddress = cleanAddress(body.destination?.address);
  const pickupLocation =
    body.pickup?.location == null
      ? null
      : cleanLocation(body.pickup.location);
  const destinationLocation =
    body.destination?.location == null
      ? null
      : cleanLocation(body.destination.location);
  const recipientName =
    typeof body.destination?.recipientName === "string"
      ? body.destination.recipientName.trim()
      : "";
  const recipientPhone =
    typeof body.destination?.recipientPhone === "string"
      ? body.destination.recipientPhone.trim()
      : "";
  const pickupDate = new Date(body.schedule?.pickupDate);
  const pickupSlot = body.schedule?.pickupSlot;
  const parcel = body.parcel || {};
  const itemName =
    typeof parcel.itemName === "string" ? parcel.itemName.trim() : "";
  const weight = Number(parcel.weight);
  const declaredValue =
    parcel.declaredValue === "" || parcel.declaredValue == null
      ? null
      : Number(parcel.declaredValue);

  if (!["profile", "custom"].includes(pickupSource)) {
    return res.status(400).json({ message: "Choose a valid pickup address." });
  }

  if (
    (body.pickup?.location != null && !pickupLocation) ||
    (body.destination?.location != null && !destinationLocation)
  ) {
    return res.status(400).json({
      message: "Pickup and destination coordinates must be valid map locations.",
    });
  }

  if (!isCompleteAddress(pickupAddress) || !isCompleteAddress(destinationAddress)) {
    return res.status(400).json({
      message: "Complete all required pickup and destination address fields.",
    });
  }

  if (!recipientName || !recipientPhone) {
    return res.status(400).json({
      message: "Recipient name and phone number are required.",
    });
  }

  if (
    Number.isNaN(pickupDate.getTime()) ||
    pickupDate.setHours(0, 0, 0, 0) < new Date().setHours(0, 0, 0, 0) ||
    !pickupSlots.includes(pickupSlot)
  ) {
    return res.status(400).json({ message: "Choose a valid pickup schedule." });
  }

  if (
    !itemName ||
    typeof parcel.category !== "string" ||
    !parcel.category.trim() ||
    typeof parcel.packageType !== "string" ||
    !parcel.packageType.trim() ||
    !Number.isFinite(weight) ||
    weight <= 0 ||
    (declaredValue !== null &&
      (!Number.isFinite(declaredValue) || declaredValue < 0))
  ) {
    return res.status(400).json({
      message: "Provide valid parcel details and weight.",
    });
  }

  const trackingObjectId = new mongoose.Types.ObjectId();
  const dimensions = parcel.dimensions || {};
  const numericDimension = (value) =>
    value === "" || value == null ? null : Number(value);
  const length = numericDimension(dimensions.length);
  const width = numericDimension(dimensions.width);
  const height = numericDimension(dimensions.height);

  if (
    [length, width, height].some(
      (dimension) =>
        dimension !== null &&
        (!Number.isFinite(dimension) || dimension < 0)
    )
  ) {
    return res.status(400).json({
      message: "Parcel dimensions must be zero or a positive number.",
    });
  }

  try {
    const delivery = await Delivery.create({
      _id: trackingObjectId,
      trackingId: `DT-${trackingObjectId.toString().toUpperCase()}`,
      customer: req.user._id,
      pickup: {
        source: pickupSource,
        address: pickupAddress,
        ...(pickupLocation ? { location: pickupLocation } : {}),
      },
      destination: {
        address: destinationAddress,
        ...(destinationLocation ? { location: destinationLocation } : {}),
        recipientName,
        recipientPhone,
      },
      schedule: { pickupDate, pickupSlot },
      parcel: {
        productReference:
          typeof parcel.productReference === "string"
            ? parcel.productReference.trim()
            : "",
        itemName,
        description:
          typeof parcel.description === "string" ? parcel.description.trim() : "",
        category: parcel.category.trim(),
        packageType: parcel.packageType.trim(),
        declaredValue,
        weight,
        dimensions: { length, width, height },
        handling: Array.isArray(parcel.handling)
          ? parcel.handling.filter((item) => typeof item === "string")
          : [],
        additionalInstructions:
          typeof parcel.additionalInstructions === "string"
            ? parcel.additionalInstructions.trim()
            : "",
      },
      status: "Pending",
      statusHistory: [
        {
          status: "Pending",
          changedBy: req.user._id,
          remarks: "Delivery request submitted",
        },
      ],
    });
    emitDeliveryCreated(req, delivery);

    return res.status(201).json({
      message: "Delivery request submitted.",
      delivery,
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }

    console.error("Create delivery request failed:", error.message);
    return res.status(500).json({
      message: "Unable to submit the delivery request right now.",
    });
  }
};

const getCustomerDeliveries = async (req, res) => {
  try {
    const deliveries = await Delivery.find({ customer: req.user._id })
      .populate("assignedAgent", "firstName lastName")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({ deliveries });
  } catch (error) {
    console.error("Fetch customer deliveries failed:", error.message);
    return res.status(500).json({
      message: "Unable to load your delivery requests right now.",
    });
  }
};

const cancelCustomerDelivery = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.deliveryId)) {
    return res.status(400).json({ message: "Invalid delivery request ID." });
  }

  const cancellationCutoff = new Date(Date.now() - 60 * 60 * 1000);
  const cancellationEnd = new Date();
  try {
    const delivery = await Delivery.findOneAndUpdate(
      {
        _id: req.params.deliveryId,
        customer: req.user._id,
        createdAt: { $gte: cancellationCutoff, $lte: cancellationEnd },
        status: { $in: ["Pending", "Confirmed", "Accepted"] },
      },
      {
        $set: { status: "Cancelled" },
        $push: {
          statusHistory: {
            status: "Cancelled",
            changedBy: req.user._id,
            changedAt: new Date(),
            remarks: "Cancelled by customer within one hour of request creation.",
          },
        },
      },
      { new: true, runValidators: true }
    )
      .populate("assignedAgent", "firstName lastName")
      .lean();

    if (delivery) {
      emitDeliveryStatus(req, delivery);
      return res.status(200).json({
        message: "Delivery request cancelled.",
        delivery,
      });
    }

    const existingDelivery = await Delivery.findOne({
      _id: req.params.deliveryId,
      customer: req.user._id,
    })
      .select("status createdAt")
      .lean();
    if (!existingDelivery) {
      return res.status(404).json({ message: "Delivery request not found." });
    }
    const requestAge = Date.now() - new Date(existingDelivery.createdAt).getTime();
    if (requestAge < 0 || requestAge > 3600000) {
      return res.status(409).json({
        message: "A delivery can only be cancelled within one hour of creation.",
      });
    }
    return res.status(409).json({
      message: "This delivery cannot be cancelled at its current status.",
    });
  } catch (error) {
    console.error("Cancel delivery request failed:", error.message);
    return res.status(500).json({
      message: "Unable to cancel this delivery request.",
    });
  }
};

module.exports = {
  createDelivery,
  getCustomerDeliveries,
  cancelCustomerDelivery,
};
