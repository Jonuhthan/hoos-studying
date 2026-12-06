// google's sign-in button, plus a prompt for pages that need an account
import { useEffect, useRef } from "react";
import { useAuth } from "../auth.jsx";

export default function GoogleSignInButton() {
  const { signIn } = useAuth();
  const ref = useRef(null);

  useEffect(() => {
    // google's script loads async, so wait until it's ready
    const timer = setInterval(() => {
      if (!window.google || !ref.current) return;
      clearInterval(timer);
      window.google.accounts.id.initialize({
        client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID,
        callback: (response) => signIn(response.credential),
      });
      window.google.accounts.id.renderButton(ref.current, { theme: "outline", shape: "pill" });
    }, 100);
    return () => clearInterval(timer);
  }, []);

  return <div ref={ref} />;
}

export function SignInPrompt({ action }) {
  return (
    <div className="flex flex-col items-center gap-4 py-16">
      <p className="text-xl">Sign in with Google to {action}</p>
      <GoogleSignInButton />
    </div>
  );
}
