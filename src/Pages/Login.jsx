
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./Register.css";
import "./Login.css";
import signupDeliveryImage from "../assets/signup-delivery.png";

function Login() {
  const navigate = useNavigate();
  const googleButtonRef = useRef(null);
  const googleCallbackRef = useRef(null);

  const [credentials, setCredentials] = useState({
    username: "",
    password: "",
    rememberMe: false,
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState("");
  const [googleAccountRole, setGoogleAccountRole] = useState("Customer");
  const googleClientId = process.env.REACT_APP_GOOGLE_CLIENT_ID;

  const handleGoogleCredential = useCallback(async (credential) => {
    setGoogleLoading(true);
    setGoogleError("");
    try {
      const apiBaseUrl = (process.env.REACT_APP_API_URL || "http://localhost:5000")
        .replace(/\/$/, "");
      const response = await fetch(`${apiBaseUrl}/api/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credential,
          requestedRole: googleAccountRole,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Google sign-in failed.");
      }

      const storage = credentials.rememberMe ? localStorage : sessionStorage;
      storage.setItem("deliveryToken", data.token);
      storage.setItem("deliveryUser", JSON.stringify(data.user));
      if (data.user.role === "Admin") {
        navigate("/admin/dashboard");
      } else if (data.user.role === "Agent") {
        navigate("/agent/dashboard");
      } else {
        navigate("/customer/dashboard");
      }
    } catch (googleLoginError) {
      setGoogleError(
        googleLoginError.message || "Unable to complete Google sign-in."
      );
    } finally {
      setGoogleLoading(false);
    }
  }, [credentials.rememberMe, googleAccountRole, navigate]);

  googleCallbackRef.current = handleGoogleCredential;

  useEffect(() => {
    if (!googleClientId) return undefined;
    let active = true;
    let initialized = false;
    let retryTimer;
    let script = document.querySelector("script[data-deliverytrack-google]");

    const initializeGoogleButton = () => {
      if (
        !active ||
        initialized ||
        !window.google?.accounts?.id ||
        !googleButtonRef.current
      ) {
        return false;
      }
      initialized = true;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: (response) =>
          googleCallbackRef.current?.(response.credential),
      });
      window.google.accounts.id.renderButton(googleButtonRef.current, {
        theme: "outline",
        size: "large",
        shape: "rectangular",
        text: "continue_with",
        width: Math.min(
          320,
          googleButtonRef.current.parentElement?.clientWidth || 320
        ),
      });
      return true;
    };

    if (!initializeGoogleButton()) {
      if (!script) {
        script = document.createElement("script");
        script.src = "https://accounts.google.com/gsi/client";
        script.async = true;
        script.defer = true;
        script.dataset.deliverytrackGoogle = "true";
        document.head.appendChild(script);
      }
      script.addEventListener("load", initializeGoogleButton);
      retryTimer = window.setInterval(() => {
        if (initializeGoogleButton()) window.clearInterval(retryTimer);
      }, 100);
    }

    return () => {
      active = false;
      script?.removeEventListener("load", initializeGoogleButton);
      window.clearInterval(retryTimer);
    };
  }, [googleClientId]);

  const handleChange = (e) => {
    const { name, value, checked, type } = e.target;

    setCredentials((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));

    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        "http://localhost:5000/api/auth/login",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(credentials),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Login failed.");
      }

      // Store token according to Remember Me selection.
      if (credentials.rememberMe) {
        localStorage.setItem("deliveryToken", data.token);
        localStorage.setItem(
          "deliveryUser",
          JSON.stringify(data.user)
        );
      } else {
        sessionStorage.setItem("deliveryToken", data.token);
        sessionStorage.setItem(
          "deliveryUser",
          JSON.stringify(data.user)
        );
      }

      // Redirect based on the role returned by MongoDB.
      if (data.user.role === "Admin") {
        navigate("/admin/dashboard");
      } else if (data.user.role === "Agent") {
        navigate("/agent/dashboard");
      } else if (data.user.role === "Customer") {
        navigate("/customer/dashboard");
      } else {
        setError("Unrecognised account role.");
      }
    } catch (err) {
      setError(err.message || "Unable to connect to the server.");
    } finally {
      setLoading(false);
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
                YOUR DELIVERY COMPANION
              </span>

              <h1>
                Welcome
                <br />
                <span>back.</span>
              </h1>

              <p>
                Your deliveries are just a click away.
                Sign in to track orders, monitor journeys
                and manage your deliveries.
              </p>

              <div className="delivery-image">
                <img
                  src={signupDeliveryImage}
                  alt="Delivery service illustration"
                  />
              </div>

              <div className="visual-footer">
                <span className="live-dot"></span>
                Your journey, always connected
              </div>
            </div>

            <div className="visual-bottom">
              © 2026 DeliveryTrack. All rights reserved.
            </div>
          </aside>

          {/* LOGIN FORM */}
          <section className="login-form-section">
            <div className="login-heading">
              <span className="form-eyebrow">
                ACCOUNT ACCESS
              </span>

              <h2>Sign in to your account</h2>

              <p>Enter your credentials to continue.</p>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="login-input-group">
                <label>Email or Username</label>

                <input
                  type="text"
                  name="username"
                  placeholder="Enter your email or username"
                  value={credentials.username}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="login-input-group">
                <label>Password</label>

                <input
                  type="password"
                  name="password"
                  placeholder="Enter your password"
                  value={credentials.password}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="login-options">
                <label className="remember-option">
                  <input
                    type="checkbox"
                    name="rememberMe"
                    checked={credentials.rememberMe}
                    onChange={handleChange}
                  />
                  Remember me
                </label>

                <Link className="login-recovery-note" to="/forgot-password">
                  Forgot password?
                </Link>
              </div>

              {error && (
                <p className="login-error" role="alert">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="login-submit"
                disabled={loading}
              >
                {loading ? "Signing in..." : "Sign In"}
                {!loading && <span>→</span>}
              </button>

              <div className="login-divider">
                <span>OR CONTINUE WITH GOOGLE</span>
              </div>
              {googleClientId ? (
                <>
                  <div
                    className="role-container google-role-container"
                    role="group"
                    aria-labelledby="google-role-label"
                  >
                    <span className="role-label" id="google-role-label">
                      Choose a role for a new Google account
                    </span>
                    <p className="role-help">
                      Existing accounts keep their saved role. Admin access
                      cannot be selected here.
                    </p>
                    <div className="role-options">
                      {["Customer", "Agent"].map((role) => (
                        <label
                          key={role}
                          className={`role-option ${
                            googleAccountRole === role ? "selected" : ""
                          }`}
                        >
                          <input
                            type="radio"
                            name="googleAccountRole"
                            value={role}
                            checked={googleAccountRole === role}
                            disabled={googleLoading}
                            onChange={(event) =>
                              setGoogleAccountRole(event.target.value)
                            }
                          />
                          <span>{role}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div
                    className={`google-signin-button${googleLoading ? " is-loading" : ""}`}
                    ref={googleButtonRef}
                    aria-label="Sign in with Google"
                  />
                  <p className="google-signin-note">
                    Agent accounts must complete profile and verification
                    details for administrator review.
                  </p>
                  {googleLoading && (
                    <p className="google-signin-status" role="status">
                      Signing in with Google...
                    </p>
                  )}
                  {googleError && (
                    <p className="login-error" role="alert">{googleError}</p>
                  )}
                </>
              ) : (
                <p className="google-signin-note">
                  Google sign-in will appear after OAuth is configured.
                </p>
              )}

              <div className="login-divider">
                <span>NEW TO DELIVERYTRACK?</span>
              </div>

              <Link to="/register" className="signup-redirect">
                Create an Account
              </Link>

              <p className="login-footer-text">
                By continuing, you agree to our Terms
                and Privacy Policy.
              </p>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}

export default Login;
