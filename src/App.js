
import { BrowserRouter, Routes, Route } from "react-router-dom";

import Login from "./Pages/Login";
import ForgotPassword from "./Pages/ForgotPassword";
import ResetPassword from "./Pages/ResetPassword";
import Register from "./Pages/Register";
import Signup from "./Pages/Signup";
import Home from "./Pages/Home";
import Admin from "./Pages/Admin";
import Customer from "./Pages/Customer";
import Agent from "./Pages/Agent";
import { DeliverySocketProvider } from "./components/DeliverySocketProvider";

function App() {
  return (
    <BrowserRouter>
      <DeliverySocketProvider>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/register" element={<Register />} />
          <Route path="/Admin/dashboard" element={<Admin />} />
          <Route path="/customer/dashboard" element={<Customer />} />
          <Route path="/agent/dashboard" element={<Agent />} />
        </Routes>
      </DeliverySocketProvider>
    </BrowserRouter>
  );
}

export default App;
