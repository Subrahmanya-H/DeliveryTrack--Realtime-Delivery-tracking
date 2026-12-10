const mongoose = require("mongoose");

const savedAddressSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true, maxlength: 50 },
    address1: { type: String, required: true, trim: true },
    address2: { type: String, trim: true, default: "" },
    address3: { type: String, trim: true, default: "" },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true },
    zipCode: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

const userSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    googleSub: { type: String, unique: true, sparse: true, select: false },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
    tokenVersion: { type: Number, default: 0 },
    phone: { type: String, trim: true, default: "" },
    address1: { type: String, trim: true, default: "" },
    address2: { type: String, trim: true, default: "" },
    address3: { type: String, trim: true, default: "" },
    city: { type: String, trim: true, default: "" },
    state: { type: String, trim: true, default: "" },
    country: { type: String, trim: true, default: "" },
    zipCode: { type: String, trim: true, default: "" },
    savedAddresses: { type: [savedAddressSchema], default: [] },
    username: { type: String, required: true, unique: true, trim: true },
    password: { type: String, required: true },
    role: {
      type: String,
      enum: ["Customer", "Agent", "Admin"],
      default: "Customer",
    },
    profileImage: {
      type: String,
      default: "",
      maxlength: 700000,
    },
    gpsConsent: { type: Boolean, required: true, default: false },
    agentDetails: {
    vehicleType: {
      type: String,
      enum: ["Bike", "Scooter", "Car", "Van", "Truck", ""],
      default: "",
    },
    vehicleModel: {
      type: String,
      default: "",
      trim: true,
    },
    truckBodyType: {
      type: String,
      default: "",
      trim: true,
    },
    vehicleNumber: {
      type: String,
      default: "",
      trim: true,
    },
    preferredArea: {
      type: String,
      default: "",
      trim: true,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },

    // Keep this for compatibility with the existing Admin table.
    licenceNumber: {
      type: String,
      default: "",
      trim: true,
    },

    drivingLicence: {
      licenceNumber: {
        type: String,
        default: "",
        trim: true,
      },
      nameOnLicence: {
        type: String,
        default: "",
        trim: true,
      },
      dateOfBirth: {
        type: Date,
        default: null,
      },
      issuingState: {
        type: String,
        default: "",
        trim: true,
      },
      issuingRTO: {
        type: String,
        default: "",
        trim: true,
      },
      licenceAddress: {
        type: String,
        default: "",
        trim: true,
      },
      dateOfIssue: {
        type: Date,
        default: null,
      },
      nonTransportValidity: {
        type: Date,
        default: null,
      },
      transportValidity: {
        type: Date,
        default: null,
      },
      vehicleClasses: [{
        type: String,
        enum: ["MCWG", "MCWOG", "LMV", "LMV-TR", "HMV", "HGMV", "HPMV", "OTHER"],
      }],
      verificationStatus: {
        type: String,
        enum: ["NotSubmitted", "Pending", "Verified", "Rejected"],
        default: "NotSubmitted",
      },
      adminRemarks: {
        type: String,
        default: "",
      },
    },

    availability: {
      type: String,
      enum: ["Available", "Busy", "Offline"],
      default: "Offline",
    },
    approvalStatus: {
      type: String,
      enum: ["ProfileIncomplete", "Pending", "Approved", "Rejected", "Suspended"],
      default: "ProfileIncomplete",
    },
  },
  },
  { timestamps: true }
);

module.exports = mongoose.models.User || mongoose.model("User", userSchema);