const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const User = require("../models/User");

const normalizeSavedAddress = (address = {}) => ({
  label: typeof address.label === "string" ? address.label.trim() : "",
  address1: typeof address.address1 === "string" ? address.address1.trim() : "",
  address2: typeof address.address2 === "string" ? address.address2.trim() : "",
  address3: typeof address.address3 === "string" ? address.address3.trim() : "",
  city: typeof address.city === "string" ? address.city.trim() : "",
  state: typeof address.state === "string" ? address.state.trim() : "",
  country: typeof address.country === "string" ? address.country.trim() : "",
  zipCode: typeof address.zipCode === "string" ? address.zipCode.trim() : "",
});

const isValidSavedAddress = (address) =>
  address.label &&
  address.label.length <= 50 &&
  ["address1", "city", "state", "country", "zipCode"].every(
    (field) => address[field]
  );

const accountProfileFields = [
  "firstName",
  "lastName",
  "email",
  "phone",
  "address1",
  "address2",
  "address3",
  "city",
  "state",
  "country",
  "zipCode",
];

const serializeAccountProfile = (user) => ({
  id: user._id,
  firstName: user.firstName,
  lastName: user.lastName,
  username: user.username,
  email: user.email,
  phone: user.phone,
  address1: user.address1,
  address2: user.address2 || "",
  address3: user.address3 || "",
  city: user.city,
  state: user.state,
  country: user.country,
  zipCode: user.zipCode,
  role: user.role,
});

const getAccountProfile = async (req, res) => {
  return res.status(200).json({ user: serializeAccountProfile(req.user) });
};

const updateAccountProfile = async (req, res) => {
  const profile = {};
  for (const field of accountProfileFields) {
    const value = req.body?.[field];
    if (typeof value !== "string") {
      return res.status(400).json({ message: "Complete all profile fields." });
    }
    profile[field] = value.trim();
  }

  if (
    accountProfileFields.some(
      (field) => field !== "address2" && field !== "address3" && !profile[field]
    ) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email)
  ) {
    return res.status(400).json({
      message: "Provide valid contact details and complete all required fields.",
    });
  }

  try {
    const duplicateEmail = await User.findOne({
      email: profile.email.toLowerCase(),
      _id: { $ne: req.user._id },
    });
    if (duplicateEmail) {
      return res.status(409).json({
        message: "An account with this email already exists.",
      });
    }

    accountProfileFields.forEach((field) => {
      req.user[field] = field === "email" ? profile[field].toLowerCase() : profile[field];
    });
    await req.user.save();

    return res.status(200).json({
      message: "Profile updated successfully.",
      user: serializeAccountProfile(req.user),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "An account with this email already exists.",
      });
    }
    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }
    console.error("Update account profile failed:", error.message);
    return res.status(500).json({ message: "Unable to update your profile." });
  }
};

const getSavedAddresses = async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .select("savedAddresses")
      .lean();
    if (!user) {
      return res.status(404).json({ message: "Customer account not found." });
    }
    return res.status(200).json({ addresses: user.savedAddresses || [] });
  } catch (error) {
    console.error("Fetch saved addresses failed:", error.message);
    return res.status(500).json({ message: "Unable to load saved addresses." });
  }
};

const createSavedAddress = async (req, res) => {
  const address = normalizeSavedAddress(req.body);
  if (!isValidSavedAddress(address)) {
    return res.status(400).json({
      message: "Provide a label and complete all required address fields.",
    });
  }

  try {
    const user = await User.findOne({ _id: req.user._id, role: "Customer" });
    if (!user) {
      return res.status(404).json({ message: "Customer account not found." });
    }

    user.savedAddresses.push(address);
    await user.save();
    return res.status(201).json({
      message: "Address saved.",
      address: user.savedAddresses[user.savedAddresses.length - 1],
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }
    console.error("Save address failed:", error.message);
    return res.status(500).json({ message: "Unable to save this address." });
  }
};

const updateSavedAddress = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.addressId)) {
    return res.status(400).json({ message: "Invalid saved address ID." });
  }

  const address = normalizeSavedAddress(req.body);
  if (!isValidSavedAddress(address)) {
    return res.status(400).json({
      message: "Provide a label and complete all required address fields.",
    });
  }

  try {
    const user = await User.findOne({
      _id: req.user._id,
      role: "Customer",
    });
    const savedAddress = user?.savedAddresses.id(req.params.addressId);
    if (!savedAddress) {
      return res.status(404).json({ message: "Saved address not found." });
    }

    savedAddress.set(address);
    await user.save();
    return res.status(200).json({
      message: "Address updated.",
      address: savedAddress,
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }
    console.error("Update address failed:", error.message);
    return res.status(500).json({ message: "Unable to update this address." });
  }
};

const deleteSavedAddress = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.addressId)) {
    return res.status(400).json({ message: "Invalid saved address ID." });
  }

  try {
    const user = await User.findOneAndUpdate(
      {
        _id: req.user._id,
        role: "Customer",
        "savedAddresses._id": req.params.addressId,
      },
      { $pull: { savedAddresses: { _id: req.params.addressId } } },
      { new: true }
    )
      .select("savedAddresses")
      .lean();

    if (!user) {
      return res.status(404).json({ message: "Saved address not found." });
    }

    return res.status(200).json({
      message: "Address deleted.",
      addresses: user.savedAddresses,
    });
  } catch (error) {
    console.error("Delete address failed:", error.message);
    return res.status(500).json({ message: "Unable to delete this address." });
  }
};

const registerUser = async (req, res) => {
  const {
    firstName,
    lastName,
    email,
    phone,
    address1,
    address2,
    address3,
    city,
    state,
    country,
    zipCode,
    username,
    password,
    role,
    gpsConsent,
  } = req.body || {};

  const requiredFields = {
    firstName,
    lastName,
    email,
    phone,
    address1,
    city,
    state,
    country,
    zipCode,
    username,
    password,
  };

  if (Object.values(requiredFields).some((value) => typeof value !== "string" || !value.trim())) {
    return res.status(400).json({ message: "Please complete all required fields." });
  }

  if (typeof gpsConsent !== "boolean") {
    return res.status(400).json({ message: "GPS consent must be provided." });
  }

  const selectedRole = role || "Customer";
  if (!["Customer", "Agent"].includes(selectedRole)) {
    return res.status(400).json({ message: "Public registration is limited to Customer and Agent accounts." });
  }

  try {
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = username.trim();
    const existingUser = await User.findOne({
      $or: [{ email: normalizedEmail }, { username: normalizedUsername }],
    });

    if (existingUser) {
      const field = existingUser.email === normalizedEmail ? "email" : "username";
      return res.status(409).json({ message: `An account with this ${field} already exists.` });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      firstName,
      lastName,
      email: normalizedEmail,
      phone,
      address1,
      address2,
      address3,
      city,
      state,
      country,
      zipCode,
      username: normalizedUsername,
      password: hashedPassword,
      role: selectedRole,
      gpsConsent,
    });

    return res.status(201).json({
      message: "Account created successfully.",
      user: { id: user.id, username: user.username, role: user.role },
    });
  } catch (error) {
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0] || "account";
      return res.status(409).json({ message: `An account with this ${field} already exists.` });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }

    console.error("User registration failed:", error.message);
    return res.status(500).json({ message: "Unable to create account right now." });
  }
};

const listCustomers = async (req, res) => {
  try {
    const customers = await User.find({ role: "Customer" })
      .select("firstName lastName email phone createdAt")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({ customers });
  } catch (error) {
    console.error("Customer listing failed:", error.message);
    return res.status(500).json({ message: "Unable to load customers right now." });
  }
};

module.exports = {
  registerUser,
  listCustomers,
  getAccountProfile,
  updateAccountProfile,
  getSavedAddresses,
  createSavedAddress,
  updateSavedAddress,
  deleteSavedAddress,
};