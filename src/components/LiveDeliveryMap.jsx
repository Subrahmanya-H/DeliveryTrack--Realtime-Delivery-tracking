import { useEffect, useMemo, useRef, useState } from "react";
import Maps from "../Pages/Maps";
import { useDeliverySocket } from "./DeliverySocketProvider";

const joinableStatuses = ["Pending", "Confirmed", "Accepted", "In Transit"];

function LiveDeliveryMap({
  deliveries = [],
  className = "",
  roomStatuses = joinableStatuses,
  onDeliveryStatus,
}) {
  const socket = useDeliverySocket();
  const [liveLocations, setLiveLocations] = useState({});
  const [socketError, setSocketError] = useState("");
  const statusCallback = useRef(onDeliveryStatus);
  const roomIds = useMemo(
    () =>
      deliveries
        .filter((delivery) => roomStatuses.includes(delivery.status))
        .map((delivery) => String(delivery._id))
        .filter(Boolean),
    [deliveries, roomStatuses]
  );
  const roomIdsKey = roomIds.join(",");

  useEffect(() => {
    statusCallback.current = onDeliveryStatus;
  }, [onDeliveryStatus]);

  useEffect(() => {
    if (!socket || !roomIdsKey) return undefined;

    const ids = roomIdsKey.split(",");
    const joinRooms = () => {
      ids.forEach((deliveryId) => {
        socket.emit("delivery:join", { deliveryId }, (response) => {
          if (!response?.ok) {
            setSocketError(response?.message || "Unable to join live tracking.");
            return;
          }
          setSocketError("");
          if (response.liveLocation) {
            setLiveLocations((current) => ({
              ...current,
              [deliveryId]: response.liveLocation,
            }));
          }
        });
      });
    };
    const handleLocation = (update) => {
      if (!ids.includes(update.deliveryId) || !update.liveLocation) return;
      setLiveLocations((current) => ({
        ...current,
        [update.deliveryId]: update.liveLocation,
      }));
    };
    const handleStatus = (update) => {
      if (ids.includes(update.deliveryId)) {
        statusCallback.current?.(update);
      }
    };
    const handleConnectionError = () => {
      setSocketError("Live tracking is temporarily disconnected.");
    };

    socket.on("connect", joinRooms);
    socket.on("delivery:location", handleLocation);
    socket.on("delivery:status", handleStatus);
    socket.on("connect_error", handleConnectionError);
    if (socket.connected) joinRooms();

    return () => {
      socket.off("connect", joinRooms);
      socket.off("delivery:location", handleLocation);
      socket.off("delivery:status", handleStatus);
      socket.off("connect_error", handleConnectionError);
      ids.forEach((deliveryId) => {
        socket.emit("delivery:leave", { deliveryId });
      });
    };
  }, [roomIdsKey, socket]);

  const markers = [];
  let routeDelivery = deliveries.find(
    (delivery) =>
      delivery.status === "In Transit" &&
      (liveLocations[delivery._id] || delivery.liveLocation) &&
      delivery.destination?.location
  );
  if (!routeDelivery) {
    routeDelivery = deliveries.find(
      (delivery) =>
        ["Accepted", "Picked Up"].includes(delivery.status) &&
        delivery.pickup?.location &&
        delivery.destination?.location
    );
  }

  const routeOrigin = routeDelivery
    ? routeDelivery.status === "In Transit"
      ? liveLocations[routeDelivery._id] || routeDelivery.liveLocation
      : routeDelivery.pickup.location
    : null;
  const routeDestination = routeDelivery?.destination?.location || null;

  deliveries.forEach((delivery) => {
    const prefix = delivery.trackingId || delivery._id;
    if (delivery.pickup?.location) {
      markers.push({
        id: `${delivery._id}-pickup`,
        position: delivery.pickup.location,
        title: `Pickup · ${prefix}`,
        label: "P",
        variant: "pickup",
      });
    }
    if (delivery.destination?.location) {
      markers.push({
        id: `${delivery._id}-destination`,
        position: delivery.destination.location,
        title: `Destination · ${prefix}`,
        label: "D",
        variant: "destination",
      });
    }

    const location =
      liveLocations[delivery._id] || delivery.liveLocation;
    if (delivery.status === "In Transit" && location) {
      markers.push({
        id: `${delivery._id}-agent`,
        position: location,
        title: `Agent · ${prefix}`,
        variant: "vehicle",
      });
    }
  });

  const mapCenter = routeOrigin || markers[0]?.position || undefined;

  return (
    <div className="live-delivery-map">
      {socketError && (
        <p className="live-delivery-map-error" role="status">
          {socketError}
        </p>
      )}
      <Maps
        className={className}
        markers={markers}
        center={mapCenter}
        zoom={mapCenter ? 13 : 5}
        route={
          routeOrigin && routeDestination
            ? { origin: routeOrigin, destination: routeDestination }
            : null
        }
      />
    </div>
  );
}

export default LiveDeliveryMap;
