// Select database
use("delivery_tracking");

// Create users collection
db.createCollection("users");

// Verify
db.getCollectionNames();