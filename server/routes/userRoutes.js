const express = require("express");
const {
  registerUser,
  listCustomers,
  getAccountProfile,
  updateAccountProfile,
  getSavedAddresses,
  createSavedAddress,
  updateSavedAddress,
  deleteSavedAddress,
} = require("../controllers/UserController");
const requireAdmin = require("../middleware/requireAdmin");
const { protect, allowRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/register", registerUser);
router.get(
  "/profile",
  protect,
  allowRoles("Customer", "Admin"),
  getAccountProfile
);
router.put(
  "/profile",
  protect,
  allowRoles("Customer", "Admin"),
  updateAccountProfile
);
router.get("/addresses", protect, allowRoles("Customer"), getSavedAddresses);
router.post("/addresses", protect, allowRoles("Customer"), createSavedAddress);
router.put(
  "/addresses/:addressId",
  protect,
  allowRoles("Customer"),
  updateSavedAddress
);
router.delete(
  "/addresses/:addressId",
  protect,
  allowRoles("Customer"),
  deleteSavedAddress
);
router.get("/customers", requireAdmin, listCustomers);

module.exports = router;