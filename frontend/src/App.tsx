import { useState } from "react";
import useSWR from "swr";

import { fetcher, getErrorMessage, getMe, type User } from "./api";
import AuthBar from "./AuthBar";
import BrowsePage from "./BrowsePage";
import ProfilePage from "./ProfilePage";
import SwapsPage from "./SwapsPage";

type Health = { status: string };
type Page = "home" | "browse" | "profile" | "swaps";

export default function App() {
  // Same key as AuthBar: SWR loads /me only once.
  const { data: user } = useSWR<User | null>("/me", getMe);
  const [page, setPage] = useState<Page>("home");
  // My profile and My swaps need a login: without one, show Home instead.
  const needsLogin = page === "profile" || page === "swaps";
  const shown: Page = needsLogin && !user ? "home" : page;

  return (
    <main className="app">
      <AuthBar />
      <nav className="nav">
        <button type="button" onClick={() => setPage("home")}>
          Home
        </button>
        <button type="button" onClick={() => setPage("browse")}>
          Browse
        </button>
        {user && (
          <>
            <button type="button" onClick={() => setPage("profile")}>
              My profile
            </button>
            <button type="button" onClick={() => setPage("swaps")}>
              My swaps
            </button>
          </>
        )}
      </nav>
      {shown === "home" && <Home />}
      {shown === "browse" && <BrowsePage />}
      {shown === "profile" && <ProfilePage />}
      {shown === "swaps" && <SwapsPage />}
    </main>
  );
}

function Home() {
  // Checks that the frontend can reach the backend. Replace with real pages later.
  const { data, error, isLoading } = useSWR<Health>("/health", fetcher);

  return (
    <>
      <h1>Skill Swap</h1>
      <p>Teach what you know. Learn what you love.</p>

      <p className="status">
        {isLoading && "Checking the server…"}
        {error && `❌ ${getErrorMessage(error)}`}
        {data && `✅ Backend says: ${data.status}`}
      </p>
    </>
  );
}
