
import { useState } from "react";
import { Link } from "react-router-dom";
import "./Register.css";
import signupDeliveryImage from "../assets/signup-delivery.png";

function Register() {
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    address1: "",
    address2: "",
    address3: "",
    city: "",
    state: "",
    country: "",
    zipCode: "",
    username: "",
    password: "",
    confirmPassword: "",
    role: "Customer",
    gpsConsent: false,
    notABot: false,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState("");
  const [submitError, setSubmitError] = useState(false);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitMessage("");

    if (formData.password !== formData.confirmPassword) {
      setSubmitError(true);
      setSubmitMessage("Passwords do not match.");
      return;
    }

    if (!formData.gpsConsent || !formData.notABot) {
      setSubmitError(true);
      setSubmitMessage("Please accept GPS tracking and verify you are not a bot.");
      return;
    }

    setIsSubmitting(true);
    setSubmitError(false);

    try {
      const apiBaseUrl = (process.env.REACT_APP_API_URL || "http://localhost:5000")
        .replace(/\/$/, "");
      const registrationData = { ...formData };
      delete registrationData.confirmPassword;
      delete registrationData.notABot;
      const response = await fetch(`${apiBaseUrl}/api/users/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(registrationData),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Registration failed. Please try again.");
      }

      setSubmitMessage(result.message || "Account created successfully.");
      setFormData((previous) => ({
        ...previous,
        password: "",
        confirmPassword: "",
      }));
    } catch (error) {
      setSubmitError(true);
      setSubmitMessage(error.message || "Could not connect to the registration service.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="register-page">

      <main className="register-wrapper">

        <div className="register-card">

          {/* LEFT VISUAL PANEL */}
          <aside className="register-visual">

            <div className="visual-top">
              <span className="brand-mark">DT</span>
              <span>DeliveryTrack</span>
            </div>

            <div className="visual-content">
              <span className="visual-tag">
                SMART LOGISTICS PLATFORM
              </span>

              <h1>
                Every delivery.
                <br />
                Every mile.
                <br />
                <span>In real time.</span>
              </h1>

              <p>
                Manage your deliveries, monitor live locations
                and stay connected throughout every journey.
              </p>

              <div className="delivery-image">
                <img
                                  src={signupDeliveryImage}
                                  alt="Delivery service illustration"
                                />
              </div>

              <div className="visual-footer">
                <span className="live-dot"></span>
                Real-time delivery management
              </div>
            </div>

            <div className="visual-bottom">
              © 2026 DeliveryTrack. All rights reserved.
            </div>

          </aside>

          {/* RIGHT REGISTRATION FORM */}
          <section className="register-form-section">

            <div className="register-heading">
              <span className="form-eyebrow">GET STARTED TODAY</span>

              <h2>Create your account</h2>

              <p>
                Join DeliveryTrack and experience smarter delivery management.
              </p>
            </div>

            <form onSubmit={handleSubmit}>

              {/* PERSONAL DETAILS */}
              <div className="form-section">
                <div className="section-heading">
                  <span className="section-number">01</span>
                  <div>
                    <h3>Personal Information</h3>
                    <p>Tell us a little about yourself.</p>
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-group">
                    <label>First Name</label>
                    <input
                      type="text"
                      name="firstName"
                      placeholder="John"
                      required
                      value={formData.firstName}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="form-group">
                    <label>Last Name</label>
                    <input
                      type="text"
                      name="lastName"
                      placeholder="Doe"
                      required
                      value={formData.lastName}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="form-group">
                    <label>Email Address</label>
                    <input
                      type="email"
                      name="email"
                      placeholder="john@example.com"
                      required
                      value={formData.email}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="form-group">
                    <label>Phone Number</label>
                    <input
                      type="tel"
                      name="phone"
                      placeholder="+91 98765 43210"
                      required
                      value={formData.phone}
                      onChange={handleChange}
                    />
                  </div>
                </div>
              </div>

              {/* ADDRESS DETAILS */}
              <div className="form-section">
                <div className="section-heading">
                  <span className="section-number">02</span>
                  <div>
                    <h3>Delivery Address</h3>
                    <p>Where should we associate your account?</p>
                  </div>
                </div>

                <div className="form-grid single-column">
                  <div className="form-group">
                    <label>Address Line 1</label>
                    <input
                      type="text"
                      name="address1"
                      placeholder="Street address"
                      required
                      value={formData.address1}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="form-group">
                    <label>Address Line 2 <span>Optional</span></label>
                    <input
                      type="text"
                      name="address2"
                      placeholder="Apartment, suite, unit"
                      value={formData.address2}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="form-group">
                    <label>Address Line 3 <span>Optional</span></label>
                    <input
                      type="text"
                      name="address3"
                      placeholder="Landmark or district"
                      value={formData.address3}
                      onChange={handleChange}
                    />
                  </div>
                </div>

                <div className="form-grid address-grid">
                  {[
                    ["city", "City"],
                    ["state", "State / Province"],
                    ["country", "Country"],
                    ["zipCode", "Postal Code"],
                  ].map(([name, label]) => (
                    <div className="form-group" key={name}>
                      <label>{label}</label>
                      <input
                        type="text"
                        name={name}
                        placeholder={label}
                        required
                        value={formData[name]}
                        onChange={handleChange}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* ACCOUNT DETAILS */}
              <div className="form-section">
                <div className="section-heading">
                  <span className="section-number">03</span>
                  <div>
                    <h3>Account Security</h3>
                    <p>Create your login credentials.</p>
                  </div>
                </div>

                <div className="form-grid single-column">
                  <div className="form-group">
                    <label>Username</label>
                    <input
                      type="text"
                      name="username"
                      placeholder="Choose a username"
                      required
                      value={formData.username}
                      onChange={handleChange}
                    />
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-group">
                    <label>Password</label>
                    <input
                      type="password"
                      name="password"
                      placeholder="Enter password"
                      required
                      value={formData.password}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="form-group">
                    <label>Confirm Password</label>
                    <input
                      type="password"
                      name="confirmPassword"
                      placeholder="Confirm password"
                      required
                      value={formData.confirmPassword}
                      onChange={handleChange}
                    />
                  </div>
                </div>

                <div className="role-container">
                  <label className="role-label">Choose your account type</label>
                  <p className="role-help">
                    Customers can request and track deliveries. Agents can apply
                    to deliver and must be approved by an administrator. Admin
                    access is assigned privately and is not available during signup.
                  </p>

                  <div className="role-options">
                    {["Customer", "Agent"].map((role) => (
                      <label
                        key={role}
                        className={`role-option ${
                          formData.role === role ? "selected" : ""
                        }`}
                      >
                        <input
                          type="radio"
                          name="role"
                          value={role}
                          checked={formData.role === role}
                          onChange={handleChange}
                        />
                        <span>{role}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              {/* PERMISSIONS */}
              <div className="permission-box">
                <div className="permission-heading">
                  <span>PRIVACY & VERIFICATION</span>
                  <span className="lock-symbol">✓</span>
                </div>

                <label className="check-row">
                  <input
                    type="checkbox"
                    name="gpsConsent"
                    required
                    checked={formData.gpsConsent}
                    onChange={handleChange}
                  />
                  <span>
                    I consent to GPS access when required for live delivery tracking.
                  </span>
                </label>

                <label className="check-row">
                  <input
                    type="checkbox"
                    name="notABot"
                    required
                    checked={formData.notABot}
                    onChange={handleChange}
                  />
                  <span>I confirm that I am not a bot.</span>
                </label>
              </div>

              {/* SUBMIT */}
              <button type="submit" className="register-submit" disabled={isSubmitting}>
                {isSubmitting ? "Creating Account..." : "Create Account"}
                <span>→</span>
              </button>
              {submitMessage && (
                <p role={submitError ? "alert" : "status"}>{submitMessage}</p>
              )}

              <div className="register-login">
                Already have an account?
                {" "}
                <Link to="/login">Sign in</Link>
              </div>

            </form>
          </section>
        </div>
      </main>
    </div>
  );
}

export default Register;
