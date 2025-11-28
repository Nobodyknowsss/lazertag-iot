import GameManager from "./components/GameManager";

/**
 * The main page component for the root route ("/").
 * This is a Server Component.
 */
export default function HomePage() {
  return (
    <main>
      <GameManager />
    </main>
  );
}
