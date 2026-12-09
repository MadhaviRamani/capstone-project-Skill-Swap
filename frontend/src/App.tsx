import { useState } from "react";
import useSWR from "swr";

import {
  fetcher,
  getErrorMessage,
  getMe,
  PARTNERS_KEY,
  type Partner,
  type User,
} from "./api";
import AuthBar from "./AuthBar";
import BrowsePage from "./BrowsePage";
import ProfilePage from "./ProfilePage";
import SwapsPage from "./SwapsPage";
import UserPage from "./UserPage";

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
      {shown === "home" && user && <HomePartners />}
      {shown === "browse" && <BrowsePage />}
      {shown === "profile" && <ProfilePage />}
      {shown === "swaps" && <SwapsPage />}
    </main>
  );
}

/** "My swap partners" on Home: everyone I share an accepted swap with. */
function HomePartners() {
  const { data, error, isLoading } = useSWR<Partner[]>(PARTNERS_KEY, fetcher);
  // The partner whose profile is open, shown in place of the list.
  const [openId, setOpenId] = useState<string | null>(null);

  if (openId) {
    return <UserPage id={openId} onBack={() => setOpenId(null)} />;
  }

  return (
    <section className="partners" aria-label="My swap partners">
      <h2>My swap partners</h2>
      {isLoading && <p>Loading partners…</p>}
      {error && <p role="alert">❌ {getErrorMessage(error)}</p>}
      {data?.length === 0 && (
        <p>No swap partners yet. Accept or send a request to get started.</p>
      )}
      {data && data.length > 0 && (
        <ul className="user-cards">
          {data.map((partner) => (
            <li key={partner.id} className="user-card">
              <h3>{partner.name}</h3>
              {partner.location && (
                <p className="user-location">{partner.location}</p>
              )}
              <ul className="partner-swaps">
                {partner.swaps.map((swap) => (
                  <li key={swap.id}>
                    {partner.name} teaches you <strong>{swap.theyTeach}</strong>
                    , you teach <strong>{swap.iTeach}</strong>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                aria-label={`View ${partner.name}'s profile`}
                onClick={() => setOpenId(partner.id)}
              >
                View profile
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
