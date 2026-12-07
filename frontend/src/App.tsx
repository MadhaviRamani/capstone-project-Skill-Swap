import useSWR from "swr";

import { fetcher, getErrorMessage } from "./api";
import AuthBar from "./AuthBar";

type Health = { status: string };

export default function App() {
  // Checks that the frontend can reach the backend. Replace with real pages later.
  const { data, error, isLoading } = useSWR<Health>("/health", fetcher);

  return (
    <main className="app">
      <AuthBar />
      <h1>Skill Swap</h1>
      <p>Teach what you know. Learn what you love.</p>

      <p className="status">
        {isLoading && "Checking the server…"}
        {error && `❌ ${getErrorMessage(error)}`}
        {data && `✅ Backend says: ${data.status}`}
      </p>
    </main>
  );
}
