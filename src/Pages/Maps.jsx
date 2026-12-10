import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  APIProvider,
  AdvancedMarker,
  Circle,
  ControlPosition,
  Map as GoogleMap,
  MapControl,
  Polyline,
  useMapsLibrary,
} from "@vis.gl/react-google-maps";
import "./Maps.css";

const API_KEY = process.env.REACT_APP_GOOGLE_MAPS_API_KEY;
const DEFAULT_CENTER = { lat: 22.3511, lng: 78.6677 };

function getAddressComponent(components, type) {
  const component = components.find((item) => item.types?.includes(type));
  return component?.longText || component?.long_name || "";
}

function addressFromComponents(components, formattedAddress = "") {
  const streetNumber = getAddressComponent(components, "street_number");
  const route = getAddressComponent(components, "route");
  const firstAddressLine =
    [streetNumber, route].filter(Boolean).join(" ") ||
    formattedAddress.split(",")[0]?.trim() ||
    "";

  return {
    address1: firstAddressLine,
    address2:
      getAddressComponent(components, "sublocality_level_1") ||
      getAddressComponent(components, "neighborhood"),
    address3: "",
    city:
      getAddressComponent(components, "locality") ||
      getAddressComponent(components, "postal_town") ||
      getAddressComponent(components, "administrative_area_level_2"),
    state: getAddressComponent(components, "administrative_area_level_1"),
    country: getAddressComponent(components, "country"),
    zipCode: getAddressComponent(components, "postal_code"),
  };
}

function Maps({
  center = DEFAULT_CENTER,
  zoom = 5,
  markers = [],
  className = "",
  route = null,
  selectionMode = false,
  selectionTarget = "pickup",
  onLocationSelected,
  countryCode = "IN",
}) {
  if (!API_KEY) {
    return (
      <div className={`shared-map map-config-error ${className}`} role="alert">
        Google Maps is not configured. Set REACT_APP_GOOGLE_MAPS_API_KEY in
        the client .env.local file.
      </div>
    );
  }

  return (
    <div className={`shared-map ${className}`}>
      <APIProvider apiKey={API_KEY}>
        <InteractiveMap
          center={center}
          zoom={zoom}
          markers={markers}
          route={route}
          selectionMode={selectionMode}
          selectionTarget={selectionTarget}
          onLocationSelected={onLocationSelected}
          countryCode={countryCode}
        />
      </APIProvider>
    </div>
  );
}

function InteractiveMap({
  center,
  zoom,
  markers,
  route,
  selectionMode,
  selectionTarget,
  onLocationSelected,
  countryCode,
}) {
  const placesLibrary = useMapsLibrary("places");
  const geocodingLibrary = useMapsLibrary("geocoding");
  const routesLibrary = useMapsLibrary("routes");
  const searchControlRef = useRef(null);
  const lastRouteRequest = useRef(null);
  const latestRouteDestination = useRef(route?.destination || null);
  const geocoder = useMemo(
    () => (geocodingLibrary ? new geocodingLibrary.Geocoder() : null),
    [geocodingLibrary]
  );
  const centerLat = center.lat;
  const centerLng = center.lng;
  const routeOriginLat = route?.origin?.lat;
  const routeOriginLng = route?.origin?.lng;
  const routeDestinationLat = route?.destination?.lat;
  const routeDestinationLng = route?.destination?.lng;
  const [mapCenter, setMapCenter] = useState(center);
  const [mapZoom, setMapZoom] = useState(zoom);
  const [locationError, setLocationError] = useState("");
  const [currentLocation, setCurrentLocation] = useState(null);
  const [routePath, setRoutePath] = useState([]);
  const [routeError, setRouteError] = useState("");

  useEffect(() => {
    setMapCenter({ lat: centerLat, lng: centerLng });
    setMapZoom(zoom);
  }, [centerLat, centerLng, zoom]);

  useEffect(() => {
    const origin =
      routeOriginLat == null || routeOriginLng == null
        ? null
        : { lat: routeOriginLat, lng: routeOriginLng };
    const destination =
      routeDestinationLat == null || routeDestinationLng == null
        ? null
        : { lat: routeDestinationLat, lng: routeDestinationLng };
    latestRouteDestination.current = destination;
    if (!origin || !destination || !routesLibrary) {
      setRoutePath([]);
      setRouteError("");
      return;
    }

    const previousRequest = lastRouteRequest.current;
    const movedMeters = previousRequest
      ? getDistanceMeters(previousRequest.origin, origin)
      : Number.POSITIVE_INFINITY;
    const destinationChanged =
      !previousRequest ||
      getDistanceMeters(previousRequest.destination, destination) > 20;
    if (
      previousRequest &&
      !destinationChanged &&
      movedMeters < 500 &&
      Date.now() - previousRequest.requestedAt < 60000
    ) {
      return;
    }

    lastRouteRequest.current = {
      origin,
      destination,
      requestedAt: Date.now(),
    };
    setRouteError("");

    routesLibrary.Route.computeRoutes({
      origin,
      destination,
      travelMode: "DRIVING",
      fields: ["path"],
    })
      .then(({ routes: computedRoutes }) => {
        const latestDestination = latestRouteDestination.current;
        if (
          !latestDestination ||
          getDistanceMeters(latestDestination, destination) > 20
        ) {
          return;
        }
        const path = computedRoutes?.[0]?.path;
        if (path?.length) {
          setRoutePath(path);
          setRouteError("");
        } else {
          setRoutePath([]);
          setRouteError("No driving route was found for this delivery.");
        }
      })
      .catch(() => {
        const latestDestination = latestRouteDestination.current;
        if (
          latestDestination &&
          getDistanceMeters(latestDestination, destination) <= 20
        ) {
          setRoutePath([]);
          setRouteError(
            "Road routes are unavailable. Enable the Google Routes API and billing for this Maps key."
          );
        }
      });
  }, [
    routeDestinationLat,
    routeDestinationLng,
    routeOriginLat,
    routeOriginLng,
    routesLibrary,
  ]);

  const panTo = useCallback((position) => {
    setMapCenter(position);
    setMapZoom(16);
  }, []);

  const selectCoordinates = useCallback(
    async (position) => {
      setLocationError("");
      let location = {
        position,
        placeId: "",
        formattedAddress: `${position.lat.toFixed(6)}, ${position.lng.toFixed(6)}`,
        address: null,
      };

      if (geocoder) {
        try {
          const response = await geocoder.geocode({ location: position });
          const result = response.results?.[0];
          if (result) {
            location = {
              ...location,
              placeId: result.place_id || "",
              formattedAddress: result.formatted_address,
              address: addressFromComponents(
                result.address_components,
                result.formatted_address
              ),
            };
          } else {
            setLocationError(
              "No address was found for this point. Enter the address in the fields below."
            );
          }
        } catch {
          setLocationError(
            "Address lookup failed. The map point is selected; enter the address in the fields below."
          );
        }
      } else {
        setLocationError(
          "Address lookup is unavailable. The map point is selected; enter the address in the fields below."
        );
      }

      panTo(position);
      onLocationSelected?.(location);
    },
    [geocoder, onLocationSelected, panTo]
  );

  const selectPlace = useCallback(
    async (placePrediction) => {
      try {
        const place = placePrediction.toPlace();
        await place.fetchFields({
          fields: ["formattedAddress", "location", "addressComponents", "id"],
        });

        if (!place.location) {
          throw new Error("The selected place has no map coordinates.");
        }

        const position = {
          lat: place.location.lat(),
          lng: place.location.lng(),
        };
        panTo(position);
        setLocationError("");
        onLocationSelected?.({
          position,
          placeId: place.id || "",
          formattedAddress: place.formattedAddress || "",
          address: addressFromComponents(
            place.addressComponents || [],
            place.formattedAddress || ""
          ),
        });
      } catch (error) {
        setLocationError(error.message || "Unable to use that place.");
      }
    },
    [onLocationSelected, panTo]
  );

  useEffect(() => {
    if (!selectionMode || !placesLibrary || !searchControlRef.current) {
      return undefined;
    }

    const autocomplete = new placesLibrary.PlaceAutocompleteElement();
    autocomplete.placeholder = `Search for ${selectionTarget} address`;
    if (countryCode) autocomplete.includedRegionCodes = [countryCode];

    const handlePlaceSelect = (event) => {
      selectPlace(event.placePrediction);
    };

    autocomplete.addEventListener("gmp-select", handlePlaceSelect);
    searchControlRef.current.replaceChildren(autocomplete);

    return () => {
      autocomplete.removeEventListener("gmp-select", handlePlaceSelect);
      autocomplete.remove();
    };
  }, [countryCode, placesLibrary, selectionMode, selectionTarget, selectPlace]);

  const handleMapClick = useCallback(
    (event) => {
      if (selectionMode && event.detail.latLng) {
        selectCoordinates(event.detail.latLng);
      }
    },
    [selectionMode, selectCoordinates]
  );

  const handleCurrentLocation = () => {
    setLocationError("");
    if (!navigator.geolocation) {
      setLocationError("This browser does not support location access.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const position = { lat: coords.latitude, lng: coords.longitude };
        if (selectionMode) {
          selectCoordinates(position);
          return;
        }
        setCurrentLocation({ ...position, accuracy: coords.accuracy });
        panTo(position);
      },
      (error) => {
        const message =
          error.code === error.PERMISSION_DENIED
            ? "Allow location access in your browser to use your current location."
            : error.code === error.TIMEOUT
            ? "Location lookup timed out. Try again or select a point on the map."
            : "Unable to get your current location. Try selecting a point on the map.";
        setLocationError(message);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  return (
    <GoogleMap
      center={mapCenter}
      zoom={mapZoom}
      onCameraChanged={(event) => {
        setMapCenter(event.detail.center);
        setMapZoom(event.detail.zoom);
      }}
      onClick={handleMapClick}
      mapId={process.env.REACT_APP_GOOGLE_MAP_ID || "DEMO_MAP_ID"}
      gestureHandling="greedy"
    >
      {markers.map((marker) => (
        <AdvancedMarker
          key={marker.id}
          position={marker.position}
          title={marker.title}
          draggable={selectionMode && marker.id === selectionTarget}
          onDragEnd={(event) => {
            if (event.latLng) {
              selectCoordinates(event.latLng.toJSON());
            }
          }}
        >
          {marker.variant === "vehicle" ? (
            <div
              className="maps-vehicle-marker"
              aria-label={marker.title}
              title={marker.title}
            >
              <svg viewBox="0 0 32 32" aria-hidden="true">
                <path d="M4 8h15v12h3l3-6h3v10h-2a3 3 0 0 1-6 0h-7a3 3 0 0 1-6 0H4z" />
                <path d="M22 14h3l2 4h-5z" />
                <circle cx="9" cy="24" r="2" />
                <circle cx="23" cy="24" r="2" />
              </svg>
            </div>
          ) : marker.label ? (
            <div className={`maps-location-marker ${marker.variant || ""}`}>
              <span>{marker.label}</span>
            </div>
          ) : null}
        </AdvancedMarker>
      ))}

      {routePath.length > 1 && (
        <Polyline
          path={routePath}
          strokeColor="#1677ff"
          strokeOpacity={0.85}
          strokeWeight={6}
          zIndex={1}
        />
      )}

      {currentLocation && (
        <>
          <Circle
            center={currentLocation}
            radius={currentLocation.accuracy || 30}
            fillColor="#4285f4"
            fillOpacity={0.12}
            strokeColor="#4285f4"
            strokeOpacity={0.45}
            strokeWeight={1}
          />
          <AdvancedMarker
            position={currentLocation}
            title="Your current location"
            zIndex={1000}
          >
            <span className="maps-current-location-dot" />
          </AdvancedMarker>
        </>
      )}

      {!selectionMode && (
        <MapControl position={ControlPosition.RIGHT_TOP}>
          <div className="maps-locate-control">
            <button
              type="button"
              aria-label="Show my current location"
              title="Show my current location"
              onClick={handleCurrentLocation}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 2v3m0 14v3M2 12h3m14 0h3" />
                <circle cx="12" cy="12" r="6" />
                <circle cx="12" cy="12" r="1" />
              </svg>
            </button>
            {locationError && (
              <p className="maps-picker-error" role="alert">
                {locationError}
              </p>
            )}
            {routeError && (
              <p className="maps-picker-error maps-route-error" role="status">
                {routeError}
              </p>
            )}
          </div>
        </MapControl>
      )}

      {selectionMode && (
        <MapControl position={ControlPosition.TOP_LEFT}>
          <div className="maps-picker-controls">
            <div ref={searchControlRef} className="maps-place-search" />
            <button type="button" onClick={handleCurrentLocation}>
              Use current location
            </button>
            <span>Click the map or drag the active marker to adjust it.</span>
            {locationError && (
              <p className="maps-picker-error" role="alert">
                {locationError}
              </p>
            )}
            {routeError && (
              <p className="maps-picker-error maps-route-error" role="status">
                {routeError}
              </p>
            )}
          </div>
        </MapControl>
      )}
    </GoogleMap>
  );
}

function getDistanceMeters(first, second) {
  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const latitudeDifference = toRadians(second.lat - first.lat);
  const longitudeDifference = toRadians(second.lng - first.lng);
  const firstLatitude = toRadians(first.lat);
  const secondLatitude = toRadians(second.lat);
  const haversine =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(firstLatitude) *
      Math.cos(secondLatitude) *
      Math.sin(longitudeDifference / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

export default Maps;