import { Routes, Route } from "react-router-dom";

import LanguageProvider from "./i18n/LanguageProvider";
import { ThemeProvider } from "./theme/ThemeProvider";
import withTranslate from "./i18n/withTranslate";
import NavbarBase from "./components/Navbar";

import HomeBase from "./pages/Home";
import PoemBase from "./pages/Poem";
import CommentPageBase from "./pages/CommentPage";
import NovelBase from "./pages/Novel";
import NovelCommentPageBase from "./pages/NovelCommentPage";
import AboutBase from "./pages/About";
import FeedbackBase from "./pages/Feedback";
import QuotesBase from "./pages/Quotes";
import AdminBase from "./pages/Admin";

import "./App.css";

const Navbar = NavbarBase;
const Home = HomeBase;
const Poem = withTranslate(PoemBase);
const CommentPage = withTranslate(CommentPageBase);
const Novel = withTranslate(NovelBase);
const NovelCommentPage = withTranslate(NovelCommentPageBase);
const About = withTranslate(AboutBase);
const Feedback = withTranslate(FeedbackBase);
const Quotes = withTranslate(QuotesBase);
const Admin = withTranslate(AdminBase);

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
      <LanguageProvider>
        <Navbar />

        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/poems" element={<Poem />} />
          <Route path="/poems/:id/comments" element={<CommentPage />} />
          <Route path="/novels" element={<Novel />} />
          <Route path="/novels/:id/comments" element={<NovelCommentPage />} />
          <Route path="/about" element={<About />} />
          <Route path="/feedback" element={<Feedback />} />
          <Route path="/quotes" element={<Quotes />} />
          <Route path="/admin" element={<Admin />} />

          <Route
            path="*"
            element={<NotFound />}
          />
        </Routes>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;
