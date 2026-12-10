const mongoose = require("mongoose");
const Delivery = require("../models/Delivery");
const { cleanLiveLocation } = require("../utils/location");

const deliveryRoom = (deliveryId) => `delivery:${deliveryId}`;

function acknowledge(callback, response) {
  if (typeof callback === "function") callback(response);
}

function registerDeliverySocket(io) {
  io.on("connection", (socket) => {
    const user = socket.data.user;
    if (user.role === "Admin") socket.join("admins");

    socket.on("delivery:join", async (payload = {}, callback) => {
      const deliveryId = payload.deliveryId;
      if (!mongoose.Types.ObjectId.isValid(deliveryId)) {
        acknowledge(callback, { ok: false, message: "Invalid delivery ID." });
        return;
      }

      try {
        const delivery = await Delivery.findById(deliveryId)
          .select("customer assignedAgent status liveLocation")
          .lean();
        if (!delivery) {
          acknowledge(callback, {
            ok: false,
            message: "Delivery not found.",
          });
          return;
        }

        const isAdmin = user.role === "Admin";
        const isCustomer =
          user.role === "Customer" &&
          delivery.customer.toString() === user.id;
        const isAssignedAgent =
          user.role === "Agent" &&
          user.approvedAgent &&
          delivery.assignedAgent?.toString() === user.id;

        if (!isAdmin && !isCustomer && !isAssignedAgent) {
          acknowledge(callback, {
            ok: false,
            message: "You cannot access this delivery's tracking.",
          });
          return;
        }

        await socket.join(deliveryRoom(deliveryId));
        acknowledge(callback, {
          ok: true,
          deliveryId,
          status: delivery.status,
          liveLocation: delivery.liveLocation || null,
        });
      } catch (error) {
        console.error("Socket delivery join failed:", error.message);
        acknowledge(callback, {
          ok: false,
          message: "Unable to join delivery tracking.",
        });
      }
    });

    socket.on("delivery:leave", (payload = {}) => {
      if (mongoose.Types.ObjectId.isValid(payload.deliveryId)) {
        socket.leave(deliveryRoom(payload.deliveryId));
      }
    });

    socket.on("delivery:location", async (payload = {}, callback) => {
      if (user.role !== "Agent" || !user.approvedAgent) {
        acknowledge(callback, {
          ok: false,
          message: "Only an approved agent can share delivery locations.",
        });
        return;
      }

      const deliveryId = payload.deliveryId;
      const location = cleanLiveLocation(payload.location);
      if (!mongoose.Types.ObjectId.isValid(deliveryId) || !location) {
        acknowledge(callback, {
          ok: false,
          message: "Provide a valid delivery ID and location.",
        });
        return;
      }

      const now = Date.now();
      const lastUpdateAt = socket.data.lastLocationUpdateAt || new Map();
      const lastSentAt = lastUpdateAt.get(deliveryId) || 0;
      if (now - lastSentAt < 3000) {
        acknowledge(callback, {
          ok: false,
          message: "Location updates are limited to one every three seconds.",
        });
        return;
      }

      try {
        const delivery = await Delivery.findOneAndUpdate(
          {
            _id: deliveryId,
            assignedAgent: user.id,
            status: "In Transit",
          },
          { $set: { liveLocation: location } },
          { new: true, runValidators: true }
        )
          .select("liveLocation trackingId")
          .lean();

        if (!delivery) {
          acknowledge(callback, {
            ok: false,
            message: "This delivery is not actively assigned to you.",
          });
          return;
        }

        lastUpdateAt.set(deliveryId, now);
        socket.data.lastLocationUpdateAt = lastUpdateAt;
        const update = {
          deliveryId,
          trackingId: delivery.trackingId,
          liveLocation: delivery.liveLocation,
        };
        socket.to(deliveryRoom(deliveryId)).emit("delivery:location", update);
        acknowledge(callback, { ok: true });
      } catch (error) {
        console.error("Socket location update failed:", error.message);
        acknowledge(callback, {
          ok: false,
          message: "Unable to save this location update.",
        });
      }
    });
  });
}

module.exports = { deliveryRoom, registerDeliverySocket };
