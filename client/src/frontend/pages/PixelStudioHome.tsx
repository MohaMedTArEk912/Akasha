/**
 * DashboardLanding — Akasha Pixel Studio Horizontal Landing Hub
 *
 * Clean, high-contrast Pixel Black & Pixel White layout:
 * - No theme switcher on the landing page (theme is managed in Settings)
 * - No Canvas & Agent clutter on landing page (lives inside Settings)
 * - No AI Model / API Key UI (100% MCP-driven)
 * - Fixed dark-mode card contrast + multi-frame pixel animations
 */

import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useProjectStore } from "../hooks/useProjectStore";
import { useSettings } from "../context/SettingsContext";
import { useTheme } from "../context/ThemeContext";
import {
  createProject,
  deleteProject,
  importProject,
  ingestGitHubProject,
  openProject,
  initWorkspace,
  saveProjectFavicon,
} from "../stores/projectStore";
import { useApi } from "../hooks/useApi";
import { useToast } from "../context/ToastContext";
import { PixelSpritePreview } from "../components/ui/PixelCanvas/pixelSprites";
import { UserAvatarPreview } from "../components/ui/PixelCanvas/UserAvatarPreview";
import {
  ProjectFavicon,
  getProjectEmblemPalette,
} from "../components/ui/PixelFavicon/ProjectFavicon";
import ProfileModal from "../components/Modals/ProfileModal";
import FaviconMakerModal from "../components/Modals/FaviconMakerModal";
import { PixelButton, PixelCard } from "../components/ui/PixelUI";
import {
  Search,
  Upload,
  Settings as SettingsIcon,
  X,
  CornerDownLeft,
  GitBranch,
  Sparkles,
  CheckCircle2,
  Loader2,
  ArrowRight,
  ShieldCheck,
  ChevronDown,
  Lock,
  Globe,
  Check,
  User,
  Star,
  Building2,
  GitFork,
  FolderGit2,
  Plus,
  Palette,
  Dices,
} from "lucide-react";

const SettingsPage = lazy(() => import("./SettingsPage"));

type SettingsTabId = "profile" | "theme" | "character" | "mcp" | "project" | "appearance";

interface ProjectSummary {
  id: string;
  name: string;
  description?: string;
  settings?: Record<string, any>;
  stats?: {
    models?: number;
    apis?: number;
    pages?: number;
    useCases?: number;
  };
  updated_at: string;
}

const PRESETS = [
  { label: "SaaS", prompt: "SaaS Platform" },
  { label: "Agent", prompt: "AI Assistant" },
  { label: "Store", prompt: "Storefront" },
  { label: "App", prompt: "Mobile App" },
];

export const DashboardLanding: React.FC = () => {
  const { projects } = useProjectStore();
  const { cursorTrail, pixelBuddy, userProfile, mcpStatus } = useSettings();
  const { isPixelWhite, pixelSkin, randomizePixelSkin } = useTheme();
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const api = useApi();
  const [query, setQuery] = useState("");
  const [newProjectTitle, setNewProjectTitle] = useState("");
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importTab, setImportTab] = useState<"github" | "json">("github");

  // GitHub Ingestion State
  const [repoUrl, setRepoUrl] = useState("");
  const [repoBranch, setRepoBranch] = useState("main");
  const [ghConnected, setGhConnected] = useState(false);
  const [ghUser, setGhUser] = useState<any>(null);
  const [userRepos, setUserRepos] = useState<any[]>([]);
  const [reposLoading, setReposLoading] = useState(false);
  const [repoDropdownOpen, setRepoDropdownOpen] = useState(false);
  const [repoFilterTab, setRepoFilterTab] = useState<"all" | "self" | "starred" | "org">("all");
  const [repoSearchQuery, setRepoSearchQuery] = useState("");
  const repoDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!repoDropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (repoDropdownRef.current && !repoDropdownRef.current.contains(e.target as Node)) {
        setRepoDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setRepoDropdownOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [repoDropdownOpen]);

  const [isIngesting, setIsIngesting] = useState(false);
  const [ingestStep, setIngestStep] = useState(1);

  const [importJson, setImportJson] = useState("");
  const [isImporting, setIsImporting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTabId>("profile");
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [faviconTarget, setFaviconTarget] = useState<{
    id: string;
    name: string;
    favicon?: string;
  } | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const openSettingsAt = (tab: SettingsTabId = "profile") => {
    setSettingsInitialTab(tab);
    setShowSettings(true);
  };

  const allProjects = useMemo(() => projects || [], [projects]);

  useEffect(() => {
    void initWorkspace();
  }, []);

  useEffect(() => {
    if (isImportOpen && importTab === "github") {
      void checkGhStatus();
    }
  }, [isImportOpen, importTab]);

  useEffect(() => {
    const handleFocus = () => {
      if (isImportOpen && importTab === "github") {
        void checkGhStatus();
      }
    };
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [isImportOpen, importTab]);

  useEffect(() => {
    const handleOpenSettings = (e: Event) => {
      const custom = e as CustomEvent<{ tab?: SettingsTabId }>;
      openSettingsAt(custom.detail?.tab || "profile");
    };
    const handleKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === ",") {
        e.preventDefault();
        openSettingsAt("profile");
      }
    };
    window.addEventListener("akasha:open-settings", handleOpenSettings);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("akasha:open-settings", handleOpenSettings);
      window.removeEventListener("keydown", handleKey);
    };
  }, []);

  const checkGhStatus = async () => {
    try {
      const status = await api.githubStatus();
      setGhConnected(status.connected);
      setGhUser(status.user);
      if (status.connected) {
        setReposLoading(true);
        try {
          const [allRepos, starredRepos] = await Promise.all([
            api.githubRepos(1, 100).catch(() => []),
            api.githubRepos(1, 100, "starred").catch(() => []),
          ]);
          const starredIds = new Set(
            (Array.isArray(starredRepos) ? starredRepos : []).map((r: any) => r.id)
          );
          const reposMap = new Map<number, any>();
          if (Array.isArray(allRepos)) {
            for (const r of allRepos) {
              reposMap.set(r.id, { ...r, isStarred: starredIds.has(r.id) });
            }
          }
          if (Array.isArray(starredRepos)) {
            for (const r of starredRepos) {
              if (reposMap.has(r.id)) {
                reposMap.get(r.id).isStarred = true;
              } else {
                reposMap.set(r.id, { ...r, isStarred: true });
              }
            }
          }
          setUserRepos(Array.from(reposMap.values()));
        } finally {
          setReposLoading(false);
        }
      }
    } catch {
      setGhConnected(false);
    }
  };

  const selectedRepo = useMemo(() => {
    if (!repoUrl) return null;
    return userRepos.find(
      (r) =>
        r.full_name?.toLowerCase() === repoUrl.toLowerCase() ||
        r.html_url?.toLowerCase() === repoUrl.toLowerCase() ||
        r.name?.toLowerCase() === repoUrl.toLowerCase()
    );
  }, [userRepos, repoUrl]);

  const repoCounts = useMemo(() => {
    let selfCount = 0;
    let starredCount = 0;
    let orgCount = 0;
    for (const r of userRepos) {
      const isSelf = Boolean(
        ghUser?.login && r.owner?.login?.toLowerCase() === ghUser.login.toLowerCase()
      );
      if (isSelf) selfCount++;
      else orgCount++;
      if (r.isStarred || (typeof r.stargazers_count === "number" && r.stargazers_count > 0)) {
        starredCount++;
      }
    }
    return { all: userRepos.length, self: selfCount, starred: starredCount, org: orgCount };
  }, [userRepos, ghUser]);

  const filteredRepos = useMemo(() => {
    return userRepos.filter((r) => {
      if (repoFilterTab === "self") {
        const isSelf = Boolean(
          ghUser?.login && r.owner?.login?.toLowerCase() === ghUser.login.toLowerCase()
        );
        if (!isSelf) return false;
      } else if (repoFilterTab === "starred") {
        const isStarred = Boolean(
          r.isStarred || (typeof r.stargazers_count === "number" && r.stargazers_count > 0)
        );
        if (!isStarred) return false;
      } else if (repoFilterTab === "org") {
        const isOrg = Boolean(
          r.owner?.type === "Organization" ||
            (ghUser?.login && r.owner?.login?.toLowerCase() !== ghUser.login.toLowerCase())
        );
        if (!isOrg) return false;
      }
      if (repoSearchQuery.trim()) {
        const q = repoSearchQuery.toLowerCase().trim();
        return Boolean(
          r.name?.toLowerCase().includes(q) ||
            r.full_name?.toLowerCase().includes(q) ||
            r.description?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [userRepos, repoFilterTab, repoSearchQuery, ghUser]);

  const handleGitHubIngest = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = repoUrl.trim();
    if (!target) {
      toast.showToast("Please enter a repository (e.g. owner/repo or URL)", "error");
      return;
    }
    setIsIngesting(true);
    setIngestStep(1);
    const timer1 = setTimeout(() => setIngestStep(2), 2500);
    const timer2 = setTimeout(() => setIngestStep(3), 5500);
    const timer3 = setTimeout(() => setIngestStep(4), 8500);

    try {
      const res = await ingestGitHubProject({
        url: target,
        branch: repoBranch.trim() || undefined,
      });
      setIngestStep(5);
      toast.showToast(
        `Ingested ${res?.stats?.modelsCount || 0} models and ${res?.stats?.tasksCount || 0} tasks!`,
        "success"
      );
      setIsImportOpen(false);
      setRepoUrl("");
    } catch (err: any) {
      toast.showToast(`Ingestion failed: ${err.message || err}`, "error");
    } finally {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      setIsIngesting(false);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const filteredProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allProjects;
    return allProjects.filter((p) => p.name.toLowerCase().includes(q));
  }, [allProjects, query]);

  const jsonError = useMemo(() => {
    if (!importJson.trim()) return "Empty";
    try {
      JSON.parse(importJson);
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : "Invalid JSON";
    }
  }, [importJson]);

  const handleCreate = async (nameToCreate: string) => {
    const finalName = nameToCreate.trim();
    if (!finalName || isCreating) return;
    setIsCreating(true);
    try {
      await createProject(finalName, "");
      setQuery("");
      setNewProjectTitle("");
      window.dispatchEvent(new CustomEvent("akasha:agent-activity"));
      toast.showToast("Created", "success");
    } catch (err) {
      toast.showToast(`Error: ${err}`, "error");
    } finally {
      setIsCreating(false);
    }
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (jsonError) {
      toast.showToast(`Invalid JSON: ${jsonError}`, "error");
      return;
    }
    setIsImporting(true);
    try {
      await importProject(importJson);
      setImportJson("");
      setIsImportOpen(false);
      toast.showToast("Imported", "success");
    } catch (err) {
      toast.showToast(`Import error: ${err}`, "error");
    } finally {
      setIsImporting(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setImportJson(text);
      toast.showToast(`${file.name} loaded`, "success");
    } catch {
      toast.showToast("File read failed", "error");
    } finally {
      e.target.value = "";
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteProject(id, true);
      setConfirmDeleteId(null);
      toast.showToast("Deleted", "success");
    } catch (err) {
      toast.showToast(`Delete error: ${err}`, "error");
    }
  };

  if (showSettings) {
    return (
      <div className="relative h-screen w-screen overflow-hidden flex flex-col bg-transparent text-[#111114] dark:text-[#f5f5f7] pb-10">
        <div className="relative z-10 flex-1 overflow-hidden">
          <Suspense
            fallback={
              <div className="h-full w-full flex items-center justify-center text-xs text-neutral-500">
                Loading settings...
              </div>
            }
          >
            <SettingsPage
              initialTab={settingsInitialTab}
              onBack={() => setShowSettings(false)}
            />
          </Suspense>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-screen w-screen overflow-hidden flex flex-col bg-transparent text-[#111114] dark:text-[#f5f5f7] selection:bg-cyan-500/20 pb-10">
      {/* ===== MINIMAL TOP NAVIGATION BAR (Pure Black / Cream White + Colored Actions) ===== */}
      <header className="relative z-30 border-b-2 border-[#18181b] dark:border-white/20 bg-[#f4f3eb]/95 dark:bg-[#0b0b0f]/95 backdrop-blur-md px-4 sm:px-5 h-12 flex items-center justify-between gap-3 shrink-0 animate-pixel-enter">
        {/* Left: Minimal Pixel Brand */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded-[4px] bg-[#e5e4da] dark:bg-[#14141c] border-2 border-[#18181b] dark:border-[#00f5d4]/70 flex items-center justify-center animate-pixel-hop">
            <PixelSpritePreview
              characterId={pixelBuddy.character}
              size={20}
              isLightTheme={isPixelWhite}
              animated
            />
          </div>
          <span className="font-arcade text-[12px] tracking-[0.14em] uppercase text-[#111114] dark:text-[#00f5d4]">
            AKASHA
          </span>
        </div>

        {/* Center: Compact Command Search */}
        <div className="flex-1 max-w-md mx-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleCreate(query);
            }}
            className="relative flex items-center"
          >
            <Search className="absolute left-2.5 w-3.5 h-3.5 text-neutral-600 dark:text-[#00f5d4] pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search or Enter new project..."
              className="w-full h-8 pl-8 pr-20 rounded-[4px] bg-white dark:bg-[#08080a] border-2 border-[#18181b] dark:border-white/25 text-xs font-medium text-[#111114] dark:text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#0f766e] dark:focus:border-[#00f5d4] transition-colors"
            />
            <div className="absolute right-1.5 flex items-center gap-1">
              {query.trim() ? (
                <>
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className="p-1 rounded-[3px] text-neutral-500 hover:text-[#111114] dark:hover:text-white cursor-pointer"
                    title="Clear"
                  >
                    <X className="w-3 h-3" />
                  </button>
                  <button
                    type="submit"
                    disabled={isCreating}
                    className="flex items-center gap-1 px-2 py-0.5 rounded-[3px] font-pixel text-[11px] font-bold bg-[#0f766e] text-white dark:bg-[#00f5d4] dark:text-[#08080a] cursor-pointer"
                  >
                    <span>{isCreating ? "..." : "Create"}</span>
                    <CornerDownLeft className="w-2.5 h-2.5" />
                  </button>
                </>
              ) : (
                <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono text-neutral-600 dark:text-zinc-300 bg-black/5 dark:bg-white/10 rounded-[3px] border border-black/20 dark:border-white/20">
                  ⌘K
                </kbd>
              )}
            </div>
          </form>
        </div>

        {/* Right: Minimal Colored Icon Strip */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => openSettingsAt("mcp")}
            title="MCP Agent Status & Config"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] font-pixel text-[11px] font-bold border-2 pixel-interactive cursor-pointer ${
              mcpStatus.status === "connected"
                ? "bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 border-emerald-700 dark:border-emerald-400/60"
                : mcpStatus.status === "error"
                ? "bg-rose-500/20 text-rose-900 dark:text-rose-300 border-rose-700 dark:border-rose-400/60"
                : "bg-[#f4f3eb] dark:bg-[#14141c] text-[#111114] dark:text-[#00f5d4] border-[#18181b] dark:border-white/25"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-none ${
                mcpStatus.status === "connected"
                  ? "bg-emerald-500"
                  : mcpStatus.status === "testing"
                  ? "bg-amber-400 animate-ping"
                  : mcpStatus.status === "error"
                  ? "bg-rose-500"
                  : "bg-[#00f5d4]"
              }`}
            />
            <span className="hidden sm:inline">MCP</span>
            <span className="font-mono text-[10px]">
              {mcpStatus.status === "connected" ? mcpStatus.tools.length : "12"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              randomizePixelSkin();
              window.dispatchEvent(new CustomEvent("akasha:agent-activity"));
            }}
            style={{ borderColor: pixelSkin.accent }}
            className="p-1.5 rounded-[4px] bg-[#f4f3eb] dark:bg-[#14141c] border-2 text-[#111114] dark:text-white pixel-interactive cursor-pointer"
            title={`Roll Random 8-Bit Theme (${pixelSkin.paletteName} · ${pixelSkin.borderLabel} · ${pixelSkin.shapeLabel})`}
          >
            <Dices className="w-3.5 h-3.5" style={{ color: pixelSkin.accent }} />
          </button>

          <button
            type="button"
            onClick={() => setIsImportOpen(true)}
            className="p-1.5 rounded-[4px] bg-[#f4f3eb] dark:bg-[#14141c] border-2 border-[#18181b] dark:border-violet-400/50 text-[#111114] dark:text-violet-300 pixel-interactive cursor-pointer"
            title="Import GitHub Repo or JSON"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => openSettingsAt("profile")}
            className="p-1.5 rounded-[4px] bg-[#f4f3eb] dark:bg-[#14141c] border-2 border-[#18181b] dark:border-white/25 text-[#111114] dark:text-white pixel-interactive cursor-pointer"
            title="Settings (Profile, Theme, Canvas, MCP)"
          >
            <SettingsIcon className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowProfileModal(true)}
            className="w-8 h-8 rounded-[4px] bg-[#0f766e] dark:bg-[#00f5d4] border-2 border-[#18181b] dark:border-[#00f5d4] flex items-center justify-center pixel-interactive cursor-pointer"
            title={`${userProfile.displayName} Profile`}
          >
            <UserAvatarPreview
              avatarId={userProfile.avatarId}
              customAvatar={userProfile.customAvatar}
              size={18}
              isLightTheme={!isPixelWhite}
              animated={false}
            />
          </button>
        </div>
      </header>

      {/* ===== HORIZONTAL TWO-COLUMN WORKSPACE ===== */}
      <div className="relative z-10 flex-1 flex flex-col lg:flex-row gap-5 px-4 sm:px-6 py-5 overflow-y-auto lg:overflow-hidden">
        {/* LEFT COLUMN: Welcome + Quick Project Creator (Canvas & Agent moved to Settings) */}
        <aside className="w-full lg:w-[320px] xl:w-[340px] shrink-0 flex flex-col gap-3.5 lg:h-full lg:overflow-y-auto custom-scrollbar">
          {/* Welcome & Profile Summary */}
          <div className="p-4 rounded-2xl pixel-surface animate-pixel-enter stagger-1 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-[4px] bg-[#e5e4da] dark:bg-white/10 border-2 border-[#18181b] dark:border-white/20 flex items-center justify-center shrink-0">
                  <UserAvatarPreview
                    avatarId={userProfile.avatarId}
                    customAvatar={userProfile.customAvatar}
                    size={28}
                    isLightTheme={isPixelWhite}
                    animated
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#111114] dark:text-white truncate">
                    {userProfile.displayName}
                  </div>
                  <div className="text-[10px] font-mono text-neutral-600 dark:text-neutral-400 truncate">
                    {userProfile.handle} · {allProjects.length} projects
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowProfileModal(true)}
                className="px-2.5 py-1 rounded-lg text-[10px] font-bold border-2 border-[#18181b] dark:border dark:border-white/20 hover:bg-black/5 dark:hover:bg-white/10 pixel-interactive cursor-pointer shrink-0"
              >
                Profile
              </button>
            </div>

            <div className="text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
              Launch a project, edit through the centralized MCP Agent in the bottom chat, and export a real runnable app.
            </div>
          </div>

          {/* Quick Project Creator & Starters */}
          <div className="p-4 rounded-2xl pixel-surface animate-pixel-enter stagger-2 space-y-3">
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
              Create Project
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleCreate(newProjectTitle || "New Akasha App");
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={newProjectTitle}
                onChange={(e) => setNewProjectTitle(e.target.value)}
                placeholder="Project name..."
                className="flex-1 h-9 px-3 rounded-[4px] bg-white dark:bg-[#08080a] border-2 border-[#18181b]/60 dark:border-white/20 text-xs text-[#111114] dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
              />
              <button
                type="submit"
                disabled={isCreating}
                className="inline-flex items-center gap-1 px-3 h-9 rounded-[4px] font-pixel text-xs font-bold bg-[#0f766e] text-white dark:bg-[#00f5d4] dark:text-[#08080a] border-2 border-[#18181b] dark:border-[#00f5d4] pixel-interactive cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New</span>
              </button>
            </form>

            <div className="grid grid-cols-4 gap-1.5">
              {PRESETS.map((p, idx) => {
                const presetColors = [
                  "dark:border-[#00f5d4]/50 dark:text-[#00f5d4]",
                  "dark:border-[#a78bfa]/50 dark:text-[#a78bfa]",
                  "dark:border-[#ffbe0b]/50 dark:text-[#ffbe0b]",
                  "dark:border-[#34d399]/50 dark:text-[#34d399]",
                ];
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => handleCreate(p.prompt)}
                    className={`py-1.5 rounded-[4px] font-pixel text-xs font-bold bg-[#e5e4da] dark:bg-[#08080a] hover:bg-[#dcdbd0] dark:hover:bg-[#14141c] border-2 border-[#18181b] ${presetColors[idx % 4]} text-[#111114] pixel-interactive cursor-pointer`}
                  >
                    + {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick MCP Agent Action */}
          <div className="p-4 rounded-[4px] pixel-surface animate-pixel-enter stagger-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-arcade text-[9px] uppercase tracking-wider text-neutral-600 dark:text-[#00f5d4]">
                MCP Agent Ready
              </span>
              <button
                type="button"
                onClick={() => openSettingsAt("mcp")}
                className="text-[10px] font-mono font-bold text-[#0f766e] dark:text-[#00f5d4] hover:underline cursor-pointer"
              >
                Settings →
              </button>
            </div>
            <p className="text-[11px] text-neutral-700 dark:text-zinc-300 leading-relaxed">
              {mcpStatus.status === "connected"
                ? `${mcpStatus.tools.length} tools verified via stdio MCP.`
                : "Connected to built-in MCP server. Open a project or grab the bottom footer to chat."}
            </p>
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("akasha:open-chat", { detail: { mode: "mini" } })
                )
              }
              className="w-full py-2 rounded-[4px] font-pixel text-xs font-bold bg-[#4f46e5] text-white dark:bg-[#a78bfa] dark:text-[#08080a] border-2 border-[#18181b] dark:border-[#a78bfa] pixel-interactive cursor-pointer"
            >
              Open Bottom MCP Agent
            </button>
          </div>
        </aside>

        {/* RIGHT COLUMN: Wide Horizontal Projects Grid */}
        <main className="flex-1 min-w-0 flex flex-col gap-3.5 lg:h-full overflow-hidden">
          {/* Projects Header Strip (Minimal) */}
          <div className="flex items-center justify-between gap-3 px-1 shrink-0 animate-pixel-enter">
            <div className="flex items-center gap-2.5">
              <h1 className="font-pixel text-base font-bold tracking-tight text-[#111114] dark:text-white">
                Workspace Projects
              </h1>
              <span className="px-2 py-0.5 rounded-[4px] font-arcade text-[9px] bg-[#f4f3eb] dark:bg-[#15192b] border-2 border-[#18181b] dark:border-[#00f5d4]/50 text-[#111114] dark:text-[#00f5d4]">
                {filteredProjects.length}
              </span>
              {query.trim() && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="text-[11px] font-mono text-neutral-700 dark:text-[#00f5d4] hover:underline cursor-pointer"
                >
                  Clear filter
                </button>
              )}
            </div>
          </div>

          {/* Projects Grid */}
          <div className="flex-1 overflow-y-auto pr-1 custom-scrollbar">
            {filteredProjects.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3.5">
                {filteredProjects.map((project, idx) => (
                  <ProjectCard
                    key={project.id}
                    project={project}
                    index={idx}
                    accentColor={cursorTrail.color}
                    onOpen={() => openProject(project.id)}
                    onEditFavicon={() =>
                      setFaviconTarget({
                        id: project.id,
                        name: project.name,
                        favicon: project.settings?.favicon,
                      })
                    }
                    onDelete={() => setConfirmDeleteId(project.id)}
                  />
                ))}
              </div>
            ) : allProjects.length === 0 ? (
              <div className="h-full min-h-[260px] rounded-[4px] border-2 border-dashed border-[#18181b]/40 dark:border-white/20 bg-[#f4f3eb]/90 dark:bg-[#0e0e13]/90 backdrop-blur-md flex flex-col items-center justify-center text-center p-8 space-y-3 animate-pixel-enter">
                <PixelSpritePreview
                  characterId={pixelBuddy.character}
                  size={44}
                  isLightTheme={isPixelWhite}
                  animated
                />
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[#111114] dark:text-white">
                    No projects yet
                  </h3>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 max-w-xs">
                    Create a project on the left or click Import Repo above.
                  </p>
                </div>
              </div>
            ) : (
              <div className="h-48 flex flex-col items-center justify-center text-center space-y-2">
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  No projects match "{query}"
                </p>
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="text-xs font-bold text-[#111114] dark:text-white hover:underline cursor-pointer"
                >
                  Reset search
                </button>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* ===== USER PROFILE MODAL ===== */}
      <ProfileModal
        isOpen={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        projectCount={allProjects.length}
        onOpenSettingsTab={(tab) => openSettingsAt(tab)}
      />

      {/* ===== EXPANDED DUAL-MODE IMPORT SHEET ===== */}
      {isImportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 dark:bg-black/75 backdrop-blur-md animate-fade-in"
            onClick={() => {
              if (repoDropdownOpen) setRepoDropdownOpen(false);
              else if (!isIngesting) setIsImportOpen(false);
            }}
          />

          <PixelCard
            variant="elevated"
            interactive={false}
            className="pixel-no-clip relative z-10 w-full max-w-xl p-6 shadow-2xl animate-pixel-pop !overflow-visible"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight text-[#111114] dark:text-white">
                  Import Project
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-black/10 dark:bg-white/10 text-[#111114] dark:text-neutral-300">
                  MCP Architecture
                </span>
              </div>
              <button
                type="button"
                disabled={isIngesting}
                onClick={() => setIsImportOpen(false)}
                className="text-xs font-medium text-neutral-500 hover:text-[#111114] dark:hover:text-white disabled:opacity-40 cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-2 p-1 rounded-xl bg-black/5 dark:bg-white/5 border border-black/15 dark:border-white/10 mb-4">
              <button
                type="button"
                disabled={isIngesting}
                onClick={() => setImportTab("github")}
                className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  importTab === "github"
                    ? "bg-white dark:bg-[#1a1d2e] text-[#111114] dark:text-white shadow-sm border border-[#18181b]/30 dark:border-white/15"
                    : "text-neutral-500 hover:text-[#111114] dark:hover:text-white"
                }`}
              >
                <GitBranch className="w-3.5 h-3.5 text-cyan-500" />
                <span>GitHub Repository</span>
              </button>
              <button
                type="button"
                disabled={isIngesting}
                onClick={() => setImportTab("json")}
                className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  importTab === "json"
                    ? "bg-white dark:bg-[#1a1d2e] text-[#111114] dark:text-white shadow-sm border border-[#18181b]/30 dark:border-white/15"
                    : "text-neutral-500 hover:text-[#111114] dark:hover:text-white"
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>JSON Schema</span>
              </button>
            </div>

            {importTab === "github" && (
              <div>
                {isIngesting ? (
                  <div className="py-6 px-4 space-y-5 text-center animate-fade-in">
                    <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
                      <div className="absolute inset-0 rounded-full border-2 border-cyan-500/20 animate-ping" />
                      <div className="w-14 h-14 rounded-full bg-cyan-500/10 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
                        <Loader2 className="w-7 h-7 animate-spin" />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-sm font-bold text-[#111114] dark:text-white">
                        Ingestion in Progress
                      </h4>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 font-mono">
                        Reading source code, detecting schemas & generating architecture
                      </p>
                    </div>
                    <div className="space-y-2 text-left bg-black/5 dark:bg-white/5 p-3.5 rounded-xl border border-black/10 dark:border-white/10">
                      {[
                        { step: 1, label: "Scanning Git tree & discovering file structure" },
                        { step: 2, label: "Reading manifests, models, routes & controllers" },
                        { step: 3, label: "Synthesizing data models, REST APIs & UI pages" },
                        { step: 4, label: "Auditing structure & preparing workspace" },
                        { step: 5, label: "Finalizing project" },
                      ].map((item) => (
                        <div key={item.step} className="flex items-center gap-2.5 text-xs">
                          {ingestStep > item.step ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                          ) : ingestStep === item.step ? (
                            <Loader2 className="w-4 h-4 text-cyan-400 animate-spin flex-shrink-0" />
                          ) : (
                            <div className="w-4 h-4 rounded-full border border-neutral-400 flex-shrink-0" />
                          )}
                          <span className="font-mono text-[11px]">{item.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleGitHubIngest} className="space-y-4">
                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-xs">
                      {ghConnected && ghUser ? (
                        <div className="flex items-center gap-2">
                          <img
                            src={ghUser.avatar_url}
                            alt=""
                            className="w-5 h-5 rounded-full border border-black/10 dark:border-white/20"
                          />
                          <span className="font-mono text-[11px]">
                            Connected as <strong>@{ghUser.login}</strong>
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-neutral-600 dark:text-neutral-400 text-[11px]">
                          <GitBranch className="w-4 h-4" />
                          <span>Enter public repo or connect GitHub</span>
                        </div>
                      )}

                      {!ghConnected ? (
                        <button
                          type="button"
                          onClick={() => {
                            const w = 600;
                            const h = 700;
                            const left = window.screen.width / 2 - w / 2;
                            const top = window.screen.height / 2 - h / 2;
                            window.open(
                              "/api/github/login",
                              "github-oauth",
                              `width=${w},height=${h},top=${top},left=${left}`
                            );
                          }}
                          className="px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold bg-[#111114] text-white dark:bg-white dark:text-[#08080a] cursor-pointer"
                        >
                          Sign In
                        </button>
                      ) : (
                        <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-bold">
                          <CheckCircle2 className="w-3 h-3" /> OAuth Active
                        </span>
                      )}
                    </div>

                    {ghConnected && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400 flex items-center gap-1.5">
                            <FolderGit2 className="w-3.5 h-3.5 text-cyan-500" />
                            <span>Select repository</span>
                          </label>
                          <span className="text-[10px] text-neutral-500 font-mono">
                            {reposLoading ? "Fetching..." : `${userRepos.length} available`}
                          </span>
                        </div>

                        <div ref={repoDropdownRef} className="relative z-30">
                          <button
                            type="button"
                            onClick={() => setRepoDropdownOpen((prev) => !prev)}
                            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#08080a] border border-black/20 dark:border-white/15 text-left cursor-pointer"
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-1 mr-2">
                              <GitBranch className="w-4 h-4 text-neutral-500 shrink-0" />
                              <span className="font-mono text-xs font-semibold truncate">
                                {selectedRepo
                                  ? selectedRepo.full_name
                                  : repoUrl || "Choose one of your repositories..."}
                              </span>
                            </div>
                            <ChevronDown className="w-4 h-4 text-neutral-400" />
                          </button>

                          {repoDropdownOpen && (
                            <div className="absolute left-0 right-0 top-full mt-1.5 z-50 p-3 rounded-2xl bg-[#111116] text-white border border-white/20 shadow-2xl space-y-2.5">
                              <div className="flex items-center gap-1 overflow-x-auto pb-1 border-b border-white/10">
                                {(
                                  [
                                    { key: "all", label: "All", icon: <FolderGit2 className="w-3 h-3 text-cyan-400" />, count: repoCounts.all },
                                    { key: "self", label: "Self", icon: <User className="w-3 h-3 text-emerald-400" />, count: repoCounts.self },
                                    { key: "starred", label: "Starred", icon: <Star className="w-3 h-3 text-amber-400" />, count: repoCounts.starred },
                                    { key: "org", label: "Org", icon: <Building2 className="w-3 h-3 text-indigo-400" />, count: repoCounts.org },
                                  ] as const
                                ).map((tab) => (
                                  <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setRepoFilterTab(tab.key)}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1.5 cursor-pointer shrink-0 ${
                                      repoFilterTab === tab.key ? "bg-white/20 text-white" : "text-neutral-400 hover:text-white"
                                    }`}
                                  >
                                    {tab.icon}
                                    <span>{tab.label}</span>
                                    <span className="text-[9px] font-mono">({tab.count})</span>
                                  </button>
                                ))}
                              </div>
                              <input
                                type="text"
                                value={repoSearchQuery}
                                onChange={(e) => setRepoSearchQuery(e.target.value)}
                                placeholder="Search repositories..."
                                className="w-full h-8 px-3 rounded-lg bg-white/5 border border-white/15 text-xs font-mono text-white"
                                autoFocus
                              />
                              <div className="max-h-52 overflow-y-auto space-y-1 custom-scrollbar">
                                {filteredRepos.map((r: any) => (
                                  <button
                                    key={r.id}
                                    type="button"
                                    onClick={() => {
                                      setRepoUrl(r.full_name || r.name);
                                      if (r.default_branch) setRepoBranch(r.default_branch);
                                      setRepoDropdownOpen(false);
                                    }}
                                    className="w-full text-left p-2 rounded-xl hover:bg-white/10 flex items-center justify-between gap-2 cursor-pointer"
                                  >
                                    <div className="min-w-0">
                                      <div className="font-mono text-xs font-semibold truncate flex items-center gap-1.5">
                                        <span>{r.full_name || r.name}</span>
                                        {r.private ? <Lock className="w-3 h-3 text-amber-400" /> : <Globe className="w-3 h-3 text-emerald-400" />}
                                        {r.fork && <GitFork className="w-3 h-3 text-purple-400" />}
                                      </div>
                                    </div>
                                    {repoUrl === r.full_name ? (
                                      <Check className="w-4 h-4 text-cyan-400" />
                                    ) : (
                                      <ArrowRight className="w-3.5 h-3.5 text-neutral-500" />
                                    )}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-2">
                      <div className="col-span-2 space-y-1">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
                          Repository URL or Name
                        </label>
                        <input
                          type="text"
                          required
                          value={repoUrl}
                          onChange={(e) => setRepoUrl(e.target.value)}
                          placeholder="e.g. owner/repo or URL"
                          className="w-full h-9 px-3 rounded-xl bg-white dark:bg-[#08080a] border border-black/20 dark:border-white/15 text-xs font-mono"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
                          Branch
                        </label>
                        <input
                          type="text"
                          value={repoBranch}
                          onChange={(e) => setRepoBranch(e.target.value)}
                          placeholder="main"
                          className="w-full h-9 px-3 rounded-xl bg-white dark:bg-[#08080a] border border-black/20 dark:border-white/15 text-xs font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 p-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-[10px] font-medium">
                      <div className="flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5 text-cyan-500" /> Models & APIs</div>
                      <div className="flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-indigo-500" /> Bug Audit</div>
                      <div className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Task Sync</div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <PixelButton type="button" variant="subtle" size="sm" onClick={() => setIsImportOpen(false)}>
                        Cancel
                      </PixelButton>
                      <button
                        type="submit"
                        disabled={!repoUrl.trim()}
                        className="px-4 py-2 rounded-[4px] font-pixel text-xs font-bold bg-[#0f766e] text-white dark:bg-[#00f5d4] dark:text-[#08080a] border-2 border-[#18181b] dark:border-[#00f5d4] pixel-interactive disabled:opacity-50 cursor-pointer"
                      >
                        Import & Ingest
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {importTab === "json" && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-black/5 dark:bg-white/10 border border-black/15 dark:border-white/15 cursor-pointer"
                    >
                      Upload File
                    </button>
                    {importJson.trim() && (
                      <button
                        type="button"
                        onClick={() => setImportJson("")}
                        className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-black/5 dark:bg-white/10 border border-black/15 dark:border-white/15 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={handleFileUpload}
                  />

                  <span className={`text-[10px] font-medium ${jsonError ? "text-amber-600" : "text-emerald-600"}`}>
                    {jsonError ? "Invalid JSON" : "Ready"}
                  </span>
                </div>

                <form onSubmit={handleImport} className="space-y-3">
                  <textarea
                    value={importJson}
                    onChange={(e) => setImportJson(e.target.value)}
                    placeholder="Paste JSON schema..."
                    spellCheck={false}
                    className="w-full h-44 p-3 rounded-xl bg-white dark:bg-[#08080a] border border-black/20 dark:border-white/15 text-[11px] font-mono resize-none"
                  />

                  <div className="flex justify-end gap-2 pt-1">
                    <PixelButton type="button" variant="subtle" size="sm" onClick={() => setIsImportOpen(false)}>
                      Cancel
                    </PixelButton>
                    <PixelButton type="submit" variant="primary" size="sm" disabled={Boolean(jsonError) || isImporting}>
                      <span>{isImporting ? "Importing..." : "Import"}</span>
                    </PixelButton>
                  </div>
                </form>
              </div>
            )}
          </PixelCard>
        </div>
      )}

      {/* ===== FAVICON MAKER MODAL ===== */}
      {faviconTarget && (
        <FaviconMakerModal
          isOpen={Boolean(faviconTarget)}
          projectId={faviconTarget.id}
          projectName={faviconTarget.name}
          currentFavicon={faviconTarget.favicon}
          onClose={() => setFaviconTarget(null)}
          onSave={async (favicon) => {
            await saveProjectFavicon(faviconTarget.id, favicon);
            window.dispatchEvent(new CustomEvent("akasha:agent-activity"));
            toast.showToast(
              favicon ? "8-bit favicon saved!" : "Restored auto 8-bit name icon",
              "success"
            );
          }}
        />
      )}

      {/* ===== DELETE CONFIRMATION ===== */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-fade-in"
            onClick={() => setConfirmDeleteId(null)}
          />
          <PixelCard
            variant="elevated"
            className="relative z-10 w-full max-w-xs p-5 text-center shadow-2xl animate-pixel-pop"
          >
            <h3 className="text-sm font-pixel font-bold text-[#111114] dark:text-white mb-1">
              Delete project?
            </h3>
            <p className="text-[11px] text-neutral-600 dark:text-zinc-400 mb-4">
              Cannot be undone.
            </p>
            <div className="flex gap-2">
              <PixelButton variant="subtle" size="sm" className="flex-1" onClick={() => setConfirmDeleteId(null)}>
                Cancel
              </PixelButton>
              <PixelButton variant="danger" size="sm" className="flex-1" onClick={() => handleDelete(confirmDeleteId)}>
                Delete
              </PixelButton>
            </div>
          </PixelCard>
        </div>
      )}
    </div>
  );
};

/* ─── Filled High-Contrast 8-Bit Cartridge Project Card (Zero Wasted Space) ─── */
const ProjectCard: React.FC<{
  project: ProjectSummary;
  index: number;
  accentColor: string;
  onOpen: () => void;
  onEditFavicon: () => void;
  onDelete: () => void;
}> = ({ project, index, accentColor, onOpen, onEditFavicon, onDelete }) => {
  const formattedDate = useMemo(() => {
    try {
      const d = new Date(project.updated_at);
      return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    } catch {
      return "Recent";
    }
  }, [project.updated_at]);

  const customFavicon =
    typeof project.settings?.favicon === "string"
      ? project.settings.favicon.trim()
      : "";
  const emblemPalette = useMemo(
    () => getProjectEmblemPalette(project.name),
    [project.name]
  );
  const subtitle =
    (project.description || "").replace(/[#`{}[\]"]/g, "").trim() ||
    "Full-stack 8-bit MCP workspace with models, APIs & live build";

  const modelsCount = project.stats?.models ?? 0;
  const apisCount = project.stats?.apis ?? 0;
  const pagesCount = project.stats?.pages ?? 0;
  const staggerClass = `stagger-${Math.min(index + 1, 8)}`;

  return (
    <PixelCard
      variant="glass"
      className={`pixel-card-8bit p-0 min-h-[172px] animate-pixel-enter ${staggerClass}`}
      onClick={onOpen}
    >
      {/* Top Retro 8-Bit Two-Tone Cartridge Stripe */}
      <div className="h-1.5 w-full flex shrink-0">
        <div className="w-2/3 h-full" style={{ backgroundColor: emblemPalette.bg }} />
        <div className="w-1/3 h-full" style={{ backgroundColor: emblemPalette.accent }} />
      </div>

      {/* Main Content Body (stretches cleanly edge-to-edge) */}
      <div className="flex-1 p-3.5 flex flex-col justify-between gap-2.5">
        <div className="flex items-start gap-3 min-w-0">
          <div className="relative group/icon shrink-0">
            <ProjectFavicon
              name={project.name}
              favicon={customFavicon}
              size={48}
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEditFavicon();
              }}
              title="Draw or upload 8-bit favicon"
              className="absolute -bottom-1.5 -right-1.5 w-5 h-5 rounded-[3px] bg-[#0f766e] text-white dark:bg-[#00f5d4] dark:text-[#08080a] border border-[#18181b] flex items-center justify-center shadow-sm hover:scale-110 transition-transform cursor-pointer"
            >
              <Palette className="w-2.5 h-2.5" />
            </button>
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[10px] font-pixel font-bold uppercase text-[#111114] dark:text-[#00f5d4] px-1.5 py-0.5 rounded-[3px] bg-black/5 dark:bg-[#00f5d4]/10 border border-[#18181b]/40 dark:border-[#00f5d4]/40">
                {formattedDate}
              </span>
              <span className="text-[9px] font-mono font-bold text-neutral-600 dark:text-zinc-400">
                {customFavicon ? "CUSTOM" : "8-BIT AUTO"}
              </span>
            </div>

            <h3 className="font-pixel text-[17px] font-bold leading-snug text-[#111114] dark:text-white truncate">
              {project.name}
            </h3>

            <p className="text-[11px] text-neutral-700 dark:text-zinc-300 leading-snug line-clamp-2">
              {subtitle}
            </p>
          </div>
        </div>

        {/* Middle Colored Architecture Telemetry Strip */}
        <div className="grid grid-cols-3 gap-1.5">
          <div className="px-2 py-1 rounded-[3px] bg-cyan-500/10 border border-cyan-700/30 dark:border-[#00f5d4]/30 flex items-center justify-between">
            <span className="text-[9px] font-mono text-neutral-700 dark:text-zinc-300">Models</span>
            <span className="font-arcade text-[9px] text-cyan-900 dark:text-[#00f5d4]">{modelsCount}</span>
          </div>
          <div className="px-2 py-1 rounded-[3px] bg-violet-500/10 border border-violet-700/30 dark:border-[#a78bfa]/30 flex items-center justify-between">
            <span className="text-[9px] font-mono text-neutral-700 dark:text-zinc-300">APIs</span>
            <span className="font-arcade text-[9px] text-violet-900 dark:text-[#a78bfa]">{apisCount}</span>
          </div>
          <div className="px-2 py-1 rounded-[3px] bg-amber-500/10 border border-amber-700/30 dark:border-[#ffbe0b]/30 flex items-center justify-between">
            <span className="text-[9px] font-mono text-neutral-700 dark:text-zinc-300">Pages</span>
            <span className="font-arcade text-[9px] text-amber-900 dark:text-[#ffbe0b]">{pagesCount}</span>
          </div>
        </div>

        {/* Flush Footer Strip */}
        <div className="pt-2 flex items-center justify-between gap-2 border-t border-black/10 dark:border-white/10">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-2 h-2 rounded-none border border-[#18181b] dark:border-white/50"
              style={{ backgroundColor: accentColor }}
            />
            <span className="font-arcade text-[8px] text-neutral-800 dark:text-emerald-300">
              READY
            </span>
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEditFavicon();
              }}
              className="opacity-0 group-hover:opacity-100 px-2 py-0.5 rounded-[3px] text-[10px] font-pixel font-bold border border-[#18181b]/40 dark:border-white/25 text-[#111114] dark:text-zinc-200 hover:bg-black/10 dark:hover:bg-white/10 transition-all cursor-pointer"
            >
              Icon
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              className="opacity-0 group-hover:opacity-100 px-2 py-0.5 rounded-[3px] text-[10px] font-pixel font-bold text-rose-700 dark:text-rose-400 hover:bg-rose-500/20 transition-all cursor-pointer"
            >
              Del
            </button>
            <span className="px-2.5 py-1 rounded-[4px] font-pixel text-[11px] font-bold bg-[#0f766e] text-white dark:bg-[#00f5d4] dark:text-[#08080a] border border-[#18181b] dark:border-[#00f5d4] group-hover:translate-x-0.5 transition-transform">
              OPEN ▶
            </span>
          </div>
        </div>
      </div>
    </PixelCard>
  );
};

export default DashboardLanding;
