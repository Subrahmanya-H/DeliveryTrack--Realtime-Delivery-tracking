const express = require("express");
const router = express.Router();

const {
  getAgentProfile,
  updateAgentProfile,
  updateAgentPhoto,
  getAgentDeliveries,
  acceptDelivery,
  markDeliveryPickedUp,
  startDelivery,
  completeDelivery,
} = require("../controllers/agentController");

const {
  protect,
  allowRoles,
} = require("../middleware/authMiddleware");

router.use(protect, allowRoles("Agent"));

router.get("/profile", getAgentProfile);
router.put("/profile", updateAgentProfile);
router.patch("/profile/photo", updateAgentPhoto);
router.get("/deliveries", getAgentDeliveries);
router.post("/deliveries/:deliveryId/accept", acceptDelivery);
router.post("/deliveries/:deliveryId/pickup", markDeliveryPickedUp);
router.post("/deliveries/:deliveryId/start", startDelivery);
router.post("/deliveries/:deliveryId/complete", completeDelivery);

module.exports = router;