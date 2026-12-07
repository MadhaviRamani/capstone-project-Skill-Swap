import { useState } from "react";
import useSWR from "swr";

import { getErrorMessage, getMe, logIn, logOut, type User } from "./api";

/** Shows "Log in" when nobody is logged in, otherwise the user's name and "Log out". */
export default function AuthBar() {
  const {
    data: user,
    error,
    isLoading,
    mutate,
  } = useSWR<User | null>("/me", getMe);
  const [actionError, setActionError] = useState<string | null>(null);

  async function handleLogIn() {
    setActionError(null);
    try {
      window.location.assign(await logIn());
    } catch (err) {
      setActionError(getErrorMessage(err));
    }
  }

  async function handleLogOut() {
    setActionError(null);
    try {
      await logOut();
      await mutate(null, { revalidate: false });
    } catch (err) {
      setActionError(getErrorMessage(err));
    }
  }

  if (isLoading) {
    return <div className="auth-bar">Checking login…</div>;
  }
  if (error) {
    return <div className="auth-bar">❌ {getErrorMessage(error)}</div>;
  }

  return (
    <div className="auth-bar">
      {user ? (
        <>
          <span>{user.name}</span>
          <button type="button" onClick={handleLogOut}>
            Log out
          </button>
        </>
      ) : (
        <button type="button" onClick={handleLogIn}>
          Log in
        </button>
      )}
      {actionError && <span role="alert">❌ {actionError}</span>}
    </div>
  );
}
