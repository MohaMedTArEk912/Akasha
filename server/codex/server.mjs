import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { readdir, realpath } from "node:fs/promises";
import path from "node:path";
import { createPage, validId } from "./workspace.mjs";

const [repoArg, projectArg] = process.argv.slice(2);
const project = projectArg || "__workspace__";
if (!repoArg || !validId(project)) {
    throw new Error("Expected a checkout directory and Akasha project ID");
}

const repo = await realpath(repoArg);
const server = new McpServer({ name: "akasha-agent-mcp", version: "1.0.0" });
const result = (value) => ({ content: [{ type: "text", text: JSON.stringify(value) }] });
const apiPort = process.env.PORT || "3001";
const apiBase = `http://127.0.0.1:${apiPort}/api`;

async function postInternal(subpath, payload) {
    const response = await fetch(`${apiBase}/mcp/internal${subpath}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(data.error || `HTTP ${response.status}`);
    }
    return data;
}

// 1. ping_agent
server.registerTool(
    "ping_agent",
    {
        description: "Verify live readiness and workspace binding for the Akasha MCP agent bridge.",
    },
    async () =>
        result({
            status: "ready",
            workspace: repo,
            project,
            timestamp: new Date().toISOString(),
        })
);

// 2. list_projects
server.registerTool(
    "list_projects",
    {
        description: "List available Akasha workspace projects from the local backend.",
    },
    async () => {
        const response = await fetch(`${apiBase}/workspace`, {
            signal: AbortSignal.timeout(3500),
        }).catch(() => null);
        const data = response?.ok ? await response.json() : null;
        const projects = Array.isArray(data?.projects)
            ? data.projects.map((p) => ({
                  id: p.id,
                  name: p.name,
                  updated_at: p.updated_at,
              }))
            : [];
        return result({
            workspace: repo,
            backendReachable: !!data,
            count: projects.length,
            projects,
        });
    }
);

// 3. get_project_context
server.registerTool(
    "get_project_context",
    {
        description: "Read the selected checkout, existing canvas pages, brief, models, APIs, and workflows.",
        inputSchema: {
            projectId: z.string().optional(),
        },
    },
    async ({ projectId } = {}) => {
        const targetId = projectId && validId(projectId) ? projectId : project;
        if (targetId === "__workspace__") {
            return result({
                checkout: repo,
                project: null,
                projectContextAvailable: false,
                pages: [],
                note: "Connected in workspace-level mode. Open or pass a projectId for project context.",
            });
        }
        const pagesDirectory = path.join(repo, "akasha-ui", targetId, "pages");
        const diskPages = await readdir(pagesDirectory, { withFileTypes: true }).catch((error) => {
            if (error.code === "ENOENT") return [];
            throw error;
        });
        const response = await fetch(`${apiBase}/project/${targetId}`, {
            signal: AbortSignal.timeout(4500),
        }).catch(() => null);
        const brief = response?.ok ? await response.json() : null;
        return result({
            checkout: repo,
            project: targetId,
            name: brief?.name,
            description: brief?.description,
            models: (brief?.data_models || []).filter((m) => !m.archived),
            apis: (brief?.apis || []).filter((a) => !a.archived),
            useCases: (brief?.use_cases || []).filter((u) => !u.archived),
            pages: (brief?.pages || []).filter((p) => !p.archived),
            canvasPages: diskPages.filter((p) => p.isDirectory() && !p.name.startsWith(".")).map((p) => p.name),
            projectContextAvailable: !!brief,
        });
    }
);

// 4. update_project_brief
server.registerTool(
    "update_project_brief",
    {
        description: "Update the project name, description, tagline, or structured features.",
        inputSchema: {
            projectId: z.string().optional(),
            name: z.string().optional(),
            description: z.string().optional(),
            tagline: z.string().optional(),
            coreFeatures: z.array(z.string()).optional(),
        },
    },
    async ({ projectId, name, description, tagline, coreFeatures }) => {
        const targetId = projectId && validId(projectId) ? projectId : project;
        if (targetId === "__workspace__") return result({ error: "Active projectId is required" });
        return result(
            await postInternal("/update-brief", {
                projectId: targetId,
                name,
                description,
                tagline,
                coreFeatures,
            })
        );
    }
);

// 5. upsert_data_model
server.registerTool(
    "upsert_data_model",
    {
        description: "Create or update a Data Model with fields and optional relations.",
        inputSchema: {
            projectId: z.string().optional(),
            name: z.string().min(1),
            fields: z
                .array(
                    z.object({
                        name: z.string().min(1),
                        field_type: z.string().default("string"),
                        required: z.boolean().optional(),
                        unique: z.boolean().optional(),
                        primary_key: z.boolean().optional(),
                    })
                )
                .optional(),
            relations: z.array(z.record(z.any())).optional(),
        },
    },
    async ({ projectId, name, fields, relations }) => {
        const targetId = projectId && validId(projectId) ? projectId : project;
        if (targetId === "__workspace__") return result({ error: "Active projectId is required" });
        return result(
            await postInternal("/upsert-model", {
                projectId: targetId,
                name,
                fields,
                relations,
            })
        );
    }
);

// 6. delete_data_model
server.registerTool(
    "delete_data_model",
    {
        description: "Archive/remove a Data Model by name or ID.",
        inputSchema: {
            projectId: z.string().optional(),
            name: z.string().optional(),
            id: z.string().optional(),
        },
    },
    async ({ projectId, name, id }) => {
        const targetId = projectId && validId(projectId) ? projectId : project;
        if (targetId === "__workspace__") return result({ error: "Active projectId is required" });
        return result(await postInternal("/delete-model", { projectId: targetId, name, id }));
    }
);

// 7. upsert_api_endpoint
server.registerTool(
    "upsert_api_endpoint",
    {
        description: "Create or update a REST API endpoint (method, path, description, payloads).",
        inputSchema: {
            projectId: z.string().optional(),
            name: z.string().min(1),
            method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]).default("GET"),
            path: z.string().min(1),
            description: z.string().optional(),
            request_body: z.any().optional(),
            response_body: z.any().optional(),
        },
    },
    async ({ projectId, name, method, path: routePath, description, request_body, response_body }) => {
        const targetId = projectId && validId(projectId) ? projectId : project;
        if (targetId === "__workspace__") return result({ error: "Active projectId is required" });
        return result(
            await postInternal("/upsert-api", {
                projectId: targetId,
                name,
                method,
                path: routePath,
                description,
                request_body,
                response_body,
            })
        );
    }
);

// 8. delete_api_endpoint
server.registerTool(
    "delete_api_endpoint",
    {
        description: "Archive/remove a REST API endpoint by id or method+path.",
        inputSchema: {
            projectId: z.string().optional(),
            id: z.string().optional(),
            method: z.string().optional(),
            path: z.string().optional(),
        },
    },
    async ({ projectId, id, method, path: routePath }) => {
        const targetId = projectId && validId(projectId) ? projectId : project;
        if (targetId === "__workspace__") return result({ error: "Active projectId is required" });
        return result(
            await postInternal("/delete-api", {
                projectId: targetId,
                id,
                method,
                path: routePath,
            })
        );
    }
);

// 9. upsert_use_case
server.registerTool(
    "upsert_use_case",
    {
        description: "Create or update a Workflow / Use Case with actors and steps.",
        inputSchema: {
            projectId: z.string().optional(),
            name: z.string().min(1),
            description: z.string().optional(),
            actors: z.array(z.string()).optional(),
            steps: z.array(z.any()).optional(),
            priority: z.enum(["low", "medium", "high"]).optional(),
        },
    },
    async ({ projectId, name, description, actors, steps, priority }) => {
        const targetId = projectId && validId(projectId) ? projectId : project;
        if (targetId === "__workspace__") return result({ error: "Active projectId is required" });
        return result(
            await postInternal("/upsert-usecase", {
                projectId: targetId,
                name,
                description,
                actors,
                steps,
                priority,
            })
        );
    }
);

// 10. create_page
server.registerTool(
    "create_page",
    {
        description:
            "Create a new UI page in the project database, sandbox, and checkout canvas.",
        inputSchema: {
            projectId: z.string().optional(),
            slug: z.string().max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
            title: z.string().min(1).max(160),
            body: z.string().min(1).max(200000),
            css: z.string().max(100000).default(""),
            javascript: z.string().max(100000).default(""),
        },
    },
    async ({ projectId, slug, title, body, css = "", javascript = "" }) => {
        const targetId = projectId && validId(projectId) ? projectId : project;
        if (targetId === "__workspace__") {
            return result({ error: "Cannot create a page without an active Akasha project ID." });
        }
        const disk = await createPage(repo, targetId, { slug, title, body, css, javascript });
        const dbSaved = await postInternal("/upsert-page", {
            projectId: targetId,
            name: title,
            path: `/${slug}`,
            html: `<style>${css}</style>\n${body}`,
            description: `Interactive page for ${title}`,
        }).catch((err) => ({ dbWarning: err.message }));
        return result({ ...disk, ...dbSaved });
    }
);

// 11. generate_diagram
server.registerTool(
    "generate_diagram",
    {
        description: "Generate and store an architecture or entity diagram in the project.",
        inputSchema: {
            projectId: z.string().optional(),
            name: z.string().default("System Architecture.excalidraw"),
            summary: z.string().optional(),
        },
    },
    async ({ projectId, name, summary }) => {
        const targetId = projectId && validId(projectId) ? projectId : project;
        if (targetId === "__workspace__") return result({ error: "Active projectId is required" });
        return result(await postInternal("/upsert-diagram", { projectId: targetId, name, summary }));
    }
);

// 12. build_real_product
server.registerTool(
    "build_real_product",
    {
        description: "Compile the complete runnable full-stack product (Express backend, SQL/Prisma, interactive frontend, ZIP).",
        inputSchema: {
            projectId: z.string().optional(),
        },
    },
    async ({ projectId } = {}) => {
        const targetId = projectId && validId(projectId) ? projectId : project;
        if (targetId === "__workspace__") return result({ error: "Active projectId is required" });
        const response = await fetch(`${apiBase}/product/${targetId}/build`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(12000),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(data.error || `Product build failed (HTTP ${response.status})`);
        }
        return result({
            success: true,
            projectName: data.projectName,
            previewUrl: data.previewUrl,
            downloadUrl: data.downloadUrl,
            stats: data.stats,
            files: (data.files || []).map((f) => f.path),
        });
    }
);

await server.connect(new StdioServerTransport());
