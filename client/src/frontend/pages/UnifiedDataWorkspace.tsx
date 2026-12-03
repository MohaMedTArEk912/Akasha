import React, { useEffect, useState } from "react";
import { useProjectStore } from "../hooks/useProjectStore";
import DatabasePage from "./DatabasePage";
import APIsPage from "./APIsPage";
import UseCasesPage from "./UseCasesPage";
import { Bot, Database, GitMerge, Globe } from "lucide-react";

type DataSubTab = "models" | "apis" | "usecases";

interface UnifiedDataWorkspaceProps {
    initialTab?: DataSubTab;
}

const UnifiedDataWorkspace: React.FC<UnifiedDataWorkspaceProps> = ({ initialTab = "models" }) => {
    const { project } = useProjectStore();
    const [tab, setTab] = useState<DataSubTab>(initialTab);

    useEffect(() => {
        setTab(initialTab);
    }, [initialTab]);

    const modelsCount = (project?.data_models || []).filter((m) => !m.archived).length;
    const apisCount = (project?.apis || []).filter((a) => !a.archived).length;
    const useCasesCount = ((project as any)?.use_cases || (project as any)?.useCases || []).length;

    const handleAskAgent = () => {
        const promptByTab: Record<DataSubTab, string> = {
            models: `Inspect ${project?.name || "this project"} and add or refine the data models and relations via MCP.`,
            apis: `Inspect ${project?.name || "this project"}'s models and generate complete CRUD REST endpoints via MCP.`,
            usecases: `Add comprehensive user journeys and acceptance flows for ${project?.name || "this project"} via MCP.`,
        };
        window.dispatchEvent(
            new CustomEvent("akasha:open-chat", {
                detail: {
                    mode: "mini",
                    autoSend: false,
                    context: {
                        type: "general",
                        data: { workspace: "data", subTab: tab, modelsCount, apisCount, useCasesCount },
                        label: `Data & APIs (${tab})`,
                    },
                    prompt: promptByTab[tab],
                },
            })
        );
    };

    return (
        <div className="flex flex-col flex-1 min-h-0 h-full w-full overflow-hidden">
            {/* Horizontal Sub-Navigation Strip */}
            <div className="flex-shrink-0 px-5 py-2.5 border-b-2 border-[#18181b] dark:border-white/20 bg-[#f4f3eb]/95 dark:bg-[#0b0b0f]/95 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => setTab("models")}
                        className={`pixel-interactive px-3 py-1.5 rounded-[4px] font-pixel text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
                            tab === "models"
                                ? "bg-[#0f766e] text-white dark:bg-[#00f5d4] dark:text-[#08080a] border-2 border-[#18181b] dark:border-[#00f5d4]"
                                : "text-neutral-700 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10 border-2 border-transparent"
                        }`}
                    >
                        <Database className="w-3.5 h-3.5" />
                        <span>Data Models</span>
                        <span className="px-1.5 py-0.5 rounded-[3px] text-[10px] font-mono bg-black/10 dark:bg-black/30">
                            {modelsCount}
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setTab("apis")}
                        className={`pixel-interactive px-3 py-1.5 rounded-[4px] font-pixel text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
                            tab === "apis"
                                ? "bg-[#4f46e5] text-white dark:bg-[#a78bfa] dark:text-[#08080a] border-2 border-[#18181b] dark:border-[#a78bfa]"
                                : "text-neutral-700 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10 border-2 border-transparent"
                        }`}
                    >
                        <Globe className="w-3.5 h-3.5" />
                        <span>REST APIs</span>
                        <span className="px-1.5 py-0.5 rounded-[3px] text-[10px] font-mono bg-black/10 dark:bg-black/30">
                            {apisCount}
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setTab("usecases")}
                        className={`pixel-interactive px-3 py-1.5 rounded-[4px] font-pixel text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
                            tab === "usecases"
                                ? "bg-[#15803d] text-white dark:bg-[#34d399] dark:text-[#08080a] border-2 border-[#18181b] dark:border-[#34d399]"
                                : "text-neutral-700 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10 border-2 border-transparent"
                        }`}
                    >
                        <GitMerge className="w-3.5 h-3.5" />
                        <span>Use Cases & Flows</span>
                        <span className="px-1.5 py-0.5 rounded-[3px] text-[10px] font-mono bg-black/10 dark:bg-black/30">
                            {useCasesCount}
                        </span>
                    </button>
                </div>

                <button
                    type="button"
                    onClick={handleAskAgent}
                    className="pixel-interactive px-3 py-1.5 rounded-[4px] font-pixel text-xs font-bold flex items-center gap-1.5 border-2 border-[#18181b]/40 dark:border-[#00f5d4]/50 bg-[#f4f3eb] dark:bg-[#14141c] text-[#111114] dark:text-[#00f5d4] cursor-pointer"
                >
                    <Bot className="w-3.5 h-3.5" />
                    <span>Edit with Bottom MCP Agent</span>
                </button>
            </div>

            <div className="flex-1 min-h-0 overflow-hidden">
                {tab === "models" && <DatabasePage />}
                {tab === "apis" && <APIsPage />}
                {tab === "usecases" && <UseCasesPage />}
            </div>
        </div>
    );
};

export default UnifiedDataWorkspace;
