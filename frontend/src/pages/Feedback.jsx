import { useState } from "react";
import { Mail, MessageSquare, Save, X } from "lucide-react";

import Footer from "../components/Footer";
import { submitFeedback } from "../api/adminApi";

const emptyForm = {
  name: "",
  email: "",
  message: "",
};

function Feedback() {
  const [showForm, setShowForm] = useState(true);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const closeForm = () => {
    setShowForm(false);
    setError("");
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
        <span className="feedback-label">
          <MessageSquare size={17} />
          WE WOULD LOVE TO HEAR FROM YOU
        </span>

        <h1>Feedback</h1>

        <p>
          Share your thoughts, ideas and suggestions. Your feedback helps AUA
          grow.
        </p>

        {!showForm && (
          <button
            type="button"
            className="feedback-open-btn"
            onClick={() => setShowForm(true)}
          >
            Open Feedback Form
          </button>
        )}
      </section>

      {showForm && (
        <div className="admin-modal-overlay" onClick={closeForm}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="feedback-form-title"
            className="admin-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="admin-modal-header">
              <h2 id="feedback-form-title">Send Feedback</h2>
              <button
                type="button"
                className="admin-icon-btn"
                onClick={closeForm}
                aria-label="Close feedback form"
              >
                <X size={16} />
              </button>
            </div>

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
                <button
                  type="button"
                  className="admin-cancel-btn"
                  onClick={closeForm}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Footer tagline="Your words help this world grow." />
    </div>
  );
}

export default Feedback;
