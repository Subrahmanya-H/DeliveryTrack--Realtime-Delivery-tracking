import "./hamburger.css";

function Hamburger({ open, onClick }) {
  return (
    <button
      type="button"
      className={`mobile-menu-toggle${open ? " is-open" : ""}`}
      aria-label={open ? "Close navigation menu" : "Open navigation menu"}
      aria-expanded={open}
      onClick={onClick}
    >
      <span />
      <span />
      <span />
    </button>
  );
}

export default Hamburger;