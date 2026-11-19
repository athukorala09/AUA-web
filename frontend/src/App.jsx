
import { Routes, Route } from "react-router-dom";

import Navbar from "./components/Navbar";

import Home from "./pages/Home";
import Poem from "./pages/Poem";
import CommentPage from "./pages/CommentPage";
import Novel from "./pages/Novel";
import NovelCommentPage from "./pages/NovelCommentPage";
import About from "./pages/About";
import Feedback from "./pages/Feedback";
import Quotes from "./pages/Quotes";
import Admin from "./pages/Admin";

import "./App.css";

function App() {
  return (
    <>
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
          element={
            <div className="not-found">
              <h1>404</h1>
              <p>Page not found.</p>
            </div>
          }
        />
      </Routes>
    </>
  );
}

export default App;
