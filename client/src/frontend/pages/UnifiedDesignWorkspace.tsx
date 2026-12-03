import React, { useEffect, useState } from "react";
import { useProjectStore } from "../hooks/useProjectStore";
import UIIdeationPage from "./UIIdeationPage";
import DiagramsPage from "./DiagramsPage";
import { Bot, Layout, Network } from "lucide-react";

type DesignSubTab = "ui" | "diagrams";

interface UnifiedDesignWorkspaceProps {
    initialTab?: DesignSubTab;
}

const UnifiedDesignWorkspace: React.FC<UnifiedDesignWorkspaceProps> = ({ initialTab = "ui" }) => {
    const { project } = useProjectStore();
    const [tab, setTab] = useState<DesignSubTab>(initialTab);

    useEffect(() => {
        setTab(initialTab);
    }, [initialTab]);

    const pagesCount = (project?.pages || []).filter((p) => !p.archived).length;
    const diagramsCount = ((project as any)?.diagrams || []).length;

    const handleAskAgent = () => {
        const prompt =
            tab === "ui"
                ? `Create a new UI page and layout blocks for ${project?.name || "this project"} via MCP.`
                : `Generate system architecture and database ERD diagrams for ${project?.name || "this project"} via MCP.`;
        window.dispatchEvent(
            new CustomEvent("akasha:open-chat", {
                detail: {
                    mode: "mini",
                    autoSend: false,
                    context: {
                        type: "general",
                        data: { workspace: "design", subTab: tab, pagesCount, diagramsCount },
                        label: `UI & Diagrams (${tab})`,
                    },
                    prompt,
                },
            })
        );
    };

    return (
        <div className="flex flex-col flex-1 min-h-0 h-full w-full overflow-hidden">
            <div className="flex-shrink-0 px-5 py-2.5 border-b-2 border-[#18181b] dark:border-white/20 bg-[#f4f3eb]/95 dark:bg-[#0b0b0f]/95 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => setTab("ui")}
                        className={`pixel-interactive px-3 py-1.5 rounded-[4px] font-pixel text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
                            tab === "ui"
                                ? "bg-[#4f46e5] text-white dark:bg-[#a78bfa] dark:text-[#08080a] border-2 border-[#18181b] dark:border-[#a78bfa]"
                                : "text-neutral-700 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10 border-2 border-transparent"
                        }`}
                    >
                        <Layout className="w-3.5 h-3.5" />
                        <span>UI Pages & Blocks</span>
                        <span className="px-1.5 py-0.5 rounded-[3px] text-[10px] font-mono bg-black/10 dark:bg-black/30">
                            {pagesCount}
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setTab("diagrams")}
                        className={`pixel-interactive px-3 py-1.5 rounded-[4px] font-pixel text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
                            tab === "diagrams"
                                ? "bg-[#0f766e] text-white dark:bg-[#00f5d4] dark:text-[#08080a] border-2 border-[#18181b] dark:border-[#00f5d4]"
                                : "text-neutral-700 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10 border-2 border-transparent"
                        }`}
                    >
                        <Network className="w-3.5 h-3.5" />
                        <span>Diagrams & ERD</span>
                        <span className="px-1.5 py-0.5 rounded-[3px] text-[10px] font-mono bg-black/10 dark:bg-black/30">
                            {diagramsCount}
                        </span>
                    </button>
                </div>

                <button
                    type="button"
                    onClick={handleAskAgent}
                    className="pixel-interactive px-3 py-1.5 rounded-[4px] font-pixel text-xs font-bold flex items-center gap-1.5 border-2 border-[#18181b]/40 dark:border-[#a78bfa]/50 bg-[#f4f3eb] dark:bg-[#14141c] text-[#111114] dark:text-[#a78bfa] cursor-pointer"
                >
                    <Bot className="w-3.5 h-3.5" />
                    <span>Edit with Bottom MCP Agent</span>
                </button>
            </div>

            <div className="flex-1 min-h-0 overflow-hidden">
                {tab === "ui" && <UIIdeationPage />}
                {tab === "diagrams" && <DiagramsPage />}
            </div>
        </div>
    );
};

export default UnifiedDesignWorkspace;
