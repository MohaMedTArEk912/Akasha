import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useProjectStore } from "../hooks/useProjectStore";
import { useSettings } from "../context/SettingsContext";
import { useToast } from "../context/ToastContext";
import { client } from "../hooks/useHttpApi";
import { refreshCurrentProject } from "../stores/projectStore";
import SourceCodePage from "./SourceCodePage";
import {
    Bot,
    Check,
    Code2,
    Copy,
    Download,
    ExternalLink,
    FileCode2,
    FolderOpen,
    GitBranch,
    Hammer,
    Monitor,
    RefreshCw,
    Smartphone,
} from "lucide-react";

interface ProductFileEntry {
    path: string;
    size: number;
    content: string;
}

const ProductStudioPage: React.FC = () => {
    const { project } = useProjectStore();
    const { callMcpTool } = useSettings();
    const toast = useToast();

    const [studioTab, setStudioTab] = useState<"product" | "github">("product");
    const [files, setFiles] = useState<ProductFileEntry[]>([]);
    const [selectedPath, setSelectedPath] = useState<string>("");
    const [loadingFiles, setLoadingFiles] = useState(false);
    const [building, setBuilding] = useState(false);
    const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop");
    const [previewNonce, setPreviewNonce] = useState(0);
    const [copied, setCopied] = useState(false);

    const projectId = project?.id || "";

    const loadProductFiles = useCallback(async () => {
        if (!projectId) return;
        setLoadingFiles(true);
        try {
            const res = await client.get(`/product/${projectId}/files`);
            const list: ProductFileEntry[] = Array.isArray(res.data?.files) ? res.data.files : [];
            setFiles(list);
            setSelectedPath((prev) => {
                if (prev && list.some((f) => f.path === prev)) return prev;
                return list.find((f) => f.path === "public/app.js")?.path || list[0]?.path || "";
            });
        } catch {
            setFiles([]);
        } finally {
            setLoadingFiles(false);
        }
    }, [projectId]);

    useEffect(() => {
        void loadProductFiles();
    }, [loadProductFiles]);

    const handleBuildRealProduct = async () => {
        if (!projectId || building) return;
        setBuilding(true);
        try {
            await callMcpTool("build_real_product", { projectId }, projectId);
            await Promise.all([loadProductFiles(), refreshCurrentProject(projectId)]);
            setPreviewNonce((n) => n + 1);
            window.dispatchEvent(new CustomEvent("akasha:agent-activity", { detail: { tool: "build_real_product" } }));
            toast.showToast("Real full-stack product built via MCP Agent!", "success");
        } catch (err: any) {
            // Direct REST fallback if MCP transport hits a transient issue
            try {
                await client.post(`/product/${projectId}/build`, { includeSeed: true });
                await loadProductFiles();
                setPreviewNonce((n) => n + 1);
                toast.showToast("Real product package generated!", "success");
            } catch (fallbackErr: any) {
                toast.showToast(fallbackErr?.message || err?.message || "Failed to build product", "error");
            }
        } finally {
            setBuilding(false);
        }
    };

    const handleEnhanceViaAgent = () => {
        if (!project) return;
        window.dispatchEvent(
            new CustomEvent("akasha:open-chat", {
                detail: {
                    mode: "mini",
                    autoSend: false,
                    context: {
                        type: "general",
                        data: { page: "product-studio", projectName: project.name, filesCount: files.length },
                        label: `Product Studio (${project.name})`,
                    },
                    prompt: `Review the generated real product for ${project.name}, add missing data models or REST endpoints if needed, and rebuild the runnable app.`,
                },
            })
        );
    };

    const activeFile = useMemo(
        () => files.find((f) => f.path === selectedPath) || files[0] || null,
        [files, selectedPath]
    );

    const previewUrl = projectId ? `/api/akasha/product/${projectId}/preview/index.html?v=${previewNonce}` : "";
    const downloadUrl = projectId ? `/api/akasha/product/${projectId}/download` : "";

    const handleCopyFile = async () => {
        if (!activeFile) return;
        try {
            await navigator.clipboard.writeText(activeFile.content);
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
        } catch {}
    };

    return (
        <div className="flex flex-col flex-1 min-h-0 h-full w-full overflow-hidden text-[var(--ide-text)] animate-pixel-enter">
            {/* Horizontal Top Action Strip */}
            <div className="flex-shrink-0 px-5 py-3 border-b-2 border-[#18181b] dark:border-white/20 bg-[#f4f3eb]/95 dark:bg-[#0b0b0f]/95 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-[4px] flex items-center justify-center border-2 border-[#18181b] dark:border-[#ffbe0b]/50 bg-amber-500/20 text-amber-900 dark:text-[#ffbe0b]">
                        <Hammer className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
                            <h1 className="font-pixel text-base font-bold uppercase tracking-wider truncate">
                                Real Product Studio
                            </h1>
                            <span className="px-2 py-0.5 rounded-[3px] text-[10px] font-bold font-mono bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 border border-emerald-600/40">
                                {files.length > 0 ? `${files.length} files` : "Not built yet"}
                            </span>
                        </div>
                        <p className="text-[11px] text-[var(--ide-text-muted)] truncate">
                            Express server · SQL & Prisma schema · Interactive web UI · Downloadable ZIP
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {/* Sub-view switcher */}
                    <div className="flex items-center rounded-lg p-0.5 border border-[var(--ide-border)] bg-[var(--ide-bg)]">
                        <button
                            type="button"
                            onClick={() => setStudioTab("product")}
                            className={`px-3 py-1.5 rounded-md text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                                studioTab === "product"
                                    ? "bg-[#18181b] text-white dark:bg-white dark:text-black"
                                    : "text-[var(--ide-text-muted)] hover:text-[var(--ide-text)]"
                            }`}
                        >
                            <Code2 className="w-3.5 h-3.5" />
                            <span>Product Build</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setStudioTab("github")}
                            className={`px-3 py-1.5 rounded-md text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                                studioTab === "github"
                                    ? "bg-[#18181b] text-white dark:bg-white dark:text-black"
                                    : "text-[var(--ide-text-muted)] hover:text-[var(--ide-text)]"
                            }`}
                        >
                            <GitBranch className="w-3.5 h-3.5" />
                            <span>GitHub & Source</span>
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={handleBuildRealProduct}
                        disabled={building || !projectId}
                        className="pixel-interactive px-3.5 py-2 rounded-[4px] font-pixel text-xs font-bold uppercase tracking-wider flex items-center gap-2 bg-[#0f766e] text-white dark:bg-[#00f5d4] dark:text-[#08080a] border-2 border-[#18181b] dark:border-[#00f5d4] disabled:opacity-50 cursor-pointer"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${building ? "animate-spin" : ""}`} />
                        <span>{building ? "Building..." : files.length > 0 ? "Rebuild Product" : "Build Real Product"}</span>
                    </button>

                    <button
                        type="button"
                        onClick={handleEnhanceViaAgent}
                        className="pixel-interactive px-3 py-2 rounded-[4px] font-pixel text-xs font-bold flex items-center gap-1.5 border-2 border-[#18181b]/40 dark:border-[#a78bfa]/50 bg-[#f4f3eb] dark:bg-[#14141c] text-[#111114] dark:text-[#a78bfa] cursor-pointer"
                    >
                        <Bot className="w-3.5 h-3.5" />
                        <span>Edit with MCP Agent</span>
                    </button>

                    {files.length > 0 && downloadUrl && (
                        <a
                            href={downloadUrl}
                            download
                            className="pixel-interactive px-3 py-2 rounded-[4px] font-pixel text-xs font-bold flex items-center gap-1.5 border-2 border-emerald-700 dark:border-emerald-400/60 bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 no-underline"
                        >
                            <Download className="w-3.5 h-3.5" />
                            <span>Download ZIP</span>
                        </a>
                    )}
                </div>
            </div>

            {studioTab === "github" ? (
                <div className="flex-1 min-h-0 overflow-hidden">
                    <SourceCodePage />
                </div>
            ) : files.length === 0 ? (
                <div className="flex-1 flex items-center justify-center p-6">
                    <div className="pixel-surface rounded-2xl p-8 max-w-xl w-full text-center animate-pixel-enter">
                        <div className="w-14 h-14 mx-auto mb-4 rounded-xl flex items-center justify-center border-2 border-[#18181b] dark:border-white/20 bg-cyan-500/15">
                            <Hammer className="w-7 h-7 text-cyan-600 dark:text-cyan-300" />
                        </div>
                        <h2 className="text-xl font-black mb-2">Generate Your Runnable Product</h2>
                        <p className="text-xs text-[var(--ide-text-muted)] leading-relaxed mb-6">
                            Compile {project?.name || "this project"}&apos;s data models, REST endpoints, use cases, and pages into a real standalone Node.js + Express + SQL/Prisma full-stack application with live interactive preview and ZIP export.
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-3">
                            <button
                                type="button"
                                onClick={handleBuildRealProduct}
                                disabled={building}
                                className="pixel-interactive px-5 py-2.5 rounded-xl text-xs font-extrabold uppercase tracking-wider bg-[#18181b] text-white dark:bg-white dark:text-black cursor-pointer"
                            >
                                {building ? "Building Real Product..." : "Build Real Product Now"}
                            </button>
                            <button
                                type="button"
                                onClick={() =>
                                    window.dispatchEvent(
                                        new CustomEvent("akasha:open-chat", {
                                            detail: {
                                                mode: "mini",
                                                autoSend: true,
                                                prompt: "Build the real product",
                                            },
                                        })
                                    )
                                }
                                className="pixel-interactive px-4 py-2.5 rounded-xl text-xs font-bold border border-[var(--ide-border)] cursor-pointer"
                            >
                                Ask Bottom MCP Agent
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
                /* Horizontal 2-Pane Split: Live Interactive Preview + Code File Explorer */
                <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 overflow-hidden">
                    {/* Left Pane: Live App Preview */}
                    <section className="lg:col-span-6 pixel-surface rounded-2xl flex flex-col min-h-0 overflow-hidden animate-pixel-enter">
                        <div className="px-4 py-2.5 border-b border-[var(--ide-border)] flex items-center justify-between gap-2 bg-black/[0.03] dark:bg-white/[0.03]">
                            <div className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                <span className="text-[11px] font-black uppercase tracking-wider">Live App Preview</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setPreviewMode("desktop")}
                                    className={`p-1.5 rounded border text-xs cursor-pointer ${
                                        previewMode === "desktop"
                                            ? "bg-[#18181b] text-white border-[#18181b] dark:bg-white dark:text-black"
                                            : "border-[var(--ide-border)] text-[var(--ide-text-muted)]"
                                    }`}
                                    title="Desktop preview"
                                >
                                    <Monitor className="w-3.5 h-3.5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setPreviewMode("mobile")}
                                    className={`p-1.5 rounded border text-xs cursor-pointer ${
                                        previewMode === "mobile"
                                            ? "bg-[#18181b] text-white border-[#18181b] dark:bg-white dark:text-black"
                                            : "border-[var(--ide-border)] text-[var(--ide-text-muted)]"
                                    }`}
                                    title="Mobile preview"
                                >
                                    <Smartphone className="w-3.5 h-3.5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setPreviewNonce((n) => n + 1)}
                                    className="p-1.5 rounded border border-[var(--ide-border)] text-[var(--ide-text-muted)] hover:text-[var(--ide-text)] cursor-pointer"
                                    title="Reload preview"
                                >
                                    <RefreshCw className="w-3.5 h-3.5" />
                                </button>
                                <a
                                    href={previewUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-1.5 rounded border border-[var(--ide-border)] text-[var(--ide-text-muted)] hover:text-[var(--ide-text)]"
                                    title="Open in new tab"
                                >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                            </div>
                        </div>

                        <div className="flex-1 min-h-0 p-3 flex items-center justify-center bg-black/5 dark:bg-black/40 overflow-hidden">
                            <iframe
                                key={`${projectId}-${previewNonce}`}
                                src={previewUrl}
                                title="Real Product Live Preview"
                                className={`h-full bg-white rounded-xl border-2 border-[#18181b] dark:border-white/20 shadow-lg transition-all duration-300 ${
                                    previewMode === "mobile" ? "w-[390px] max-w-full" : "w-full"
                                }`}
                            />
                        </div>
                    </section>

                    {/* Right Pane: Generated Codebase Browser */}
                    <section className="lg:col-span-6 pixel-surface rounded-2xl flex flex-col min-h-0 overflow-hidden animate-pixel-enter stagger-1">
                        <div className="px-4 py-2.5 border-b border-[var(--ide-border)] flex items-center justify-between gap-2 bg-black/[0.03] dark:bg-white/[0.03]">
                            <div className="flex items-center gap-2 min-w-0">
                                <FolderOpen className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
                                <span className="text-[11px] font-black uppercase tracking-wider truncate">
                                    Generated Files ({files.length})
                                </span>
                            </div>
                            {activeFile && (
                                <button
                                    type="button"
                                    onClick={handleCopyFile}
                                    className="px-2.5 py-1 rounded text-[11px] font-bold border border-[var(--ide-border)] flex items-center gap-1 cursor-pointer hover:bg-[var(--ide-surface-hover)]"
                                >
                                    {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                                    <span>{copied ? "Copied" : "Copy"}</span>
                                </button>
                            )}
                        </div>

                        <div className="flex-1 min-h-0 grid grid-cols-12 overflow-hidden">
                            {/* File List */}
                            <div className="col-span-4 border-r border-[var(--ide-border)] overflow-y-auto p-2 space-y-1">
                                {loadingFiles ? (
                                    <div className="p-3 text-xs text-[var(--ide-text-muted)]">Loading files...</div>
                                ) : (
                                    files.map((file) => {
                                        const isSelected = activeFile?.path === file.path;
                                        return (
                                            <button
                                                key={file.path}
                                                type="button"
                                                onClick={() => setSelectedPath(file.path)}
                                                className={`w-full text-left px-2.5 py-2 rounded-lg text-[11px] font-mono transition-all flex items-center justify-between gap-1.5 cursor-pointer ${
                                                    isSelected
                                                        ? "bg-[#18181b] text-white dark:bg-white dark:text-black font-bold"
                                                        : "text-[var(--ide-text-secondary)] hover:bg-black/5 dark:hover:bg-white/10"
                                                }`}
                                            >
                                                <span className="truncate flex items-center gap-1.5">
                                                    <FileCode2 className="w-3 h-3 flex-shrink-0" />
                                                    <span className="truncate">{file.path}</span>
                                                </span>
                                                <span className="text-[9px] opacity-65 flex-shrink-0">
                                                    {Math.max(1, Math.round(file.size / 1024))}KB
                                                </span>
                                            </button>
                                        );
                                    })
                                )}
                            </div>

                            {/* File Code Viewer */}
                            <div className="col-span-8 min-h-0 flex flex-col overflow-hidden bg-[#0c0d10] text-neutral-100">
                                <div className="px-3 py-1.5 border-b border-white/10 text-[11px] font-mono text-neutral-400 flex items-center justify-between">
                                    <span className="truncate">{activeFile?.path || "Select a file"}</span>
                                    <span>{activeFile ? `${activeFile.size} bytes` : ""}</span>
                                </div>
                                <pre className="flex-1 m-0 p-4 overflow-auto text-[11px] leading-relaxed font-mono select-text">
                                    <code>{activeFile?.content || ""}</code>
                                </pre>
                            </div>
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
};

export default ProductStudioPage;
