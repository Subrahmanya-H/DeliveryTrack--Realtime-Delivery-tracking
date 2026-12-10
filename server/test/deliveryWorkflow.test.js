const assert = require("node:assert/strict");
const { after, test } = require("node:test");
const mongoose = require("mongoose");
const User = require("../models/User");
const Delivery = require("../models/Delivery");
const { assignDelivery } = require("../controllers/adminController");
const { markDeliveryPickedUp } = require("../controllers/agentController");

const originalUserFindOne = User.findOne;
const originalDeliveryFindOneAndUpdate = Delivery.findOneAndUpdate;
after(() => {
  User.findOne = originalUserFindOne;
  Delivery.findOneAndUpdate = originalDeliveryFindOneAndUpdate;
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

const resultQuery = (result) => ({
  populate() {
    return this;
  },
  lean: async () => result,
});

test("admin assignment is atomic and limited to approved agents", async () => {
  const deliveryId = new mongoose.Types.ObjectId();
  const agentId = new mongoose.Types.ObjectId();
  const adminId = new mongoose.Types.ObjectId();
  let agentFilter;
  let deliveryFilter;
  let deliveryUpdate;
  User.findOne = (filter) => {
    agentFilter = filter;
    return { select: () => ({ lean: async () => ({ _id: agentId }) }) };
  };
  Delivery.findOneAndUpdate = (filter, update) => {
    deliveryFilter = filter;
    deliveryUpdate = update;
    return resultQuery({
      _id: deliveryId,
      status: "Accepted",
      assignedAgent: agentId,
    });
  };
  const response = responseRecorder();

  await assignDelivery(
    {
      params: { deliveryId: deliveryId.toString() },
      body: {
        agentId: agentId.toString(),
        estimatedDeliveryAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      },
      user: { _id: adminId },
      app: { get: () => null },
    },
    response
  );

  assert.equal(response.statusCode, 200);
  assert.equal(agentFilter.role, "Agent");
  assert.equal(agentFilter["agentDetails.approvalStatus"], "Approved");
  assert.equal(deliveryFilter.status, "Confirmed");
  assert.equal(deliveryFilter.assignedAgent, null);
  assert.equal(deliveryUpdate.$set.assignedAgent, agentId);
  assert.equal(deliveryUpdate.$set.status, "Accepted");
  assert.equal(deliveryUpdate.$push.statusHistory.status, "Accepted");
});

test("pickup creates a separate status before an agent can start transit", async () => {
  const deliveryId = new mongoose.Types.ObjectId();
  const agentId = new mongoose.Types.ObjectId();
  let deliveryFilter;
  let deliveryUpdate;
  Delivery.findOneAndUpdate = (filter, update) => {
    deliveryFilter = filter;
    deliveryUpdate = update;
    return resultQuery({
      _id: deliveryId,
      assignedAgent: agentId,
      status: "Picked Up",
    });
  };
  const response = responseRecorder();

  await markDeliveryPickedUp(
    {
      params: { deliveryId: deliveryId.toString() },
      user: { _id: agentId, agentDetails: { approvalStatus: "Approved" } },
      app: { get: () => null },
    },
    response
  );

  assert.equal(response.statusCode, 200);
  assert.equal(deliveryFilter.status, "Accepted");
  assert.equal(deliveryFilter.assignedAgent, agentId);
  assert.equal(deliveryUpdate.$set.status, "Picked Up");
  assert.equal(deliveryUpdate.$push.statusHistory.status, "Picked Up");
});
