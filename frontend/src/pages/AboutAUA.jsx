import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  Feather,
  Heart,
  Lock,
  Mail,
  MessageCircle,
  MessageSquare,
  PenLine,
  Quote as QuoteIcon,
  Search,
  Sparkles,
  UserRound,
} from "lucide-react";

import Footer from "../components/Footer";

const features = [
  {
    icon: PenLine,
    title: "Poems",
    text: "Read poems written from the heart. Search by title, author or words, browse categories and sort by the most commented or most reacted poems.",
    link: "/poems",
    action: "Explore poems",
  },
  {
    icon: BookOpen,
    title: "Novels",
    text: "Open a story and read it page by page in a comfortable reader. Browse the collection, search for a title or author, and choose your next story.",
    link: "/novels",
    action: "Explore novels",
  },
  {
    icon: QuoteIcon,
    title: "Quotes",
    text: "Find short lines full of wisdom and inspiration. Copy a quote or share it with someone who needs a little encouragement.",
    link: "/quotes",
    action: "Discover quotes",
  },
  {
    icon: MessageSquare,
    title: "Feedback",
    text: "Tell us what you enjoy and what can be better. Your ideas help AUA grow into a warmer, easier place for every reader.",
    link: "/feedback",
    action: "Send feedback",
  },
  {
    icon: Bookmark,
    title: "Bookmarks",
    text: "Save the exact place where you stopped reading a novel. Come back tomorrow and continue from the same page and chapter.",
    link: "/bookmarks",
    action: "View bookmarks",
  },
];

const steps = [
  {
    icon: BookOpen,
    title: "How to read",
    points: [
      "Choose Poems or Novels from the navigation bar.",
      "Open a card to read a poem preview or start a novel.",
      "Use Previous and Next inside the novel reader to move between pages.",
    ],
  },
  {
    icon: Search,
    title: "How to search",
    points: [
      "Type a title, author or a few words in the search box.",
      "Pick a category to narrow the collection.",
      "Sort by Most Commented or Most Reacted to find popular work.",
    ],
  },
  {
    icon: BookmarkCheck,
    title: "How to bookmark",
    points: [
      "Open a novel and press Bookmark while reading.",
      "Sign in when asked so your place is saved to your account.",
      "Open My Bookmarks and choose Continue Reading to return.",
    ],
  },
  {
    icon: MessageCircle,
    title: "How to comment and react",
    points: [
      "Open a poem or novel and read what other readers said.",
      "Sign in, write a comment and post it with your name.",
      "Tap a reaction such as a heart, smile or sparkles to show you enjoyed it.",
    ],
  },
];

function AboutAUA() {
  return (
    <div className="aua-about-page">
      <section className="aua-about-hero">
        <div className="aua-hero-emblem" aria-hidden="true">
          <img
            src="/aua-logo.svg"
            alt=""
            className="aua-hero-emblem-logo"
          />
          <span className="aua-hero-emblem-text">AUA</span>
        </div>

        <span className="aua-about-eyebrow">
          <Sparkles size={16} />
          DISCOVER AUA
        </span>

        <h1>
          About <span>AUA</span>
        </h1>

        <p>
          A quiet corner of the internet where poems, novels, quotes and
          readers come together through the love of words.
        </p>

        <div className="aua-about-hero-actions">
          <div className="aua-start-group">
            <Link to="/poems" className="aua-hero-primary">
              Start Reading
              <ArrowRight size={17} />
            </Link>

            <details className="aua-start-dropdown">
              <summary
                className="aua-start-toggle"
                aria-label="Choose what to read"
              >
                <ChevronDown size={17} />
              </summary>

              <div className="aua-start-menu">
                <Link to="/novels">
                  <BookOpen size={16} />
                  Novels
                </Link>
                <Link to="/poems">
                  <PenLine size={16} />
                  Poems
                </Link>
              </div>
            </details>
          </div>

          <Link to="/about" className="aua-hero-secondary">
            Meet the Writer
          </Link>
        </div>
      </section>

      <section className="aua-about-section">
        <div className="aua-section-heading">
          <span>WHAT IS AUA?</span>
          <h2>A home for words, stories and feelings</h2>
          <p>
            AUA is a creative reading website built for people who want to
            enjoy literature at their own pace. It brings together a growing
            collection of poems, novels and quotes, plus simple tools that make
            reading feel personal.
          </p>
        </div>

        <div className="aua-intro-grid">
          <article className="aua-intro-card">
            <Feather size={32} />
            <h3>Read freely</h3>
            <p>
              Explore beautiful writing whenever you have a quiet moment. There
              is no rush: read one poem, one chapter or stay for a whole story.
            </p>
          </article>

          <article className="aua-intro-card">
            <Heart size={32} />
            <h3>Feel connected</h3>
            <p>
              Comments and reactions let you respond to the writing you love and
              see how other readers felt about the same words.
            </p>
          </article>

          <article className="aua-intro-card">
            <BookmarkCheck size={32} />
            <h3>Pick up where you left off</h3>
            <p>
              Your bookmarks remember your novel, page, chapter and scroll
              position, so a story is always waiting for you the next day.
            </p>
          </article>
        </div>
      </section>

      <section className="aua-about-section aua-features-section">
        <div className="aua-section-heading">
          <span>WHAT YOU CAN EXPLORE</span>
          <h2>Everything AUA offers</h2>
          <p>
            Five simple features, designed to help you discover, read, save and
            share the words that stay with you.
          </p>
        </div>

        <div className="aua-feature-grid">
          {features.map(({ icon: Icon, title, text, link, action }) => (
            <article className="aua-feature-card" key={title}>
              <div className="aua-feature-icon">
                <Icon size={25} />
              </div>
              <h3>{title}</h3>
              <p>{text}</p>
              <Link to={link}>
                {action}
                <ArrowRight size={15} />
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section className="aua-about-section aua-how-section">
        <div className="aua-section-heading">
          <span>HOW IT WORKS</span>
          <h2>Simple steps, joyful reading</h2>
          <p>
            AUA is made to be easy. Here is how you read, find, save and respond
            to the writing on the site.
          </p>
        </div>

        <div className="aua-steps-grid">
          {steps.map(({ icon: Icon, title, points }, index) => (
            <article className="aua-step-card" key={title}>
              <span className="aua-step-number">0{index + 1}</span>
              <div className="aua-step-icon">
                <Icon size={23} />
              </div>
              <h3>{title}</h3>
              <ul>
                {points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section className="aua-about-section aua-bookmark-section">
        <div className="aua-split-copy">
          <span className="aua-section-label">
            <Bookmark size={16} />
            NEVER LOSE YOUR PLACE
          </span>
          <h2>How bookmarks work</h2>
          <p>
            A bookmark is more than a favourite list. It saves the exact spot
            inside a novel so you can continue reading the next day without
            searching for your page.
          </p>

          <div className="aua-mini-steps">
            <div>
              <span>1</span>
              <p>
                Open a novel and tap <strong>Bookmark</strong> in the reader.
              </p>
            </div>
            <div>
              <span>2</span>
              <p>
                AUA saves the page, chapter, title and your scroll position.
              </p>
            </div>
            <div>
              <span>3</span>
              <p>
                Sign in so the bookmark is stored safely with your account.
              </p>
            </div>
            <div>
              <span>4</span>
              <p>
                Tomorrow, open <strong>My Bookmarks</strong> and press
                <strong> Continue Reading</strong>.
              </p>
            </div>
          </div>
        </div>

        <div className="aua-bookmark-preview">
          <div className="aua-preview-top">
            <BookOpen size={20} />
            <span>Currently reading</span>
          </div>
          <div className="aua-preview-book">
            <div className="aua-preview-book-icon">
              <BookOpen size={30} />
            </div>
            <div>
              <strong>Your novel title</strong>
              <span>Chapter 4 &middot; Page 12</span>
            </div>
            <BookmarkCheck size={22} />
          </div>
          <div className="aua-preview-progress">
            <span>Saved automatically for you</span>
            <div>
              <i />
            </div>
          </div>
          <Link to="/bookmarks" className="aua-preview-button">
            <ArrowRight size={16} />
            Continue Reading
          </Link>
        </div>
      </section>

      <section className="aua-about-section aua-signin-section">
        <div className="aua-signin-card">
          <div className="aua-signin-icon">
            <UserRound size={26} />
          </div>
          <h2>Sign in and use every feature</h2>
          <p>
            You can explore the collection without an account. Sign in when you
            want to save a place, join a conversation or leave a reaction.
          </p>
          <div className="aua-signin-links">
            <Link to="/reader/register">
              Create an account
              <ArrowRight size={16} />
            </Link>
            <Link to="/reader/login">
              Sign in
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>

        <div className="aua-signin-list">
          <div>
            <UserRound size={21} />
            <div>
              <h3>Create your reader account</h3>
              <p>
                Choose Create an account, enter your name, email and a password
                of at least eight characters.
              </p>
            </div>
          </div>
          <div>
            <Lock size={21} />
            <div>
              <h3>Sign in from the navbar</h3>
              <p>
                Use Sign in with your email and password. Your name then appears
                in the navbar, with a shortcut to your bookmarks.
              </p>
            </div>
          </div>
          <div>
            <MessageCircle size={21} />
            <div>
              <h3>Join with comments and reactions</h3>
              <p>
                Once signed in, you can post comments and react to poems and
                novels with hearts, smiles, frowns or sparkles.
              </p>
            </div>
          </div>
          <div>
            <Mail size={21} />
            <div>
              <h3>Share your thoughts</h3>
              <p>
                Send feedback from the Feedback page any time. You can also copy
                or share your favourite quotes with friends.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="aua-about-cta">
        <Feather size={38} />
        <h2>Your next favourite story is waiting</h2>
        <p>
          Start with a poem, lose yourself in a novel, or save a quote for a
          rainy day. Welcome to AUA.
        </p>
        <div className="aua-about-hero-actions">
          <Link to="/poems" className="aua-hero-primary">
            Explore Poems
            <ArrowRight size={17} />
          </Link>
          <Link to="/novels" className="aua-hero-secondary">
            Read Novels
          </Link>
        </div>
      </section>

      <Footer tagline="A creative space for words and feelings." />
    </div>
  );
}

export default AboutAUA;
