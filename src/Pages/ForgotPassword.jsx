import { useState } from "react";
import { Link } from "react-router-dom";
import "./ResetPassword.css";

const API_BASE_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Unable to request a password reset.");
      }
      setMessage(result.message);
    } catch (requestError) {
      setError(requestError.message || "Unable to request a password reset.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="register-page password-reset-page">
      <main className="register-wrapper">
        <section className="password-reset-card">
          <span className="form-eyebrow">ACCOUNT RECOVERY</span>
          <h1>Forgot your password?</h1>
          <p>Enter your account email and we’ll send a one-time reset link.</p>
          <form onSubmit={handleSubmit}>
            <label htmlFor="reset-email">Email address</label>
            <input
              id="reset-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
            {message && <p className="reset-success" role="status">{message}</p>}
            {error && <p className="reset-error" role="alert">{error}</p>}
            <button type="submit" className="login-submit" disabled={loading}>
              {loading ? "Sending..." : "Send reset link"}
            </button>
          </form>
          <Link to="/login" className="reset-back-link">Back to sign in</Link>
        </section>
      </main>
    </div>
  );
}

export default ForgotPassword;
