/**
 * Akasha Studio — Main Application - React version
 *
 * Web-Based Visual Full-Stack 8-Bit MCP Studio
 */

import React, { useEffect } from "react";
import "./index.css";

// Components
import PixelWorkspaceShell from "./components/layout/PixelWorkspaceShell";
import PixelStudioHome from "./pages/PixelStudioHome";
import ErrorBoundary from "./components/ui/ErrorBoundary";
import McpAgentDock from "./components/features/McpAgent/McpAgentDock";
import { PixelCanvasBackground } from "./components/ui/PixelCanvas/PixelCanvasBackground";

// Stores
import { initWorkspace } from "./stores/projectStore";
// Hooks
import { useProjectStore } from "./hooks/useProjectStore";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
// Context
import { ToastProvider } from "./context/ToastContext";
import { ThemeProvider } from "./context/ThemeContext";
import { SettingsProvider } from "./context/SettingsContext";
import { BackgroundLoadingProvider } from "./context/BackgroundLoadingContext";

import { handleAddLibraryFromUrlIfPresent } from "./utils/excalidrawLibrarySync";

const AppContent: React.FC = () => {
  const { project, isDashboardActive } = useProjectStore();
  useKeyboardShortcuts();

  useEffect(() => {
    const initialize = async () => {
      try {
        await initWorkspace();
        await handleAddLibraryFromUrlIfPresent();
      } catch (err) {
        console.error("Initialization failed:", err);
      }
    };
    initialize();

    const handleHash = () => {
      void handleAddLibraryFromUrlIfPresent();
    };
    window.addEventListener("hashchange", handleHash);
    return () => window.removeEventListener("hashchange", handleHash);
  }, []);

  return (
    <div className="relative h-screen w-screen overflow-hidden">
      {/* Persistent Pixel Black/White Canvas + Cursor Trail + 8-Bit Squad */}
      <PixelCanvasBackground />

      {/* Main View Layer */}
      <div className="relative z-10 h-full w-full">
        {isDashboardActive || !project ? <PixelStudioHome /> : <PixelWorkspaceShell />}
      </div>

      {/* Centralized Bottom MCP Agent Chat Dock */}
      <McpAgentDock />
    </div>
  );
};

const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <SettingsProvider>
        <ThemeProvider>
          <ToastProvider>
            <BackgroundLoadingProvider>
              <AppContent />
            </BackgroundLoadingProvider>
          </ToastProvider>
        </ThemeProvider>
      </SettingsProvider>
    </ErrorBoundary>
  );
};

export default App;
