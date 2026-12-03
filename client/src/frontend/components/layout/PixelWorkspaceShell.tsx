/**
 * PixelWorkspaceShell — Minimal 8-Bit Horizontal Project Shell
 *
 * Pure Pixel Black & Eye-Friendly White navigation bar with colored active tabs.
 * Transparent main canvas lets PixelCanvasBackground animate behind ProjectOverviewPage.
 */

import React, { lazy, Suspense, useEffect, useState } from "react";
import { useProjectStore } from "../../hooks/useProjectStore";
import { setActivePage, toggleTerminal, goBackPage, closeProject } from "../../stores/projectStore";
import type { FeaturePage } from "../../stores/projectStore";
import { useTheme } from "../../context/ThemeContext";
import { useSettings } from "../../context/SettingsContext";
import { UserAvatarPreview } from "../ui/PixelCanvas/UserAvatarPreview";
import { ProjectFavicon, syncDocumentFavicon } from "../ui/PixelFavicon/ProjectFavicon";
import ProfileModal from "../Modals/ProfileModal";
import type { SettingsTab } from "../../pages/SettingsPage";

const ProjectOverviewPage = lazy(() => import("../../pages/ProjectOverviewPage"));
const UnifiedDataWorkspace = lazy(() => import("../../pages/UnifiedDataWorkspace"));
const UnifiedDesignWorkspace = lazy(() => import("../../pages/UnifiedDesignWorkspace"));
const ProductStudioPage = lazy(() => import("../../pages/ProductStudioPage"));
const IdeaPage = lazy(() => import("../../pages/IdeaPage"));
const SettingsPage = lazy(() => import("../../pages/SettingsPage"));
const TeamSpacePage = lazy(() => import("../../pages/TeamSpacePage"));
const InitiationWizard = lazy(() => import("../project/InitiationWizard"));

import {
    Database,
    Dices,
    Hammer,
    Layout,
    LayoutDashboard,
    PlugZap,
    Settings,
    Users,
} from "lucide-react";

interface HorizontalNavTab {
    id: FeaturePage;
    label: string;
    matchPages: FeaturePage[];
    activeClasses: string;
    icon: React.ComponentType<{ className?: string }>;
}

const WORKSPACE_TABS: HorizontalNavTab[] = [
    {
        id: "dashboard",
        label: "Overview",
        matchPages: ["dashboard", "idea"],
        activeClasses: "bg-[#111114] text-white dark:bg-[#00f5d4] dark:text-[#08080a] border-[#18181b] dark:border-[#00f5d4]",
        icon: LayoutDashboard,
    },
    {
        id: "data",
        label: "Data",
        matchPages: ["data", "database", "apis", "usecases"],
        activeClasses: "bg-[#0f766e] text-white dark:bg-[#38bdf8] dark:text-[#08080a] border-[#18181b] dark:border-[#38bdf8]",
        icon: Database,
    },
    {
        id: "design",
        label: "UI",
        matchPages: ["design", "ui", "diagrams"],
        activeClasses: "bg-[#4f46e5] text-white dark:bg-[#a78bfa] dark:text-[#08080a] border-[#18181b] dark:border-[#a78bfa]",
        icon: Layout,
    },
    {
        id: "product",
        label: "Product",
        matchPages: ["product", "source", "code", "git"],
        activeClasses: "bg-[#b45309] text-white dark:bg-[#ffbe0b] dark:text-[#08080a] border-[#18181b] dark:border-[#ffbe0b]",
        icon: Hammer,
    },
    {
        id: "team",
        label: "Team",
        matchPages: ["team"],
        activeClasses: "bg-[#15803d] text-white dark:bg-[#34d399] dark:text-[#08080a] border-[#18181b] dark:border-[#34d399]",
        icon: Users,
    },
];

const PixelWorkspaceShell: React.FC = () => {
    const { project, projects, activePage, loading, terminalOpen, builderActive, pageHistory } = useProjectStore();
    const { isPixelWhite, pixelSkin, randomizePixelSkin } = useTheme();
    const { userProfile, mcpStatus } = useSettings();
    const [showProfileModal, setShowProfileModal] = useState(false);
    const [settingsTab, setSettingsTab] = useState<SettingsTab>("profile");

    const canGoBack = pageHistory && pageHistory.length > 0;

    useEffect(() => {
        const toggle = () => toggleTerminal();
        window.addEventListener("akasha:toggle-terminal", toggle);
        return () => window.removeEventListener("akasha:toggle-terminal", toggle);
    }, []);

    useEffect(() => {
        syncDocumentFavicon(project?.name, (project?.settings as any)?.favicon);
        return () => syncDocumentFavicon(null, null);
    }, [project?.name, (project?.settings as any)?.favicon]);

    const renderPage = () => {
        if (project?.status === "initializing") {
            return <InitiationWizard project={project} projectId={project.id} />;
        }
        switch (activePage) {
            case "dashboard":
                return <ProjectOverviewPage />;
            case "idea":
                return <IdeaPage />;
            case "data":
            case "database":
                return <UnifiedDataWorkspace initialTab="models" />;
            case "apis":
                return <UnifiedDataWorkspace initialTab="apis" />;
            case "usecases":
                return <UnifiedDataWorkspace initialTab="usecases" />;
            case "design":
            case "ui":
                return <UnifiedDesignWorkspace initialTab="ui" />;
            case "diagrams":
                return <UnifiedDesignWorkspace initialTab="diagrams" />;
            case "product":
            case "source":
            case "code":
            case "git":
                return <ProductStudioPage />;
            case "team":
                return <TeamSpacePage />;
            case "settings":
                return (
                    <SettingsPage
                        initialTab={settingsTab}
                        onBack={() => (canGoBack ? goBackPage() : setActivePage("dashboard"))}
                    />
                );
            default:
                return <ProjectOverviewPage />;
        }
    };

    return (
        <div className="akasha-ide-root h-screen w-screen flex flex-col bg-transparent text-[#111114] dark:text-white overflow-hidden relative selection:bg-cyan-500/20 pb-10">
            {/* ===== TOP: Minimal 8-Bit Pure-Black / Cream Nav ===== */}
            {!builderActive && (
                <header className="h-12 flex items-center justify-between gap-2 px-3 sm:px-4 select-none flex-shrink-0 relative z-20 backdrop-blur-md bg-[#f4f3eb]/95 dark:bg-[#0b0b0f]/95 border-b-2 border-[#18181b] dark:border-white/20 shadow-sm">
                    {/* Left: Back + Project Favicon */}
                    <div className="flex items-center gap-2 min-w-0">
                        <button
                            type="button"
                            onClick={() => {
                                if (project?.status === "initializing") {
                                    closeProject();
                                } else if (activePage !== "dashboard") {
                                    if (canGoBack) goBackPage();
                                    else setActivePage("dashboard");
                                } else {
                                    closeProject();
                                }
                            }}
                            title={activePage === "dashboard" ? "Back to Projects" : "Back"}
                            className="pixel-interactive px-2 py-1 text-[11px] font-pixel font-bold rounded-[4px] bg-black/5 dark:bg-[#14141c] hover:bg-black/10 dark:hover:bg-[#1e1e28] border-2 border-[#18181b]/40 dark:border-white/20 text-[#111114] dark:text-[#00f5d4] flex items-center gap-1 cursor-pointer"
                        >
                            <span>←</span>
                            <span className="hidden sm:inline">{activePage === "dashboard" ? "Projects" : "Back"}</span>
                        </button>

                        <div className="px-2 py-0.5 rounded-[4px] bg-black/5 dark:bg-[#14141c] border-2 border-[#18181b]/25 dark:border-white/20 flex items-center gap-2 max-w-[175px]">
                            <ProjectFavicon
                                name={project?.name || "Akasha"}
                                favicon={(project?.settings as any)?.favicon}
                                size={18}
                            />
                            <span className="font-pixel text-xs font-bold text-[#111114] dark:text-white tracking-tight truncate">
                                {project?.name || "Project"}
                            </span>
                        </div>
                    </div>

                    {/* Center: Minimal 5-Tab Color-Coded Segmented Nav */}
                    {project?.status !== "initializing" && (
                        <nav className="flex items-center gap-1 overflow-x-auto scrollbar-none p-0.5 rounded-[4px] bg-black/5 dark:bg-[#08080a] border-2 border-[#18181b]/25 dark:border-white/20">
                            {WORKSPACE_TABS.map((tab) => {
                                const Icon = tab.icon;
                                const isActive = tab.matchPages.includes(activePage);
                                return (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => setActivePage(tab.id)}
                                        className={`pixel-interactive px-2.5 py-1 rounded-[3px] font-pixel text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer border transition-all ${
                                            isActive
                                                ? tab.activeClasses
                                                : "text-neutral-700 dark:text-zinc-300 border-transparent hover:bg-black/5 dark:hover:bg-white/10"
                                        }`}
                                    >
                                        <Icon className="w-3.5 h-3.5" />
                                        <span className="hidden md:inline">{tab.label}</span>
                                    </button>
                                );
                            })}
                        </nav>
                    )}

                    {/* Right: Compact Color-Accented Actions */}
                    <div className="flex items-center gap-1.5 shrink-0">
                        <button
                            type="button"
                            onClick={() => {
                                setSettingsTab("mcp");
                                setActivePage("settings");
                            }}
                            className={`pixel-interactive inline-flex items-center gap-1 px-2 py-1 rounded-[4px] font-pixel text-[11px] font-bold border-2 cursor-pointer ${
                                mcpStatus.status === "connected"
                                    ? "bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 border-emerald-700 dark:border-emerald-400/60"
                                    : "bg-[#f4f3eb] dark:bg-[#14141c] text-[#111114] dark:text-[#00f5d4] border-[#18181b] dark:border-white/25"
                            }`}
                            title="MCP Agent Settings"
                        >
                            <PlugZap className="w-3 h-3" />
                            <span className="font-mono text-[10px]">{mcpStatus.tools?.length || 12}</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                randomizePixelSkin();
                                window.dispatchEvent(new CustomEvent("akasha:agent-activity"));
                            }}
                            style={{ borderColor: pixelSkin.accent }}
                            className="pixel-interactive p-1.5 rounded-[4px] bg-[#f4f3eb] dark:bg-[#14141c] border-2 text-[#111114] dark:text-white cursor-pointer"
                            title={`Roll Random 8-Bit Theme (${pixelSkin.paletteName} · ${pixelSkin.borderLabel} · ${pixelSkin.shapeLabel})`}
                        >
                            <Dices className="w-3.5 h-3.5" style={{ color: pixelSkin.accent }} />
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                setSettingsTab("profile");
                                setActivePage("settings");
                            }}
                            className={`pixel-interactive p-1.5 rounded-[4px] border-2 cursor-pointer ${
                                activePage === "settings"
                                    ? "bg-[#111114] text-white dark:bg-[#a78bfa] dark:text-[#08080a] border-[#18181b] dark:border-[#a78bfa]"
                                    : "bg-[#f4f3eb] dark:bg-[#14141c] border-[#18181b] dark:border-white/25 text-[#111114] dark:text-zinc-200"
                            }`}
                            title="Settings & Profile"
                        >
                            <Settings className="w-3.5 h-3.5" />
                        </button>

                        <button
                            type="button"
                            onClick={() => setShowProfileModal(true)}
                            className="pixel-interactive w-7 h-7 rounded-[4px] bg-[#111114] dark:bg-[#00f5d4] border-2 border-[#18181b] dark:border-[#00f5d4] flex items-center justify-center cursor-pointer"
                            title={`${userProfile.displayName} Profile`}
                        >
                            <UserAvatarPreview
                                avatarId={userProfile.avatarId}
                                customAvatar={userProfile.customAvatar}
                                size={16}
                                isLightTheme={!isPixelWhite}
                                animated={false}
                            />
                        </button>
                    </div>
                </header>
            )}

            {/* ===== MAIN TRANSPARENT CANVAS LAYER ===== */}
            <div className="akasha-foreground-content flex-1 flex flex-col overflow-hidden min-w-0 bg-transparent">
                <div
                    key={activePage}
                    className={`ide-page flex-1 relative overflow-hidden page-shell-enter ${terminalOpen ? "h-[65%]" : ""}`}
                >
                    {loading && (
                        <div className="absolute inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center">
                            <span className="font-pixel text-xs font-bold text-white">
                                Loading workspace...
                            </span>
                        </div>
                    )}
                    <Suspense fallback={<PageLoadingState />}>{renderPage()}</Suspense>
                </div>

                {terminalOpen && (
                    <div className="h-[35%] border-t-2 border-[#18181b] dark:border-white/20 bg-[#f4f3eb]/90 dark:bg-[#0b0b0f]/95 backdrop-blur-xl">
                        <div className="h-7 px-3 flex items-center gap-4 text-[11px] border-b border-black/10 dark:border-white/10 text-neutral-700 dark:text-zinc-300 font-pixel font-bold">
                            <span>Terminal</span>
                        </div>
                    </div>
                )}
            </div>

            <ProfileModal
                isOpen={showProfileModal}
                onClose={() => setShowProfileModal(false)}
                projectCount={(projects || []).length}
                onOpenSettingsTab={(tab) => {
                    setSettingsTab(tab);
                    setActivePage("settings");
                }}
            />
        </div>
    );
};

const PageLoadingState: React.FC = () => (
    <div className="h-full w-full flex items-center justify-center font-pixel text-xs text-neutral-600 dark:text-zinc-400">
        Loading workspace...
    </div>
);

export default PixelWorkspaceShell;
