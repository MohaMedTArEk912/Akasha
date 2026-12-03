import React, { useCallback, useEffect, useRef, useState } from "react";
import McpAgentChat from "./McpAgentChat";
import { useProjectStore } from "../../../hooks/useProjectStore";
import { useSettings } from "../../../context/SettingsContext";
import { useTheme } from "../../../context/ThemeContext";
import { PixelSpritePreview } from "../../ui/PixelCanvas/pixelSprites";
import { Bot, ChevronUp, Maximize2, PlugZap } from "lucide-react";

export type ChatDockMode = "collapsed" | "mini" | "fullscreen";

const MINI_HEIGHT_STORAGE_KEY = "akasha_footer_chat_mini_height";

export const McpAgentDock: React.FC = () => {
    const { project, activePage } = useProjectStore();
    const { pixelBuddy, mcpStatus } = useSettings();
    const { isPixelWhite } = useTheme();

    const [mode, setMode] = useState<ChatDockMode>("collapsed");
    const [miniHeight, setMiniHeight] = useState<number>(() => {
        try {
            const raw = localStorage.getItem(MINI_HEIGHT_STORAGE_KEY);
            const parsed = raw ? parseInt(raw, 10) : 460;
            return Number.isFinite(parsed) ? Math.min(Math.max(parsed, 320), 640) : 460;
        } catch {
            return 460;
        }
    });

    const [isDragging, setIsDragging] = useState(false);
    const [dragHeight, setDragHeight] = useState<number>(40);
    const [initialPrompt, setInitialPrompt] = useState<string | null>(null);
    const [initialContext, setInitialContext] = useState<string | null>(null);
    const [autoSend, setAutoSend] = useState(false);

    const dragStateRef = useRef<{
        startY: number;
        startHeight: number;
        didMove: boolean;
    } | null>(null);

    useEffect(() => {
        const handleOpenChat = (e: Event) => {
            const customEvent = e as CustomEvent<{
                prompt?: string;
                context?: any;
                autoSend?: boolean;
                mode?: ChatDockMode;
            }>;
            setMode(customEvent.detail?.mode || "mini");
            if (customEvent.detail?.prompt) {
                setInitialPrompt(customEvent.detail.prompt);
                setAutoSend(Boolean(customEvent.detail?.autoSend));
            }
            if (customEvent.detail?.context) {
                const ctx = customEvent.detail.context;
                setInitialContext(typeof ctx === "string" ? ctx : ctx?.data?.subTab || ctx?.data?.workspace || "dashboard");
            }
        };

        window.addEventListener("akasha:open-chat", handleOpenChat);
        return () => window.removeEventListener("akasha:open-chat", handleOpenChat);
    }, []);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "a") {
                e.preventDefault();
                setMode((prev) => (prev === "collapsed" ? "mini" : "collapsed"));
            } else if (e.key === "Escape") {
                setMode((prev) => {
                    if (prev === "fullscreen") return "mini";
                    if (prev === "mini") return "collapsed";
                    return prev;
                });
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, []);

    const startVerticalDrag = useCallback(
        (e: React.PointerEvent) => {
            if (e.button === 2) return;
            const target = e.target as HTMLElement;
            if (target.closest("button[data-no-drag='true']")) return;

            e.preventDefault();
            const vh = window.innerHeight;
            const startHeight =
                mode === "collapsed"
                    ? 40
                    : mode === "mini"
                    ? miniHeight
                    : Math.max(400, vh - 24);

            dragStateRef.current = {
                startY: e.clientY,
                startHeight,
                didMove: false,
            };
            setDragHeight(startHeight);
            setIsDragging(true);
        },
        [mode, miniHeight]
    );

    useEffect(() => {
        if (!isDragging) return;

        const handlePointerMove = (e: PointerEvent) => {
            const state = dragStateRef.current;
            if (!state) return;
            const deltaY = state.startY - e.clientY;
            if (Math.abs(deltaY) > 6) {
                state.didMove = true;
            }
            const maxH = Math.max(360, window.innerHeight - 16);
            const nextH = Math.min(Math.max(state.startHeight + deltaY, 40), maxH);
            setDragHeight(nextH);
        };

        const handlePointerUp = () => {
            const state = dragStateRef.current;
            dragStateRef.current = null;
            setIsDragging(false);

            if (!state) return;

            if (!state.didMove) {
                if (mode === "collapsed") {
                    setMode("mini");
                }
                return;
            }

            const vh = window.innerHeight;
            const finalH = dragHeight;
            if (finalH < 120) {
                setMode("collapsed");
            } else if (finalH > vh * 0.64) {
                setMode("fullscreen");
            } else {
                const clampedMini = Math.min(Math.max(Math.round(finalH), 320), Math.min(640, vh - 100));
                setMiniHeight(clampedMini);
                try {
                    localStorage.setItem(MINI_HEIGHT_STORAGE_KEY, String(clampedMini));
                } catch {}
                setMode("mini");
            }
        };

        window.addEventListener("pointermove", handlePointerMove);
        window.addEventListener("pointerup", handlePointerUp);
        window.addEventListener("pointercancel", handlePointerUp);
        return () => {
            window.removeEventListener("pointermove", handlePointerMove);
            window.removeEventListener("pointerup", handlePointerUp);
            window.removeEventListener("pointercancel", handlePointerUp);
        };
    }, [isDragging, dragHeight, mode]);

    const handleModeChange = useCallback((nextMode: ChatDockMode) => {
        setMode(nextMode);
        if (nextMode === "collapsed") {
            setInitialPrompt(null);
            setInitialContext(null);
            setAutoSend(false);
        }
    }, []);

    const dragSnapTarget: ChatDockMode | null = isDragging
        ? dragHeight < 120
            ? "collapsed"
            : dragHeight > (typeof window !== "undefined" ? window.innerHeight * 0.64 : 520)
            ? "fullscreen"
            : "mini"
        : null;

    const showChatBody = mode !== "collapsed" || (isDragging && dragHeight > 88);

    const workspaceLabel = project?.name
        ? `${project.name} · ${(activePage || "dashboard").toUpperCase()}`
        : "Landing Hub";

    return (
        <>
            {(mode === "fullscreen" || dragSnapTarget === "fullscreen") && (
                <div
                    onClick={() => handleModeChange("mini")}
                    className="fixed inset-0 z-[9985] bg-black/50 backdrop-blur-sm transition-opacity"
                />
            )}

            {isDragging && dragSnapTarget && (
                <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[10010] px-3.5 py-1.5 rounded-[4px] bg-[#111114] text-white dark:bg-[#00f5d4] dark:text-[#08080a] border-2 border-[#18181b] dark:border-[#00f5d4] font-pixel text-xs font-bold uppercase tracking-wider shadow-xl pointer-events-none">
                    {dragSnapTarget === "fullscreen"
                        ? "Release for Full Screen"
                        : dragSnapTarget === "mini"
                        ? "Release for Mini MCP Agent"
                        : "Release to Collapse to Footer"}
                </div>
            )}

            {/* ===== COLLAPSED PERSISTENT FOOTER BAR ===== */}
            {!showChatBody && (
                <footer
                    onPointerDown={startVerticalDrag}
                    className="fixed bottom-0 inset-x-0 z-[9990] h-10 px-3 sm:px-6 flex items-center justify-between gap-3 select-none backdrop-blur-xl bg-[#f4f3eb]/95 dark:bg-[#0b0b0f]/95 border-t-2 border-[#18181b] dark:border-white/20 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] dark:shadow-[0_-6px_24px_rgba(0,0,0,0.85)] cursor-grab active:cursor-grabbing"
                >
                    {/* Left: Colored MCP Status & Active Scope */}
                    <div className="flex items-center gap-2.5 min-w-0">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] bg-emerald-500/10 border border-emerald-600/30 dark:border-emerald-400/40 text-emerald-800 dark:text-emerald-300 font-pixel text-[11px] font-bold">
                            <span
                                className={`w-2 h-2 rounded-none ${
                                    mcpStatus.status === "connected"
                                        ? "bg-emerald-500 animate-pulse"
                                        : mcpStatus.status === "error"
                                        ? "bg-rose-500"
                                        : "bg-[#00f5d4] animate-pulse"
                                }`}
                            />
                            <PlugZap className="w-3 h-3 hidden sm:inline" />
                            <span className="hidden sm:inline">
                                MCP ({mcpStatus.tools?.length || 12})
                            </span>
                        </span>
                        <span className="text-neutral-400 dark:text-zinc-700 hidden md:inline">|</span>
                        <span className="text-[10px] font-mono text-neutral-700 dark:text-zinc-300 truncate max-w-[180px] hidden md:inline">
                            {workspaceLabel}
                        </span>
                    </div>

                    {/* Center: Tactile Grab-Up Handle Pill */}
                    <div className="pixel-interactive flex flex-col items-center justify-center gap-0.5 px-3.5 py-1 rounded-[4px] hover:bg-black/5 dark:hover:bg-white/10 transition-colors">
                        <div className="w-9 h-1 rounded-none bg-[#18181b]/50 dark:bg-[#00f5d4]/70" />
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#111114] dark:text-white">
                            <PixelSpritePreview
                                characterId={pixelBuddy.character}
                                size={15}
                                isLightTheme={isPixelWhite}
                                animated={false}
                            />
                            <Bot className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#00f5d4]" />
                            <span className="font-pixel text-xs font-bold tracking-wide">
                                Grab up for MCP Agent
                            </span>
                        </div>
                    </div>

                    {/* Right: Quick Colored Mini & Full-Screen Buttons */}
                    <div className="flex items-center gap-1.5 shrink-0">
                        <span className="hidden lg:inline text-[10px] font-mono text-neutral-600 dark:text-zinc-400 mr-1">
                            Ctrl+Shift+A
                        </span>
                        <button
                            type="button"
                            data-no-drag="true"
                            onClick={() => handleModeChange("mini")}
                            className="pixel-interactive inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] font-pixel text-[11px] font-bold bg-[#e5e4da] dark:bg-[#14141c] hover:bg-[#dcdbd0] dark:hover:bg-[#1f1f2b] border-2 border-[#18181b] dark:border-white/25 text-[#111114] dark:text-white cursor-pointer"
                            title="Open Mini MCP Agent"
                        >
                            <ChevronUp className="w-3 h-3" />
                            <span>Mini</span>
                        </button>
                        <button
                            type="button"
                            data-no-drag="true"
                            onClick={() => handleModeChange("fullscreen")}
                            className="pixel-interactive inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] font-pixel text-[11px] font-bold bg-[#0f766e] text-white dark:bg-[#00f5d4] dark:text-[#08080a] border-2 border-[#18181b] dark:border-[#00f5d4] cursor-pointer"
                            title="Open Full-Screen MCP Agent"
                        >
                            <Maximize2 className="w-3 h-3" />
                            <span className="hidden sm:inline">Full</span>
                        </button>
                    </div>
                </footer>
            )}

            {/* ===== EXPANDED MINI OR FULL-SCREEN CHAT DRAWER ===== */}
            {showChatBody && (
                <div
                    style={
                        isDragging
                            ? {
                                  position: "fixed",
                                  left: "50%",
                                  bottom: 0,
                                  transform: "translateX(-50%)",
                                  width: dragSnapTarget === "fullscreen" ? "calc(100vw - 24px)" : "min(96vw, 1080px)",
                                  height: dragHeight,
                                  zIndex: 9995,
                              }
                            : mode === "fullscreen"
                            ? {
                                  position: "fixed",
                                  inset: "12px",
                                  zIndex: 9995,
                              }
                            : {
                                  position: "fixed",
                                  left: "50%",
                                  bottom: 0,
                                  transform: "translateX(-50%)",
                                  width: "min(96vw, 1080px)",
                                  height: miniHeight,
                                  zIndex: 9995,
                              }
                    }
                    className={`animate-drawer-up transition-[width,inset,border-radius] duration-200 ${
                        isDragging ? "transition-none" : ""
                    }`}
                >
                    <McpAgentChat
                        mode={mode === "fullscreen" || dragSnapTarget === "fullscreen" ? "fullscreen" : "mini"}
                        onModeChange={handleModeChange}
                        onDragHandlePointerDown={startVerticalDrag}
                        onClose={() => handleModeChange("collapsed")}
                        projectId={project?.id || null}
                        projectName={project?.name || null}
                        initialPrompt={initialPrompt}
                        initialContext={initialContext}
                        autoSend={autoSend}
                        onClearInitialPrompt={() => {
                            setInitialPrompt(null);
                            setAutoSend(false);
                        }}
                    />
                </div>
            )}
        </>
    );
};

export default McpAgentDock;
