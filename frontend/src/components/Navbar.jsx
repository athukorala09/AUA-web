
import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Bookmark, Feather, LogOut, Menu, UserRound, X } from "lucide-react";
import LanguageSelector from "./LanguageSelector";
import { DarkModeToggle } from "../theme/ThemeProvider";
import { useReaderAuth } from "../auth/ReaderAuthContext";

function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const { reader, logout } = useReaderAuth();

  const closeMenu = () => {
    setIsOpen(false);
  };

  const handleSignOut = async () => {
    await logout();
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

          <NavLink to="/about-aua" onClick={closeMenu}>
            About AUA
          </NavLink>

          <NavLink to="/feedback" onClick={closeMenu}>
            Feedback
          </NavLink>

        </nav>

        <div className="navbar-actions">
          <LanguageSelector />

          <div className="reader-actions">
            {reader ? (
              <>
                <NavLink
                  to="/bookmarks"
                  className="reader-bookmark-btn"
                  onClick={closeMenu}
                  title="My Bookmarks"
                >
                  <Bookmark size={15} />
                  <span className="reader-action-label">Bookmark</span>
                </NavLink>

                <button
                  type="button"
                  className="reader-account-btn"
                  onClick={handleSignOut}
                  title="Sign out"
                >
                  <LogOut size={15} />
                  <span className="reader-action-label">
                    {reader.name.split(" ")[0]}
                  </span>
                </button>
              </>
            ) : (
              <Link
                to="/reader/login"
                className="reader-account-btn"
                onClick={closeMenu}
                title="Sign in"
              >
                <UserRound size={15} />
                <span className="reader-action-label">Sign in</span>
              </Link>
            )}
          </div>

          <DarkModeToggle />
        </div>
      </div>
    </header>
  );
}

export default Navbar;
