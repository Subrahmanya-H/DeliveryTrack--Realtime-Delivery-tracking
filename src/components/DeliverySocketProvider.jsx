import { createContext, useContext, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { io } from "socket.io-client";

const DeliverySocketContext = createContext(null);
const API_BASE_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

function getToken() {
  return (
    localStorage.getItem("deliveryToken") ||
    sessionStorage.getItem("deliveryToken")
  );
}

export function DeliverySocketProvider({ children }) {
  const { pathname } = useLocation();
  const token = getToken();
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    if (!token) {
      setSocket(null);
      return undefined;
    }

    const connection = io(API_BASE_URL, {
      auth: { token },
      autoConnect: false,
    });
    setSocket(connection);
    connection.connect();

    return () => {
      connection.disconnect();
      setSocket((current) => (current === connection ? null : current));
    };
  }, [pathname, token]);

  return (
    <DeliverySocketContext.Provider value={socket}>
      {children}
    </DeliverySocketContext.Provider>
  );
}

export function useDeliverySocket() {
  return useContext(DeliverySocketContext);
}
