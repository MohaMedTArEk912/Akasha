import React, { useState, useEffect } from "react";
import { HexColorPicker } from "react-colorful";
import { useProjectStore } from "../hooks/useProjectStore";
import {
  useSettings,
  type CursorTrailMode,
  type CursorTrailStyle,
} from "../context/SettingsContext";
import {
  useTheme,
  PIXEL_BORDER_STYLES,
  PIXEL_SKIN_PALETTES,
  type ThemePreference,
} from "../context/ThemeContext";
import { useToast } from "../context/ToastContext";
import {
  renameProject,
  resetProject,
  deleteProject,
  closeProject,
  setActivePage,
} from "../stores/projectStore";
import ConfirmModal from "../components/Modals/ConfirmModal";
import {
  PIXEL_CHARACTERS,
  PIXEL_PATHS,
  PixelSpritePreview,
  getPixelCharacter,
} from "../components/ui/PixelCanvas/pixelSprites";
import {
  Check,
  CheckCircle2,
  Copy,
  Dices,
  FolderCog,
  Loader2,
  Monitor,
  Moon,
  Palette,
  PlugZap,
  Play,
  Sun,
  User,
  AlertCircle,
  ArrowLeft,
  Sparkles,
} from "lucide-react";

export type SettingsTab = "appearance" | "mcp" | "profile" | "project";

interface SettingsPageProps {
  onBack?: () => void;
  initialTab?: SettingsTab;
}

const CURSOR_SWATCHES = [
  "#00f5d4",
  "#38bdf8",
  "#6366f1",
  "#a855f7",
  "#f472b6",
  "#fb7185",
  "#facc15",
  "#22c55e",
];

const SettingsPage: React.FC<SettingsPageProps> = ({
  onBack,
  initialTab = "appearance",
}) => {
  const { project } = useProjectStore();
  const {
    cursorTrail,
    updateCursorTrail,
    pixelBuddy,
    updatePixelBuddy,
    userProfile,
    updateUserProfile,
    mcpConfig,
    updateMcpConfig,
    mcpStatus,
    testMcpConnection,
    callMcpTool,
  } = useSettings();
  const {
    themePreference,
    setThemePreference,
    isPixelWhite,
    pixelSkin,
    randomizePixelSkin,
    setAutoRandomizeSkin,
    setPixelBorderStyle,
    setPixelPalette,
  } = useTheme();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const [mcpMeta, setMcpMeta] = useState<{
    command?: string;
    args?: string[];
    workspaceRoot?: string;
    configSnippet?: Record<string, unknown>;
  } | null>(null);
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [pingingTool, setPingingTool] = useState(false);
  const [lastToolOutput, setLastToolOutput] = useState<string | null>(null);

  useEffect(() => {
    const query = project?.id ? `?projectId=${encodeURIComponent(project.id)}` : "";
    void fetch(`/api/akasha/mcp/status${query}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setMcpMeta(data);
      })
      .catch(() => {});
  }, [project?.id]);

  // Profile local draft
  const [profileName, setProfileName] = useState(userProfile.displayName);
  const [profileHandle, setProfileHandle] = useState(userProfile.handle);
  const [profileRole, setProfileRole] = useState(userProfile.role);
  const [profileBio, setProfileBio] = useState(userProfile.bio);

  useEffect(() => {
    setProfileName(userProfile.displayName);
    setProfileHandle(userProfile.handle);
    setProfileRole(userProfile.role);
    setProfileBio(userProfile.bio);
  }, [userProfile]);

  // Project Administration
  const [projectName, setProjectName] = useState(project?.name || "");
  const [isSavingProject, setIsSavingProject] = useState(false);
  const [isDestructiveAction, setIsDestructiveAction] = useState(false);
  const [deleteFromDisk, setDeleteFromDisk] = useState(false);
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    type: "reset" | "delete" | null;
  }>({ isOpen: false, type: null });

  useEffect(() => {
    if (project) setProjectName(project.name);
  }, [project]);

  const handleRunMcpTest = async () => {
    const result = await testMcpConnection(project?.id);
    if (result.status === "connected") {
      window.dispatchEvent(new CustomEvent("akasha:agent-activity"));
      toast.success(
        `MCP connected (${result.latencyMs ?? 0}ms, ${result.tools.length} tools)`
      );
    } else {
      toast.error(result.error || "MCP connection test failed");
    }
  };

  const handlePingTool = async () => {
    setPingingTool(true);
    try {
      const res = await callMcpTool("ping_agent", {}, project?.id);
      setLastToolOutput(
        `ping_agent (${res.durationMs}ms): ${JSON.stringify(res.result)}`
      );
      toast.success("MCP tool ping_agent succeeded");
    } catch (err: any) {
      toast.error(err?.message || "Tool call failed");
    } finally {
      setPingingTool(false);
    }
  };

  const handleCopySnippet = async () => {
    if (!mcpMeta?.configSnippet) return;
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(mcpMeta.configSnippet, null, 2)
      );
      setCopiedSnippet(true);
      toast.success("MCP config copied");
      setTimeout(() => setCopiedSnippet(false), 2000);
    } catch {
      toast.error("Failed to copy snippet");
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateUserProfile({
      displayName: profileName.trim() || "Akasha Builder",
      handle: profileHandle.trim() || "@builder",
      role: profileRole.trim() || "Full-Stack Architect",
      bio: profileBio.trim(),
    });
    toast.success("Profile saved");
  };

  const handleSaveProjectName = async () => {
    if (!projectName.trim()) {
      toast.showToast("Project name cannot be empty", "error");
      return;
    }
    setIsSavingProject(true);
    try {
      if (projectName !== project?.name) {
        await renameProject(projectName.trim());
        toast.showToast("Project renamed", "success");
      } else {
        toast.showToast("No changes to save", "info");
      }
    } catch (err) {
      toast.showToast(`Failed: ${err}`, "error");
    } finally {
      setIsSavingProject(false);
    }
  };

  const handleResetConfirm = async () => {
    setIsDestructiveAction(true);
    try {
      await resetProject(true);
      toast.showToast("Project reset to initial state", "success");
      setConfirmModal({ isOpen: false, type: null });
    } catch (err) {
      toast.showToast(`Reset failed: ${err}`, "error");
    } finally {
      setIsDestructiveAction(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!project) return;
    setIsDestructiveAction(true);
    try {
      await deleteProject(project.id, deleteFromDisk);
      toast.showToast("Project deleted", "success");
      closeProject();
      setConfirmModal({ isOpen: false, type: null });
      setDeleteFromDisk(false);
    } catch (err) {
      toast.showToast(`Delete failed: ${err}`, "error");
    } finally {
      setIsDestructiveAction(false);
    }
  };

  const tabs: Array<{
    id: SettingsTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
  }> = [
    { id: "appearance", label: "Appearance & Canvas", icon: Palette },
    {
      id: "mcp",
      label: "MCP Agent",
      icon: PlugZap,
      badge:
        mcpStatus.status === "connected"
          ? `${mcpStatus.tools.length} TOOLS`
          : undefined,
    },
    { id: "profile", label: "Profile", icon: User },
    ...(project
      ? [{ id: "project" as const, label: "Project", icon: FolderCog }]
      : []),
  ];

  const cardCls = "p-4 sm:p-5 rounded-[4px] pixel-surface animate-pixel-enter";
  const inputCls =
    "w-full h-9 px-3 rounded-[4px] bg-white dark:bg-[#08080a] border-2 border-[#18181b]/50 dark:border-white/20 text-xs font-mono text-[#111114] dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 transition-all";

  const activeBuddy = getPixelCharacter(pixelBuddy.character);
  const activePath =
    PIXEL_PATHS.find((p) => p.id === pixelBuddy.path) || PIXEL_PATHS[0]!;

  return (
    <div className="h-full w-full overflow-y-auto xl:overflow-hidden px-4 sm:px-6 py-4 flex flex-col gap-4">
      {/* ── Single Horizontal Header + Tab Row ── */}
      <div className="p-3.5 sm:px-5 rounded-[4px] pixel-surface flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0 animate-pixel-enter">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack || (() => setActivePage("dashboard"))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] font-pixel text-xs font-bold bg-[#e5e4da] dark:bg-white/10 border-2 border-[#18181b] dark:border-white/20 text-[#111114] dark:text-white pixel-interactive cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
          <div>
            <h1 className="font-pixel text-lg font-bold tracking-tight text-[#111114] dark:text-white">
              Settings
            </h1>
            <p className="text-[11px] text-neutral-600 dark:text-zinc-400">
              System / Pixel theme, cursor trail, 8-bit squad, MCP agent & profile
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] font-pixel text-xs font-bold border-2 pixel-interactive cursor-pointer shrink-0 ${
                  active
                    ? "bg-[#0f766e] text-white dark:bg-[#00f5d4] dark:text-[#08080a] border-[#18181b] dark:border-[#00f5d4]"
                    : "bg-[#e5e4da] dark:bg-[#0e0e13] border-[#18181b]/60 dark:border-white/20 text-[#111114] dark:text-zinc-200"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.badge && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold ${
                      active
                        ? "bg-emerald-500 text-white"
                        : "bg-emerald-500/20 text-emerald-800 dark:text-emerald-300"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Tab Content Area ── */}
      <div className="flex-1 min-h-0 overflow-y-auto xl:overflow-hidden flex flex-col gap-3.5">
        {/* ============================================================
            TAB 1: CANVAS & AGENT SUMMARY + 3-COLUMN HORIZONTAL APPEARANCE
           ============================================================ */}
        {activeTab === "appearance" && (
          <>
            {/* Relocated Canvas & Agent Live Summary Strip */}
            <div className="p-3.5 rounded-[4px] pixel-surface animate-pixel-enter flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-wider text-[#111114] dark:text-white">
                <span>Canvas & Agent</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1 max-w-3xl">
                <div className="px-3 py-2 rounded-xl bg-[#e4e4de] dark:bg-[#08080a] border-2 border-[#18181b]/60 dark:border dark:border-white/15 flex items-center gap-2">
                  <PixelSpritePreview
                    characterId={pixelBuddy.character}
                    size={22}
                    isLightTheme={isPixelWhite}
                    animated
                  />
                  <div className="min-w-0">
                    <div className="font-pixel text-xs font-bold truncate">{activeBuddy.name}</div>
                    <div className="text-[9px] font-mono text-neutral-600 dark:text-neutral-400">
                      {pixelBuddy.count || 3}x Squad · {(pixelBuddy.scale || 5) * 12}px
                    </div>
                  </div>
                </div>

                <div className="px-3 py-2 rounded-xl bg-[#e4e4de] dark:bg-[#08080a] border-2 border-[#18181b]/60 dark:border dark:border-white/15 flex items-center gap-2">
                  <span
                    className="w-5 h-5 rounded-md border-2 border-[#18181b] dark:border-white/30 shrink-0"
                    style={{ backgroundColor: cursorTrail.color }}
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono font-bold truncate">{cursorTrail.color}</div>
                    <div className="text-[9px] font-mono text-neutral-600 dark:text-neutral-400">Cursor Line</div>
                  </div>
                </div>

                <div className="px-3 py-2 rounded-xl bg-[#e4e4de] dark:bg-[#08080a] border-2 border-[#18181b]/60 dark:border dark:border-white/15">
                  <div className="text-[9px] font-mono text-neutral-600 dark:text-neutral-400">Path Way</div>
                  <div className="text-[11px] font-bold truncate">{activePath.label}</div>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab("mcp")}
                  className="px-3 py-2 rounded-xl bg-[#e4e4de] dark:bg-[#08080a] border-2 border-[#18181b]/60 dark:border dark:border-white/15 text-left pixel-interactive cursor-pointer"
                >
                  <div className="text-[9px] font-mono text-neutral-600 dark:text-neutral-400 flex items-center gap-1">
                    <PlugZap className="w-2.5 h-2.5" /> MCP Agent
                  </div>
                  <div className="text-[11px] font-bold truncate">
                    {mcpStatus.status === "connected"
                      ? `Ready (${mcpStatus.tools.length} tools)`
                      : "Test MCP ->"}
                  </div>
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-12 gap-4">
              {/* COL 1 (4 cols): 3-Way Theme (System / Black / White) + Cursor Color Picker */}
              <div className={cardCls + " xl:col-span-4 flex flex-col gap-3.5 overflow-y-auto custom-scrollbar"}>
                <div className="space-y-2">
                  <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
                    Theme (Settings Only · Default: System)
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: "system", label: "System", icon: Monitor },
                        { id: "dark", label: "Pixel Black", icon: Moon },
                        { id: "light", label: "Pixel White", icon: Sun },
                      ] as Array<{
                        id: ThemePreference;
                        label: string;
                        icon: React.ComponentType<{ className?: string }>;
                      }>
                    ).map((opt) => {
                      const Icon = opt.icon;
                      const selected = themePreference === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setThemePreference(opt.id)}
                          className={`p-2.5 rounded-xl border-2 dark:border text-left pixel-interactive cursor-pointer flex items-center justify-between gap-1 ${
                            selected
                              ? "bg-[#111114] text-white dark:bg-white dark:text-[#08080a] border-[#111114] dark:border-transparent"
                              : "bg-[#e4e4de] dark:bg-[#08080a] border-[#18181b]/50 dark:border-white/15 text-[#111114] dark:text-neutral-200"
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            <span className="text-[11px] font-bold truncate">{opt.label}</span>
                          </div>
                          {selected && <Check className="w-3 h-3 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Random 8-Bit Border & Color Skin */}
                <div className="space-y-2.5 pt-2 border-t border-black/10 dark:border-white/10">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-pixel font-bold truncate">
                        8-Bit Border Skin
                      </div>
                      <div className="text-[10px] font-mono text-neutral-600 dark:text-zinc-400 truncate">
                        {pixelSkin.paletteName} · {pixelSkin.borderLabel}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setAutoRandomizeSkin(!pixelSkin.autoRandomize)}
                        className={`px-2 py-1 rounded-[4px] font-mono text-[10px] font-bold border-2 cursor-pointer ${
                          pixelSkin.autoRandomize
                            ? "bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 border-emerald-700 dark:border-emerald-400/60"
                            : "border-black/20 dark:border-white/20 text-neutral-500"
                        }`}
                        title="Automatically roll a new random 8-bit border & color on every page load"
                      >
                        {pixelSkin.autoRandomize ? "AUTO ON" : "FIXED"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          randomizePixelSkin();
                          window.dispatchEvent(new CustomEvent("akasha:agent-activity"));
                        }}
                        className="pixel-interactive inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] font-pixel text-[11px] font-bold border-2 border-[#18181b] dark:border-white/25 bg-[#111114] text-white dark:bg-[#00f5d4] dark:text-[#08080a] cursor-pointer"
                        title="Roll new random 8-bit border & accent"
                      >
                        <Dices className="w-3 h-3" />
                        <span>Roll</span>
                      </button>
                    </div>
                  </div>

                  {/* 6 Border Styles */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {PIXEL_BORDER_STYLES.map((b) => {
                      const active = pixelSkin.borderStyle === b.id;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => {
                            setPixelBorderStyle(b.id);
                            window.dispatchEvent(new CustomEvent("akasha:agent-activity"));
                          }}
                          className={`py-1 px-2 rounded-[4px] font-pixel text-[11px] font-bold border-2 cursor-pointer truncate ${
                            active
                              ? "bg-[#111114] text-white dark:bg-white dark:text-[#08080a] border-[#18181b] dark:border-white"
                              : "bg-[#e5e4da] dark:bg-[#08080a] border-[#18181b]/40 dark:border-white/20 text-[#111114] dark:text-zinc-300"
                          }`}
                        >
                          {b.shortLabel}
                        </button>
                      );
                    })}
                  </div>

                  {/* 8 Color Palettes */}
                  <div className="grid grid-cols-8 gap-1.5">
                    {PIXEL_SKIN_PALETTES.map((pal) => {
                      const swatch = isPixelWhite ? pal.lightAccent : pal.darkAccent;
                      const active = pixelSkin.paletteId === pal.id;
                      return (
                        <button
                          key={pal.id}
                          type="button"
                          onClick={() => {
                            setPixelPalette(pal.id);
                            window.dispatchEvent(new CustomEvent("akasha:agent-activity"));
                          }}
                          style={{ backgroundColor: swatch }}
                          title={pal.name}
                          className={`h-5 rounded-[3px] border-2 pixel-interactive cursor-pointer ${
                            active
                              ? "border-[#111114] dark:border-white scale-110"
                              : "border-black/40 dark:border-white/25"
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Cursor Color Picker */}
                <div className="space-y-3 pt-2 border-t border-black/15 dark:border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">Cursor Color Picker</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateCursorTrail({ enabled: !cursorTrail.enabled })
                      }
                      className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border-2 dark:border cursor-pointer ${
                        cursorTrail.enabled
                          ? "bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 border-[#18181b] dark:border-emerald-500/40"
                          : "text-neutral-500 border-black/20 dark:border-white/15"
                      }`}
                    >
                      {cursorTrail.enabled ? "ON" : "OFF"}
                    </button>
                  </div>

                  <div className="flex gap-3 items-start">
                    <div className="shrink-0 [&_.react-colorful]:w-[160px] [&_.react-colorful]:h-[132px]">
                      <HexColorPicker
                        color={cursorTrail.color}
                        onChange={(color) => updateCursorTrail({ color })}
                      />
                    </div>
                    <div className="flex-1 space-y-2 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-6 h-6 rounded-md border-2 border-[#18181b] dark:border-white/25 shrink-0"
                          style={{ backgroundColor: cursorTrail.color }}
                        />
                        <input
                          type="text"
                          value={cursorTrail.color}
                          onChange={(e) =>
                            updateCursorTrail({ color: e.target.value })
                          }
                          className="h-7 w-full px-2 rounded-lg bg-white dark:bg-[#08080a] border-2 border-[#18181b]/50 dark:border dark:border-white/15 text-[11px] font-mono"
                          aria-label="Cursor trail hex color"
                        />
                      </div>

                      <div className="grid grid-cols-4 gap-1.5">
                        {CURSOR_SWATCHES.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => updateCursorTrail({ color: hex })}
                            title={hex}
                            className={`h-6 rounded-md border-2 pixel-interactive cursor-pointer ${
                              cursorTrail.color.toLowerCase() === hex.toLowerCase()
                                ? "border-[#111114] dark:border-white scale-105"
                                : "border-[#18181b]/40 dark:border-white/20"
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-[9px] font-mono text-neutral-600 dark:text-neutral-400">
                          <span>LENGTH</span>
                          <span>{cursorTrail.length}</span>
                        </div>
                        <input
                          type="range"
                          min={12}
                          max={60}
                          value={cursorTrail.length}
                          onChange={(e) =>
                            updateCursorTrail({ length: Number(e.target.value) })
                          }
                          className="w-full accent-cyan-500 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: "solid", label: "Solid" },
                          { id: "gradient", label: "Grad" },
                          { id: "rainbow", label: "RGB" },
                        ] as Array<{ id: CursorTrailMode; label: string }>
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => updateCursorTrail({ mode: m.id })}
                          className={`py-1.5 rounded-lg text-[10px] font-bold border-2 dark:border cursor-pointer ${
                            cursorTrail.mode === m.id
                              ? "bg-[#111114] text-white dark:bg-white dark:text-[#08080a] border-[#111114] dark:border-transparent"
                              : "bg-[#e4e4de] dark:bg-white/5 border-[#18181b]/40 dark:border-white/15"
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: "pixel-line", label: "Pixel" },
                          { id: "ribbon", label: "Line" },
                          { id: "spark", label: "Spark" },
                        ] as Array<{ id: CursorTrailStyle; label: string }>
                      ).map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => updateCursorTrail({ style: s.id })}
                          className={`py-1.5 rounded-lg text-[10px] font-bold border-2 dark:border cursor-pointer ${
                            cursorTrail.style === s.id
                              ? "bg-[#111114] text-white dark:bg-white dark:text-[#08080a] border-[#111114] dark:border-transparent"
                              : "bg-[#e4e4de] dark:bg-white/5 border-[#18181b]/40 dark:border-white/15"
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* COL 2 (4 cols): 8-Bit 4-Frame Character Selector */}
              <div className={cardCls + " xl:col-span-4 flex flex-col justify-between gap-3 overflow-y-auto custom-scrollbar"}>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-xs font-bold">8-Bit Character (4-Frame)</h2>
                      <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
                        Hops & celebrates on clicks and MCP actions
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updatePixelBuddy({ enabled: !pixelBuddy.enabled })
                      }
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold border-2 dark:border cursor-pointer ${
                        pixelBuddy.enabled
                          ? "bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 border-[#18181b] dark:border-emerald-500/40"
                          : "text-neutral-500 border-black/20 dark:border-white/15"
                      }`}
                    >
                      {pixelBuddy.enabled ? "ACTIVE" : "HIDDEN"}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {PIXEL_CHARACTERS.map((char) => {
                      const selected = pixelBuddy.character === char.id;
                      return (
                        <button
                          key={char.id}
                          type="button"
                          onClick={() => {
                            updatePixelBuddy({ character: char.id, enabled: true });
                            window.dispatchEvent(new CustomEvent("akasha:agent-activity"));
                          }}
                          className={`p-2.5 rounded-xl border-2 dark:border flex items-center gap-2.5 text-left pixel-interactive cursor-pointer ${
                            selected
                              ? "bg-[#111114] text-white dark:bg-white dark:text-[#08080a] border-[#111114] dark:border-white"
                              : "bg-[#e4e4de] dark:bg-white/5 border-[#18181b]/50 dark:border-white/15"
                          }`}
                        >
                          <PixelSpritePreview
                            characterId={char.id}
                            size={32}
                            isLightTheme={selected ? !isPixelWhite : isPixelWhite}
                            animated
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate">{char.name}</div>
                            <div className="text-[10px] opacity-75 truncate">
                              {char.tagline}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-black/15 dark:border-white/10">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-mono uppercase text-neutral-600 dark:text-neutral-400">
                      <span>Background Characters</span>
                      <span>{pixelBuddy.count || 3} roaming</span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[1, 2, 3, 4, 5].map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => updatePixelBuddy({ count: cnt, enabled: true })}
                          className={`py-1 rounded-lg font-pixel text-xs font-bold border-2 dark:border cursor-pointer ${
                            (pixelBuddy.count || 3) === cnt
                              ? "bg-[#111114] text-white dark:bg-white dark:text-[#08080a] border-[#111114] dark:border-transparent"
                              : "bg-[#e4e4de] dark:bg-white/5 border-[#18181b]/40 dark:border-white/15"
                          }`}
                        >
                          {cnt}x
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-mono uppercase text-neutral-600 dark:text-neutral-400">
                      <span>Character Size</span>
                      <span>
                        {pixelBuddy.scale || 5}x ({(pixelBuddy.scale || 5) * 12}px)
                      </span>
                    </div>
                    <input
                      type="range"
                      min={3}
                      max={7}
                      step={1}
                      value={pixelBuddy.scale || 5}
                      onChange={(e) =>
                        updatePixelBuddy({ scale: Number(e.target.value), enabled: true })
                      }
                      className="w-full accent-cyan-500 cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold uppercase text-neutral-600 dark:text-zinc-400">
                      Living Squad Activities
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updatePixelBuddy({
                            activitiesEnabled: !pixelBuddy.activitiesEnabled,
                            enabled: true,
                          })
                        }
                        className={`px-2.5 py-1 rounded-[4px] text-[10px] font-mono font-bold border-2 cursor-pointer ${
                          pixelBuddy.activitiesEnabled !== false
                            ? "bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 border-emerald-700 dark:border-emerald-400/60"
                            : "text-neutral-500 border-black/20 dark:border-white/20"
                        }`}
                      >
                        {pixelBuddy.activitiesEnabled !== false ? "ON" : "OFF"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          window.dispatchEvent(new CustomEvent("akasha:squad-party"))
                        }
                        className="pixel-interactive inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] font-pixel text-[11px] font-bold bg-[#4f46e5] text-white dark:bg-[#ff4ecd] dark:text-[#08080a] border-2 border-[#18181b] dark:border-[#ff4ecd] cursor-pointer"
                        title="Trigger synchronized squad dance party + sparkles"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>Party Time!</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold uppercase text-neutral-600 dark:text-neutral-400">
                      Linear Gradient Beam
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updatePixelBuddy({
                          showGradientTrack: !pixelBuddy.showGradientTrack,
                        })
                      }
                      className="px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold bg-[#e4e4de] dark:bg-white/10 border-2 border-[#18181b]/60 dark:border dark:border-white/20 cursor-pointer"
                    >
                      {pixelBuddy.showGradientTrack ? "ON" : "OFF"}
                    </button>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-mono uppercase text-neutral-600 dark:text-neutral-400">
                      <span>Walk Speed</span>
                      <span>{pixelBuddy.speed.toFixed(1)}x</span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={2.5}
                      step={0.1}
                      value={pixelBuddy.speed}
                      onChange={(e) =>
                        updatePixelBuddy({ speed: Number(e.target.value) })
                      }
                      className="w-full accent-cyan-500 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* COL 3 (4 cols): 6 Movement Ways Selector */}
              <div className={cardCls + " xl:col-span-4 flex flex-col gap-2.5 overflow-y-auto custom-scrollbar"}>
                <div>
                  <h2 className="text-xs font-bold">Movement Way (Linear Gradient Path)</h2>
                  <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
                    Choose the path your 8-bit character travels
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {PIXEL_PATHS.map((way) => {
                    const selected = pixelBuddy.path === way.id;
                    return (
                      <button
                        key={way.id}
                        type="button"
                        onClick={() =>
                          updatePixelBuddy({ path: way.id, enabled: true })
                        }
                        className={`p-3 rounded-xl border-2 dark:border text-left pixel-interactive cursor-pointer flex items-center justify-between gap-2 ${
                          selected
                            ? "bg-[#111114] text-white dark:bg-white dark:text-[#08080a] border-[#111114] dark:border-transparent"
                            : "bg-[#e4e4de] dark:bg-white/5 border-[#18181b]/50 dark:border-white/15"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold">{way.label}</div>
                          <div className="text-[10px] opacity-75 mt-0.5 truncate">
                            {way.description}
                          </div>
                        </div>
                        {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </>
        )}

        {/* ============================================================
            TAB 2: 2-COLUMN HORIZONTAL MCP AGENT CONNECTION & LIVE TEST
           ============================================================ */}
        {activeTab === "mcp" && (
          <div className="h-full grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* LEFT (5 cols): Config & Mode */}
            <div className={cardCls + " xl:col-span-5 flex flex-col gap-4 overflow-y-auto custom-scrollbar"}>
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-black/15 dark:border-white/10">
                <div>
                  <h2 className="text-sm font-bold">MCP Agent Bridge</h2>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400">
                    All workspace & chat actions execute exclusively via MCP
                  </p>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border-2 dark:border ${
                    mcpStatus.status === "connected"
                      ? "bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 border-[#18181b] dark:border-emerald-500/40"
                      : mcpStatus.status === "testing"
                      ? "bg-amber-500/20 text-amber-900 dark:text-amber-300 border-[#18181b]"
                      : mcpStatus.status === "error"
                      ? "bg-rose-500/20 text-rose-900 dark:text-rose-300 border-[#18181b]"
                      : "bg-cyan-500/15 text-cyan-900 dark:text-cyan-300 border-[#18181b]"
                  }`}
                >
                  {mcpStatus.status === "connected"
                    ? `CONNECTED • ${mcpStatus.latencyMs ?? 0}ms`
                    : mcpStatus.status === "testing"
                    ? "TESTING..."
                    : mcpStatus.status === "error"
                    ? "ERROR"
                    : "READY"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => updateMcpConfig({ mode: "builtin" })}
                  className={`p-3 rounded-xl border-2 dark:border text-left pixel-interactive cursor-pointer ${
                    mcpConfig.mode === "builtin"
                      ? "bg-[#111114] text-white dark:bg-white dark:text-[#08080a] border-[#111114]"
                      : "bg-[#e4e4de] dark:bg-white/5 border-[#18181b]/50 dark:border-white/15"
                  }`}
                >
                  <div className="text-xs font-bold">Built-in Akasha MCP</div>
                  <div className="text-[10px] opacity-75 mt-0.5">
                    Pre-configured 12-tool stdio server
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => updateMcpConfig({ mode: "http" })}
                  className={`p-3 rounded-xl border-2 dark:border text-left pixel-interactive cursor-pointer ${
                    mcpConfig.mode === "http"
                      ? "bg-[#111114] text-white dark:bg-white dark:text-[#08080a] border-[#111114]"
                      : "bg-[#e4e4de] dark:bg-white/5 border-[#18181b]/50 dark:border-white/15"
                  }`}
                >
                  <div className="text-xs font-bold">Custom HTTP Endpoint</div>
                  <div className="text-[10px] opacity-75 mt-0.5">
                    JSON-RPC 2.0 remote URL
                  </div>
                </button>
              </div>

              {mcpConfig.mode === "builtin" ? (
                <div className="space-y-2 p-3.5 rounded-xl bg-[#e4e4de] dark:bg-[#08080a] border-2 border-[#18181b]/60 dark:border dark:border-white/15">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold uppercase text-neutral-600 dark:text-neutral-400">
                      Ready MCP Config JSON
                    </span>
                    {mcpMeta?.configSnippet && (
                      <button
                        type="button"
                        onClick={handleCopySnippet}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-white dark:bg-[#14141a] border border-[#18181b]/40 dark:border-white/15 cursor-pointer"
                      >
                        {copiedSnippet ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedSnippet ? "Copied" : "Copy"}</span>
                      </button>
                    )}
                  </div>
                  <pre className="text-[11px] font-mono overflow-x-auto p-2.5 rounded-lg bg-white dark:bg-[#111116] border border-[#18181b]/30 dark:border-white/10">
                    {JSON.stringify(
                      mcpMeta?.configSnippet || {
                        mcpServers: {
                          "akasha-agent-mcp": {
                            command: "node",
                            args: ["server/codex/server.mjs", ".", project?.id || "__workspace__"],
                          },
                        },
                      },
                      null,
                      2
                    )}
                  </pre>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono font-bold uppercase text-neutral-600 dark:text-neutral-400">
                        Server Name
                      </label>
                      <input
                        type="text"
                        value={mcpConfig.serverName}
                        onChange={(e) => updateMcpConfig({ serverName: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono font-bold uppercase text-neutral-600 dark:text-neutral-400">
                        Endpoint URL
                      </label>
                      <input
                        type="text"
                        value={mcpConfig.endpointUrl}
                        onChange={(e) => updateMcpConfig({ endpointUrl: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono font-bold uppercase text-neutral-600 dark:text-neutral-400">
                      Bearer Token (Optional)
                    </label>
                    <input
                      type="password"
                      value={mcpConfig.authToken}
                      onChange={(e) => updateMcpConfig({ authToken: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                </div>
              )}

              <label className="flex items-center justify-between p-3 rounded-xl bg-[#e4e4de] dark:bg-white/5 border-2 border-[#18181b]/50 dark:border dark:border-white/15 cursor-pointer">
                <span className="text-xs font-semibold">Auto-verify MCP agent on startup</span>
                <input
                  type="checkbox"
                  checked={mcpConfig.autoConnect}
                  onChange={(e) => updateMcpConfig({ autoConnect: e.target.checked })}
                  className="w-4 h-4 accent-emerald-500 cursor-pointer"
                />
              </label>
            </div>

            {/* RIGHT (7 cols): Live Test & 12 Discovered Agent Tools */}
            <div className={cardCls + " xl:col-span-7 flex flex-col gap-3.5 overflow-y-auto custom-scrollbar"}>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-black/15 dark:border-white/10">
                <div>
                  <h2 className="text-sm font-bold">Live Connection Test & MCP Tools</h2>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400">
                    Runs a live MCP handshake & tool execution verification
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePingTool}
                    disabled={pingingTool}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-[#e4e4de] dark:bg-white/10 border-2 border-[#18181b] dark:border dark:border-white/15 pixel-interactive cursor-pointer disabled:opacity-50"
                  >
                    <Play className="w-3 h-3" />
                    <span>{pingingTool ? "Pinging..." : "Run Ping Tool"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRunMcpTest}
                    disabled={mcpStatus.status === "testing"}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-[#111114] text-white dark:bg-white dark:text-[#08080a] pixel-interactive disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    {mcpStatus.status === "testing" ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <PlugZap className="w-3.5 h-3.5" />
                    )}
                    <span>{mcpStatus.status === "testing" ? "Testing..." : "Test Connection"}</span>
                  </button>
                </div>
              </div>

              {lastToolOutput && (
                <div className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-[#18181b]/40 dark:border-white/15 text-[11px] font-mono break-all">
                  {lastToolOutput}
                </div>
              )}

              {mcpStatus.status === "connected" ? (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-emerald-500/15 border-2 border-[#18181b] dark:border dark:border-emerald-500/35 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-900 dark:text-emerald-300">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{mcpStatus.message || "MCP Handshake Verified"}</span>
                    </div>
                    <span className="text-[10px] font-mono font-bold text-emerald-900 dark:text-emerald-300">
                      v{mcpStatus.serverVersion || "1.0.0"} · {mcpStatus.latencyMs ?? 0}ms
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {mcpStatus.tools.map((tool) => (
                      <div
                        key={tool.name}
                        className="p-2.5 rounded-xl bg-[#e4e4de] dark:bg-white/5 border-2 border-[#18181b]/50 dark:border dark:border-white/15"
                      >
                        <div className="text-[11px] font-mono font-bold text-[#111114] dark:text-white truncate">
                          {tool.name}
                        </div>
                        {tool.description && (
                          <div className="text-[10px] text-neutral-700 dark:text-neutral-400 mt-0.5 line-clamp-2">
                            {tool.description}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : mcpStatus.status === "error" && mcpStatus.error ? (
                <div className="p-3.5 rounded-xl bg-rose-500/15 border-2 border-[#18181b] dark:border-rose-500/35 flex items-start gap-2 text-xs text-rose-900 dark:text-rose-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{mcpStatus.error}</span>
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-6 rounded-xl border-2 border-dashed border-[#18181b]/40 dark:border-white/15">
                  <PlugZap className="w-6 h-6 text-neutral-500 mb-2" />
                  <p className="text-xs text-neutral-600 dark:text-neutral-400">
                    Click <strong>Test Connection</strong> to verify the MCP handshake and inspect all available agent tools.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ============================================================
            TAB 3: 2-COLUMN HORIZONTAL USER PROFILE
           ============================================================ */}
        {activeTab === "profile" && (
          <form onSubmit={handleSaveProfile} className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className={cardCls + " xl:col-span-5 space-y-4"}>
              <div className="flex items-center gap-3.5 pb-3 border-b border-black/15 dark:border-white/10">
                <div className="w-12 h-12 rounded-xl bg-[#e4e4de] dark:bg-white/10 border-2 border-[#18181b] dark:border dark:border-white/15 flex items-center justify-center">
                  <PixelSpritePreview
                    characterId={userProfile.avatarId}
                    size={34}
                    isLightTheme={isPixelWhite}
                    animated
                  />
                </div>
                <div>
                  <h2 className="text-sm font-bold">{profileName || "Akasha Builder"}</h2>
                  <p className="text-xs font-mono text-neutral-600 dark:text-neutral-400">
                    {profileHandle} · {profileRole}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-mono font-bold uppercase text-neutral-600 dark:text-neutral-400">
                  Choose 8-Bit Avatar
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {PIXEL_CHARACTERS.map((char) => (
                    <button
                      key={char.id}
                      type="button"
                      onClick={() => updateUserProfile({ avatarId: char.id })}
                      className={`p-2 rounded-xl border-2 dark:border flex flex-col items-center gap-1 pixel-interactive cursor-pointer ${
                        userProfile.avatarId === char.id
                          ? "bg-[#111114] text-white dark:bg-white dark:text-[#08080a] border-[#111114]"
                          : "bg-[#e4e4de] dark:bg-white/5 border-[#18181b]/50 dark:border-white/15"
                      }`}
                    >
                      <PixelSpritePreview
                        characterId={char.id}
                        size={26}
                        isLightTheme={userProfile.avatarId === char.id ? !isPixelWhite : isPixelWhite}
                        animated={userProfile.avatarId === char.id}
                      />
                      <span className="text-[9px] font-bold truncate w-full text-center">
                        {char.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className={cardCls + " xl:col-span-7 space-y-3"}>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-mono font-bold uppercase text-neutral-600 dark:text-neutral-400">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-mono font-bold uppercase text-neutral-600 dark:text-neutral-400">
                    Handle
                  </label>
                  <input
                    type="text"
                    value={profileHandle}
                    onChange={(e) => setProfileHandle(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-mono font-bold uppercase text-neutral-600 dark:text-neutral-400">
                    Role
                  </label>
                  <input
                    type="text"
                    value={profileRole}
                    onChange={(e) => setProfileRole(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono font-bold uppercase text-neutral-600 dark:text-neutral-400">
                  Bio
                </label>
                <textarea
                  rows={3}
                  value={profileBio}
                  onChange={(e) => setProfileBio(e.target.value)}
                  className="w-full p-3 rounded-xl bg-white dark:bg-[#08080a] border-2 border-[#18181b]/50 dark:border dark:border-white/15 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/35 resize-none"
                />
              </div>

              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#111114] text-white dark:bg-white dark:text-[#08080a] pixel-interactive cursor-pointer"
              >
                Save Profile
              </button>
            </div>
          </form>
        )}

        {/* ============================================================
            TAB 4: 3-COLUMN HORIZONTAL PROJECT ADMIN
           ============================================================ */}
        {activeTab === "project" && project && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className={cardCls + " xl:col-span-4 space-y-3"}>
              <h2 className="text-sm font-bold">Project Name</h2>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  className={`flex-1 ${inputCls}`}
                />
                <button
                  type="button"
                  onClick={handleSaveProjectName}
                  disabled={isSavingProject}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#111114] text-white dark:bg-white dark:text-[#08080a] pixel-interactive cursor-pointer"
                >
                  {isSavingProject ? "..." : "Save"}
                </button>
              </div>
            </div>

            <div className={cardCls + " xl:col-span-4 space-y-3"}>
              <h2 className="text-sm font-bold text-rose-700 dark:text-rose-400">
                Danger Zone
              </h2>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmModal({ isOpen: true, type: "reset" })}
                  disabled={isDestructiveAction}
                  className="flex-1 py-2 rounded-xl text-xs font-bold text-rose-700 dark:text-rose-400 bg-rose-500/15 hover:bg-rose-500/25 border-2 border-[#18181b] dark:border dark:border-rose-500/35 pixel-interactive cursor-pointer"
                >
                  Reset Project
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmModal({ isOpen: true, type: "delete" })}
                  disabled={isDestructiveAction}
                  className="flex-1 py-2 rounded-xl text-xs font-bold text-rose-700 dark:text-rose-400 bg-rose-500/15 hover:bg-rose-500/25 border-2 border-[#18181b] dark:border dark:border-rose-500/35 pixel-interactive cursor-pointer"
                >
                  Delete Project
                </button>
              </div>
            </div>

            <div className={cardCls + " xl:col-span-4 space-y-2.5"}>
              <h2 className="text-xs font-mono font-bold uppercase text-neutral-600 dark:text-neutral-400">
                Shortcuts
              </h2>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  ["Ctrl+Shift+A", "Footer Agent"],
                  ["⌘ K", "Search"],
                  ["⌘ ,", "Settings"],
                  ["Esc", "Step Down"],
                ].map(([key, desc]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between p-2 rounded-xl bg-[#e4e4de] dark:bg-white/5 border border-[#18181b]/40 dark:border-white/15"
                  >
                    <span className="text-[11px] font-medium">{desc}</span>
                    <kbd className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-white dark:bg-[#08080a] border border-black/20 dark:border-white/15">
                      {key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Confirmation Dialogs */}
      <ConfirmModal
        isOpen={confirmModal.isOpen && confirmModal.type === "reset"}
        title="Reset Project Content"
        message="This will permanently delete all content (pages, blocks, data models, logic) in this project and reset it to a clean slate. Cannot be undone."
        confirmText="Reset Everything"
        variant="warning"
        onConfirm={handleResetConfirm}
        onCancel={() => setConfirmModal({ isOpen: false, type: null })}
        isLoading={isDestructiveAction}
      />

      <ConfirmModal
        isOpen={confirmModal.isOpen && confirmModal.type === "delete"}
        title={`Delete "${project?.name}"?`}
        message="This will permanently delete this project from the database."
        confirmText="Delete Project"
        variant="danger"
        onConfirm={handleDeleteConfirm}
        onCancel={() => {
          setConfirmModal({ isOpen: false, type: null });
          setDeleteFromDisk(false);
        }}
        isLoading={isDestructiveAction}
        checkboxConfig={{
          label: "Also delete project folder from disk",
          checked: deleteFromDisk,
          onChange: setDeleteFromDisk,
        }}
      />
    </div>
  );
};

export default SettingsPage;
