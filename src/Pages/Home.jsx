import { useState } from "react";
import { Link } from "react-router-dom";
import Hamburger from "../components/hamburger";
import "./Home.css";

const serviceCards = [
  {
    number: "01",
    icon: "⌖",
    title: "Live delivery visibility",
    description:
      "See delivery progress and agent location updates in one clear, real-time view.",
  },
  {
    number: "02",
    icon: "⇄",
    title: "One connected workflow",
    description:
      "Coordinate customers, approved delivery agents, and administrators from request to arrival.",
  },
  {
    number: "03",
    icon: "◷",
    title: "Updates that matter",
    description:
      "Keep everyone informed as a delivery is confirmed, accepted, picked up, and completed.",
  },
];

function Home() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="marketing-site">
      <header className={`marketing-header${mobileMenuOpen ? " mobile-open" : ""}`}>
        <Link className="marketing-brand" to="/" aria-label="DeliveryTrack home">
          <span className="marketing-brand-mark">DT</span>
          <span>Delivery<span>Track</span></span>
        </Link>
        <Hamburger
          open={mobileMenuOpen}
          onClick={() => setMobileMenuOpen((open) => !open)}
        />
        <nav
          className="marketing-nav"
          aria-label="Main navigation"
          onClick={() => setMobileMenuOpen(false)}
        >
          <a href="#home">Home</a>
          <a href="#services">Services</a>
          <a href="#how-it-works">How it works</a>
          <a href="#about">About</a>
        </nav>
        <div className="marketing-actions" onClick={() => setMobileMenuOpen(false)}>
          <Link className="marketing-login" to="/login">Sign in</Link>
          <Link className="marketing-button marketing-button-small" to="/register">
            Get started <span aria-hidden="true">→</span>
          </Link>
        </div>
      </header>

      <main>
        <section className="marketing-hero" id="home">
          <div className="marketing-hero-shade" />
          <div className="marketing-hero-content">
            <p className="marketing-eyebrow"><span /> DELIVERY, MADE VISIBLE</p>
            <h1>Every delivery.<br />A clearer journey.</h1>
            <p className="marketing-hero-copy">
              A smarter way to request, manage, and follow deliveries — from
              pickup to the moment they arrive.
            </p>
            <div className="marketing-hero-actions">
              <Link className="marketing-button" to="/register">
                Create your account <span aria-hidden="true">→</span>
              </Link>
              <a className="marketing-text-link" href="#services">
                Explore the platform <span aria-hidden="true">↓</span>
              </a>
            </div>
            <div className="marketing-hero-note">
              <span className="marketing-live-dot" />
              Real-time tracking for the deliveries that move your day
            </div>
          </div>
          <div className="marketing-hero-caption">
            <span>BUILT FOR BETTER DELIVERY EXPERIENCES</span>
            <span>01 / 03</span>
          </div>
        </section>

        <section className="marketing-intro" id="about">
          <div>
            <p className="marketing-eyebrow marketing-eyebrow-dark">THE DELIVERYTRACK DIFFERENCE</p>
            <h2>Logistics that feel<br />a little more connected.</h2>
          </div>
          <p>
            DeliveryTrack brings delivery requests, agent assignments, and live
            progress together in one straightforward platform. Less guesswork
            for customers. More clarity for the people moving every parcel.
          </p>
        </section>

        <section className="marketing-services" id="services">
          <div className="marketing-section-heading">
            <div>
              <p className="marketing-eyebrow marketing-eyebrow-dark">ONE PLATFORM, THREE ADVANTAGES</p>
              <h2>From the first request<br />to the final handoff.</h2>
            </div>
            <Link to="/signup" className="marketing-outline-link">
              See how to get started <span aria-hidden="true">↗</span>
            </Link>
          </div>
          <div className="marketing-card-grid">
            {serviceCards.map((card) => (
              <article className="marketing-service-card" key={card.number}>
                <div className="marketing-card-topline">
                  <span>{card.number}</span>
                  <span className="marketing-card-icon" aria-hidden="true">{card.icon}</span>
                </div>
                <h3>{card.title}</h3>
                <p>{card.description}</p>
                <a href="#how-it-works" aria-label={`Learn about ${card.title}`}>
                  Learn more <span aria-hidden="true">→</span>
                </a>
              </article>
            ))}
          </div>
        </section>

        <section className="marketing-how" id="how-it-works">
          <div className="marketing-how-copy">
            <p className="marketing-eyebrow">HOW IT WORKS</p>
            <h2>Good delivery starts<br />with a clear view.</h2>
            <p>
              Create a delivery request, let an approved agent take the
              assignment, and follow each milestone from your dashboard.
            </p>
            <Link className="marketing-button" to="/register">
              Start with DeliveryTrack <span aria-hidden="true">→</span>
            </Link>
          </div>
          <div className="marketing-steps">
            <article><span>01</span><div><h3>Request</h3><p>Share pickup, destination, and parcel details.</p></div></article>
            <article><span>02</span><div><h3>Assign</h3><p>An approved agent accepts and plans the delivery.</p></div></article>
            <article><span>03</span><div><h3>Track</h3><p>Follow live status updates through delivery completion.</p></div></article>
          </div>
        </section>
      </main>

      <footer className="marketing-footer">
        <div className="marketing-footer-main">
          <div>
            <Link className="marketing-brand marketing-footer-brand" to="/">
              <span className="marketing-brand-mark">DT</span>
              <span>Delivery<span>Track</span></span>
            </Link>
            <p>Making every delivery easier to follow.</p>
          </div>
          <div className="marketing-footer-links">
            <a href="#services">Services</a>
            <a href="#how-it-works">How it works</a>
            <Link to="/signup">Sign up</Link>
            <Link to="/login">Sign in</Link>
          </div>
        </div>
        <div className="marketing-footer-bottom">
          <span>© {new Date().getFullYear()} DeliveryTrack. All rights reserved.</span>
          <span>Deliver with confidence.</span>
        </div>
      </footer>
    </div>
  );
}

export default Home;
