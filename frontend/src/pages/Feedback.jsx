import { useState } from "react";
import { Mail, MessageSquare, Save } from "lucide-react";

import Footer from "../components/Footer";
import { submitFeedback } from "../api/adminApi";

const emptyForm = {
  name: "",
  email: "",
  message: "",
};

function Feedback() {
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setNotice("");

    try {
      await submitFeedback(form);
      setForm(emptyForm);
      setNotice("Thank you for your feedback.");
    } catch (err) {
      setError(err.message || "Unable to submit feedback.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="feedback-page">
      <section className="feedback-hero">
        <div className="feedback-brand">
          <span className="notranslate" translate="no">
            AUA
          </span>
        </div>

        <span className="feedback-label">
          <MessageSquare size={17} />
          WE WOULD LOVE TO HEAR FROM YOU
        </span>

        <h1>Feedback</h1>

        <p className="feedback-quote">
          <span>
            Share your thoughts, ideas and suggestions. Your feedback helps AUA
            grow.
          </span>
        </p>
      </section>

      <section className="feedback-form-card">
        <h2>Send Feedback</h2>

        <form onSubmit={handleSubmit}>
          {error && <p className="admin-error">{error}</p>}
          {notice && <p className="admin-notice">{notice}</p>}

          <label className="admin-field">
            <span>Name</span>
            <div className="admin-input">
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Your name"
                maxLength={80}
                required
              />
            </div>
          </label>

          <label className="admin-field">
            <span>Email</span>
            <div className="admin-input">
              <Mail size={16} />
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="you@example.com"
                maxLength={120}
                required
              />
            </div>
          </label>

          <label className="admin-field">
            <span>Feedback Message</span>
            <div className="admin-input admin-input-textarea">
              <textarea
                name="message"
                value={form.message}
                onChange={handleChange}
                placeholder="Write your feedback..."
                rows={6}
                maxLength={2000}
                required
              />
            </div>
          </label>

          <div className="admin-form-actions">
            <button
              type="submit"
              className="admin-save-btn"
              disabled={submitting}
            >
              <Save size={16} />
              {submitting ? "Submitting..." : "Submit"}
            </button>
          </div>
        </form>
      </section>

      <Footer tagline="Your words help this world grow." />
    </div>
  );
}

export default Feedback;
