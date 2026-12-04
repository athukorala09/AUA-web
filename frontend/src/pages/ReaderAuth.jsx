import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Lock, Mail, UserRound } from "lucide-react";

import { useReaderAuth } from "../auth/ReaderAuthContext";
import Footer from "../components/Footer";

function ReaderAuth({ mode }) {
  const { login, register } = useReaderAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isRegister = mode === "register";
  const redirect =
    new URLSearchParams(location.search).get("redirect") || "/bookmarks";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const switchUrl = `/reader/${isRegister ? "login" : "register"}?redirect=${encodeURIComponent(redirect)}`;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      if (isRegister) {
        await register({ name, email, password });
      } else {
        await login({ email, password });
      }

      navigate(redirect, { replace: true });
    } catch (err) {
      setError(err.message || "Unable to continue. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bookmarks-page reader-auth-page">
      <div className="bookmarks-header">
        <div>
          <span className="novel-label">
            <UserRound size={16} />
            READER ACCOUNT
          </span>
          <h1 className="bookmarks-title">
            {isRegister ? "Create your account" : "Welcome back"}
          </h1>
          <p className="bookmarks-subtitle">
            Sign in to save your place in every novel you read.
          </p>
        </div>

        <Link to="/" className="back-home">
          <ArrowLeft size={17} />
          Back Home
        </Link>
      </div>

      <form className="admin-card reader-auth-card" onSubmit={handleSubmit}>
        {error && <p className="admin-error">{error}</p>}

        {isRegister && (
          <label className="admin-field">
            <span>Name</span>
            <div className="admin-input">
              <UserRound size={17} />
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Your name"
                autoComplete="name"
                maxLength={80}
                required
              />
            </div>
          </label>
        )}

        <label className="admin-field">
          <span>Email</span>
          <div className="admin-input">
            <Mail size={17} />
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              maxLength={120}
              required
            />
          </div>
        </label>

        <label className="admin-field">
          <span>Password</span>
          <div className="admin-input">
            <Lock size={17} />
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={
                isRegister ? "At least 8 characters" : "Enter your password"
              }
              autoComplete={isRegister ? "new-password" : "current-password"}
              minLength={isRegister ? 8 : undefined}
              maxLength={128}
              required
            />
          </div>
        </label>

        <button
          type="submit"
          className="admin-login-btn"
          disabled={saving}
        >
          {saving
            ? "Please wait..."
            : isRegister
              ? "Create Account"
              : "Sign In"}
        </button>

        <p className="reader-auth-switch">
          {isRegister ? "Already have an account? " : "New to AUA? "}
          <Link to={switchUrl}>{isRegister ? "Sign in" : "Create an account"}</Link>
        </p>
      </form>

      <Footer tagline="Stories that stay in your heart." />
    </div>
  );
}

export default ReaderAuth;
