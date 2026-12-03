/**
 * ProjectOverviewPage — Transparent Canvas + Special 8-Bit Aura Effects Overview
 *
 * Pure Pixel Black / Retro White surfaces with vibrant color-coded 8-bit studio modules,
 * animated .pixel-energy-bar hero border, pointer-tracking Project Aura Spotlight,
 * and subtle .pixel-scanlines texture.
 */
import React, { useState, useMemo, useEffect, useRef } from "react";
import { useProjectStore } from "../hooks/useProjectStore";
import { setActivePage, closeProject, refreshCurrentProject, saveProjectFavicon } from "../stores/projectStore";
import { useSettings } from "../context/SettingsContext";
import { useToast } from "../context/ToastContext";
import { client } from "../hooks/useHttpApi";
import { ProjectFavicon, getProjectEmblemPalette } from "../components/ui/PixelFavicon/ProjectFavicon";
import FaviconMakerModal from "../components/Modals/FaviconMakerModal";
import {
    ArrowLeft,
    ArrowRight,
    Bot,
    Check,
    Database,
    GitBranch,
    Hammer,
    Layout,
    Palette,
    Pencil,
    Settings,
    Sparkles,
    Users,
    Wand2,
} from "lucide-react";

const ProjectOverviewPage: React.FC = () => {
    const { project } = useProjectStore();
    const { callMcpTool } = useSettings();
    const toast = useToast();

    const containerRef = useRef<HTMLDivElement | null>(null);
    const [auraPos, setAuraPos] = useState({ x: 30, y: 20 });
    const [editingBrief, setEditingBrief] = useState(false);
    const [briefDraft, setBriefDraft] = useState("");
    const [savingBrief, setSavingBrief] = useState(false);
    const [buildingProduct, setBuildingProduct] = useState(false);
    const [faviconOpen, setFaviconOpen] = useState(false);

    useEffect(() => {
        setBriefDraft(project?.description || "");
    }, [project?.id, project?.description]);

    const emblemPalette = useMemo(
        () => getProjectEmblemPalette(project?.name || "Akasha"),
        [project?.name]
    );

    const stats = useMemo(() => {
        const modelsCount = (project?.data_models || []).filter((m) => !m.archived).length;
        const apisCount = (project?.apis || []).filter((a) => !a.archived).length;
        const useCasesCount = ((project as any)?.use_cases || (project as any)?.useCases || []).length;
        const sandboxPages = (project as any)?.sandbox
            ? typeof (project as any).sandbox === "string"
                ? JSON.parse((project as any).sandbox)?.pages || []
                : (project as any).sandbox?.pages || []
            : project?.pages || [];
        const pagesCount = sandboxPages.filter((p: any) => p._html || !p.archived).length;
        const diagramsCount = ((project as any)?.diagrams || []).length;

        return { modelsCount, apisCount, useCasesCount, pagesCount, diagramsCount };
    }, [project]);

    const tagline =
        (project?.description || "").replace(/[#`{}[\]"]/g, "").trim() ||
        project?.settings?.ideaDetails?.ideaMetadata?.tagline ||
        project?.settings?.ideaDetails?.ideaMetadata?.summary ||
        "Describe your project brief here so the MCP Agent can synthesize models, APIs, UI, and runnable builds.";

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const x = Math.round(((e.clientX - rect.left) / Math.max(1, rect.width)) * 100);
        const y = Math.round(((e.clientY - rect.top) / Math.max(1, rect.height)) * 100);
        setAuraPos({ x, y });
    };

    const handleSaveBrief = async () => {
        if (!project?.id) return;
        const trimmed = briefDraft.trim();
        if (!trimmed) return;
        setSavingBrief(true);
        try {
            await callMcpTool("update_project_brief", { projectId: project.id, description: trimmed }, project.id);
            await refreshCurrentProject(project.id);
            window.dispatchEvent(new CustomEvent("akasha:agent-activity", { detail: { tool: "update_project_brief" } }));
            toast.showToast("Project brief saved via MCP", "success");
            setEditingBrief(false);
        } catch {
            try {
                await client.put(`/project/${project.id}`, { name: project.name, description: trimmed });
                await refreshCurrentProject(project.id);
                toast.showToast("Project brief updated", "success");
                setEditingBrief(false);
            } catch (err: any) {
                toast.showToast(err?.message || "Failed to update brief", "error");
            }
        } finally {
            setSavingBrief(false);
        }
    };

    const handleBuildArchitecture = () => {
        if (!project) return;
        window.dispatchEvent(new CustomEvent("akasha:agent-activity"));
        window.dispatchEvent(
            new CustomEvent("akasha:open-chat", {
                detail: {
                    mode: "mini",
                    autoSend: true,
                    prompt: `Inspect ${project.name} and synthesize core data models, CRUD REST endpoints, UI page, architecture diagram, and runnable product build via MCP.`,
                },
            })
        );
    };

    const handleBuildRealProduct = async () => {
        if (!project?.id || buildingProduct) return;
        setBuildingProduct(true);
        try {
            await callMcpTool("build_real_product", { projectId: project.id }, project.id);
            await refreshCurrentProject(project.id);
            window.dispatchEvent(new CustomEvent("akasha:agent-activity", { detail: { tool: "build_real_product" } }));
            toast.showToast("Real product generated! Opening Product Studio.", "success");
            setActivePage("product");
        } catch (err: any) {
            toast.showToast(err?.message || "Failed to build product", "error");
        } finally {
            setBuildingProduct(false);
        }
    };

    const studioHubs = [
        {
            id: "data" as const,
            title: "Data & APIs",
            desc: "Unified relational models, ERD schema, REST API tester, and use case flows.",
            metric: `${stats.modelsCount} models · ${stats.apisCount} routes`,
            barColor: "#00f5d4",
            iconBg: "bg-cyan-500/20 text-cyan-800 dark:text-[#00f5d4] border-cyan-600/40 dark:border-[#00f5d4]/50",
            borderHover: "hover:border-cyan-600 dark:hover:border-[#00f5d4]",
            icon: Database,
        },
        {
            id: "design" as const,
            title: "UI & Diagrams",
            desc: "Interactive screen pages, layout blocks, system architecture & ERD diagrams.",
            metric: `${stats.pagesCount} pages · ${stats.diagramsCount} diagrams`,
            barColor: "#a78bfa",
            iconBg: "bg-violet-500/20 text-violet-900 dark:text-[#a78bfa] border-violet-600/40 dark:border-[#a78bfa]/50",
            borderHover: "hover:border-violet-600 dark:hover:border-[#a78bfa]",
            icon: Layout,
        },
        {
            id: "product" as const,
            title: "Build Real Product",
            desc: "Runnable Express + SQL/Prisma app with live preview, code browser, and ZIP download.",
            metric: "Live Preview & ZIP",
            barColor: "#ffbe0b",
            iconBg: "bg-amber-500/20 text-amber-900 dark:text-[#ffbe0b] border-amber-600/40 dark:border-[#ffbe0b]/50",
            borderHover: "hover:border-amber-600 dark:hover:border-[#ffbe0b]",
            icon: Hammer,
        },
        {
            id: "team" as const,
            title: "Team Space",
            desc: "Collaborate with teammates, assign sprints, and coordinate project milestones.",
            metric: `${stats.useCasesCount} flows`,
            barColor: "#34d399",
            iconBg: "bg-emerald-500/20 text-emerald-900 dark:text-[#34d399] border-emerald-600/40 dark:border-[#34d399]/50",
            borderHover: "hover:border-emerald-600 dark:hover:border-[#34d399]",
            icon: Users,
        },
    ];

    return (
        <div
            ref={containerRef}
            onPointerMove={handlePointerMove}
            className="relative h-full w-full overflow-y-auto lg:overflow-hidden px-4 sm:px-6 py-4 flex flex-col gap-4 bg-transparent"
        >
            {/* ── Special 8-Bit Interactive Dashboard Effect Layer (lets background grid & sprites shine through) ── */}
            <div
                aria-hidden="true"
                className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-300"
                style={{
                    background: `radial-gradient(520px circle at ${auraPos.x}% ${auraPos.y}%, ${emblemPalette.accent}1a, transparent 62%)`,
                }}
            />
            <div
                aria-hidden="true"
                className="pointer-events-none fixed inset-0 z-0 pixel-scanlines opacity-75"
            />

            {/* ── Top Horizontal Command Strip with Animated Retro Energy Bar ── */}
            <div className="relative z-10 pixel-surface pixel-corner-frame rounded-[4px] overflow-hidden shrink-0 animate-pixel-enter">
                <div className="h-1.5 w-full pixel-energy-bar" />
                <div className="p-4 sm:px-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                    <div className="min-w-0 flex-1 flex items-start gap-3">
                        <div className="relative group/fav shrink-0">
                            <ProjectFavicon
                                name={project?.name || "Akasha"}
                                favicon={(project?.settings as any)?.favicon}
                                size={50}
                            />
                            <button
                                type="button"
                                onClick={() => setFaviconOpen(true)}
                                title="Customize 8-bit favicon"
                                className="absolute -bottom-1.5 -right-1.5 w-5 h-5 rounded-[3px] bg-[#0f766e] text-white dark:bg-[#00f5d4] dark:text-[#08080a] border border-[#18181b] flex items-center justify-center shadow-sm hover:scale-110 transition-transform cursor-pointer"
                            >
                                <Palette className="w-2.5 h-2.5" />
                            </button>
                        </div>

                        <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex items-center gap-2 flex-wrap">
                                <h1 className="font-pixel text-xl sm:text-2xl font-bold tracking-tight text-[#111114] dark:text-white truncate">
                                    {project?.name || "Untitled Project"}
                                </h1>
                                <button
                                    type="button"
                                    onClick={() => setFaviconOpen(true)}
                                    className="px-2 py-0.5 rounded-[4px] font-pixel text-[10px] font-bold border border-[#18181b]/40 dark:border-[#00f5d4]/50 bg-black/5 dark:bg-[#00f5d4]/10 text-[#111114] dark:text-[#00f5d4] hover:opacity-85 cursor-pointer"
                                >
                                    Edit Favicon
                                </button>
                                {project?.settings?.github_repo && (
                                    <a
                                        href={`https://github.com/${project.settings.github_repo.full_name}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] text-[10px] font-mono bg-black/5 dark:bg-violet-500/20 border border-[#18181b]/30 dark:border-violet-400/40 text-[#111114] dark:text-violet-300 hover:underline"
                                    >
                                        <GitBranch className="w-3 h-3" />
                                        <span>{project.settings.github_repo.full_name}</span>
                                    </a>
                                )}
                            </div>

                            {editingBrief ? (
                                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 max-w-2xl">
                                    <input
                                        type="text"
                                        value={briefDraft}
                                        onChange={(e) => setBriefDraft(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter") handleSaveBrief();
                                            if (e.key === "Escape") setEditingBrief(false);
                                        }}
                                        placeholder="Describe your product brief..."
                                        className="flex-1 h-8 px-3 rounded-[4px] border-2 border-[#18181b] dark:border-[#00f5d4]/60 bg-white dark:bg-[#08080a] text-xs text-[#111114] dark:text-white focus:outline-none"
                                        autoFocus
                                    />
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            onClick={handleSaveBrief}
                                            disabled={savingBrief || !briefDraft.trim()}
                                            className="pixel-interactive px-3 h-8 rounded-[4px] font-pixel text-xs font-bold bg-[#0f766e] text-white dark:bg-[#00f5d4] dark:text-[#08080a] border-2 border-[#18181b] dark:border-[#00f5d4] flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                        >
                                            <Check className="w-3.5 h-3.5" />
                                            <span>{savingBrief ? "Saving..." : "Save"}</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setBriefDraft(project?.description || "");
                                                setEditingBrief(false);
                                            }}
                                            className="px-2.5 h-8 rounded-[4px] font-pixel text-xs font-bold border-2 border-black/25 dark:border-white/25 cursor-pointer"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex items-center gap-2 max-w-3xl group">
                                    <p className="text-xs text-neutral-700 dark:text-zinc-300 truncate">
                                        {tagline}
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => setEditingBrief(true)}
                                        className="p-1 rounded-[4px] text-neutral-500 hover:text-[#111114] dark:hover:text-[#00f5d4] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                                        title="Edit Project Brief inline"
                                    >
                                        <Pencil className="w-3 h-3" />
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Color-Coded Stat Chips */}
                    <div className="flex items-center gap-2 flex-wrap">
                        {[
                            { label: "Models", value: stats.modelsCount, page: "data" as const, cls: "border-cyan-700/40 dark:border-[#00f5d4]/40 text-cyan-900 dark:text-[#00f5d4]" },
                            { label: "APIs", value: stats.apisCount, page: "apis" as const, cls: "border-violet-700/40 dark:border-[#a78bfa]/40 text-violet-900 dark:text-[#a78bfa]" },
                            { label: "Pages", value: stats.pagesCount, page: "design" as const, cls: "border-amber-700/40 dark:border-[#ffbe0b]/40 text-amber-900 dark:text-[#ffbe0b]" },
                            { label: "Flows", value: stats.useCasesCount, page: "usecases" as const, cls: "border-emerald-700/40 dark:border-[#34d399]/40 text-emerald-900 dark:text-[#34d399]" },
                        ].map((item) => (
                            <button
                                key={item.label}
                                type="button"
                                onClick={() => setActivePage(item.page)}
                                className={`pixel-interactive px-3 py-1.5 rounded-[4px] bg-black/5 dark:bg-[#08080a]/90 hover:bg-black/10 dark:hover:bg-[#14141c] border-2 ${item.cls} flex items-center gap-2 cursor-pointer`}
                            >
                                <span className="font-arcade text-[10px]">{item.value}</span>
                                <span className="font-pixel text-[11px] font-bold uppercase text-neutral-700 dark:text-zinc-300">
                                    {item.label}
                                </span>
                            </button>
                        ))}
                    </div>

                    {/* Colored Primary 1-Click Actions */}
                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                        <button
                            type="button"
                            onClick={handleBuildArchitecture}
                            className="pixel-interactive inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[4px] font-pixel text-xs font-bold border-2 border-[#18181b] dark:border-[#a78bfa] bg-violet-500/20 text-violet-950 dark:bg-[#a78bfa]/20 dark:text-[#a78bfa] cursor-pointer"
                        >
                            <Wand2 className="w-3.5 h-3.5" />
                            <span>Build Architecture</span>
                        </button>
                        <button
                            type="button"
                            onClick={handleBuildRealProduct}
                            disabled={buildingProduct}
                            className="pixel-interactive inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[4px] font-pixel text-xs font-bold border-2 border-[#18181b] dark:border-[#00f5d4] bg-[#0f766e] text-white dark:bg-[#00f5d4] dark:text-[#08080a] cursor-pointer disabled:opacity-50"
                        >
                            <Hammer className={`w-3.5 h-3.5 ${buildingProduct ? "animate-bounce" : ""}`} />
                            <span>{buildingProduct ? "Building..." : "Build Real Product"}</span>
                        </button>
                        <button
                            type="button"
                            onClick={closeProject}
                            className="pixel-interactive inline-flex items-center gap-1.5 px-3 py-2 rounded-[4px] font-pixel text-xs font-bold border-2 border-[#18181b]/40 dark:border-white/25 text-[#111114] dark:text-zinc-200 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                        >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>Projects</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* ── Split Horizontal Body: 4 Colored Studio Hubs + Companion Rail ── */}
            <div className="relative z-10 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-0">
                <div className="lg:col-span-9 grid grid-cols-1 sm:grid-cols-2 gap-4 auto-rows-fr">
                    {studioHubs.map((hub, idx) => {
                        const Icon = hub.icon;
                        return (
                            <button
                                key={hub.id}
                                type="button"
                                onClick={() => {
                                    window.dispatchEvent(new CustomEvent("akasha:agent-activity"));
                                    setActivePage(hub.id);
                                }}
                                className={`pixel-surface pixel-card-8bit ${hub.borderHover} animate-pixel-enter stagger-${idx + 1} group p-0 overflow-hidden rounded-[4px] text-left flex flex-col justify-between cursor-pointer`}
                            >
                                <div className="h-1.5 w-full shrink-0" style={{ backgroundColor: hub.barColor }} />
                                <div className="flex-1 p-5 flex flex-col justify-between gap-3 w-full">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className={`w-10 h-10 rounded-[4px] border-2 flex items-center justify-center ${hub.iconBg}`}>
                                            <Icon className="w-5 h-5" />
                                        </div>
                                        <span className="font-pixel text-xs font-bold px-2.5 py-1 rounded-[4px] bg-black/5 dark:bg-white/10 border border-[#18181b]/30 dark:border-white/20 text-[#111114] dark:text-white">
                                            {hub.metric}
                                        </span>
                                    </div>

                                    <div className="space-y-1 my-auto">
                                        <h3 className="font-pixel text-lg font-bold text-[#111114] dark:text-white">
                                            {hub.title}
                                        </h3>
                                        <p className="text-xs text-neutral-700 dark:text-zinc-300 leading-relaxed">
                                            {hub.desc}
                                        </p>
                                    </div>

                                    <div className="flex items-center justify-between pt-2.5 border-t border-black/10 dark:border-white/10 font-pixel text-xs font-bold text-[#111114] dark:text-white">
                                        <span>Open studio</span>
                                        <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                                    </div>
                                </div>
                            </button>
                        );
                    })}
                </div>

                {/* Right Companion Panel */}
                <aside className="lg:col-span-3 flex flex-col gap-3.5">
                    <div className="pixel-surface animate-pixel-enter stagger-2 p-4 rounded-[4px] space-y-2.5">
                        <div className="font-arcade text-[9px] uppercase tracking-wider text-neutral-600 dark:text-[#ffbe0b]">
                            Shortcuts
                        </div>
                        <button
                            type="button"
                            onClick={() => setActivePage("idea")}
                            className="pixel-interactive w-full p-3 rounded-[4px] bg-black/5 dark:bg-[#08080a] hover:bg-black/10 dark:hover:bg-[#14141c] border-2 border-[#18181b]/30 dark:border-[#a78bfa]/40 flex items-center justify-between font-pixel text-xs font-bold cursor-pointer"
                        >
                            <span className="inline-flex items-center gap-2 text-[#111114] dark:text-[#a78bfa]">
                                <Sparkles className="w-3.5 h-3.5" /> Spec Workshop
                            </span>
                            <span className="font-mono text-[10px] text-neutral-600 dark:text-zinc-400">Edit →</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setActivePage("settings")}
                            className="pixel-interactive w-full p-3 rounded-[4px] bg-black/5 dark:bg-[#08080a] hover:bg-black/10 dark:hover:bg-[#14141c] border-2 border-[#18181b]/30 dark:border-white/25 flex items-center justify-between font-pixel text-xs font-bold cursor-pointer"
                        >
                            <span className="inline-flex items-center gap-2 text-[#111114] dark:text-white">
                                <Settings className="w-3.5 h-3.5" /> Settings & Theme
                            </span>
                            <span className="font-mono text-[10px] text-neutral-600 dark:text-zinc-400">Prefs →</span>
                        </button>
                    </div>

                    <div className="pixel-surface pixel-corner-frame animate-pixel-enter stagger-3 flex-1 p-4 rounded-[4px] flex flex-col justify-between gap-3">
                        <div>
                            <div className="flex items-center gap-2 font-arcade text-[9px] uppercase tracking-wider text-[#0f766e] dark:text-[#00f5d4]">
                                <Bot className="w-3.5 h-3.5" />
                                <span>MCP Agent</span>
                            </div>
                            <p className="text-xs text-neutral-700 dark:text-zinc-300 mt-2.5 leading-relaxed">
                                Edit data models, endpoints, screens, diagrams, or compile the runnable product from the bottom MCP Agent bar.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() =>
                                window.dispatchEvent(
                                    new CustomEvent("akasha:open-chat", { detail: { mode: "mini" } })
                                )
                            }
                            className="pixel-interactive w-full py-2.5 rounded-[4px] font-pixel text-xs font-bold bg-[#0f766e] text-white dark:bg-[#00f5d4] dark:text-[#08080a] border-2 border-[#18181b] dark:border-[#00f5d4] cursor-pointer"
                        >
                            Open MCP Agent Chat
                        </button>
                    </div>
                </aside>
            </div>

            {project?.id && (
                <FaviconMakerModal
                    isOpen={faviconOpen}
                    projectId={project.id}
                    projectName={project.name || "Akasha Project"}
                    currentFavicon={(project.settings as any)?.favicon}
                    onClose={() => setFaviconOpen(false)}
                    onSave={async (favicon) => {
                        await saveProjectFavicon(project.id, favicon);
                        window.dispatchEvent(new CustomEvent("akasha:agent-activity"));
                        toast.showToast(
                            favicon ? "8-bit favicon updated!" : "Restored auto 8-bit name icon",
                            "success"
                        );
                    }}
                />
            )}
        </div>
    );
};

export default ProjectOverviewPage;
