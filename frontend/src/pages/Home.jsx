
import { Link } from "react-router-dom";
import { Feather, BookOpen, PenLine, Quote, ArrowRight } from "lucide-react";

import Footer from "../components/Footer";
import HeroParticles from "../components/HeroParticles";

function Home() {
  return (
    <div className="home-page">

      
{/* Hero Section */}
<section className="hero hero--starlight">

  <video
    className="hero-background-video"
    autoPlay
    muted
    loop
    playsInline
    preload="auto"
  >
    <source
      src="/assets/videos/hero-background.mp4"
      type="video/mp4"
    />
    Your browser does not support HTML video.
  </video>

  <div className="hero-overlay"></div>

  <HeroParticles />

  <div className="hero-content">

    <span className="hero-label">
      <Feather size={17} />
      A WORLD OF WORDS
    </span>

    <h1>
      Where Words
      <br />
      Become <span>Feelings.</span>
    </h1>

    <p>
      Welcome to AUA, a little corner of the world where
      poetry, stories and imagination come together.
    </p>

    <div className="hero-buttons">
      <Link to="/poems" className="primary-btn">
        Explore Poetry
        <ArrowRight size={18} />
      </Link>

      <Link to="/novels" className="secondary-btn">
        Read Novels
      </Link>
    </div>

  </div>

  <div className="hero-decoration">
    <Feather size={100} strokeWidth={0.8} />
    <p>Write your heart.</p>
    <p>Read your soul.</p>
  </div>

</section>


      {/* Poetry Section */}
      <section className="poetry-section" id="poetry">

        <div className="section-heading">
          <span>EXPLORE OUR WORLD</span>
          <h2>Words That Touch The Soul</h2>
          <p>
            Every word tells a story. Every poem carries an emotion.
          </p>
        </div>

        <div className="feature-grid">

          <div className="feature-card">
            <div className="feature-image">
              <img
                src="https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=600&q=80"
                alt="A stack of poetry books"
              />
            </div>

            <div className="feature-icon">
              <PenLine size={30} />
            </div>

            <h3>Poetry</h3>

            <p>
              Discover beautiful poems filled with emotions,
              thoughts, dreams and memories.
            </p>

            <Link to="/poems">
              Explore <ArrowRight size={16} />
            </Link>
          </div>

          <div className="feature-card">
            <div className="feature-image">
              <img
                src="https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=600&q=80"
                alt="An open novel resting on a table"
              />
            </div>

            <div className="feature-icon">
              <BookOpen size={30} />
            </div>

            <h3>Novels</h3>

            <p>
              Enter a world of imagination and explore
              stories that take you beyond reality.
            </p>

            <Link to="/novels">
              Explore <ArrowRight size={16} />
            </Link>
          </div>

          <div className="feature-card">
            <div className="feature-image">
              <img
                src="https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=600&q=80"
                alt="A hand writing with a pen"
              />
            </div>

            <div className="feature-icon">
              <Quote size={30} />
            </div>

            <h3>Quotes</h3>

            <p>
              Discover beautiful quotes filled with wisdom,
              hope and little moments of inspiration.
            </p>

            <Link to="/quotes">
              Discover <ArrowRight size={16} />
            </Link>
          </div>

        </div>
      </section>

      {/* Quote Section */}
      <section className="quote-section">
        <Feather size={35} />

        <h2>
          "A word can create a world,
          <br />
          and a story can touch a heart."
        </h2>

        <p>WELCOME TO AUA</p>
      </section>

      {/* Footer */}
      <Footer translate="no" />

    </div>
  );
}

export default Home;
