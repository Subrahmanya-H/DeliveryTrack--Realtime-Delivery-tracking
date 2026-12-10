const express = require("express");
const {
  createDelivery,
  getCustomerDeliveries,
  cancelCustomerDelivery,
} = require("../controllers/deliveryController");
const { protect, allowRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect, allowRoles("Customer"));
router.post("/", createDelivery);
router.get("/", getCustomerDeliveries);
router.post("/:deliveryId/cancel", cancelCustomerDelivery);

module.exports = router;
