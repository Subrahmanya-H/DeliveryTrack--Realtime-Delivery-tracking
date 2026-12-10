const assert = require("node:assert/strict");
const { after, test } = require("node:test");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const { resetPassword } = require("../controllers/passwordResetController");
const {
  createPasswordResetToken,
  hashPasswordResetToken,
} = require("../utils/passwordResetToken");

const originalFindOneAndUpdate = User.findOneAndUpdate;
after(() => {
  User.findOneAndUpdate = originalFindOneAndUpdate;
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

test("password reset tokens are random and stored as one-way hashes", () => {
  const first = createPasswordResetToken();
  const second = createPasswordResetToken();
  assert.match(first.token, /^[a-f0-9]{64}$/);
  assert.notEqual(first.token, first.tokenHash);
  assert.notEqual(first.token, second.token);
  assert.equal(first.tokenHash, hashPasswordResetToken(first.token));
});

test("password reset atomically consumes a hashed, unexpired token and revokes sessions", async () => {
  let updateArguments;
  User.findOneAndUpdate = async (...args) => {
    updateArguments = args;
    return { _id: "user-1" };
  };
  const token = "a".repeat(64);
  const response = responseRecorder();

  await resetPassword(
    { body: { token, password: "A-secure-password-2026" } },
    response
  );

  assert.equal(response.statusCode, 200);
  assert.equal(
    updateArguments[0].passwordResetTokenHash,
    hashPasswordResetToken(token)
  );
  assert.ok(updateArguments[0].passwordResetExpires.$gt instanceof Date);
  assert.equal(
    await bcrypt.compare(
      "A-secure-password-2026",
      updateArguments[1].$set.password
    ),
    true
  );
  assert.deepEqual(updateArguments[1].$unset, {
    passwordResetTokenHash: 1,
    passwordResetExpires: 1,
  });
  assert.deepEqual(updateArguments[1].$inc, { tokenVersion: 1 });
});

test("invalid reset tokens do not access the database", async () => {
  User.findOneAndUpdate = async () => {
    throw new Error("Should not be called for invalid token input.");
  };
  const response = responseRecorder();

  await resetPassword(
    { body: { token: "invalid", password: "A-secure-password-2026" } },
    response
  );

  assert.equal(response.statusCode, 400);
});
