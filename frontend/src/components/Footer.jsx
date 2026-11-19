
import { Link } from "react-router-dom";

function Footer({ tagline = "Where imagination meets words." }) {
  return (
    <footer className="footer">
      <h2>AUA</h2>
      <p>{tagline}</p>
      <span>© 2026 AUA. All rights reserved.</span>

      <Link to="/admin" className="footer-admin-link">
        Admin Login
      </Link>
    </footer>
  );
}

export default Footer;
