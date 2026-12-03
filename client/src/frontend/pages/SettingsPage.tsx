import React, { useState, useEffect } from "react";
import { HexColorPicker } from "react-colorful";
import { useProjectStore } from "../hooks/useProjectStore";
import {
  useSettings,
  type ChatTone,
  type CursorTrailMode,
  type CursorTrailStyle,
} from "../context/SettingsContext";
import {
  useTheme,
  PIXEL_BORDER_STYLES,
  PIXEL_CARD_SHAPES,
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
} from "../components/ui/PixelCanvas/pixelSprites";
import { UserAvatarPreview } from "../components/ui/PixelCanvas/UserAvatarPreview";
import PixelAvatarEditor from "../components/features/Settings/PixelAvatarEditor";
import {
  ProfileLivePreview,
  ThemeLivePreview,
  CharacterLivePreview,
} from "../components/features/Settings/SettingsLivePreview";
import {
  Check,
  CheckCircle2,
  Copy,
  Dices,
  FolderCog,
  Gamepad2,
  Loader2,
  Monitor,
  Moon,
  Palette,
  PlugZap,
  Play,
  Plus,
  Sun,
  User,
  X,
  AlertCircle,
  ArrowLeft,
  Sparkles,
} from "lucide-react";

export type SettingsTab =
  | "profile"
  | "theme"
  | "character"
  | "mcp"
  | "project"
  | "appearance";

type NormalizedSettingsTab = "profile" | "theme" | "character" | "mcp" | "project";

function normalizeSettingsTab(tab: SettingsTab): NormalizedSettingsTab {
  return tab === "appearance" ? "theme" : tab;
}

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
  initialTab = "profile",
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
    theme,
    themePreference,
    setThemePreference,
    isPixelWhite,
    pixelSkin,
    randomizePixelSkin,
    setAutoRandomizeSkin,
    setPixelBorderStyle,
    setPixelCardShape,
    setPixelPalette,
  } = useTheme();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState<NormalizedSettingsTab>(() =>
    normalizeSettingsTab(initialTab)
  );
  useEffect(() => {
    setActiveTab(normalizeSettingsTab(initialTab));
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
  const [profileNickname, setProfileNickname] = useState(userProfile.nickname || "");
  const [profileHandle, setProfileHandle] = useState(userProfile.handle);
  const [profileRole, setProfileRole] = useState(userProfile.role);
  const [profileLocation, setProfileLocation] = useState(userProfile.location || "");
  const [profileSkills, setProfileSkills] = useState<string[]>(userProfile.skills || []);
  const [skillInput, setSkillInput] = useState("");
  const [profileInterests, setProfileInterests] = useState(userProfile.interests || "");
  const [profileBio, setProfileBio] = useState(userProfile.bio);
  const [profileChatTone, setProfileChatTone] = useState<ChatTone>(
    userProfile.chatTone || "playful-rpg"
  );
  const [profileTopics, setProfileTopics] = useState(userProfile.favoriteTopics || "");

  useEffect(() => {
    setProfileName(userProfile.displayName);
    setProfileNickname(userProfile.nickname || "");
    setProfileHandle(userProfile.handle);
    setProfileRole(userProfile.role);
    setProfileLocation(userProfile.location || "");
    setProfileSkills(userProfile.skills || []);
    setProfileInterests(userProfile.interests || "");
    setProfileBio(userProfile.bio);
    setProfileChatTone(userProfile.chatTone || "playful-rpg");
    setProfileTopics(userProfile.favoriteTopics || "");
  }, [userProfile]);

  const handleAddSkill = () => {
    const clean = skillInput.trim();
    if (!clean) return;
    if (!profileSkills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      const next = [...profileSkills, clean];
      setProfileSkills(next);
      updateUserProfile({ skills: next });
    }
    setSkillInput("");
  };

  const handleRemoveSkill = (skill: string) => {
    const next = profileSkills.filter((s) => s !== skill);
    setProfileSkills(next);
    updateUserProfile({ skills: next });
  };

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
      nickname: profileNickname.trim(),
      handle: profileHandle.trim() || "@builder",
      role: profileRole.trim() || "Full-Stack Architect",
      location: profileLocation.trim(),
      skills: profileSkills,
      interests: profileInterests.trim(),
      bio: profileBio.trim(),
      chatTone: profileChatTone,
      favoriteTopics: profileTopics.trim(),
    });
    window.dispatchEvent(new CustomEvent("akasha:agent-activity"));
    toast.success("Profile & AI memory saved");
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
    id: NormalizedSettingsTab;
    label: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
  }> = [
    {
      id: "profile",
      label: "Profile",
      description: "Avatar, handle & builder bio",
      icon: User,
    },
    {
      id: "theme",
      label: "Theme & Cards",
      description: "Colors, borders, shapes & cursor",
      icon: Palette,
    },
    {
      id: "character",
      label: "8-Bit Squad",
      description: "Characters, activities & paths",
      icon: Gamepad2,
    },
    {
      id: "mcp",
      label: "MCP Agent",
      description: "Stdio handshake & tools",
      icon: PlugZap,
      badge:
        mcpStatus.status === "connected"
          ? `${mcpStatus.tools.length} TOOLS`
          : undefined,
    },
    ...(project
      ? [
          {
            id: "project" as const,
            label: "Project",
            description: "Rename, shortcuts & danger zone",
            icon: FolderCog,
          },
        ]
      : []),
  ];

  const activeTabMeta = tabs.find((t) => t.id === activeTab) || tabs[0]!;
  const ActiveTabIcon = activeTabMeta.icon;

  const cardCls = "p-4 sm:p-5 rounded-[4px] pixel-surface animate-pixel-enter";
  const inputCls =
    "w-full h-9 px-3 rounded-[4px] bg-white dark:bg-[#08080a] border-2 border-[#18181b]/50 dark:border-white/20 text-xs font-mono text-[#111114] dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 transition-all";

  return (
    <div className="h-full w-full overflow-hidden p-3 sm:p-5 flex flex-col md:flex-row gap-4">
      {/* ── Left Settings Sidebar ── */}
      <aside className="w-full md:w-64 lg:w-72 shrink-0 p-3.5 rounded-[4px] pixel-surface flex flex-col gap-3 animate-pixel-enter">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-black/15 dark:border-white/10">
          <button
            type="button"
            onClick={onBack || (() => setActivePage("dashboard"))}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] font-pixel text-xs font-bold bg-[#e5e4da] dark:bg-white/10 border-2 border-[#18181b] dark:border-white/20 text-[#111114] dark:text-white pixel-interactive cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
          <span className="font-pixel text-sm font-bold tracking-tight text-[#111114] dark:text-white">
            Settings
          </span>
        </div>

        {/* Mini Profile Summary Card */}
        <button
          type="button"
          onClick={() => setActiveTab("profile")}
          className={`w-full p-2.5 rounded-[4px] border-2 text-left flex items-center gap-2.5 pixel-interactive cursor-pointer ${
            activeTab === "profile"
              ? "bg-[#e5e4da] dark:bg-[#14141c] border-[#0f766e] dark:border-[#00f5d4]"
              : "bg-[#e5e4da]/70 dark:bg-[#08080a] border-[#18181b]/40 dark:border-white/15"
          }`}
        >
          <div className="w-9 h-9 rounded-[4px] bg-[#111114] dark:bg-[#00f5d4] border-2 border-[#18181b] dark:border-[#00f5d4] flex items-center justify-center shrink-0">
            <UserAvatarPreview
              avatarId={userProfile.avatarId}
              customAvatar={userProfile.customAvatar}
              size={22}
              isLightTheme={!isPixelWhite}
              animated={activeTab === "profile"}
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-pixel text-xs font-bold text-[#111114] dark:text-white truncate">
              {userProfile.displayName || "Akasha Builder"}
            </div>
            <div className="text-[10px] font-mono text-neutral-600 dark:text-zinc-400 truncate">
              {userProfile.handle || "@builder"}
            </div>
          </div>
        </button>

        {/* Vertical Sidebar Navigation */}
        <nav className="flex md:flex-col gap-1.5 overflow-x-auto md:overflow-x-visible pb-0.5 md:pb-0">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex md:w-full items-center justify-between gap-2 px-3 py-2 rounded-[4px] text-left font-pixel border-2 pixel-interactive cursor-pointer shrink-0 ${
                  active
                    ? "bg-[#0f766e] text-white dark:bg-[#00f5d4] dark:text-[#08080a] border-[#18181b] dark:border-[#00f5d4]"
                    : "bg-[#e5e4da] dark:bg-[#0e0e13] border-[#18181b]/50 dark:border-white/15 text-[#111114] dark:text-zinc-200 hover:border-[#18181b] dark:hover:border-white/35"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold leading-tight truncate">
                      {tab.label}
                    </div>
                    <div
                      className={`hidden md:block text-[10px] font-sans leading-tight mt-0.5 truncate ${
                        active
                          ? "text-white/85 dark:text-[#08080a]/80"
                          : "text-neutral-600 dark:text-zinc-400"
                      }`}
                    >
                      {tab.description}
                    </div>
                  </div>
                </div>
                {tab.badge && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold shrink-0 ${
                      active
                        ? "bg-black/20 text-white dark:bg-[#08080a]/20 dark:text-[#08080a]"
                        : "bg-emerald-500/20 text-emerald-800 dark:text-emerald-300"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Desktop Sidebar Footer: Active Skin + Quick Roll */}
        <div className="hidden md:flex mt-auto pt-3 border-t border-black/15 dark:border-white/10 items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-pixel font-bold text-[#111114] dark:text-white truncate">
              {pixelSkin.paletteName}
            </div>
            <div className="text-[9px] font-mono text-neutral-600 dark:text-zinc-400 truncate">
              {pixelSkin.shapeLabel}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              randomizePixelSkin();
              window.dispatchEvent(new CustomEvent("akasha:agent-activity"));
            }}
            style={{ borderColor: pixelSkin.accent }}
            className="pixel-interactive p-1.5 rounded-[4px] bg-[#e5e4da] dark:bg-[#14141c] border-2 text-[#111114] dark:text-white cursor-pointer shrink-0"
            title={`Roll Random 8-Bit Theme (${pixelSkin.paletteName} · ${pixelSkin.borderLabel} · ${pixelSkin.shapeLabel})`}
          >
            <Dices className="w-3.5 h-3.5" style={{ color: pixelSkin.accent }} />
          </button>
        </div>
      </aside>

      {/* ── Right Content Pane ── */}
      <main className="flex-1 min-w-0 min-h-0 overflow-y-auto custom-scrollbar flex flex-col gap-3.5 pr-0.5">
        {/* Compact Section Header */}
        <div className="p-3.5 sm:px-5 rounded-[4px] pixel-surface flex items-center justify-between gap-3 shrink-0 animate-pixel-enter">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-[4px] bg-[#e5e4da] dark:bg-[#08080a] border-2 border-[#18181b]/50 dark:border-white/20 flex items-center justify-center shrink-0">
              <ActiveTabIcon className="w-4 h-4 text-[#0f766e] dark:text-[#00f5d4]" />
            </div>
            <div className="min-w-0">
              <h1 className="font-pixel text-base sm:text-lg font-bold tracking-tight text-[#111114] dark:text-white truncate">
                {activeTabMeta.label}
              </h1>
              <p className="text-[11px] text-neutral-600 dark:text-zinc-400 truncate">
                {activeTabMeta.description}
              </p>
            </div>
          </div>
          {activeTabMeta.badge && (
            <span className="px-2 py-1 rounded-[4px] text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-700/40 dark:border-emerald-400/40 shrink-0">
              {activeTabMeta.badge}
            </span>
          )}
        </div>
        {/* ============================================================
            TAB 2: STANDALONE THEME, CARD SHAPE & CURSOR TRAIL + LIVE PREVIEW
           ============================================================ */}
        {activeTab === "theme" && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            <div className="xl:col-span-7 space-y-4">
              {/* Theme Mode + 8-Bit Border, Shape & Color Skin */}
              <div className={cardCls + " flex flex-col gap-3.5"}>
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
                        8-Bit Border, Shape & Color
                      </div>
                      <div className="text-[10px] font-mono text-neutral-600 dark:text-zinc-400 truncate">
                        {pixelSkin.paletteName} · {pixelSkin.borderLabel} · {pixelSkin.shapeLabel}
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

                  {/* 6 Card Shapes */}
                  <div className="space-y-1">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-600 dark:text-zinc-400">
                      Card Shape
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {PIXEL_CARD_SHAPES.map((s) => {
                        const active = pixelSkin.cardShape === s.id;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setPixelCardShape(s.id);
                              window.dispatchEvent(new CustomEvent("akasha:agent-activity"));
                            }}
                            className={`py-1 px-2 rounded-[4px] font-pixel text-[11px] font-bold border-2 cursor-pointer truncate ${
                              active
                                ? "bg-[#0f766e] text-white dark:bg-[#00f5d4] dark:text-[#08080a] border-[#18181b] dark:border-[#00f5d4]"
                                : "bg-[#e5e4da] dark:bg-[#08080a] border-[#18181b]/40 dark:border-white/20 text-[#111114] dark:text-zinc-300"
                            }`}
                          >
                            {s.shortLabel}
                          </button>
                        );
                      })}
                    </div>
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
              </div>

              {/* Card 2: Cursor Color & Trail Picker */}
              <div className={cardCls + " space-y-3"}>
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

            <div className="xl:col-span-5">
              <ThemeLivePreview
                theme={theme}
                themePreference={themePreference}
                isPixelWhite={isPixelWhite}
                pixelSkin={pixelSkin}
                cursorTrail={cursorTrail}
              />
            </div>
          </div>
        )}

        {/* ============================================================
            TAB 3: STANDALONE 8-BIT CHARACTER & SQUAD PATHS + LIVE STAGE PREVIEW
           ============================================================ */}
        {activeTab === "character" && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            <div className="xl:col-span-7 space-y-4">
              {/* Card 1: 8-Bit 4-Frame Character Selector */}
              <div className={cardCls + " flex flex-col justify-between gap-3"}>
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

              {/* Card 2: 6 Movement Ways Selector */}
              <div className={cardCls + " flex flex-col gap-2.5"}>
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

            <div className="xl:col-span-5">
              <CharacterLivePreview
                pixelBuddy={pixelBuddy}
                isPixelWhite={isPixelWhite}
                pixelSkin={pixelSkin}
              />
            </div>
          </div>
        )}

        {/* ============================================================
            TAB 2: 2-COLUMN HORIZONTAL MCP AGENT CONNECTION & LIVE TEST
           ============================================================ */}
        {activeTab === "mcp" && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* LEFT (5 cols): Config & Mode */}
            <div className={cardCls + " xl:col-span-5 flex flex-col gap-4"}>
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
            <div className={cardCls + " xl:col-span-7 flex flex-col gap-3.5"}>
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
            TAB 1: USER PROFILE + 8-BIT AVATAR EDITOR + LIVE PREVIEW
           ============================================================ */}
        {activeTab === "profile" && (
          <form
            onSubmit={handleSaveProfile}
            className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start"
          >
            <div className="xl:col-span-7 space-y-4">
              {/* Personal Info & Chatbot Knowledge */}
              <div className={cardCls + " space-y-3.5"}>
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-black/15 dark:border-white/10">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-[4px] bg-[#e4e4de] dark:bg-[#08080a] border-2 border-[#18181b] dark:border-white/20 flex items-center justify-center shrink-0">
                      <UserAvatarPreview
                        avatarId={userProfile.avatarId}
                        customAvatar={userProfile.customAvatar}
                        size={36}
                        isLightTheme={isPixelWhite}
                        animated
                      />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-sm font-pixel font-bold truncate">
                        {profileName || "Akasha Builder"}
                      </h2>
                      <p className="text-xs font-mono text-neutral-600 dark:text-neutral-400 truncate">
                        {profileHandle} · {profileRole}
                      </p>
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="pixel-interactive px-3.5 py-2 rounded-[4px] font-pixel text-xs font-bold bg-[#0f766e] text-white dark:bg-[#00f5d4] dark:text-[#08080a] border-2 border-[#18181b] dark:border-[#00f5d4] cursor-pointer shrink-0"
                  >
                    Save Profile
                  </button>
                </div>

                {/* Preset Sprites Quick Row */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono font-bold uppercase text-neutral-600 dark:text-neutral-400">
                    Base Preset Sprite
                  </label>
                  <div className="grid grid-cols-5 gap-2">
                    {PIXEL_CHARACTERS.map((char) => (
                      <button
                        key={char.id}
                        type="button"
                        onClick={() => updateUserProfile({ avatarId: char.id })}
                        className={`p-2 rounded-[4px] border-2 flex flex-col items-center gap-1 pixel-interactive cursor-pointer ${
                          userProfile.avatarId === char.id && !userProfile.customAvatar
                            ? "bg-[#111114] text-white dark:bg-white dark:text-[#08080a] border-[#111114]"
                            : "bg-[#e4e4de] dark:bg-[#08080a] border-[#18181b]/45 dark:border-white/15"
                        }`}
                      >
                        <PixelSpritePreview
                          characterId={char.id}
                          size={24}
                          isLightTheme={
                            userProfile.avatarId === char.id && !userProfile.customAvatar
                              ? !isPixelWhite
                              : isPixelWhite
                          }
                          animated={userProfile.avatarId === char.id}
                        />
                        <span className="text-[9px] font-bold truncate w-full text-center">
                          {char.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Name, Nickname, Handle, Role, Location */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono font-bold uppercase text-neutral-600 dark:text-neutral-400">
                      Display Name
                    </label>
                    <input
                      type="text"
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      className={inputCls}
                      placeholder="Mohamed Tarek"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono font-bold uppercase text-neutral-600 dark:text-neutral-400">
                      Nickname (Bot calls you)
                    </label>
                    <input
                      type="text"
                      value={profileNickname}
                      onChange={(e) => setProfileNickname(e.target.value)}
                      className={inputCls}
                      placeholder="Moe / Captain"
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
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-[10px] font-mono font-bold uppercase text-neutral-600 dark:text-neutral-400">
                      Role / Craft
                    </label>
                    <input
                      type="text"
                      value={profileRole}
                      onChange={(e) => setProfileRole(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono font-bold uppercase text-neutral-600 dark:text-neutral-400">
                      Location
                    </label>
                    <input
                      type="text"
                      value={profileLocation}
                      onChange={(e) => setProfileLocation(e.target.value)}
                      className={inputCls}
                      placeholder="Cairo, EG"
                    />
                  </div>
                </div>

                {/* Skills / Tech Stack Chips */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono font-bold uppercase text-neutral-600 dark:text-neutral-400">
                    Skills &amp; Tech Stack (Bot knows these)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={skillInput}
                      onChange={(e) => setSkillInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddSkill();
                        }
                      }}
                      className={`flex-1 ${inputCls}`}
                      placeholder="Add skill (e.g. TypeScript, Prisma, Pixel Art) + Enter"
                    />
                    <button
                      type="button"
                      onClick={handleAddSkill}
                      className="inline-flex items-center gap-1 px-3 h-9 rounded-[4px] font-pixel text-xs font-bold bg-[#111114] text-white dark:bg-white dark:text-[#08080a] border-2 border-[#18181b] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </div>
                  {profileSkills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {profileSkills.map((sk) => (
                        <span
                          key={sk}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] text-[10px] font-mono font-bold bg-[#e4e4de] dark:bg-[#08080a] border border-[#18181b]/45 dark:border-white/20"
                        >
                          <span>{sk}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveSkill(sk)}
                            className="hover:text-rose-500 cursor-pointer"
                            aria-label={`Remove ${sk}`}
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Interests & Chat Tone */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono font-bold uppercase text-neutral-600 dark:text-neutral-400">
                      Interests &amp; Goals
                    </label>
                    <input
                      type="text"
                      value={profileInterests}
                      onChange={(e) => setProfileInterests(e.target.value)}
                      className={inputCls}
                      placeholder="AI agents, SaaS, retro games..."
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono font-bold uppercase text-neutral-600 dark:text-neutral-400">
                      Chatbot Dialogue Style
                    </label>
                    <div className="grid grid-cols-4 gap-1">
                      {(
                        [
                          { id: "playful-rpg", label: "RPG" },
                          { id: "friendly", label: "Friendly" },
                          { id: "mentor", label: "Mentor" },
                          { id: "concise", label: "Brief" },
                        ] as Array<{ id: ChatTone; label: string }>
                      ).map((tone) => (
                        <button
                          key={tone.id}
                          type="button"
                          onClick={() => {
                            setProfileChatTone(tone.id);
                            updateUserProfile({ chatTone: tone.id });
                          }}
                          className={`h-9 rounded-[4px] font-pixel text-[11px] font-bold border-2 cursor-pointer ${
                            profileChatTone === tone.id
                              ? "bg-[#0f766e] text-white dark:bg-[#00f5d4] dark:text-[#08080a] border-[#18181b] dark:border-[#00f5d4]"
                              : "bg-[#e4e4de] dark:bg-[#08080a] border-[#18181b]/45 dark:border-white/20"
                          }`}
                        >
                          {tone.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Bio & Notes for Chatbot Memory */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono font-bold uppercase text-neutral-600 dark:text-neutral-400">
                      Bio
                    </label>
                    <textarea
                      rows={2}
                      value={profileBio}
                      onChange={(e) => setProfileBio(e.target.value)}
                      className="w-full p-2.5 rounded-[4px] bg-white dark:bg-[#08080a] border-2 border-[#18181b]/50 dark:border-white/15 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/35 resize-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono font-bold uppercase text-neutral-600 dark:text-neutral-400">
                      Notes for Chatbot Memory
                    </label>
                    <textarea
                      rows={2}
                      value={profileTopics}
                      onChange={(e) => setProfileTopics(e.target.value)}
                      placeholder="Prefers clean code, dark 8-bit style, fast demos..."
                      className="w-full p-2.5 rounded-[4px] bg-white dark:bg-[#08080a] border-2 border-[#18181b]/50 dark:border-white/15 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/35 resize-none"
                    />
                  </div>
                </div>
              </div>

              {/* 8-Bit Character Avatar Editor */}
              <PixelAvatarEditor
                avatarId={userProfile.avatarId}
                customAvatar={userProfile.customAvatar}
                isLightTheme={isPixelWhite}
                accentColor={pixelSkin.accent}
                onChange={(nextAvatar) =>
                  updateUserProfile({ customAvatar: nextAvatar })
                }
              />
            </div>

            <div className="xl:col-span-5">
              <ProfileLivePreview
                displayName={profileName}
                nickname={profileNickname}
                handle={profileHandle}
                role={profileRole}
                location={profileLocation}
                skills={profileSkills}
                interests={profileInterests}
                bio={profileBio}
                chatTone={profileChatTone}
                avatarId={userProfile.avatarId}
                customAvatar={userProfile.customAvatar}
                leadBuddyId={pixelBuddy.character}
                isPixelWhite={isPixelWhite}
                pixelSkin={pixelSkin}
              />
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
      </main>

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
