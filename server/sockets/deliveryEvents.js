const { deliveryRoom } = require("./deliverySocket");

function emitDeliveryStatus(req, delivery) {
  const io = req.app.get("io");
  if (!io || !delivery) return;

  io
    .to(deliveryRoom(delivery._id.toString()))
    .to("admins")
    .emit("delivery:status", {
      deliveryId: delivery._id.toString(),
      trackingId: delivery.trackingId,
      status: delivery.status,
      liveLocation: delivery.liveLocation || null,
    });
}

function emitDeliveryCreated(req, delivery) {
  const io = req.app.get("io");
  if (!io || !delivery) return;

  io.to("admins").emit("delivery:created", {
    deliveryId: delivery._id.toString(),
    trackingId: delivery.trackingId,
    status: delivery.status,
  });
}

module.exports = { emitDeliveryCreated, emitDeliveryStatus };
