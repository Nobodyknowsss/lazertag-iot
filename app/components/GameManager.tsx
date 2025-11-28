"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  PlayIcon,
  TrophyIcon,
  ClockIcon,
  ArrowPathIcon,
} from "@heroicons/react/24/solid";

// Configuration constants
const GAME_DURATION: number = 30; // seconds
const API_BASE_URL: string = "/api/hit";

interface GameState {
  currentScore: number;
  highScore: number;
  gameIsActive: boolean; // Added to check server state
}

const GameManager: React.FC = () => {
  // --- State Management ---
  const [score, setScore] = useState<number>(0);
  const [highScore, setHighScore] = useState<number>(0);
  const [timer, setTimer] = useState<number>(GAME_DURATION);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [isGameOver, setIsGameOver] = useState<boolean>(false);
  const [isNewHighScore, setIsNewHighScore] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const timerIdRef = useRef<NodeJS.Timeout | null>(null);

  // --- Core Game Functions ---

  const fetchScore = useCallback(async (): Promise<void> => {
    try {
      const response = await fetch(API_BASE_URL);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data: GameState = await response.json();
      setScore(data.currentScore);
      // Update local high score if needed
      if (data.highScore > highScore) {
        setHighScore(data.highScore);
      }
      setError(null);
    } catch (err) {
      console.error("Error fetching score:", err);
      if (!isRunning) {
        setError("Failed to connect to game server API.");
      }
    }
  }, [highScore, isRunning]);

  /**
   * Finalizes the game state when the timer hits zero.
   * CRITICAL FIX: Sends a STOP signal to the API.
   */
  const stopGame = useCallback(async (): Promise<void> => {
    setIsRunning(false);
    setIsGameOver(true);

    if (timerIdRef.current) {
      clearInterval(timerIdRef.current);
      timerIdRef.current = null;
    }

    // 1. Send STOP signal to the API. This ensures gameIsActive=false immediately.
    try {
      await fetch(`${API_BASE_URL}?action=stop`, { method: "DELETE" });
    } catch (err) {
      console.error("Error sending stop signal:", err);
    }

    // 2. Check for new high score locally
    if (score > highScore) {
      setIsNewHighScore(true);
      setHighScore(score);
    }
  }, [score, highScore]);

  /**
   * Resets the game state and sends a signal to the API to reset the score and activate the game.
   */
  const resetGame = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    setIsRunning(false);
    setIsGameOver(false);
    setIsNewHighScore(false);
    setTimer(GAME_DURATION);

    if (timerIdRef.current) {
      clearInterval(timerIdRef.current);
      timerIdRef.current = null;
    }

    // Use action=reset to tell the API to clear the score and set gameIsActive=false
    try {
      await fetch(`${API_BASE_URL}?action=reset`, { method: "DELETE" });
      await fetchScore();
    } catch (err) {
      console.error("Error resetting game:", err);
      setError("Failed to reset server score.");
    } finally {
      setIsLoading(false);
    }
  }, [fetchScore]);

  /**
   * Starts the 30-second game timer and sends a signal to the API to begin.
   */
  const startGame = async (): Promise<void> => {
    if (isRunning) return;

    // Reset and set gameIsActive=true on the server
    setIsLoading(true);
    try {
      await fetch(`${API_BASE_URL}?action=start`, { method: "DELETE" });
      await fetchScore();
    } catch (err) {
      setError("Failed to initialize game on server.");
      setIsLoading(false);
      return;
    } finally {
      setIsLoading(false);
    }

    setIsRunning(true);
    setTimer(GAME_DURATION);

    // Start the timer countdown
    timerIdRef.current = setInterval(() => {
      setTimer((prevTimer) => {
        const newTimer = prevTimer - 1;
        if (newTimer <= 0) {
          stopGame(); // CRITICAL: Stop game here
          return 0;
        }
        return newTimer;
      });
    }, 1000);
  };

  // --- Effects ---
  useEffect(() => {
    fetchScore();
  }, [fetchScore]);

  // 2. Continuous Score Polling
  useEffect(() => {
    let pollId: NodeJS.Timeout | null = null;

    if (isRunning) {
      pollId = setInterval(fetchScore, 500);
    } else if (isGameOver) {
      fetchScore(); // Final score check
    }

    return () => {
      if (pollId) clearInterval(pollId);
    };
  }, [isRunning, isGameOver, fetchScore]);

  // 3. Cleanup on Unmount
  useEffect(() => {
    return () => {
      if (timerIdRef.current) clearInterval(timerIdRef.current);
    };
  }, []);

  // --- Render Logic (Pure Tailwind) ---
  // (Render logic remains the same)

  const statusColor: string = error
    ? "text-red-500"
    : isRunning
    ? "text-green-400"
    : isGameOver
    ? "text-yellow-400"
    : "text-gray-400";

  const statusMessage: string = error
    ? `🚨 Connection Error: ${error}`
    : isNewHighScore
    ? `🎉 NEW HIGH SCORE! ${score} 🎉`
    : isRunning
    ? `GAME IN PROGRESS: ${score} points!`
    : isGameOver
    ? `TIME'S UP! Final Score: ${score}`
    : `Ready to play? Click START to begin the ${GAME_DURATION}s challenge.`;

  const timerBg = isGameOver
    ? "bg-indigo-600"
    : timer <= 10 && isRunning
    ? "bg-red-600"
    : "bg-green-600";
  const timerText = isRunning
    ? `${timer}s`
    : isGameOver
    ? "STOP"
    : `${GAME_DURATION}s`;

  return (
    <div className="min-h-screen bg-gray-900 text-white flex flex-col items-center justify-center p-8 transition-all duration-500">
      <header className="mb-12 text-center">
        <h1 className="text-7xl font-extrabold tracking-tight text-blue-400 mb-4">
          🎯 LIGHTNING STRIKE
        </h1>
        <p
          className={`text-2xl font-semibold ${statusColor} transition-colors duration-500`}
        >
          {statusMessage}
        </p>
      </header>

      {/* Score Cards Grid */}
      <div className="grid grid-cols-3 gap-10 w-full max-w-6xl mb-16">
        {/* Timer Card */}
        <div
          className={`col-span-1 p-8 rounded-2xl shadow-2xl transition duration-500 ${timerBg} transform hover:scale-[1.02] border-4 border-transparent`}
        >
          <div className="flex items-center justify-center mb-3">
            <ClockIcon className="w-10 h-10 mr-3 text-white" />
            <h2 className="text-2xl font-bold">TIMER</h2>
          </div>
          <p className="text-8xl font-black text-center">{timerText}</p>
        </div>

        {/* Score Card */}
        <div className="col-span-1 p-8 bg-indigo-700 rounded-2xl shadow-2xl transform hover:scale-[1.02] transition duration-500">
          <div className="flex items-center justify-center mb-3">
            <ArrowPathIcon className="w-10 h-10 mr-3 text-white" />
            <h2 className="text-2xl font-bold">CURRENT SCORE</h2>
          </div>
          <p className="text-8xl font-black text-center">{score}</p>
        </div>

        {/* High Score Card */}
        <div className="col-span-1 p-8 bg-gray-800 rounded-2xl shadow-2xl border-4 border-yellow-500 transform hover:scale-[1.02] transition duration-500">
          <div className="flex items-center justify-center mb-3">
            <TrophyIcon className="w-10 h-10 mr-3 text-yellow-500" />
            <h2 className="text-2xl font-bold text-yellow-500">HIGH SCORE</h2>
          </div>
          <p className="text-8xl font-black text-center text-yellow-300">
            {highScore}
          </p>
        </div>
      </div>

      {/* Control Buttons */}
      <div className="flex space-x-12">
        <button
          className="flex items-center px-16 py-6 bg-blue-500 hover:bg-blue-600 rounded-xl text-3xl font-bold shadow-2xl transition duration-300 disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-105"
          onClick={startGame}
          disabled={isRunning || isLoading}
        >
          <PlayIcon className="w-8 h-8 mr-4" />
          {isLoading ? "LOADING..." : isRunning ? "GAME RUNNING" : "START GAME"}
        </button>

        <button
          className="flex items-center px-16 py-6 bg-gray-700 hover:bg-gray-600 rounded-xl text-3xl font-bold shadow-2xl transition duration-300 disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-105"
          onClick={resetGame}
          disabled={isRunning || isLoading}
        >
          <ArrowPathIcon className="w-8 h-8 mr-4" />
          RESET SCORE
        </button>
      </div>

      <p className="mt-12 text-sm text-gray-500">
        Ensure the Next.js server is running and the ESP32 is connected to the
        network and configured with the correct IP address.
      </p>
    </div>
  );
};

export default GameManager;
