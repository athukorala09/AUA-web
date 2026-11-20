
import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Feather, Menu, X } from "lucide-react";
import LanguageSelector from "./LanguageSelector";
import { DarkModeToggle } from "../theme/ThemeProvider";

function Navbar() {
  const [isOpen, setIsOpen] = useState(false);

  const closeMenu = () => {
    setIsOpen(false);
  };

  return (
    <header className="navbar">
      <div className="navbar-container">

        <Link to="/" className="logo" onClick={closeMenu}>
          <Feather size={28} />
          <span className="notranslate" translate="no">AUA</span>
        </Link>

        <button
          className="menu-toggle"
          onClick={() => setIsOpen(!isOpen)}
          aria-label="Toggle navigation"
          aria-expanded={isOpen}
        >
          {isOpen ? <X size={26} /> : <Menu size={26} />}
        </button>

        <nav className={`nav-links ${isOpen ? "active" : ""}`}>

          <NavLink to="/" end onClick={closeMenu}>
            Home
          </NavLink>

          <NavLink to="/poems" onClick={closeMenu}>
            Poems
          </NavLink>

          <NavLink to="/novels" onClick={closeMenu}>
            Novels
          </NavLink>

          <NavLink to="/quotes" onClick={closeMenu}>
            Quotes
          </NavLink>

          <NavLink to="/about" onClick={closeMenu}>
            About Me
          </NavLink>

          <NavLink to="/feedback" onClick={closeMenu}>
            Feedback
          </NavLink>

        </nav>

        <div className="navbar-actions">
          <LanguageSelector />
          <DarkModeToggle />
        </div>
      </div>
    </header>
  );
}

export default Navbar;
