import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import StructuredAiResponseCard from "../../ui/StructuredAiResponse";
import { type StructuredAiResponse } from "../../../utils/aiResponse";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useProjectStore } from "../../../hooks/useProjectStore";
import { setActivePage, refreshCurrentProject } from "../../../stores/projectStore";
import { useToast } from "../../../context/ToastContext";
import { useSettings } from "../../../context/SettingsContext";
import { useTheme } from "../../../context/ThemeContext";
import { PixelSpritePreview } from "../../ui/PixelCanvas/pixelSprites";
import type { ChatDockMode } from "./McpAgentDock";
import {
    Archive,
    CheckCircle2,
    Download,
    Hammer,
    Maximize2,
    Minimize2,
    Pencil,
    PlugZap,
    Plus,
    Send,
    Trash2,
    Wrench,
    X,
} from "lucide-react";

export const PAGE_TO_CONTEXT: Record<string, string> = {
    dashboard: "dashboard",
    idea: "idea",
    data: "database",
    database: "database",
    apis: "api",
    usecases: "logic",
    design: "builder",
    ui: "builder",
    diagrams: "diagrams",
    product: "product",
    code: "product",
    source: "product",
    git: "product",
    settings: "settings",
    team: "dashboard",
};

export const CONTEXTS = [
    { id: "dashboard", label: "Overview" },
    { id: "idea", label: "Idea & Brief" },
    { id: "database", label: "Data Models" },
    { id: "api", label: "REST APIs" },
    { id: "logic", label: "Use Cases" },
    { id: "builder", label: "UI Studio" },
    { id: "diagrams", label: "Diagrams & ERD" },
    { id: "product", label: "Real Product" },
    { id: "settings", label: "Settings" },
];

export interface AgentAction {
    id: string;
    label: string;
    description: string;
    type: "mcp-prompt" | "navigate";
    targetPage?: string;
    promptText?: string;
}

export const CONTEXT_AGENT_ACTIONS: Record<string, AgentAction[]> = {
    dashboard: [
        {
            id: "mcp-build-arch",
            label: "Build Full Architecture",
            description: "Run MCP tools for models, APIs, UI, diagram, and product",
            type: "mcp-prompt",
            promptText: "Generate full architecture: create core data models, CRUD REST endpoints, main UI page, architecture diagram, and build the real product.",
        },
        {
            id: "mcp-build-product",
            label: "Build Real Product",
            description: "Compile runnable Express + SQL/Prisma app",
            type: "mcp-prompt",
            promptText: "Build the real product",
        },
        { id: "nav-data", label: "Data & APIs", description: "Open unified data workspace", type: "navigate", targetPage: "data" },
        { id: "nav-product", label: "Product Studio", description: "Open live app & ZIP export", type: "navigate", targetPage: "product" },
    ],
    idea: [
        {
            id: "mcp-spec-build",
            label: "Synthesize From Brief",
            description: "Turn project brief into models & APIs",
            type: "mcp-prompt",
            promptText: "Inspect the project context and create matching data models, REST endpoints, use case flows, and UI page via MCP.",
        },
        { id: "mcp-ping", label: "Check MCP Tools", description: "Run ping_agent diagnostics", type: "mcp-prompt", promptText: "Ping MCP agent and list workspace tools" },
    ],
    database: [
        {
            id: "mcp-models",
            label: "Create Core Models",
            description: "Add entity models via upsert_data_model",
            type: "mcp-prompt",
            promptText: "Add structured data models with fields and relations for this project.",
        },
        { id: "mcp-apis-from-models", label: "Derive CRUD APIs", description: "Create REST routes from models", type: "mcp-prompt", promptText: "Generate REST API endpoints for all data models." },
    ],
    api: [
        {
            id: "mcp-apis",
            label: "Add CRUD Endpoints",
            description: "Create GET/POST/PUT/DELETE routes",
            type: "mcp-prompt",
            promptText: "Create CRUD REST API endpoints for our data models.",
        },
        {
            id: "mcp-build-after-api",
            label: "Build Real Product",
            description: "Compile runnable backend routes",
            type: "mcp-prompt",
            promptText: "Build the real product",
        },
    ],
    logic: [
        {
            id: "mcp-usecases",
            label: "Generate Use Cases",
            description: "Add user journeys & flows",
            type: "mcp-prompt",
            promptText: "Add key user journeys and system use case flows.",
        },
    ],
    builder: [
        {
            id: "mcp-ui-page",
            label: "Create Main UI Page",
            description: "Add responsive screen & layout blocks",
            type: "mcp-prompt",
            promptText: "Create an interactive dashboard UI page with header, KPI metrics, and CRUD workspace grid.",
        },
        {
            id: "mcp-diagram",
            label: "Generate Diagram",
            description: "Add architecture & ERD diagram",
            type: "mcp-prompt",
            promptText: "Generate an architecture and ERD diagram for this project.",
        },
    ],
    diagrams: [
        {
            id: "mcp-erd",
            label: "Generate Architecture & ERD",
            description: "Auto-layout diagram via generate_diagram",
            type: "mcp-prompt",
            promptText: "Generate an architecture and database ERD diagram via MCP.",
        },
    ],
    product: [
        {
            id: "mcp-product-rebuild",
            label: "Build / Rebuild Product",
            description: "Regenerate runnable Express + UI bundle",
            type: "mcp-prompt",
            promptText: "Build the real product",
        },
        {
            id: "mcp-product-summary",
            label: "Inspect Project Context",
            description: "Check models, endpoints, and pages via MCP",
            type: "mcp-prompt",
            promptText: "Get full project context and inspect what is ready for the real product.",
        },
    ],
    settings: [
        {
            id: "mcp-status",
            label: "Test MCP Server",
            description: "Verify stdio tool execution",
            type: "mcp-prompt",
            promptText: "Run MCP agent ping test and report active tools.",
        },
    ],
};

interface McpToolExecution {
    tool: string;
    args?: Record<string, any>;
    status?: "ok" | "error";
    ok?: boolean;
    durationMs?: number;
    error?: string;
    summary?: string;
}

interface BotChatProps {
    mode?: "mini" | "fullscreen";
    onModeChange?: (mode: ChatDockMode) => void;
    onDragHandlePointerDown?: (e: React.PointerEvent) => void;
    onClose: () => void;
    projectId: string | null;
    projectName: string | null;
    initialPrompt?: string | null;
    initialContext?: string | null;
    autoSend?: boolean;
    anchorX?: number;
    anchorY?: number;
    initialOpenSettings?: boolean;
    onClearInitialPrompt?: () => void;
}

interface ChatMessage {
    role: "user" | "ai";
    content: string;
    structured?: StructuredAiResponse;
    toolCalls?: McpToolExecution[];
    previewUrl?: string | null;
}

interface AgentProfile {
    id: string;
    name: string;
    shortName: string;
    description: string;
    accent: string;
    archived?: boolean;
}

interface AgentSession {
    messages: ChatMessage[];
    input: string;
}

const AGENT_PROFILES: AgentProfile[] = [
    {
        id: "mcp-builder",
        name: "MCP Builder",
        shortName: "MCP",
        description: "Direct workspace & product builder",
        accent: "cyan",
    },
    {
        id: "architect",
        name: "Architect",
        shortName: "ARCH",
        description: "Models, diagrams & system boundaries",
        accent: "blue",
    },
    {
        id: "product",
        name: "Productizer",
        shortName: "APP",
        description: "Runnable server, DB & live preview",
        accent: "emerald",
    },
];

const EMPTY_AGENT: AgentProfile = {
    id: "empty",
    name: "New Agent Tab",
    shortName: "NEW",
    description: "Focused MCP agent thread",
    accent: "cyan",
};

const getStoredAgentProfiles = (): AgentProfile[] => {
    try {
        const saved = localStorage.getItem("akasha_mcp_chat_agents");
        const custom = saved ? (JSON.parse(saved) as AgentProfile[]) : [];
        return custom.length > 0 ? custom : AGENT_PROFILES;
    } catch {
        return AGENT_PROFILES;
    }
};

const createAgentSessions = (profiles: AgentProfile[] = []): Record<string, AgentSession> =>
    Object.fromEntries(profiles.map((agent) => [agent.id, { messages: [], input: "" }]));

export const QUICK_PROMPTS: Record<string, string[]> = {
    global: [
        "List my workspace projects via MCP",
        "Inspect current project architecture",
        "Build full architecture and real product",
    ],
    database: [
        "Add a data model for User with email and role",
        "Create relational data models from project brief",
        "Generate CRUD API endpoints for all models",
    ],
    api: [
        "Create REST API endpoints for my models",
        "Generate GET and POST routes",
        "Build the real product",
    ],
    builder: [
        "Create a Dashboard UI page with blocks",
        "Generate an architecture diagram",
        "Build the real product",
    ],
    product: [
        "Build the real product",
        "Add sample models & endpoints then build real product",
        "Get full project context",
    ],
};

const copyToClipboard = async (text: string, feedback: (msg: string) => void) => {
    try {
        await navigator.clipboard.writeText(text);
        feedback("Copied!");
        setTimeout(() => feedback(""), 2000);
    } catch {
        feedback("Copy failed");
    }
};

const CodeBlock: React.FC<{ inline?: boolean; className?: string; children?: React.ReactNode }> = ({
    inline,
    className,
    children,
}) => {
    const lang = className?.replace(/language-/, "") || "text";
    const code = String(children).replace(/\n$/, "");
    const [copied, setCopied] = useState(false);

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {}
    };

    const isInline = Boolean(inline || (!className && !code.includes("\n")));
    if (isInline) {
        return (
            <code className="px-1.5 py-0.5 rounded bg-black/[0.06] dark:bg-white/[0.1] text-neutral-900 dark:text-cyan-300 font-mono text-[11.5px]">
                {children}
            </code>
        );
    }

    return (
        <div className="relative my-3 overflow-hidden rounded-xl border border-black/15 dark:border-white/15 bg-neutral-950 text-neutral-100">
            <div className="flex items-center justify-between px-3 py-1.5 border-b border-white/10 bg-white/[0.04] text-[10px] font-mono">
                <span className="uppercase font-bold tracking-wider text-neutral-300">{lang}</span>
                <button
                    type="button"
                    onClick={handleCopy}
                    className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold cursor-pointer ${
                        copied ? "bg-emerald-500/20 text-emerald-300" : "bg-white/10 text-neutral-300 hover:text-white"
                    }`}
                >
                    {copied ? "COPIED" : "COPY"}
                </button>
            </div>
            <pre className="overflow-x-auto p-3.5 text-[12px] leading-relaxed font-mono text-neutral-100">
                <code>{code}</code>
            </pre>
        </div>
    );
};

const BotChat: React.FC<BotChatProps> = ({
    mode = "mini",
    onModeChange = () => {},
    onDragHandlePointerDown,
    onClose,
    projectId,
    projectName,
    initialPrompt,
    initialContext,
    autoSend = false,
    onClearInitialPrompt,
}) => {
    const { project, activePage } = useProjectStore();
    const toast = useToast();
    const { isPixelWhite } = useTheme();
    const { pixelBuddy, mcpStatus, testMcpConnection } = useSettings();

    const [currentContext, setCurrentContext] = useState(() => {
        if (initialContext) return PAGE_TO_CONTEXT[initialContext] || initialContext;
        if (activePage) return PAGE_TO_CONTEXT[activePage] || "dashboard";
        return "dashboard";
    });

    const [agentProfiles, setAgentProfiles] = useState<AgentProfile[]>(() => getStoredAgentProfiles());
    const [activeAgentId, setActiveAgentId] = useState(
        () => getStoredAgentProfiles()[0]?.id || EMPTY_AGENT.id
    );
    const [agentSessions, setAgentSessions] = useState<Record<string, AgentSession>>(() =>
        createAgentSessions(agentProfiles)
    );
    const [showNewAgent, setShowNewAgent] = useState(false);
    const [showArchivedAgents, setShowArchivedAgents] = useState(false);
    const [agentToDelete, setAgentToDelete] = useState<AgentProfile | null>(null);
    const [newAgentName, setNewAgentName] = useState("");
    const [newAgentFocus, setNewAgentFocus] = useState("");
    const [isTyping, setIsTyping] = useState(false);
    const [copyFeedback, setCopyFeedback] = useState<Record<number, string>>({});

    const chatEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);

    const activeAgent = agentProfiles.find((agent) => agent.id === activeAgentId) || EMPTY_AGENT;
    const activeSession = agentSessions[activeAgentId] || { messages: [], input: "" };
    const messages = activeSession.messages;
    const input = activeSession.input;

    const setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>> = useCallback(
        (value) => {
            setAgentSessions((previous) => {
                const session = previous[activeAgentId] || { messages: [], input: "" };
                const nextMessages = typeof value === "function" ? value(session.messages) : value;
                return { ...previous, [activeAgentId]: { ...session, messages: nextMessages } };
            });
        },
        [activeAgentId]
    );

    const setInput = useCallback(
        (value: string) => {
            setAgentSessions((previous) => {
                const session = previous[activeAgentId] || { messages: [], input: "" };
                return { ...previous, [activeAgentId]: { ...session, input: value } };
            });
        },
        [activeAgentId]
    );

    const handleCreateAgent = () => {
        const name = newAgentName.trim();
        const focus = newAgentFocus.trim();
        if (!name || !focus) return;
        const id = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${Date.now()}`;
        const customAgent: AgentProfile = {
            id,
            name,
            shortName: name.slice(0, 6).toUpperCase(),
            description: focus,
            accent: "cyan",
        };
        setAgentProfiles((prev) => [...prev, customAgent]);
        setAgentSessions((prev) => ({ ...prev, [id]: { messages: [], input: "" } }));
        setActiveAgentId(id);
        setNewAgentName("");
        setNewAgentFocus("");
        setShowNewAgent(false);
    };

    const handleRenameAgent = (agent: AgentProfile) => {
        const name = window.prompt("Rename agent thread", agent.name)?.trim();
        if (!name) return;
        setAgentProfiles((prev) =>
            prev.map((item) =>
                item.id === agent.id ? { ...item, name, shortName: name.slice(0, 6).toUpperCase() } : item
            )
        );
    };

    const handleArchiveAgent = (agent: AgentProfile) => {
        const archived = !agent.archived;
        setAgentProfiles((prev) =>
            prev.map((item) => (item.id === agent.id ? { ...item, archived } : item))
        );
        if (archived && activeAgentId === agent.id) {
            const next = agentProfiles.find((item) => item.id !== agent.id && !item.archived);
            setActiveAgentId(next?.id || EMPTY_AGENT.id);
        }
    };

    const confirmDeleteAgent = () => {
        if (!agentToDelete) return;
        const agent = agentToDelete;
        setAgentProfiles((prev) => prev.filter((item) => item.id !== agent.id));
        setAgentSessions((prev) => {
            const next = { ...prev };
            delete next[agent.id];
            return next;
        });
        if (activeAgentId === agent.id) {
            const next = agentProfiles.find((item) => item.id !== agent.id && !item.archived);
            setActiveAgentId(next?.id || EMPTY_AGENT.id);
        }
        setAgentToDelete(null);
    };

    useEffect(() => {
        try {
            localStorage.setItem("akasha_mcp_chat_agents", JSON.stringify(agentProfiles));
        } catch {}
    }, [agentProfiles]);

    const dynamicQuickPrompts = useMemo(() => {
        const base = QUICK_PROMPTS[currentContext] || QUICK_PROMPTS.global || [];
        if (project?.name) {
            return [`Build full architecture & product for ${project.name}`, ...base.slice(0, 3)];
        }
        return base;
    }, [currentContext, project?.name]);

    const storageScope = projectId || "global_landing";

    useEffect(() => {
        const key = `akasha_mcp_history_${storageScope}_${activeAgentId}`;
        const saved = localStorage.getItem(key);
        if (saved) {
            try {
                setMessages(JSON.parse(saved));
            } catch {
                setMessages([]);
            }
        } else {
            setMessages([]);
        }
    }, [storageScope, activeAgentId, setMessages]);

    useEffect(() => {
        if (messages.length === 0) return;
        const key = `akasha_mcp_history_${storageScope}_${activeAgentId}`;
        try {
            localStorage.setItem(key, JSON.stringify(messages));
        } catch {}
    }, [messages, storageScope, activeAgentId]);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, isTyping]);

    useEffect(() => {
        setTimeout(() => inputRef.current?.focus(), 80);
    }, [mode]);

    useEffect(() => {
        if (activePage) {
            setCurrentContext(PAGE_TO_CONTEXT[activePage] || "dashboard");
        }
    }, [activePage]);

    const sendPrompt = useCallback(
        async (rawMessage: string) => {
            const userMsg = rawMessage.trim();
            if (!userMsg || isTyping) return;
            const lower = userMsg.toLowerCase();

            // Quick navigation shortcuts
            if (projectId && /^(go to|open|show|switch to)\s+(data|database|models?|apis?|endpoints?)/i.test(lower)) {
                setActivePage("data");
                setMessages((prev) => [
                    ...prev,
                    { role: "user", content: userMsg },
                    { role: "ai", content: "Switched to **Data & APIs**." },
                ]);
                setInput("");
                return;
            }
            if (projectId && /^(go to|open|show|switch to)\s+(ui|design|diagrams?|pages?)/i.test(lower)) {
                setActivePage("design");
                setMessages((prev) => [
                    ...prev,
                    { role: "user", content: userMsg },
                    { role: "ai", content: "Switched to **UI & Diagrams**." },
                ]);
                setInput("");
                return;
            }
            if (projectId && /^(go to|open|show|switch to)\s+(product|build|studio|code)/i.test(lower)) {
                setActivePage("product");
                setMessages((prev) => [
                    ...prev,
                    { role: "user", content: userMsg },
                    { role: "ai", content: "Switched to **Real Product Studio**." },
                ]);
                setInput("");
                return;
            }
            if (projectId && /^(go to|open|show|switch to)\s+(dashboard|home|overview)/i.test(lower)) {
                setActivePage("dashboard");
                setMessages((prev) => [
                    ...prev,
                    { role: "user", content: userMsg },
                    { role: "ai", content: "Switched to **Overview**." },
                ]);
                setInput("");
                return;
            }

            setMessages((prev) => [...prev, { role: "user", content: userMsg }]);
            setInput("");
            setIsTyping(true);

            try {
                const res = await fetch("/api/akasha/mcp/agent-chat", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        projectId,
                        message: userMsg,
                        context: currentContext,
                    }),
                });

                const data = await res.json();
                if (!res.ok) {
                    throw new Error(data.error || data.message || `HTTP ${res.status}`);
                }

                const toolCalls: McpToolExecution[] = Array.isArray(data.toolCalls) ? data.toolCalls : [];
                const aiMessage: ChatMessage = {
                    role: "ai",
                    content: data.reply || data.structured?.summary || "MCP task complete.",
                    structured: data.structured,
                    toolCalls,
                    previewUrl: data.previewUrl || null,
                };

                setMessages((prev) => [...prev, aiMessage]);

                if (data.mutated && projectId) {
                    await refreshCurrentProject(projectId);
                    window.dispatchEvent(
                        new CustomEvent("akasha:agent-activity", {
                            detail: { toolCalls },
                        })
                    );
                    void testMcpConnection(projectId);
                }
            } catch (err: any) {
                setMessages((prev) => [
                    ...prev,
                    { role: "ai", content: `MCP Agent error: ${err?.message || "Connection failed"}` },
                ]);
                toast.showToast(err?.message || "MCP execution failed", "error");
            } finally {
                setIsTyping(false);
            }
        },
        [isTyping, projectId, currentContext, setMessages, setInput, testMcpConnection, toast]
    );

    // Handle external open-chat prompts + autoSend
    useEffect(() => {
        if (initialContext) {
            setCurrentContext(PAGE_TO_CONTEXT[initialContext] || initialContext);
        }
        if (initialPrompt) {
            const promptToUse = initialPrompt;
            onClearInitialPrompt?.();
            if (autoSend) {
                void sendPrompt(promptToUse);
            } else {
                setInput(promptToUse);
                setTimeout(() => inputRef.current?.focus(), 120);
            }
        }
    }, [initialPrompt, initialContext, autoSend, onClearInitialPrompt, sendPrompt, setInput]);

    const runAgentAction = useCallback(
        async (action: AgentAction) => {
            if (!projectId && action.type === "navigate") {
                toast.showToast("Open a project to navigate workspace modules", "warning");
                return;
            }
            if (action.type === "navigate" && action.targetPage) {
                setActivePage(action.targetPage as any);
                return;
            }
            if (action.type === "mcp-prompt" && action.promptText) {
                await sendPrompt(action.promptText);
            }
        },
        [projectId, sendPrompt, toast]
    );

    const handleClearChat = () => {
        const key = `akasha_mcp_history_${storageScope}_${activeAgentId}`;
        localStorage.removeItem(key);
        setMessages([]);
    };

    const isFull = mode === "fullscreen";
    const visibleAgents = agentProfiles.filter((a) => showArchivedAgents || !a.archived);

    return (
        <div
            className={`h-full w-full flex flex-col overflow-hidden bg-[#f4f3eb]/95 dark:bg-[#0b0b0f]/95 text-[#111114] dark:text-white border-2 border-[#18181b] dark:border-white/20 backdrop-blur-2xl shadow-2xl ${
                isFull ? "rounded-[4px]" : "rounded-t-[4px] border-b-0"
            }`}
        >
            {/* ── Top Grab Bar + Header (NO AI Model/Key UI) ── */}
            <div
                onPointerDown={onDragHandlePointerDown}
                className={`px-4 pt-2 pb-2.5 border-b border-black/15 dark:border-white/15 bg-black/[0.03] dark:bg-white/[0.03] select-none ${
                    !isFull ? "cursor-grab active:cursor-grabbing" : ""
                }`}
            >
                <div className="flex justify-center mb-1.5">
                    <div className="w-10 h-1 rounded-full bg-neutral-500/70 dark:bg-white/30" />
                </div>

                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-black/[0.06] dark:bg-white/[0.08] border border-black/20 dark:border-white/15 flex items-center justify-center shrink-0">
                            <PixelSpritePreview
                                characterId={pixelBuddy.character}
                                size={22}
                                isLightTheme={isPixelWhite}
                                animated={isTyping}
                            />
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                                <span className="font-pixel text-sm font-bold tracking-tight text-neutral-950 dark:text-white truncate">
                                    {activeAgent.name}
                                </span>
                                <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-black/[0.06] dark:bg-white/[0.08] text-neutral-700 dark:text-neutral-300">
                                    {projectName || "Workspace"}
                                </span>
                                <span className="inline-flex items-center gap-1 text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-[3px] bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 border border-emerald-600/40">
                                    <PlugZap className="w-2.5 h-2.5" />
                                    <span>MCP ({mcpStatus.tools?.length || 12})</span>
                                </span>
                            </div>
                            <div className="text-[10px] font-mono text-neutral-600 dark:text-neutral-400 truncate">
                                {isTyping ? "Executing MCP workspace tools..." : activeAgent.description}
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                        {!isFull && (
                            <div className="hidden sm:flex items-center gap-1">
                                {visibleAgents.slice(0, 3).map((agent) => (
                                    <button
                                        key={agent.id}
                                        type="button"
                                        data-no-drag="true"
                                        onClick={() => setActiveAgentId(agent.id)}
                                        className={`pixel-interactive px-2 py-1 rounded-lg text-[10px] font-mono font-bold cursor-pointer ${
                                            agent.id === activeAgentId
                                                ? "bg-[#18181b] text-white dark:bg-white dark:text-neutral-950"
                                                : "bg-black/[0.05] dark:bg-white/[0.06] text-neutral-700 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white"
                                        }`}
                                    >
                                        {agent.shortName}
                                    </button>
                                ))}
                            </div>
                        )}

                        <button
                            type="button"
                            data-no-drag="true"
                            onClick={() => onModeChange(isFull ? "mini" : "fullscreen")}
                            className="pixel-interactive p-1.5 rounded-lg bg-black/[0.05] dark:bg-white/[0.08] border border-black/20 dark:border-white/15 text-neutral-900 dark:text-neutral-200 cursor-pointer"
                            title={isFull ? "Switch to Mini Chat" : "Expand to Full Screen"}
                        >
                            {isFull ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                        </button>

                        <button
                            type="button"
                            data-no-drag="true"
                            onClick={onClose}
                            className="p-1.5 rounded-lg text-neutral-600 dark:text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                            title="Collapse to Footer"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </div>

            {/* ── Main Split Workspace ── */}
            <div className="flex-1 flex overflow-hidden min-h-0 relative">
                {isFull && (
                    <aside className="hidden md:flex w-64 flex-col border-r border-black/15 dark:border-white/10 bg-black/[0.025] dark:bg-white/[0.02] p-3 gap-4 overflow-y-auto shrink-0">
                        <div className="space-y-2">
                            <div className="flex items-center justify-between px-1">
                                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
                                    MCP Threads
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setShowNewAgent((p) => !p)}
                                    className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 text-neutral-700 dark:text-neutral-300 cursor-pointer"
                                    title="New Thread"
                                >
                                    <Plus className="w-3.5 h-3.5" />
                                </button>
                            </div>

                            {showNewAgent && (
                                <div className="p-2.5 rounded-xl bg-white dark:bg-[#08080a] border border-black/20 dark:border-white/15 space-y-2">
                                    <input
                                        value={newAgentName}
                                        onChange={(e) => setNewAgentName(e.target.value)}
                                        placeholder="Thread name"
                                        className="w-full h-8 px-2.5 rounded-lg border border-black/20 dark:border-white/15 bg-transparent text-xs"
                                    />
                                    <input
                                        value={newAgentFocus}
                                        onChange={(e) => setNewAgentFocus(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter") handleCreateAgent();
                                        }}
                                        placeholder="Focus area..."
                                        className="w-full h-8 px-2.5 rounded-lg border border-black/20 dark:border-white/15 bg-transparent text-xs"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleCreateAgent}
                                        disabled={!newAgentName.trim() || !newAgentFocus.trim()}
                                        className="w-full py-1.5 rounded-lg text-xs font-bold bg-[#18181b] text-white dark:bg-white dark:text-neutral-950 disabled:opacity-40 cursor-pointer"
                                    >
                                        Create Thread
                                    </button>
                                </div>
                            )}

                            <div className="space-y-1">
                                {visibleAgents.map((agent) => {
                                    const active = agent.id === activeAgentId;
                                    const count = agentSessions[agent.id]?.messages.length || 0;
                                    return (
                                        <div
                                            key={agent.id}
                                            className={`group flex items-center justify-between rounded-xl px-2.5 py-2 border transition-all ${
                                                active
                                                    ? "bg-[#18181b] text-white dark:bg-white dark:text-neutral-950 border-transparent"
                                                    : "border-transparent hover:bg-black/[0.05] dark:hover:bg-white/[0.06] text-neutral-800 dark:text-neutral-300"
                                            }`}
                                        >
                                            <button
                                                type="button"
                                                onClick={() => setActiveAgentId(agent.id)}
                                                className="flex-1 text-left min-w-0 cursor-pointer"
                                            >
                                                <div className="text-xs font-bold truncate flex items-center gap-1.5">
                                                    <span>{agent.name}</span>
                                                    {count > 0 && <span className="text-[9px] font-mono opacity-75">({count})</span>}
                                                </div>
                                                <div className="text-[10px] opacity-70 truncate">{agent.description}</div>
                                            </button>
                                            <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <button
                                                    type="button"
                                                    onClick={() => handleRenameAgent(agent)}
                                                    className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
                                                    title="Rename"
                                                >
                                                    <Pencil className="w-3 h-3" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleArchiveAgent(agent)}
                                                    className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
                                                    title="Archive"
                                                >
                                                    <Archive className="w-3 h-3" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setAgentToDelete(agent)}
                                                    className="p-1 opacity-70 hover:text-rose-400 cursor-pointer"
                                                    title="Delete"
                                                >
                                                    <Trash2 className="w-3 h-3" />
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="space-y-1.5 pt-2 border-t border-black/15 dark:border-white/10">
                            <span className="px-1 text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
                                MCP Scope
                            </span>
                            <div className="grid grid-cols-1 gap-1">
                                {CONTEXTS.map((ctx) => (
                                    <button
                                        key={ctx.id}
                                        type="button"
                                        onClick={() => setCurrentContext(ctx.id)}
                                        className={`px-2.5 py-1.5 rounded-lg text-left text-xs font-semibold cursor-pointer transition-colors ${
                                            currentContext === ctx.id
                                                ? "bg-black/[0.08] dark:bg-white/[0.1] font-bold text-neutral-950 dark:text-white"
                                                : "text-neutral-700 dark:text-neutral-400 hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
                                        }`}
                                    >
                                        {ctx.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {agentProfiles.some((a) => a.archived) && (
                            <button
                                type="button"
                                onClick={() => setShowArchivedAgents((p) => !p)}
                                className="text-[10px] font-mono text-neutral-500 hover:underline text-left px-1 cursor-pointer"
                            >
                                {showArchivedAgents ? "Hide Archived" : "Show Archived"}
                            </button>
                        )}
                    </aside>
                )}

                {/* ── Center Chat Column ── */}
                <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
                    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4 custom-scrollbar">
                        <div className={isFull ? "max-w-3xl mx-auto space-y-4" : "space-y-4"}>
                            {messages.length === 0 && !isTyping && (
                                <div className="py-6 text-center space-y-4 animate-pixel-enter">
                                    <div className="mx-auto w-12 h-12 rounded-2xl bg-black/[0.05] dark:bg-white/[0.08] border border-black/20 dark:border-white/15 flex items-center justify-center">
                                        <PixelSpritePreview
                                            characterId={pixelBuddy.character}
                                            size={30}
                                            isLightTheme={isPixelWhite}
                                            animated
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <h3 className="text-sm font-black text-neutral-950 dark:text-white">
                                            Centralized MCP Agent Ready
                                        </h3>
                                        <p className="text-xs text-neutral-600 dark:text-neutral-400 max-w-md mx-auto">
                                            Ask me to create data models, derive REST APIs, generate UI pages &amp; diagrams, or compile the real runnable product via MCP tools.
                                        </p>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left max-w-lg mx-auto">
                                        {dynamicQuickPrompts.slice(0, 4).map((prompt, i) => (
                                            <button
                                                key={i}
                                                type="button"
                                                onClick={() => void sendPrompt(prompt)}
                                                className="pixel-interactive p-2.5 rounded-xl text-[11px] font-semibold bg-black/[0.04] dark:bg-white/[0.05] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] border border-black/15 dark:border-white/15 text-neutral-900 dark:text-neutral-200 cursor-pointer line-clamp-2"
                                            >
                                                {prompt}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {messages.map((msg, idx) => {
                                const displayContent = msg.content.trim();
                                const isUser = msg.role === "user";

                                return (
                                    <div
                                        key={idx}
                                        className={`animate-pixel-enter flex gap-2.5 group ${
                                            isUser ? "flex-row-reverse" : "flex-row"
                                        }`}
                                    >
                                        {isUser ? (
                                            <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-[9px] font-mono font-bold bg-[#18181b] text-white dark:bg-white dark:text-neutral-950">
                                                YOU
                                            </div>
                                        ) : (
                                            <div className="w-7 h-7 rounded-lg bg-black/[0.05] dark:bg-white/[0.08] border border-black/20 dark:border-white/15 flex items-center justify-center shrink-0">
                                                <PixelSpritePreview
                                                    characterId={pixelBuddy.character}
                                                    size={18}
                                                    isLightTheme={isPixelWhite}
                                                    animated={false}
                                                />
                                            </div>
                                        )}

                                        <div
                                            className={`flex flex-col gap-1.5 max-w-[85%] ${
                                                isUser ? "items-end" : "items-start"
                                            }`}
                                        >
                                            {/* Executed MCP Tools Trace */}
                                            {!isUser && msg.toolCalls && msg.toolCalls.length > 0 && (
                                                <div className="flex flex-wrap gap-1.5">
                                                    {msg.toolCalls.map((tc, tIdx) => {
                                                        const isOk = tc.status ? tc.status === "ok" : Boolean(tc.ok);
                                                        return (
                                                            <span
                                                                key={`${tc.tool}-${tIdx}`}
                                                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10px] font-mono font-bold border ${
                                                                    isOk
                                                                        ? "bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 border-emerald-600/40"
                                                                        : "bg-rose-500/20 text-rose-800 dark:text-rose-300 border-rose-500/40"
                                                                }`}
                                                                title={tc.error || tc.summary || tc.tool}
                                                            >
                                                                <CheckCircle2 className="w-2.5 h-2.5" />
                                                                <span>{tc.tool}</span>
                                                            </span>
                                                        );
                                                    })}
                                                </div>
                                            )}

                                            <div
                                                className={`px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                                                    isUser
                                                        ? "bg-[#18181b] text-white dark:bg-white dark:text-neutral-950 rounded-tr-sm font-medium"
                                                        : "bg-black/[0.04] dark:bg-white/[0.06] border border-black/15 dark:border-white/15 text-neutral-950 dark:text-neutral-100 rounded-tl-sm prose prose-sm dark:prose-invert max-w-none"
                                                }`}
                                            >
                                                {!isUser && msg.structured ? (
                                                    <StructuredAiResponseCard response={msg.structured} compact />
                                                ) : !isUser ? (
                                                    <ReactMarkdown
                                                        remarkPlugins={[remarkGfm]}
                                                        components={{ code: CodeBlock }}
                                                    >
                                                        {displayContent}
                                                    </ReactMarkdown>
                                                ) : (
                                                    displayContent
                                                )}
                                            </div>

                                            {/* Real Product Ready CTA */}
                                            {!isUser && msg.previewUrl && projectId && (
                                                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => setActivePage("product")}
                                                        className="pixel-interactive inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#18181b] text-white dark:bg-white dark:text-black cursor-pointer"
                                                    >
                                                        <Hammer className="w-3 h-3" />
                                                        <span>Open Product Studio</span>
                                                    </button>
                                                    <a
                                                        href={`/api/akasha/product/${projectId}/download`}
                                                        download
                                                        className="pixel-interactive inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] text-[10px] font-bold border border-emerald-600/40 bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 no-underline"
                                                    >
                                                        <Download className="w-3 h-3" />
                                                        <span>Download ZIP</span>
                                                    </a>
                                                </div>
                                            )}

                                            {!isUser && (
                                                <div className="flex items-center gap-2 px-1 opacity-70 sm:opacity-0 group-hover:opacity-100 transition-opacity text-[9px] font-mono text-neutral-600 dark:text-neutral-400">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            copyToClipboard(displayContent, (fb) =>
                                                                setCopyFeedback((p) => ({ ...p, [idx]: fb }))
                                                            )
                                                        }
                                                        className="hover:text-neutral-950 dark:hover:text-white cursor-pointer"
                                                    >
                                                        {copyFeedback[idx] ? "COPIED" : "COPY"}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setInput(displayContent);
                                                            inputRef.current?.focus();
                                                        }}
                                                        className="hover:text-neutral-950 dark:hover:text-white cursor-pointer"
                                                    >
                                                        REUSE
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}

                            {isTyping && (
                                <div className="flex items-center gap-2 text-xs font-mono text-neutral-600 dark:text-neutral-300 animate-tool-pulse">
                                    <Wrench className="w-3.5 h-3.5 text-cyan-500 animate-spin" />
                                    <span>Running MCP tools on Akasha workspace...</span>
                                </div>
                            )}
                            <div ref={chatEndRef} />
                        </div>
                    </div>

                    {/* Quick MCP Agent Actions Strip */}
                    {projectId && (
                        <div className="px-4 py-2 border-t border-black/10 dark:border-white/10 bg-black/[0.025] dark:bg-white/[0.02] flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                            {(CONTEXT_AGENT_ACTIONS[currentContext] || CONTEXT_AGENT_ACTIONS.dashboard || []).map(
                                (action) => (
                                    <button
                                        key={action.id}
                                        type="button"
                                        onClick={() => void runAgentAction(action)}
                                        disabled={isTyping}
                                        className="pixel-interactive px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white dark:bg-white/[0.07] hover:bg-black/[0.06] dark:hover:bg-white/[0.14] border border-black/20 dark:border-white/15 text-neutral-900 dark:text-neutral-200 shrink-0 cursor-pointer disabled:opacity-50"
                                    >
                                        {action.label}
                                    </button>
                                )
                            )}
                        </div>
                    )}

                    {/* Bottom Composer */}
                    <div className="p-3 sm:px-5 border-t border-black/20 dark:border-white/20 bg-[#f4f3eb]/90 dark:bg-[#08080a]/90">
                        <div
                            className={`${
                                isFull ? "max-w-3xl mx-auto" : ""
                            } flex items-end gap-2 rounded-[4px] border-2 border-[#18181b]/40 dark:border-white/20 bg-black/[0.03] dark:bg-[#0e0e13] p-2`}
                        >
                            <textarea
                                ref={inputRef}
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" && !e.shiftKey) {
                                        e.preventDefault();
                                        void sendPrompt(input);
                                    }
                                }}
                                placeholder="Tell MCP Agent what to add, modify, or build..."
                                rows={isFull ? 2 : 1}
                                className="flex-1 min-h-[36px] max-h-36 bg-transparent border-none px-2 py-1.5 text-xs text-neutral-950 dark:text-white placeholder:text-neutral-500 focus:outline-none resize-none"
                            />
                            <button
                                type="button"
                                onClick={handleClearChat}
                                className="p-2 rounded-lg text-neutral-500 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                                title="Clear chat"
                            >
                                <Trash2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                                type="button"
                                onClick={() => void sendPrompt(input)}
                                disabled={!input.trim() || isTyping}
                                className="pixel-interactive inline-flex items-center justify-center px-3 h-8 rounded-[4px] bg-[#111114] text-white dark:bg-[#00f5d4] dark:text-[#090b14] border border-[#18181b] dark:border-[#00f5d4] hover:opacity-90 disabled:opacity-35 cursor-pointer"
                                title="Send to MCP Agent"
                            >
                                <Send className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {agentToDelete && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
                    <div className="w-full max-w-xs rounded-2xl border-2 border-[#18181b] dark:border-white/20 bg-[#f2f2ec] dark:bg-[#101015] p-5 shadow-2xl">
                        <h3 className="text-sm font-black">Delete thread?</h3>
                        <p className="mt-1.5 text-xs text-neutral-600 dark:text-neutral-400">
                            Remove <strong>{agentToDelete.name}</strong> and its local history?
                        </p>
                        <div className="mt-4 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setAgentToDelete(null)}
                                className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-black/20 dark:border-white/15 cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={confirmDeleteAgent}
                                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 text-white cursor-pointer"
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BotChat;
