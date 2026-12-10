
const User = require("../models/User");
const mongoose = require("mongoose");
const Delivery = require("../models/Delivery");
const { emitDeliveryStatus } = require("../sockets/deliveryEvents");

const getCustomers = async (req, res) => {
  try {
    const customers = await User.find({ role: "Customer" })
      .select(
        "firstName lastName email phone username address1 city state country zipCode role createdAt"
      )
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({ customers });
  } catch (error) {
    console.error("Fetch customers error:", error.message);
    res.status(500).json({
      message: "Unable to fetch customers.",
    });
  }
};

const getAgents = async (req, res) => {
  try {
    const agents = await User.find({ role: "Agent" })
      .select(
        "firstName lastName email phone username role agentDetails createdAt"
      )
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({ agents });
  } catch (error) {
    console.error("Fetch agents error:", error.message);
    res.status(500).json({
      message: "Unable to fetch agents.",
    });
  }
};

const getAdminStats = async (req, res) => {
  try {
    const [customers, agents, pendingRequests, pendingDeliveryRequests, activeDeliveries] = await Promise.all([
      User.countDocuments({ role: "Customer" }),
      User.countDocuments({ role: "Agent" }),
      User.countDocuments({
        role: "Agent",
        "agentDetails.approvalStatus": "Pending",
      }),
      Delivery.countDocuments({ status: "Pending" }),
      Delivery.countDocuments({
        status: { $in: ["Accepted", "Picked Up", "In Transit"] },
      }),
    ]);

    res.status(200).json({
      totalCustomers: customers,
      totalAgents: agents,
      pendingRequests,
      pendingDeliveryRequests,
      activeDeliveries,
    });
  } catch (error) {
    console.error("Fetch dashboard stats error:", error.message);
    res.status(500).json({
      message: "Unable to fetch dashboard statistics.",
    });
  }
};

const getDeliveryRequests = async (req, res) => {
  try {
    const deliveries = await Delivery.find()
      .populate("customer", "firstName lastName email phone")
      .populate("assignedAgent", "firstName lastName")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({ deliveries });
  } catch (error) {
    console.error("Fetch delivery requests failed:", error.message);
    return res.status(500).json({
      message: "Unable to fetch delivery requests.",
    });
  }
};

const reviewDeliveryRequest = async (req, res) => {
  const { status, remarks = "" } = req.body || {};
  const reviewRemarks = typeof remarks === "string" ? remarks.trim() : "";

  if (!mongoose.Types.ObjectId.isValid(req.params.deliveryId)) {
    return res.status(400).json({ message: "Invalid delivery request ID." });
  }

  if (!["Confirmed", "Rejected"].includes(status)) {
    return res.status(400).json({
      message: "Status must be Confirmed or Rejected.",
    });
  }

  if (reviewRemarks.length > 500) {
    return res.status(400).json({
      message: "Review remarks must be 500 characters or fewer.",
    });
  }

  try {
    const delivery = await Delivery.findOneAndUpdate(
      { _id: req.params.deliveryId, status: "Pending" },
      {
        $set: {
          status,
          reviewRemarks:
            reviewRemarks ||
            (status === "Confirmed"
              ? "Delivery request confirmed by admin."
              : "Delivery request rejected by admin."),
          reviewedAt: new Date(),
        },
        $push: {
          statusHistory: {
            status,
            changedBy: req.user._id,
            changedAt: new Date(),
            remarks:
              reviewRemarks ||
              (status === "Confirmed"
                ? "Delivery request confirmed by admin."
                : "Delivery request rejected by admin."),
          },
        },
      },
      { new: true, runValidators: true }
    )
      .populate("customer", "firstName lastName email phone")
      .populate("assignedAgent", "firstName lastName")
      .lean();

    if (!delivery) {
      const exists = await Delivery.exists({ _id: req.params.deliveryId });
      return res.status(exists ? 409 : 404).json({
        message: exists
          ? "This delivery request is no longer awaiting review."
          : "Delivery request not found.",
      });
    }

    emitDeliveryStatus(req, delivery);
    return res.status(200).json({
      message: `Delivery request ${status.toLowerCase()}.`,
      delivery,
    });
  } catch (error) {
    console.error("Review delivery request failed:", error.message);
    return res.status(500).json({
      message: "Unable to review this delivery request.",
    });
  }
};

const assignDelivery = async (req, res) => {
  const { agentId, estimatedDeliveryAt } = req.body || {};
  if (
    !mongoose.Types.ObjectId.isValid(req.params.deliveryId) ||
    !mongoose.Types.ObjectId.isValid(agentId)
  ) {
    return res.status(400).json({ message: "Choose a valid delivery and agent." });
  }

  const eta = new Date(estimatedDeliveryAt);
  if (!estimatedDeliveryAt || Number.isNaN(eta.getTime()) || eta <= new Date()) {
    return res.status(400).json({
      message: "Provide an estimated delivery time in the future.",
    });
  }

  try {
    const agent = await User.findOne({
      _id: agentId,
      role: "Agent",
      "agentDetails.approvalStatus": "Approved",
    })
      .select("_id")
      .lean();
    if (!agent) {
      return res.status(400).json({
        message: "Only an approved delivery agent can be assigned.",
      });
    }

    const remarks = "Delivery assigned to an agent by admin.";
    const delivery = await Delivery.findOneAndUpdate(
      {
        _id: req.params.deliveryId,
        status: "Confirmed",
        assignedAgent: null,
      },
      {
        $set: {
          status: "Accepted",
          assignedAgent: agent._id,
          estimatedDeliveryAt: eta,
        },
        $push: {
          statusHistory: {
            status: "Accepted",
            changedBy: req.user._id,
            changedAt: new Date(),
            remarks,
          },
        },
      },
      { new: true, runValidators: true }
    )
      .populate("customer", "firstName lastName email phone")
      .populate("assignedAgent", "firstName lastName")
      .lean();

    if (!delivery) {
      const exists = await Delivery.exists({ _id: req.params.deliveryId });
      return res.status(exists ? 409 : 404).json({
        message: exists
          ? "This delivery is no longer available for assignment."
          : "Delivery request not found.",
      });
    }

    emitDeliveryStatus(req, delivery);
    return res.status(200).json({
      message: "Delivery assigned to the selected agent.",
      delivery,
    });
  } catch (error) {
    console.error("Assign delivery failed:", error.message);
    return res.status(500).json({ message: "Unable to assign this delivery." });
  }
};

const getDeliveryReports = async (req, res) => {
  try {
    const [
      totalDeliveries,
      pendingRequests,
      activeDeliveries,
      deliveredCount,
      terminalCount,
      averageDuration,
      agentPerformance,
    ] = await Promise.all([
      Delivery.countDocuments(),
      Delivery.countDocuments({ status: "Pending" }),
      Delivery.countDocuments({
        status: { $in: ["Accepted", "Picked Up", "In Transit"] },
      }),
      Delivery.countDocuments({ status: "Delivered" }),
      Delivery.countDocuments({
        status: { $in: ["Delivered", "Failed", "Cancelled"] },
      }),
      Delivery.aggregate([
        { $match: { status: "Delivered" } },
        {
          $set: {
            deliveredEvent: {
              $arrayElemAt: [
                {
                  $filter: {
                    input: "$statusHistory",
                    as: "event",
                    cond: { $eq: ["$$event.status", "Delivered"] },
                  },
                },
                -1,
              ],
            },
          },
        },
        { $match: { "deliveredEvent.changedAt": { $type: "date" } } },
        {
          $group: {
            _id: null,
            averageCompletionMinutes: {
              $avg: {
                $divide: [
                  { $subtract: ["$deliveredEvent.changedAt", "$createdAt"] },
                  60000,
                ],
              },
            },
          },
        },
      ]),
      Delivery.aggregate([
        { $match: { assignedAgent: { $type: "objectId" } } },
        {
          $group: {
            _id: "$assignedAgent",
            totalAssigned: { $sum: 1 },
            delivered: {
              $sum: { $cond: [{ $eq: ["$status", "Delivered"] }, 1, 0] },
            },
            active: {
              $sum: {
                $cond: [
                  { $in: ["$status", ["Accepted", "Picked Up", "In Transit"]] },
                  1,
                  0,
                ],
              },
            },
          },
        },
        {
          $lookup: {
            from: User.collection.name,
            localField: "_id",
            foreignField: "_id",
            as: "agent",
          },
        },
        { $unwind: "$agent" },
        {
          $project: {
            _id: 0,
            agentId: "$_id",
            firstName: "$agent.firstName",
            lastName: "$agent.lastName",
            totalAssigned: 1,
            delivered: 1,
            active: 1,
          },
        },
        { $sort: { totalAssigned: -1, firstName: 1 } },
      ]),
    ]);

    return res.status(200).json({
      summary: {
        totalDeliveries,
        pendingRequests,
        activeDeliveries,
        deliveredCount,
        averageCompletionMinutes:
          averageDuration[0]?.averageCompletionMinutes ?? null,
        successRate:
          terminalCount === 0
            ? null
            : Math.round((deliveredCount / terminalCount) * 100),
      },
      agentPerformance,
    });
  } catch (error) {
    console.error("Fetch delivery reports failed:", error.message);
    return res.status(500).json({ message: "Unable to load delivery reports." });
  }
};

const reviewAgent = async (req, res) => {
  const { status, adminRemarks = "" } = req.body || {};
  const remarks =
    typeof adminRemarks === "string" ? adminRemarks.trim() : "";

  if (!mongoose.Types.ObjectId.isValid(req.params.agentId)) {
    return res.status(400).json({ message: "Invalid agent ID." });
  }

  if (!["Approved", "Rejected"].includes(status)) {
    return res.status(400).json({
      message: "Status must be Approved or Rejected.",
    });
  }

  if (status === "Rejected" && !remarks) {
    return res.status(400).json({
      message: "Provide a reason when rejecting an agent submission.",
    });
  }

  if (remarks.length > 500) {
    return res.status(400).json({
      message: "Admin remarks must be 500 characters or fewer.",
    });
  }

  try {
    const agent = await User.findOneAndUpdate(
      {
        _id: req.params.agentId,
        role: "Agent",
        "agentDetails.approvalStatus": "Pending",
      },
      {
        $set: {
          "agentDetails.approvalStatus": status,
          "agentDetails.drivingLicence.verificationStatus":
            status === "Approved" ? "Verified" : "Rejected",
          "agentDetails.drivingLicence.adminRemarks": remarks,
          "agentDetails.reviewedAt": new Date(),
        },
      },
      { new: true, runValidators: true }
    )
      .select("-password")
      .lean();

    if (!agent) {
      const exists = await User.exists({
        _id: req.params.agentId,
        role: "Agent",
      });

      return res.status(exists ? 409 : 404).json({
        message: exists
          ? "This agent submission is no longer awaiting review."
          : "Agent account not found.",
      });
    }

    return res.status(200).json({
      message: `Agent submission ${status.toLowerCase()}.`,
      agent,
    });
  } catch (error) {
    console.error("Review agent submission error:", error.message);
    return res.status(500).json({
      message: "Unable to update agent verification.",
    });
  }
};

module.exports = {
  getCustomers,
  getAgents,
  getAdminStats,
  getDeliveryRequests,
  reviewDeliveryRequest,
  assignDelivery,
  getDeliveryReports,
  reviewAgent,
};
