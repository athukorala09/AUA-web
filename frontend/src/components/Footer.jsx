import { Link } from "react-router-dom";
import withTranslate from "../i18n/withTranslate";

function FooterBase({ tagline = "Where imagination meets words." }) {
  return (
    <footer className="footer">
      <h2 className="notranslate" translate="no">AUA</h2>
      <p>{tagline}</p>
      <span>© 2026 AUA. All rights reserved.</span>

      <Link to="/admin" className="footer-admin-link">
        Admin Login
      </Link>
    </footer>
  );
}

const Footer = withTranslate(FooterBase);

export default Footer;
