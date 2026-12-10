import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import "./ResetPassword.css";

const API_BASE_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage("");
    setError("");
    if (password !== confirmation) {
      setError("The passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Unable to reset your password.");
      }
      setMessage(result.message);
      setPassword("");
      setConfirmation("");
    } catch (resetError) {
      setError(resetError.message || "Unable to reset your password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="register-page password-reset-page">
      <main className="register-wrapper">
        <section className="password-reset-card">
          <span className="form-eyebrow">ACCOUNT RECOVERY</span>
          <h1>Choose a new password</h1>
          <p>Your reset link expires 15 minutes after it was requested.</p>
          {!token ? (
            <p className="reset-error" role="alert">
              This reset link is missing or invalid. Request a new one.
            </p>
          ) : (
            <form onSubmit={handleSubmit}>
              <label htmlFor="new-password">New password</label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                minLength={10}
                maxLength={128}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              <label htmlFor="confirm-new-password">Confirm password</label>
              <input
                id="confirm-new-password"
                type="password"
                autoComplete="new-password"
                minLength={10}
                maxLength={128}
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                required
              />
              {message && <p className="reset-success" role="status">{message}</p>}
              {error && <p className="reset-error" role="alert">{error}</p>}
              <button type="submit" className="login-submit" disabled={loading}>
                {loading ? "Updating..." : "Update password"}
              </button>
            </form>
          )}
          <Link to="/login" className="reset-back-link">Back to sign in</Link>
        </section>
      </main>
    </div>
  );
}

export default ResetPassword;
