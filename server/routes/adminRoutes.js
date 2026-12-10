
const express = require("express");
const router = express.Router();

const {
  getCustomers,
  getAgents,
  getAdminStats,
  getDeliveryRequests,
  reviewDeliveryRequest,
  assignDelivery,
  getDeliveryReports,
  reviewAgent,
} = require("../controllers/adminController");

const {
  protect,
  allowRoles,
} = require("../middleware/authMiddleware");

router.use(protect, allowRoles("Admin"));

router.get("/customers", getCustomers);
router.get("/agents", getAgents);
router.put("/agents/:agentId/verification", reviewAgent);
router.get("/deliveries", getDeliveryRequests);
router.put("/deliveries/:deliveryId/review", reviewDeliveryRequest);
router.put("/deliveries/:deliveryId/assign", assignDelivery);
router.get("/stats", getAdminStats);
router.get("/reports", getDeliveryReports);

module.exports = router;
