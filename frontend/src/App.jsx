import { Routes, Route } from "react-router-dom";

import LanguageProvider from "./i18n/LanguageProvider";
import { ReaderAuthProvider } from "./auth/ReaderAuthProvider";
import { ThemeProvider } from "./theme/ThemeProvider";
import withTranslate from "./i18n/withTranslate";
import NavbarBase from "./components/Navbar";

import HomeBase from "./pages/Home";
import PoemBase from "./pages/Poem";
import CommentPageBase from "./pages/CommentPage";
import NovelBase from "./pages/Novel";
import NovelCommentPageBase from "./pages/NovelCommentPage";
import AboutBase from "./pages/About";
import AboutAUABase from "./pages/AboutAUA";
import FeedbackBase from "./pages/Feedback";
import QuotesBase from "./pages/Quotes";
import AdminBase from "./pages/Admin";
import BookmarksBase from "./pages/Bookmarks";
import ReaderAuthBase from "./pages/ReaderAuth";

import "./App.css";

const Navbar = NavbarBase;
const Home = HomeBase;
const Poem = withTranslate(PoemBase);
const CommentPage = withTranslate(CommentPageBase);
const Novel = withTranslate(NovelBase);
const NovelCommentPage = withTranslate(NovelCommentPageBase);
const About = withTranslate(AboutBase);
const AboutAUA = withTranslate(AboutAUABase);
const Feedback = withTranslate(FeedbackBase);
const Quotes = withTranslate(QuotesBase);
const Admin = withTranslate(AdminBase);
const Bookmarks = withTranslate(BookmarksBase);
const ReaderAuth = withTranslate(ReaderAuthBase);

function NotFoundBase() {
  return (
    <div className="not-found">
      <h1>404</h1>
      <p>Page not found.</p>
    </div>
  );
}

const NotFound = withTranslate(NotFoundBase);

function App() {
  return (
    <ThemeProvider>
      <ReaderAuthProvider>
        <LanguageProvider>
          <Navbar />

          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/poems" element={<Poem />} />
            <Route path="/poems/:id/comments" element={<CommentPage />} />
            <Route path="/novels" element={<Novel />} />
            <Route path="/novels/:id/comments" element={<NovelCommentPage />} />
            <Route path="/about" element={<About />} />
            <Route path="/about-aua" element={<AboutAUA />} />
            <Route path="/feedback" element={<Feedback />} />
            <Route path="/quotes" element={<Quotes />} />
            <Route path="/bookmarks" element={<Bookmarks />} />
            <Route
              path="/reader/login"
              element={<ReaderAuth mode="login" />}
            />
            <Route
              path="/reader/register"
              element={<ReaderAuth mode="register" />}
            />
            <Route path="/admin" element={<Admin />} />

            <Route
              path="*"
              element={<NotFound />}
            />
          </Routes>
        </LanguageProvider>
      </ReaderAuthProvider>
    </ThemeProvider>
  );
}

export default App;
