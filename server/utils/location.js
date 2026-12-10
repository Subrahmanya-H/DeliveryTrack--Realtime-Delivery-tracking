const isValidCoordinatePair = (location) =>
  location &&
  typeof location === "object" &&
  !Array.isArray(location) &&
  Number.isFinite(location.lat) &&
  Number.isFinite(location.lng) &&
  location.lat >= -90 &&
  location.lat <= 90 &&
  location.lng >= -180 &&
  location.lng <= 180;

const cleanLocation = (location) => {
  if (
    !isValidCoordinatePair(location) ||
    (location.placeId != null && typeof location.placeId !== "string")
  ) {
    return null;
  }

  return {
    lat: location.lat,
    lng: location.lng,
    placeId: (location.placeId || "").trim().slice(0, 200),
  };
};

const cleanLiveLocation = (location) => {
  if (!isValidCoordinatePair(location)) return null;

  const liveLocation = {
    lat: location.lat,
    lng: location.lng,
    updatedAt: new Date(),
  };

  for (const field of ["accuracy", "heading", "speed"]) {
    const value = location[field];
    if (value == null) continue;
    if (!Number.isFinite(value) || value < 0) return null;
    if (field === "heading" && value > 360) return null;
    if (field === "accuracy" && value > 10000) return null;
    liveLocation[field] = value;
  }

  return liveLocation;
};

module.exports = { cleanLocation, cleanLiveLocation };
