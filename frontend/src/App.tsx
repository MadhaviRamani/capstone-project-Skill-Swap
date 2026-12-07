import { useState } from "react";
import useSWR from "swr";

import { fetcher, getErrorMessage, getMe, type User } from "./api";
import AuthBar from "./AuthBar";
import ProfilePage from "./ProfilePage";

type Health = { status: string };
type Page = "home" | "profile";

export default function App() {
  // Same key as AuthBar: SWR loads /me only once.
  const { data: user } = useSWR<User | null>("/me", getMe);
  const [page, setPage] = useState<Page>("home");

  return (
    <main className="app">
      <AuthBar />
      {user && (
        <nav className="nav">
          <button type="button" onClick={() => setPage("home")}>
            Home
          </button>
          <button type="button" onClick={() => setPage("profile")}>
            My profile
          </button>
        </nav>
      )}
      {user && page === "profile" ? <ProfilePage /> : <Home />}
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
