const assert = require("node:assert/strict");
const { after, test } = require("node:test");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/User");
const { googleLogin } = require("../controllers/googleAuthController");

const originalVerifyIdToken = OAuth2Client.prototype.verifyIdToken;
const originalFindOne = User.findOne;
const originalCreate = User.create;
const originalClientId = process.env.GOOGLE_CLIENT_ID;
const originalJwtSecret = process.env.JWT_SECRET;

after(() => {
  OAuth2Client.prototype.verifyIdToken = originalVerifyIdToken;
  User.findOne = originalFindOne;
  User.create = originalCreate;
  if (originalClientId === undefined) delete process.env.GOOGLE_CLIENT_ID;
  else process.env.GOOGLE_CLIENT_ID = originalClientId;
  if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = originalJwtSecret;
});

const responseRecorder = () => ({
  statusCode: 200,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test("Google verifies the configured audience and provisions a customer", async () => {
  process.env.GOOGLE_CLIENT_ID = "test-google-client-id";
  process.env.JWT_SECRET = "test-jwt-secret-with-sufficient-length";
  let verifiedAudience;
  let createdUser;
  const userId = new mongoose.Types.ObjectId();

  OAuth2Client.prototype.verifyIdToken = async ({ audience }) => {
    verifiedAudience = audience;
    return {
      getPayload: () => ({
        sub: "google-subject-123",
        email: "customer@example.test",
        email_verified: true,
        given_name: "Test",
        family_name: "Customer",
      }),
    };
  };
  User.findOne = () => ({ select: async () => null });
  User.create = async (data) => {
    createdUser = data;
    return { ...data, _id: userId, tokenVersion: 0 };
  };
  const response = responseRecorder();

  await googleLogin(
    { body: { credential: "signed-google-token" } },
    response
  );

  assert.equal(response.statusCode, 200);
  assert.equal(verifiedAudience, "test-google-client-id");
  assert.equal(createdUser.googleSub, "google-subject-123");
  assert.equal(createdUser.role, "Customer");
  assert.equal(createdUser.gpsConsent, false);
  assert.equal(response.body.user.email, "customer@example.test");
  assert.equal(
    jwt.verify(response.body.token, process.env.JWT_SECRET).userId,
    userId.toString()
  );
  assert.equal(response.body.user.password, undefined);
});

test("Google rejects an unverified email before account lookup", async () => {
  process.env.GOOGLE_CLIENT_ID = "test-google-client-id";
  process.env.JWT_SECRET = "test-jwt-secret-with-sufficient-length";
  OAuth2Client.prototype.verifyIdToken = async () => ({
    getPayload: () => ({
      sub: "google-subject-123",
      email: "customer@example.test",
      email_verified: false,
    }),
  });
  User.findOne = () => {
    throw new Error("Unverified identities must not access accounts.");
  };
  const response = responseRecorder();

  await googleLogin(
    { body: { credential: "signed-google-token" } },
    response
  );

  assert.equal(response.statusCode, 401);
});

test("Google provisions a new account with the selected Agent role", async () => {
  process.env.GOOGLE_CLIENT_ID = "test-google-client-id";
  process.env.JWT_SECRET = "test-jwt-secret-with-sufficient-length";
  OAuth2Client.prototype.verifyIdToken = async () => ({
    getPayload: () => ({
      sub: "google-agent-subject",
      email: "agent@example.test",
      email_verified: true,
      given_name: "Test",
      family_name: "Agent",
    }),
  });
  User.findOne = () => ({ select: async () => null });
  User.create = async (data) => ({
    ...data,
    _id: new mongoose.Types.ObjectId(),
    tokenVersion: 0,
  });
  const response = responseRecorder();

  await googleLogin(
    {
      body: {
        credential: "signed-google-token",
        requestedRole: "Agent",
      },
    },
    response
  );

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.user.role, "Agent");
});

test("Google sign-in cannot assign Admin through a requested role", async () => {
  process.env.GOOGLE_CLIENT_ID = "test-google-client-id";
  process.env.JWT_SECRET = "test-jwt-secret-with-sufficient-length";
  const response = responseRecorder();

  await googleLogin(
    {
      body: {
        credential: "signed-google-token",
        requestedRole: "Admin",
      },
    },
    response
  );

  assert.equal(response.statusCode, 400);
});

test("Google preserves the role of an existing account when linking by email", async () => {
  process.env.GOOGLE_CLIENT_ID = "test-google-client-id";
  process.env.JWT_SECRET = "test-jwt-secret-with-sufficient-length";
  const existingUser = {
    _id: new mongoose.Types.ObjectId(),
    firstName: "Existing",
    lastName: "Administrator",
    username: "existing-admin",
    email: "admin@example.test",
    role: "Admin",
    tokenVersion: 0,
    save: async () => {},
  };
  let lookupCount = 0;
  OAuth2Client.prototype.verifyIdToken = async () => ({
    getPayload: () => ({
      sub: "existing-admin-google-sub",
      email: existingUser.email,
      email_verified: true,
    }),
  });
  User.findOne = () => ({
    select: async () => {
      lookupCount += 1;
      return lookupCount === 1 ? null : existingUser;
    },
  });
  User.create = async () => {
    throw new Error("Existing users must not be recreated.");
  };
  const response = responseRecorder();

  await googleLogin(
    {
      body: {
        credential: "signed-google-token",
        requestedRole: "Agent",
      },
    },
    response
  );

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.user.role, "Admin");
});
