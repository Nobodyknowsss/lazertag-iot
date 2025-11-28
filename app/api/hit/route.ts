import { NextResponse } from "next/server";

// In-memory storage.
let currentScore: number = 0;
let highScore: number = 0;
let gameIsActive: boolean = false;

const SCORE_PER_HIT = 100;

// --- GET Handler: Used by the Client Component to poll the score ---
export async function GET() {
  return NextResponse.json({
    currentScore: currentScore,
    highScore: highScore,
    gameIsActive: gameIsActive,
  });
}

// --- POST Handler: Used by the ESP32 to register a hit ---
export async function POST(request: Request) {
  // CRITICAL FIX: No score added if the timer is not running (gameIsActive=false)
  if (!gameIsActive) {
    console.log("[API] HIT Ignored: Game is not active.");
    return NextResponse.json(
      { message: "Game inactive, hit ignored." },
      { status: 202 }
    );
  }

  try {
    currentScore += SCORE_PER_HIT;

    // Update high score
    if (currentScore > highScore) {
      highScore = currentScore;
    }

    console.log(
      `[API] HIT Registered. New Score: ${currentScore}, High Score: ${highScore}`
    );

    return NextResponse.json({ currentScore, highScore }, { status: 200 });
  } catch (error) {
    console.error("[API] Error processing hit:", error);
    return NextResponse.json(
      { message: "Internal Server Error" },
      { status: 500 }
    );
  }
}

// --- DELETE/Reset Handler: Used by the Client Component to control state ---
export async function DELETE(request: Request) {
  const url = new URL(request.url);
  const action = url.searchParams.get("action");

  if (action === "start") {
    // When the user clicks START GAME
    currentScore = 0;
    gameIsActive = true;
    console.log("[API] Game Started. Score Reset.");
  } else if (action === "stop") {
    // When the client timer hits 0 (Called from stopGame)
    gameIsActive = false;
    // DO NOT reset currentScore here, as the client needs the final score.
    console.log("[API] Game Stopped.");
  } else {
    // Default reset action (when the client calls resetGame)
    currentScore = 0;
    gameIsActive = false;
    console.log("[API] Score Reset and Stopped.");
  }

  return NextResponse.json(
    { currentScore, highScore, gameIsActive },
    { status: 200 }
  );
}
