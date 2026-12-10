const User = require("../models/User");
const mongoose = require("mongoose");
const Delivery = require("../models/Delivery");
const { cleanLiveLocation } = require("../utils/location");
const { emitDeliveryStatus } = require("../sockets/deliveryEvents");

const getAgentProfile = async (req, res) => {
  try {
    const agent = await User.findById(req.user._id)
      .select("-password")
      .lean();

    if (!agent || agent.role !== "Agent") {
      return res.status(404).json({
        message: "Agent account not found.",
      });
    }

    res.status(200).json({
      agentDetails: agent.agentDetails || {},
      profileImage: agent.profileImage || "",
    });
  } catch (error) {
    console.error("Get Agent Profile Error:", error.message);
    res.status(500).json({
      message: "Unable to fetch Agent profile.",
    });
  }
};

const updateAgentProfile = async (req, res) => {
  try {
    const {
      vehicleType,
      vehicleModel,
      truckBodyType,
      vehicleNumber,
      preferredArea,
      drivingLicence,
    } = req.body;

    if (
      !drivingLicence ||
      !drivingLicence.licenceNumber ||
      !drivingLicence.nameOnLicence ||
      !drivingLicence.issuingState ||
      !drivingLicence.dateOfIssue
    ) {
      return res.status(400).json({
        message: "Please provide the required Driving Licence details.",
      });
    }

    const updatedAgent = await User.findOneAndUpdate(
      {
        _id: req.user._id,
        role: "Agent",
      },
      {
        $set: {
          "agentDetails.vehicleType": vehicleType || "",
          "agentDetails.vehicleModel": vehicleModel || "",
          "agentDetails.truckBodyType": truckBodyType || "",
          "agentDetails.vehicleNumber": vehicleNumber || "",
          "agentDetails.preferredArea": preferredArea || "",
          "agentDetails.submittedAt": new Date(),
          "agentDetails.reviewedAt": null,

          // Maintain compatibility with the existing Admin table.
          "agentDetails.licenceNumber": drivingLicence.licenceNumber,

          "agentDetails.drivingLicence": {
            ...drivingLicence,
            verificationStatus: "Pending",
            adminRemarks: "",
          },

          "agentDetails.approvalStatus": "Pending",
        },
      },
      {
        new: true,
        runValidators: true,
      }
    )
      .select("-password")
      .lean();

    if (!updatedAgent) {
      return res.status(404).json({
        message: "Agent account not found.",
      });
    }

    res.status(200).json({
      message: "Driving Licence details submitted successfully.",
      agentDetails: updatedAgent.agentDetails,
    });
  } catch (error) {
    console.error("Update Agent Profile Error:", error.message);
    res.status(500).json({
      message: "Unable to save Agent profile.",
    });
  }
};

const updateAgentPhoto = async (req, res) => {
  const profileImage = req.body?.profileImage;
  if (
    typeof profileImage !== "string" ||
    profileImage.length > 700000 ||
    !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(profileImage)
  ) {
    return res.status(400).json({
      message: "Provide a valid JPG profile photo under the upload size limit.",
    });
  }

  try {
    const agent = await User.findOneAndUpdate(
      { _id: req.user._id, role: "Agent" },
      { $set: { profileImage } },
      { new: true, runValidators: true }
    ).select("profileImage").lean();

    if (!agent) {
      return res.status(404).json({ message: "Agent account not found." });
    }
    return res.status(200).json({
      message: "Profile photo saved.",
      profileImage: agent.profileImage,
    });
  } catch (error) {
    console.error("Save agent profile photo failed:", error.message);
    return res.status(500).json({ message: "Unable to save your profile photo." });
  }
};

const getAgentDeliveries = async (req, res) => {
  if (req.user.agentDetails?.approvalStatus !== "Approved") {
    return res.status(403).json({
      message: "Your agent profile must be approved before accepting deliveries.",
    });
  }

  try {
    const deliveries = await Delivery.find({
      $or: [
        { status: "Confirmed", assignedAgent: null },
        {
          status: { $in: ["Accepted", "Picked Up", "In Transit", "Delivered"] },
          assignedAgent: req.user._id,
        },
      ],
    })
      .populate("customer", "firstName lastName")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({ deliveries });
  } catch (error) {
    console.error("Fetch agent deliveries failed:", error.message);
    return res.status(500).json({
      message: "Unable to load available deliveries.",
    });
  }
};

const acceptDelivery = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.deliveryId)) {
    return res.status(400).json({ message: "Invalid delivery request ID." });
  }

  if (req.user.agentDetails?.approvalStatus !== "Approved") {
    return res.status(403).json({
      message: "Your agent profile must be approved before accepting deliveries.",
    });
  }

  const estimatedDeliveryAt = new Date(req.body?.estimatedDeliveryAt);
  if (
    !req.body?.estimatedDeliveryAt ||
    Number.isNaN(estimatedDeliveryAt.getTime()) ||
    estimatedDeliveryAt <= new Date()
  ) {
    return res.status(400).json({
      message: "Provide an estimated delivery time in the future.",
    });
  }

  try {
    const delivery = await Delivery.findOneAndUpdate(
      {
        _id: req.params.deliveryId,
        status: "Confirmed",
        assignedAgent: null,
      },
      {
        $set: {
          status: "Accepted",
          assignedAgent: req.user._id,
          estimatedDeliveryAt,
        },
        $push: {
          statusHistory: {
            status: "Accepted",
            changedBy: req.user._id,
            changedAt: new Date(),
            remarks: `Accepted by agent. Estimated delivery: ${estimatedDeliveryAt.toISOString()}`,
          },
        },
      },
      { new: true, runValidators: true }
    )
      .populate("customer", "firstName lastName")
      .lean();

    if (!delivery) {
      const exists = await Delivery.exists({ _id: req.params.deliveryId });
      return res.status(exists ? 409 : 404).json({
        message: exists
          ? "This delivery is no longer available to accept."
          : "Delivery request not found.",
      });
    }

    emitDeliveryStatus(req, delivery);
    return res.status(200).json({
      message: "Delivery accepted and estimated delivery time shared.",
      delivery,
    });
  } catch (error) {
    console.error("Accept delivery failed:", error.message);
    return res.status(500).json({
      message: "Unable to accept this delivery.",
    });
  }
};

const startDelivery = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.deliveryId)) {
    return res.status(400).json({ message: "Invalid delivery request ID." });
  }

  if (req.user.agentDetails?.approvalStatus !== "Approved") {
    return res.status(403).json({
      message: "Your agent profile must be approved to start a delivery.",
    });
  }

  const liveLocation = cleanLiveLocation(req.body?.location);
  if (!liveLocation) {
    return res.status(400).json({
      message: "A valid GPS location is required to start this delivery.",
    });
  }

  try {
    const delivery = await Delivery.findOneAndUpdate(
      {
        _id: req.params.deliveryId,
        assignedAgent: req.user._id,
        status: "Picked Up",
      },
      {
        $set: { status: "In Transit", liveLocation },
        $push: {
          statusHistory: {
            status: "In Transit",
            changedBy: req.user._id,
            changedAt: new Date(),
            remarks: "Agent started delivery and location sharing.",
          },
        },
      },
      { new: true, runValidators: true }
    )
      .populate("customer", "firstName lastName")
      .lean();

    if (!delivery) {
      const exists = await Delivery.exists({
        _id: req.params.deliveryId,
        assignedAgent: req.user._id,
      });
      return res.status(exists ? 409 : 404).json({
        message: exists
          ? "This delivery is not available to start."
          : "Assigned delivery not found.",
      });
    }

    emitDeliveryStatus(req, delivery);
    return res.status(200).json({
      message: "Delivery is in transit. Live location sharing is active.",
      delivery,
    });
  } catch (error) {
    console.error("Start delivery failed:", error.message);
    return res.status(500).json({
      message: "Unable to start this delivery.",
    });
  }
};

const markDeliveryPickedUp = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.deliveryId)) {
    return res.status(400).json({ message: "Invalid delivery request ID." });
  }
  if (req.user.agentDetails?.approvalStatus !== "Approved") {
    return res.status(403).json({
      message: "Your agent profile must be approved to update delivery status.",
    });
  }

  try {
    const delivery = await Delivery.findOneAndUpdate(
      {
        _id: req.params.deliveryId,
        assignedAgent: req.user._id,
        status: "Accepted",
      },
      {
        $set: { status: "Picked Up" },
        $push: {
          statusHistory: {
            status: "Picked Up",
            changedBy: req.user._id,
            changedAt: new Date(),
            remarks: "Parcel picked up by the assigned agent.",
          },
        },
      },
      { new: true, runValidators: true }
    )
      .populate("customer", "firstName lastName")
      .lean();

    if (!delivery) {
      const exists = await Delivery.exists({
        _id: req.params.deliveryId,
        assignedAgent: req.user._id,
      });
      return res.status(exists ? 409 : 404).json({
        message: exists
          ? "This delivery is not available to mark as picked up."
          : "Assigned delivery not found.",
      });
    }

    emitDeliveryStatus(req, delivery);
    return res.status(200).json({
      message: "Delivery marked as picked up.",
      delivery,
    });
  } catch (error) {
    console.error("Mark delivery picked up failed:", error.message);
    return res.status(500).json({
      message: "Unable to update the delivery status.",
    });
  }
};

const completeDelivery = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.deliveryId)) {
    return res.status(400).json({ message: "Invalid delivery request ID." });
  }

  if (req.user.agentDetails?.approvalStatus !== "Approved") {
    return res.status(403).json({
      message: "Your agent profile must be approved to complete deliveries.",
    });
  }

  try {
    const delivery = await Delivery.findOneAndUpdate(
      {
        _id: req.params.deliveryId,
        assignedAgent: req.user._id,
        status: "In Transit",
      },
      {
        $set: { status: "Delivered" },
        $push: {
          statusHistory: {
            status: "Delivered",
            changedBy: req.user._id,
            changedAt: new Date(),
            remarks: "Delivery marked complete by assigned agent.",
          },
        },
      },
      { new: true, runValidators: true }
    )
      .populate("customer", "firstName lastName")
      .lean();

    if (!delivery) {
      const exists = await Delivery.exists({
        _id: req.params.deliveryId,
        assignedAgent: req.user._id,
      });
      return res.status(exists ? 409 : 404).json({
        message: exists
          ? "This delivery is no longer available to complete."
          : "Assigned delivery not found.",
      });
    }

    emitDeliveryStatus(req, delivery);
    return res.status(200).json({
      message: "Delivery marked as delivered.",
      delivery,
    });
  } catch (error) {
    console.error("Complete delivery failed:", error.message);
    return res.status(500).json({
      message: "Unable to complete this delivery.",
    });
  }
};

module.exports = {
  getAgentProfile,
  updateAgentProfile,
  updateAgentPhoto,
  getAgentDeliveries,
  acceptDelivery,
  markDeliveryPickedUp,
  startDelivery,
  completeDelivery,
};