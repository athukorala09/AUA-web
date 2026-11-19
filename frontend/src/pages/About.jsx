
import { useEffect, useState } from "react";
import { Camera, Feather, Heart, BookOpen } from "lucide-react";

import Footer from "../components/Footer";
import {
  getAboutStoryImage,
  getAdminSession,
  updateAboutStoryImage,
  getImageUrl,
} from "../api/adminApi";

const DEFAULT_STORY_IMAGE =
  "https://images.unsplash.com/photo-1506880018603-83d5b814b5a6?auto=format&fit=crop&w=800&q=80";
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp", "image/avif"];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

function About() {
  const [storyImage, setStoryImage] = useState(DEFAULT_STORY_IMAGE);
  const [isAdmin, setIsAdmin] = useState(false);
  const [imageSaving, setImageSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;

    getAboutStoryImage()
      .then((data) => {
        if (!cancelled && data.image) {
          setStoryImage(data.image);
        }
      })
      .catch(() => {});

    getAdminSession()
      .then(() => {
        if (!cancelled) {
          setIsAdmin(true);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  const handleStoryImageChange = (event) => {
    const input = event.target;
    const file = input.files?.[0];
    input.value = "";

    if (!file) {
      return;
    }

    if (!IMAGE_TYPES.includes(file.type)) {
      alert("Please choose a PNG, JPG, GIF, WEBP, or AVIF image.");
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      alert("Image must be smaller than 5MB.");
      return;
    }

    const reader = new FileReader();
    const previousImage = storyImage;

    reader.onload = async () => {
      const nextImage = String(reader.result || "");

      setStoryImage(nextImage);
      setImageSaving(true);

      try {
        const data = await updateAboutStoryImage(nextImage);
        setStoryImage(data.image || nextImage);
      } catch (error) {
        setStoryImage(previousImage);
        alert(error.message || "Unable to update My Story image.");
      } finally {
        setImageSaving(false);
      }
    };

    reader.onerror = () => {
      alert("Unable to read image.");
    };

    reader.readAsDataURL(file);
  };

  return (
    <div className="about-page">

      <section className="about-hero">

        <Feather size={45} />

        <span>GET TO KNOW ME</span>

        <h1>
          About <span>Me</span>
        </h1>

        <p>
          Welcome to my little world of words,
          creativity and imagination.
        </p>

      </section>

      <section className="about-content">

        <div className="about-image">
          <img
            className="about-photo"
            src={getImageUrl(storyImage)}
            alt="A writer holding a pen over a notebook"
          />
          {isAdmin && (
            <label className="about-story-camera" title="Change My Story image">
              <Camera size={14} />
              <input
                type="file"
                accept={IMAGE_TYPES.join(",")}
                disabled={imageSaving}
                onChange={handleStoryImageChange}
              />
            </label>
          )}
        </div>

        <div className="about-text">

          <span>MY STORY</span>

          <h2>Hello, Welcome to My World!</h2>

          <p>
            I am a person who loves expressing thoughts,
            feelings and imagination through words.
            Writing gives me a beautiful way to share
            emotions and stories with the world.
          </p>

          <p>
            AUA is a creative space where I share my
            poetry, novels and passion for storytelling.
            Every word has a meaning, and every story
            has a feeling.
          </p>

          <p>
            Thank you for visiting my little world.
            I hope you enjoy exploring my creations!
          </p>

        </div>

      </section>

      <section className="about-values">

        <div>
          <Feather size={32} />
          <h3>Creativity</h3>
          <p>Expressing imagination through words.</p>
        </div>

        <div>
          <Heart size={32} />
          <h3>Passion</h3>
          <p>Writing with feelings and inspiration.</p>
        </div>

        <div>
          <BookOpen size={32} />
          <h3>Stories</h3>
          <p>Sharing stories that touch hearts.</p>
        </div>

      </section>

      <Footer tagline="A creative space for words and feelings." />

    </div>
  );
}

export default About;

