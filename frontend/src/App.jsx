import { BrowserRouter, Routes, Route } from "react-router-dom";

import Landing from "./pages/landing";
import Home from "./pages/homepage";
import Login from "./pages/login";
import Signup from "./pages/signup";
import Profile from "./pages/profile";
import NewPost from "./pages/newPost";

function App() {
  return (
    <main className="min-h-screen w-full bg-tomato">
      <BrowserRouter>
      <Routes>
        <Route path = "/" element = {<Landing/>}/>
        <Route path = "/homepage" element = {<Home/>}/>
        <Route path = "/login" element = {<Login/>}/>
        <Route path = "/signup" element = {<Signup/>}/>
        <Route path = "/new" element = {<NewPost/>}/>
        <Route path = "/profile" element = {<Profile/>}/>
        <Route path = "/profile/:userId" element = {<Profile/>}/>
      </Routes>
    </BrowserRouter>
    </main>
  );
}

export default App
