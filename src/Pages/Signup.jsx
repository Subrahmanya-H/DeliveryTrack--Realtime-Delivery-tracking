
import { Link } from "react-router-dom";
import signupDeliveryImage from "../assets/signup-delivery.png";
import "./Register.css";
import "./Signup.css";

function Signup() {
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
                Your deliveries.
                <br />
                <span>Your control.</span>
              </h1>

              <p>
                Experience a smarter way to manage deliveries.
                Track shipments and stay connected with
                every journey.
              </p>

              <div className="delivery-image signup-delivery-image">
                <img
                  src={signupDeliveryImage}
                  alt="Delivery service illustration"
                />
              </div>

              <div className="visual-footer">
                <span className="live-dot"></span>
                Everything connected, in real time
              </div>

            </div>

            <div className="visual-bottom">
              © 2026 DeliveryTrack. All rights reserved.
            </div>

          </aside>

          {/* SIGNUP CHOICE PANEL */}
          <section className="signup-form-section">

            <div className="signup-content">

              <span className="form-eyebrow">
                GET STARTED
              </span>

              <h2>SIGN UP</h2>

              <p>
                Welcome to DeliveryTrack!
                Choose an option to continue.
              </p>

              <div className="signup-choice">

                <Link to="/register" className="choice-card">

                  <div className="choice-icon">
                    <span>+</span>
                  </div>

                  <div>
                    <h3>Register</h3>
                    <p>Create a new account and get started.</p>
                  </div>

                  <span className="choice-arrow">→</span>

                </Link>

                <Link to="/login" className="choice-card">

                  <div className="choice-icon login-icon">
                    <span>↗</span>
                  </div>

                  <div>
                    <h3>Login</h3>
                    <p>Already registered? Sign in here.</p>
                  </div>

                  <span className="choice-arrow">→</span>

                </Link>

              </div>

              <div className="signup-bottom">
                Secure access to your delivery management platform.
              </div>

            </div>

          </section>

        </div>

      </main>

    </div>
  );
}

export default Signup;
