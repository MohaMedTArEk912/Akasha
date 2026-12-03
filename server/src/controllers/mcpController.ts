import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import prisma from '../lib/prisma.js';
import { safeJsonParse } from '../utils/safeJsonParse.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveMcpScriptPaths() {
  const candidates = [
    path.resolve(__dirname, '../../codex/server.mjs'),
    path.resolve(process.cwd(), 'codex/server.mjs'),
    path.resolve(process.cwd(), 'server/codex/server.mjs'),
  ];
  const scriptPath = candidates.find((candidate) => fs.existsSync(candidate)) || candidates[0]!;
  const workspaceRoot = path.resolve(path.dirname(scriptPath), '../..');
  return {
    scriptPath,
    workspaceRoot,
    exists: fs.existsSync(scriptPath),
  };
}

function sanitizeProjectId(raw: unknown): string {
  if (typeof raw === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(raw.trim())) {
    return raw.trim();
  }
  return '__workspace__';
}

function buildConfigSnippet(scriptPath: string, workspaceRoot: string, projectId: string) {
  return {
    mcpServers: {
      'akasha-agent-mcp': {
        command: process.execPath,
        args: [scriptPath, workspaceRoot, projectId],
      },
    },
  };
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'page'
  );
}

function toPascal(value: string): string {
  return (
    value
      .replace(/[^a-zA-Z0-9]+/g, ' ')
      .trim()
      .split(/\s+/)
      .map((w) => (w ? w[0]!.toUpperCase() + w.slice(1) : ''))
      .join('') || 'Item'
  );
}

async function withMcpClient<T>(
  projectId: string,
  fn: (client: Client) => Promise<T>
): Promise<T> {
  const { scriptPath, workspaceRoot, exists } = resolveMcpScriptPaths();
  if (!exists) {
    throw new Error(`Built-in MCP server entrypoint not found at ${scriptPath}`);
  }

  const client = new Client(
    { name: 'akasha-agent-runtime', version: '1.0.0' },
    { capabilities: {} }
  );

  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [scriptPath, workspaceRoot, projectId],
    cwd: workspaceRoot,
    stderr: 'pipe',
  });

  try {
    await Promise.race([
      client.connect(transport),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('MCP stdio handshake timed out after 5s')), 5000)
      ),
    ]);
    return await fn(client);
  } finally {
    await client.close().catch(() => {});
  }
}

function parseMcpToolText(toolResponse: any): any {
  const text = toolResponse?.content?.[0]?.text;
  if (typeof text !== 'string') return toolResponse;
  try {
    return JSON.parse(text);
  } catch {
    return { text };
  }
}

/* ═══════════════════ MCP STATUS & HANDSHAKE ═══════════════════ */

export async function getMcpStatus(req: Request, res: Response) {
  const { scriptPath, workspaceRoot, exists } = resolveMcpScriptPaths();
  const projectId = sanitizeProjectId(req.query.projectId);

  res.json({
    ready: exists,
    mode: 'builtin',
    serverName: 'akasha-agent-mcp',
    transport: 'stdio',
    command: process.execPath,
    args: [scriptPath, workspaceRoot, projectId],
    workspaceRoot,
    configSnippet: buildConfigSnippet(scriptPath, workspaceRoot, projectId),
  });
}

export async function testMcpConnection(req: Request, res: Response) {
  const mode = req.body?.mode === 'http' ? 'http' : 'builtin';
  const projectId = sanitizeProjectId(req.body?.projectId);
  const startedAt = Date.now();

  if (mode === 'builtin') {
    const { scriptPath, workspaceRoot } = resolveMcpScriptPaths();
    try {
      const result = await withMcpClient(projectId, async (client) => {
        const listed = await client.listTools();
        const serverVersion = client.getServerVersion();
        return { listed, serverVersion };
      });
      const latencyMs = Date.now() - startedAt;
      const tools = (result.listed.tools || []).map((t) => ({
        name: t.name,
        description: t.description || '',
      }));

      res.json({
        connected: true,
        mode: 'builtin',
        latencyMs,
        serverInfo: {
          name: result.serverVersion?.name || 'akasha-agent-mcp',
          version: result.serverVersion?.version || '1.0.0',
        },
        tools,
        message: `Connected to ${result.serverVersion?.name || 'akasha-agent-mcp'} (${tools.length} tools ready)`,
        configSnippet: buildConfigSnippet(scriptPath, workspaceRoot, projectId),
      });
      return;
    } catch (err: any) {
      res.status(502).json({
        connected: false,
        mode: 'builtin',
        latencyMs: Date.now() - startedAt,
        error: err?.message || 'Failed to connect to built-in MCP server',
      });
      return;
    }
  }

  const endpointUrl = typeof req.body?.endpointUrl === 'string' ? req.body.endpointUrl.trim() : '';
  const authToken = typeof req.body?.authToken === 'string' ? req.body.authToken.trim() : '';

  if (!endpointUrl) {
    res.status(400).json({
      connected: false,
      mode: 'http',
      error: 'Please enter a valid HTTP/SSE MCP endpoint URL.',
    });
    return;
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(endpointUrl);
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      throw new Error('Only http:// and https:// endpoints are supported.');
    }
  } catch (err: any) {
    res.status(400).json({
      connected: false,
      mode: 'http',
      error: err?.message || 'Invalid endpoint URL.',
    });
    return;
  }

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
    };
    if (authToken) {
      headers['Authorization'] = `Bearer ${authToken}`;
    }

    const initResponse = await fetch(parsedUrl.toString(), {
      method: 'POST',
      headers,
      signal: AbortSignal.timeout(5000),
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2024-11-05',
          capabilities: {},
          clientInfo: { name: 'akasha-settings-probe', version: '1.0.0' },
        },
      }),
    });

    const latencyMs = Date.now() - startedAt;
    if (!initResponse.ok) {
      const text = await initResponse.text().catch(() => '');
      res.status(502).json({
        connected: false,
        mode: 'http',
        latencyMs,
        error: `Endpoint returned HTTP ${initResponse.status}${text ? `: ${text.slice(0, 140)}` : ''}`,
      });
      return;
    }

    const payload = await initResponse.json().catch(() => null);
    const serverInfo = payload?.result?.serverInfo || {
      name: req.body?.serverName || parsedUrl.hostname,
      version: 'remote',
    };

    res.json({
      connected: true,
      mode: 'http',
      latencyMs,
      serverInfo,
      tools: [],
      message: `Connected to ${serverInfo.name} in ${latencyMs}ms`,
    });
  } catch (err: any) {
    res.status(502).json({
      connected: false,
      mode: 'http',
      latencyMs: Date.now() - startedAt,
      error: err?.message || 'Failed to reach remote MCP endpoint',
    });
  }
}

export async function callMcpTool(req: Request, res: Response) {
  const toolName = typeof req.body?.tool === 'string' ? req.body.tool.trim() : '';
  const args = req.body?.args && typeof req.body.args === 'object' ? req.body.args : {};
  const projectId = sanitizeProjectId(req.body?.projectId || args?.projectId);

  if (!toolName) {
    res.status(400).json({ error: 'tool name is required' });
    return;
  }

  const startedAt = Date.now();
  try {
    const rawResult = await withMcpClient(projectId, async (client) => {
      return client.callTool({ name: toolName, arguments: args });
    });
    const parsed = parseMcpToolText(rawResult);
    res.json({
      success: true,
      tool: toolName,
      durationMs: Date.now() - startedAt,
      result: parsed,
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      tool: toolName,
      durationMs: Date.now() - startedAt,
      error: err?.message || 'MCP tool execution failed',
    });
  }
}

/* ═══════════════════ CENTRALIZED MCP AGENT CHAT ═══════════════════ */

interface PlannedToolCall {
  tool: string;
  args: Record<string, any>;
}

function buildDeterministicMcpPlan(
  message: string,
  projectId: string,
  contextSnapshot: any
): { calls: PlannedToolCall[]; summaryHint?: string } {
  const text = message.trim();
  const lower = text.toLowerCase();
  const calls: PlannedToolCall[] = [];

  if (projectId === '__workspace__') {
    if (/(list|show|what).*(project|projects)/i.test(lower)) {
      calls.push({ tool: 'list_projects', args: {} });
    } else {
      calls.push({ tool: 'ping_agent', args: {} });
      calls.push({ tool: 'list_projects', args: {} });
    }
    return { calls };
  }

  // 1. Build Real Product directive
  if (/(build|compile|export|generate|make)\s+(the\s+)?(real\s+)?(product|app|zip|bundle)/i.test(lower)) {
    const hasModels = (contextSnapshot?.models || []).length > 0;
    if (!hasModels && /(full|mvp|everything|starter)/i.test(lower)) {
      calls.push({
        tool: 'upsert_data_model',
        args: {
          projectId,
          name: 'Item',
          fields: [
            { name: 'id', field_type: 'uuid', primary_key: true, required: true },
            { name: 'title', field_type: 'string', required: true },
            { name: 'status', field_type: 'string', required: true },
          ],
        },
      });
    }
    calls.push({ tool: 'build_real_product', args: { projectId } });
    return { calls };
  }

  // 2. Delete Data Model
  const deleteModelMatch = text.match(/(?:delete|remove)\s+(?:data\s+)?model\s+([a-zA-Z0-9_-]+)/i);
  if (deleteModelMatch?.[1]) {
    calls.push({
      tool: 'delete_data_model',
      args: { projectId, name: toPascal(deleteModelMatch[1]) },
    });
    return { calls };
  }

  // 3. Add / Create / Update Data Model (+ optional fields)
  const modelMatch = text.match(
    /(?:add|create|make|update|synthesize)\s+(?:a\s+)?(?:data\s+)?model\s+(?:called\s+|named\s+)?([a-zA-Z0-9_-]+)(?:\s+with\s+(.+))?/i
  );
  if (modelMatch?.[1]) {
    const modelName = toPascal(modelMatch[1]);
    const rawFields = (modelMatch[2] || '')
      .replace(/and\s+(?:its\s+)?(?:crud\s+)?apis?.*/i, '')
      .split(/,|and|\s+/)
      .map((s) => s.replace(/[^a-zA-Z0-9_]/g, '').trim())
      .filter((s) => s && !['fields', 'field', 'a', 'the', 'model'].includes(s.toLowerCase()));

    const fields = [
      { name: 'id', field_type: 'uuid', primary_key: true, required: true },
      ...(rawFields.length > 0
        ? rawFields.map((f) => ({
            name: f.toLowerCase(),
            field_type: /price|amount|count|stock|age|qty|total/i.test(f)
              ? 'number'
              : /active|enabled|is_|has_/i.test(f)
              ? 'boolean'
              : 'string',
            required: true,
          }))
        : [
            { name: 'name', field_type: 'string', required: true },
            { name: 'description', field_type: 'string', required: false },
          ]),
    ];

    calls.push({
      tool: 'upsert_data_model',
      args: { projectId, name: modelName, fields },
    });

    if (/(api|crud|endpoint|route)/i.test(lower)) {
      const resSlug = `${slugify(modelName)}s`;
      calls.push({
        tool: 'upsert_api_endpoint',
        args: {
          projectId,
          name: `List ${modelName}s`,
          method: 'GET',
          path: `/api/${resSlug}`,
          description: `Fetch all ${modelName} records`,
        },
      });
      calls.push({
        tool: 'upsert_api_endpoint',
        args: {
          projectId,
          name: `Create ${modelName}`,
          method: 'POST',
          path: `/api/${resSlug}`,
          description: `Create a new ${modelName} record`,
        },
      });
    }
    return { calls };
  }

  // 4. Add / Create REST API endpoint
  const apiMatch = text.match(
    /(?:add|create|make|update)\s+(?:an?\s+)?(?:rest\s+)?(?:api|endpoint|route)\s+(GET|POST|PUT|PATCH|DELETE)?\s*(\/[a-zA-Z0-9_/:.-]+)?/i
  );
  if (apiMatch && (apiMatch[1] || apiMatch[2] || /api|endpoint|route/i.test(lower))) {
    const method = (apiMatch[1] || 'GET').toUpperCase();
    const routePath = apiMatch[2] || '/api/items';
    calls.push({
      tool: 'upsert_api_endpoint',
      args: {
        projectId,
        name: `${method} ${routePath}`,
        method,
        path: routePath,
        description: `REST endpoint added by MCP Agent: ${text}`,
      },
    });
    return { calls };
  }

  // 5. Add / Create UI Page
  const pageMatch = text.match(
    /(?:add|create|make|build|design)\s+(?:a\s+)?(?:new\s+)?(?:ui\s+)?page\s+(?:called\s+|named\s+)?["']?([a-zA-Z0-9 _-]+?)["']?$/i
  );
  if (pageMatch?.[1]) {
    const title = toPascal(pageMatch[1]).replace(/([a-z])([A-Z])/g, '$1 $2');
    const slug = slugify(title);
    calls.push({
      tool: 'create_page',
      args: {
        projectId,
        slug,
        title,
        body: `<section class="akasha-page"><h1>${title}</h1><p>Interactive view generated by Akasha MCP Agent.</p></section>`,
        css: `.akasha-page { padding: 24px; font-family: system-ui, sans-serif; }`,
        javascript: `console.log('${slug} ready');`,
      },
    });
    return { calls };
  }

  // 6. Add / Create Workflow / Use Case
  const workflowMatch = text.match(
    /(?:add|create|make|map)\s+(?:a\s+)?(?:workflow|use\s*case)\s+(?:for\s+|called\s+|named\s+)?["']?(.+?)["']?$/i
  );
  if (workflowMatch?.[1]) {
    const wfName = workflowMatch[1].trim();
    calls.push({
      tool: 'upsert_use_case',
      args: {
        projectId,
        name: wfName,
        description: `Workflow created via MCP Agent for ${wfName}`,
        actors: ['User', 'System'],
        steps: [
          { step: 1, action: `Initiate ${wfName}` },
          { step: 2, action: 'Validate request and persist state' },
          { step: 3, action: 'Return response & update UI' },
        ],
        priority: 'medium',
      },
    });
    return { calls };
  }

  // 7. Generate Diagram
  if (/diagram|erd|topology|architecture\s+map/i.test(lower)) {
    calls.push({
      tool: 'generate_diagram',
      args: {
        projectId,
        name: 'System Architecture.excalidraw',
        summary: `Architecture diagram for ${contextSnapshot?.name || 'Project'}`,
      },
    });
    return { calls };
  }

  // 8. Full MVP / Synthesize / Generate Architecture
  if (/(synthesize|generate|scaffold|setup|build)\s+(all|architecture|mvp|everything|workspace|full)/i.test(lower)) {
    const projName = contextSnapshot?.name || 'App';
    const baseEntity = toPascal(projName.split(/\s+/)[0] || 'Record');
    calls.push({
      tool: 'upsert_data_model',
      args: {
        projectId,
        name: baseEntity,
        fields: [
          { name: 'id', field_type: 'uuid', primary_key: true, required: true },
          { name: 'title', field_type: 'string', required: true },
          { name: 'description', field_type: 'string', required: false },
          { name: 'status', field_type: 'string', required: true },
        ],
      },
    });
    const resSlug = `${slugify(baseEntity)}s`;
    calls.push({
      tool: 'upsert_api_endpoint',
      args: {
        projectId,
        name: `List ${baseEntity}s`,
        method: 'GET',
        path: `/api/${resSlug}`,
        description: `Retrieve all ${baseEntity} items`,
      },
    });
    calls.push({
      tool: 'upsert_api_endpoint',
      args: {
        projectId,
        name: `Create ${baseEntity}`,
        method: 'POST',
        path: `/api/${resSlug}`,
        description: `Create a ${baseEntity} item`,
      },
    });
    calls.push({
      tool: 'upsert_use_case',
      args: {
        projectId,
        name: `Manage ${baseEntity}s`,
        description: `Create, inspect, and update ${baseEntity} records.`,
        actors: ['User'],
        steps: [
          { step: 1, action: `Open ${projName} dashboard` },
          { step: 2, action: `Submit ${baseEntity} details` },
        ],
        priority: 'high',
      },
    });
    calls.push({
      tool: 'create_page',
      args: {
        projectId,
        slug: 'dashboard',
        title: `${projName} Dashboard`,
        body: `<section class="akasha-page"><h1>${projName}</h1><p>Primary workspace view connected to /api/${resSlug}.</p></section>`,
        css: `.akasha-page { padding: 24px; }`,
        javascript: '',
      },
    });
    calls.push({ tool: 'build_real_product', args: { projectId } });
    return { calls };
  }

  // 9. Update brief / description / idea
  if (/^(update|set|edit)\s+(brief|idea|description|tagline)/i.test(lower)) {
    const cleaned = text.replace(/^(update|set|edit)\s+(brief|idea|description|tagline)\s*(to|:)?\s*/i, '').trim();
    if (cleaned) {
      calls.push({
        tool: 'update_project_brief',
        args: { projectId, description: cleaned, tagline: cleaned.slice(0, 120) },
      });
      return { calls };
    }
  }

  // Default: inspect live context + report actionable status
  calls.push({ tool: 'get_project_context', args: { projectId } });
  return { calls };
}

interface SanitizedUserProfile {
  displayName: string;
  nickname: string;
  handle: string;
  role: string;
  location: string;
  skills: string[];
  interests: string;
  bio: string;
  chatTone: 'playful-rpg' | 'friendly' | 'mentor' | 'concise';
  favoriteTopics: string;
}

type AgentEmotion = 'greeting' | 'happy' | 'proud' | 'excited' | 'thinking' | 'alert';

function sanitizeUserProfile(raw: any): SanitizedUserProfile {
  const cleanStr = (val: unknown, fallback = '', max = 280) =>
    typeof val === 'string' ? val.trim().slice(0, max) || fallback : fallback;
  const toneRaw = typeof raw?.chatTone === 'string' ? raw.chatTone : 'playful-rpg';
  const chatTone =
    toneRaw === 'friendly' || toneRaw === 'mentor' || toneRaw === 'concise'
      ? toneRaw
      : 'playful-rpg';
  const skills = Array.isArray(raw?.skills)
    ? raw.skills
        .filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s: string) => s.trim().slice(0, 40))
        .slice(0, 20)
    : [];

  return {
    displayName: cleanStr(raw?.displayName, 'Akasha Builder', 80),
    nickname: cleanStr(raw?.nickname, '', 60),
    handle: cleanStr(raw?.handle, '@builder', 60),
    role: cleanStr(raw?.role, 'Full-Stack Architect', 80),
    location: cleanStr(raw?.location, '', 80),
    skills,
    interests: cleanStr(raw?.interests, '', 240),
    bio: cleanStr(raw?.bio, '', 400),
    chatTone,
    favoriteTopics: cleanStr(raw?.favoriteTopics, '', 320),
  };
}

function getCallName(profile: SanitizedUserProfile): string {
  if (profile.nickname) return profile.nickname;
  return profile.displayName.split(/\s+/)[0] || 'Builder';
}

function isPersonalChatPrompt(message: string): boolean {
  const lower = message.trim().toLowerCase();
  if (!lower) return false;
  const hasWorkspaceDirective =
    /\b(model|models|api|apis|endpoint|endpoints|route|routes|page|pages|diagram|erd|workflow|use\s*case|product|project|projects|ping|mcp|compile|build|export|upsert|delete|generate|architecture|synthesize)\b/i.test(
      lower
    );
  if (hasWorkspaceDirective) return false;

  return (
    /^(hi+|hello+|hey+|yo+|sup+|hola|greetings|good\s+(morning|afternoon|evening)|how\s+are\s+you|how's\s+it\s+going|what'?s\s+up|how\s+do\s+you\s+do)\b/i.test(
      lower
    ) ||
    /(who\s+am\s+i|do\s+you\s+know(\s+who)?\s+(i\s+am|me)|what\s+do\s+you\s+know\s+about\s+me|tell\s+me\s+about\s+(me|myself)|my\s+(profile|skills?|bio|role|nickname|interests?|info)|remember\s+me)/i.test(
      lower
    ) ||
    /^(thanks|thank\s+you|nice|cool|awesome|lol|haha|let'?s\s+chat|let'?s\s+talk|talk\s+with\s+me|let'?s\s+plan)\b/i.test(
      lower
    )
  );
}

function buildPersonalConversationReply(
  message: string,
  profile: SanitizedUserProfile,
  contextSnapshot: any
): { reply: string; emotion: AgentEmotion } {
  const lower = message.trim().toLowerCase();
  const callName = getCallName(profile);
  const skillsText = profile.skills.length > 0 ? profile.skills.join(', ') : 'full-stack crafting';
  const locPart = profile.location ? ` based in **${profile.location}**` : '';
  const projectNote =
    contextSnapshot?.name && contextSnapshot.name !== 'Workspace'
      ? `\n\nActive quest: **${contextSnapshot.name}** (${(contextSnapshot.models || []).length} models, ${(contextSnapshot.apis || []).length} APIs, ${(contextSnapshot.pages || []).length} pages).`
      : '';

  const isIdentityQuery =
    /(who\s+am\s+i|do\s+you\s+know|what\s+do\s+you\s+know|about\s+(me|myself)|my\s+(profile|skills?|bio|role|nickname|interests?|info)|remember\s+me)/i.test(
      lower
    );

  if (isIdentityQuery) {
    const details: string[] = [
      `- **Hero / Name**: **${profile.displayName}** (${profile.handle})${profile.nickname ? ` — also known as **${profile.nickname}**` : ''}`,
      `- **Class / Role**: **${profile.role}**${locPart}`,
      `- **Equipped Skills**: ${skillsText}`,
    ];
    if (profile.interests) details.push(`- **Interests & Quests**: ${profile.interests}`);
    if (profile.bio) details.push(`- **Lore / Bio**: ${profile.bio}`);
    if (profile.favoriteTopics) details.push(`- **Party Memory Notes**: ${profile.favoriteTopics}`);

    if (profile.chatTone === 'playful-rpg') {
      return {
        emotion: 'proud',
        reply: `Of course I know you, **${callName}**! Here's what's saved in our party grimoire:\n\n${details.join('\n')}${projectNote}\n\nWhat should we build next together?`,
      };
    }
    if (profile.chatTone === 'mentor') {
      return {
        emotion: 'proud',
        reply: `I have your builder profile loaded, **${callName}**:\n\n${details.join('\n')}${projectNote}\n\nLet me know which architecture milestone you'd like to tackle.`,
      };
    }
    if (profile.chatTone === 'concise') {
      return {
        emotion: 'proud',
        reply: `**${profile.displayName}** (${callName}) · ${profile.role} · Skills: ${skillsText}.${projectNote}`,
      };
    }
    return {
      emotion: 'happy',
      reply: `Yep, I remember you, **${callName}**!\n\n${details.join('\n')}${projectNote}`,
    };
  }

  if (/^(thanks|thank\s+you|nice|cool|awesome)/i.test(lower)) {
    return {
      emotion: 'happy',
      reply:
        profile.chatTone === 'playful-rpg'
          ? `Anytime, **${callName}**! +10 Party XP — ping me whenever you want to craft models, UI, or talk shop!`
          : `You're welcome, **${callName}**! Happy to help whenever you're ready.`,
    };
  }

  if (profile.chatTone === 'playful-rpg') {
    return {
      emotion: 'greeting',
      reply: `Hey **${callName}**! Ready at the arcade console with your **${profile.role}** stats and **${skillsText}** equipped.${profile.interests ? ` Always down to jam on *${profile.interests}*.` : ''}${projectNote}\n\nWant to chat, ask *"Do you know who I am?"*, or fire an MCP command?`,
    };
  }
  if (profile.chatTone === 'mentor') {
    return {
      emotion: 'greeting',
      reply: `Hello **${callName}**. Good to collaborate with a **${profile.role}** specializing in **${skillsText}**.${projectNote}\n\nHow can we move your work forward today?`,
    };
  }
  if (profile.chatTone === 'concise') {
    return {
      emotion: 'greeting',
      reply: `Online, **${callName}** (${profile.role}).${projectNote} Ask a question or run an MCP command.`,
    };
  }
  return {
    emotion: 'greeting',
    reply: `Hey **${callName}**! Good to chat with you${profile.location ? ` over in ${profile.location}` : ''}. I've got your **${skillsText}** toolkit in mind.${projectNote}`,
  };
}

export async function agentChat(req: Request, res: Response) {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  const projectId = sanitizeProjectId(req.body?.projectId);
  const userProfile = sanitizeUserProfile(req.body?.userProfile);
  const callName = getCallName(userProfile);

  if (!message) {
    res.status(400).json({ error: 'message is required' });
    return;
  }

  try {
    const output = await withMcpClient(projectId, async (client) => {
      const listed = await client.listTools();
      const toolsAvailable = (listed.tools || []).map((t) => t.name);

      let contextSnapshot: any = null;
      if (projectId !== '__workspace__') {
        const ctxRaw = await client.callTool({
          name: 'get_project_context',
          arguments: { projectId },
        });
        contextSnapshot = parseMcpToolText(ctxRaw);
      }

      if (isPersonalChatPrompt(message)) {
        const personal = buildPersonalConversationReply(message, userProfile, contextSnapshot);
        return {
          reply: personal.reply,
          toolCalls: [],
          mutated: false,
          toolsAvailable,
          emotion: personal.emotion,
        };
      }

      const plan = buildDeterministicMcpPlan(message, projectId, contextSnapshot);
      const executed: Array<{
        tool: string;
        args: Record<string, any>;
        status: 'ok' | 'error';
        durationMs: number;
        result?: any;
        error?: string;
      }> = [];

      let mutated = false;
      let previewUrl: string | undefined;

      for (const call of plan.calls) {
        const t0 = Date.now();
        try {
          const raw = await client.callTool({ name: call.tool, arguments: call.args });
          const parsed = parseMcpToolText(raw);
          executed.push({
            tool: call.tool,
            args: call.args,
            status: parsed?.error ? 'error' : 'ok',
            durationMs: Date.now() - t0,
            result: parsed,
            ...(parsed?.error ? { error: String(parsed.error) } : {}),
          });

          if (
            !parsed?.error &&
            !['ping_agent', 'list_projects', 'get_project_context'].includes(call.tool)
          ) {
            mutated = true;
          }
          if (parsed?.previewUrl) {
            previewUrl = parsed.previewUrl;
          }
        } catch (err: any) {
          executed.push({
            tool: call.tool,
            args: call.args,
            status: 'error',
            durationMs: Date.now() - t0,
            error: err?.message || 'Tool execution failed',
          });
        }
      }

      // Build clear, factual & personalized response from actual executed MCP tool outputs
      const okCalls = executed.filter((c) => c.status === 'ok');
      const errCalls = executed.filter((c) => c.status === 'error');
      const builtProduct = okCalls.some((c) => c.tool === 'build_real_product');

      let reply = '';
      let emotion: AgentEmotion = builtProduct
        ? 'excited'
        : mutated
        ? 'proud'
        : okCalls.length > 0
        ? 'thinking'
        : 'alert';

      if (executed.length === 1 && executed[0]?.tool === 'get_project_context' && contextSnapshot) {
        const mCount = (contextSnapshot.models || []).length;
        const aCount = (contextSnapshot.apis || []).length;
        const pCount = (contextSnapshot.pages || []).length;
        const uCount = (contextSnapshot.useCases || []).length;
        const intro =
          userProfile.chatTone === 'playful-rpg'
            ? `Scanned the quest map for **${callName}** (${userProfile.role}) — **${contextSnapshot.name || 'your project'}** via \`get_project_context\`:`
            : `Hey **${callName}** — inspected **${contextSnapshot.name || 'your project'}** via \`get_project_context\`:`;
        reply =
          `${intro}\n\n` +
          `- **${mCount}** Data Model(s), **${aCount}** REST API(s), **${pCount}** Page(s), **${uCount}** Workflow(s)\n\n` +
          `Try asking me directly:\n` +
          `- *"Add a Product model with name, price, stock and CRUD APIs"*\n` +
          `- *"Add a Checkout page"*\n` +
          `- *"Build the real product"*`;
      } else if (okCalls.length > 0) {
        const lines = okCalls.map((c) => {
          if (c.tool === 'build_real_product') {
            return `- **Built Real Product**: ${c.result?.files?.length || 0} runnable files generated (${c.result?.previewUrl})`;
          }
          if (c.tool === 'upsert_data_model') {
            return `- **Data Model** \`${c.args.name}\` saved (${c.args.fields?.length || 0} fields)`;
          }
          if (c.tool === 'upsert_api_endpoint') {
            return `- **REST API** \`${c.args.method} ${c.args.path}\` saved`;
          }
          if (c.tool === 'create_page') {
            return `- **UI Page** \`${c.args.title}\` (\`/${c.args.slug}\`) created`;
          }
          if (c.tool === 'upsert_use_case') {
            return `- **Workflow** \`${c.args.name}\` saved`;
          }
          if (c.tool === 'list_projects') {
            return `- **Workspace Projects**: ${c.result?.count ?? 0} project(s) available`;
          }
          return `- **${c.tool}** completed`;
        });
        const prefix =
          userProfile.chatTone === 'playful-rpg'
            ? `Quest complete, **${callName}**! Executed **${okCalls.length} MCP tool${okCalls.length > 1 ? 's' : ''}**:`
            : userProfile.chatTone === 'concise'
            ? `Done (${callName}) — **${okCalls.length} MCP tool${okCalls.length > 1 ? 's' : ''}**:`
            : `Nice work, **${callName}**! Executed **${okCalls.length} MCP tool${okCalls.length > 1 ? 's' : ''}**:`;
        reply = `${prefix}\n\n${lines.join('\n')}`;
        if (errCalls.length > 0) {
          reply += `\n\nWarnings: ${errCalls.map((e) => `${e.tool}: ${e.error}`).join('; ')}`;
        }
      } else {
        emotion = 'alert';
        reply = `Heads up **${callName}**, MCP tool execution hit an error: ${errCalls.map((e) => e.error).join('; ')}`;
      }

      return {
        reply,
        toolCalls: executed,
        mutated,
        previewUrl,
        toolsAvailable,
        emotion,
      };
    });

    res.json(output);
  } catch (err: any) {
    res.status(500).json({
      error: err?.message || 'MCP agent execution failed',
    });
  }
}

/* ═══════════════════ INTERNAL CRUD HANDLERS FOR MCP TOOLS ═══════════════════ */

export async function internalUpdateBrief(req: Request, res: Response) {
  try {
    const { projectId, name, description, tagline, coreFeatures } = req.body;
    const project = await prisma.project.findUnique({ where: { id: projectId } });
    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const currentSettings = safeJsonParse<Record<string, any>>(project.settings, {});
    const ideaDetails = { ...(currentSettings.ideaDetails || {}) };
    if (tagline || name) {
      ideaDetails.ideaMetadata = {
        ...(ideaDetails.ideaMetadata || {}),
        ...(name ? { ideaName: name } : {}),
        ...(tagline ? { tagline } : {}),
      };
    }
    if (Array.isArray(coreFeatures)) {
      ideaDetails.product = {
        ...(ideaDetails.product || {}),
        coreFeatures,
      };
    }

    const updated = await prisma.project.update({
      where: { id: projectId },
      data: {
        ...(name ? { name } : {}),
        ...(description !== undefined ? { description } : {}),
        settings: JSON.stringify({ ...currentSettings, ideaDetails }),
      },
    });

    res.json({ success: true, id: updated.id, name: updated.name, description: updated.description });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to update brief' });
  }
}

export async function internalUpsertModel(req: Request, res: Response) {
  try {
    const { projectId, name, fields, relations } = req.body;
    if (!projectId || !name) {
      res.status(400).json({ error: 'projectId and name are required' });
      return;
    }

    const existingList = await prisma.dataModel.findMany({ where: { projectId, archived: false } });
    const match = existingList.find((m) => m.name.toLowerCase() === String(name).toLowerCase());

    const normalizedFields =
      Array.isArray(fields) && fields.length > 0
        ? fields.map((f: any, idx: number) => ({
            id: f.id || f.name || `field_${idx}`,
            name: f.name,
            field_type: f.field_type || 'string',
            required: Boolean(f.required),
            unique: Boolean(f.unique),
            primary_key: Boolean(f.primary_key),
          }))
        : [{ id: 'id', name: 'id', field_type: 'uuid', required: true, unique: true, primary_key: true }];

    const schema = {
      fields: normalizedFields,
      relations: Array.isArray(relations) ? relations : [],
    };

    const saved = match
      ? await prisma.dataModel.update({
          where: { id: match.id },
          data: { name, schema: JSON.stringify(schema) },
        })
      : await prisma.dataModel.create({
          data: { projectId, name, schema: JSON.stringify(schema) },
        });

    res.json({ success: true, action: match ? 'updated' : 'created', id: saved.id, name: saved.name, fields: normalizedFields });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to upsert model' });
  }
}

export async function internalDeleteModel(req: Request, res: Response) {
  try {
    const { projectId, name, id } = req.body;
    const existingList = await prisma.dataModel.findMany({ where: { projectId, archived: false } });
    const match = id
      ? existingList.find((m) => m.id === id)
      : existingList.find((m) => m.name.toLowerCase() === String(name || '').toLowerCase());

    if (!match) {
      res.status(404).json({ error: 'Data model not found' });
      return;
    }

    await prisma.dataModel.update({ where: { id: match.id }, data: { archived: true } });
    res.json({ success: true, archived: match.name });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to delete model' });
  }
}

export async function internalUpsertApi(req: Request, res: Response) {
  try {
    const { projectId, name, method, path: routePath, description, request_body, response_body } = req.body;
    if (!projectId || !routePath) {
      res.status(400).json({ error: 'projectId and path are required' });
      return;
    }

    const normMethod = String(method || 'GET').toUpperCase();
    const existingList = await prisma.apiEndpoint.findMany({ where: { projectId, archived: false } });
    const match = existingList.find(
      (a) => a.method.toUpperCase() === normMethod && a.path.toLowerCase() === String(routePath).toLowerCase()
    );

    const config = JSON.stringify({
      description: description || '',
      request_body: request_body ?? null,
      response_body: response_body ?? null,
      query_params: [],
      path_params: [],
      permissions: [],
    });

    const saved = match
      ? await prisma.apiEndpoint.update({
          where: { id: match.id },
          data: { name: name || match.name, method: normMethod, path: routePath, config },
        })
      : await prisma.apiEndpoint.create({
          data: { projectId, name: name || `${normMethod} ${routePath}`, method: normMethod, path: routePath, config, archived: false },
        });

    res.json({ success: true, action: match ? 'updated' : 'created', id: saved.id, method: normMethod, path: routePath });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to upsert API endpoint' });
  }
}

export async function internalDeleteApi(req: Request, res: Response) {
  try {
    const { projectId, id, method, path: routePath } = req.body;
    const existingList = await prisma.apiEndpoint.findMany({ where: { projectId, archived: false } });
    const match = id
      ? existingList.find((a) => a.id === id)
      : existingList.find(
          (a) =>
            (!method || a.method.toUpperCase() === String(method).toUpperCase()) &&
            a.path.toLowerCase() === String(routePath || '').toLowerCase()
        );

    if (!match) {
      res.status(404).json({ error: 'API endpoint not found' });
      return;
    }

    await prisma.apiEndpoint.update({ where: { id: match.id }, data: { archived: true } });
    res.json({ success: true, archived: `${match.method} ${match.path}` });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to delete API endpoint' });
  }
}

export async function internalUpsertUseCase(req: Request, res: Response) {
  try {
    const { projectId, name, description, actors, steps, priority } = req.body;
    if (!projectId || !name) {
      res.status(400).json({ error: 'projectId and name are required' });
      return;
    }

    const existingList = await prisma.useCase.findMany({ where: { projectId, archived: false } });
    const match = existingList.find((u) => u.name.toLowerCase() === String(name).toLowerCase());

    const data = {
      name,
      description: description || '',
      actors: JSON.stringify(Array.isArray(actors) ? actors : ['User']),
      steps: JSON.stringify(Array.isArray(steps) ? steps : []),
      priority: priority || 'medium',
      status: 'active',
    };

    const saved = match
      ? await prisma.useCase.update({ where: { id: match.id }, data })
      : await prisma.useCase.create({ data: { projectId, preconditions: '', postconditions: '', category: '', ...data } });

    res.json({ success: true, action: match ? 'updated' : 'created', id: saved.id, name: saved.name });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to upsert use case' });
  }
}

export async function internalUpsertPage(req: Request, res: Response) {
  try {
    const { projectId, name, path: pagePath, html, description } = req.body;
    if (!projectId || !name) {
      res.status(400).json({ error: 'projectId and name are required' });
      return;
    }

    const existingPages = await prisma.page.findMany({ where: { projectId, archived: false } });
    const match = existingPages.find(
      (p) => p.name.toLowerCase() === String(name).toLowerCase() || p.path === pagePath
    );

    if (!match) {
      await prisma.page.create({
        data: {
          id: randomUUID(),
          project: { connect: { id: projectId } },
          name,
          path: pagePath || `/${slugify(name)}`,
        },
      });
    }

    // Also update sandbox pages so UI Studio and Product Builder see rich HTML immediately
    const project = await prisma.project.findUnique({ where: { id: projectId } });
    if (project) {
      const currentSettings = safeJsonParse<Record<string, any>>(project.settings, {});
      const sandbox = currentSettings.sandbox && typeof currentSettings.sandbox === 'object' ? { ...currentSettings.sandbox } : { pages: [] };
      const sandboxPages = Array.isArray(sandbox.pages) ? [...sandbox.pages] : [];
      const idx = sandboxPages.findIndex((p: any) => String(p.name || '').toLowerCase() === String(name).toLowerCase());
      const entry = {
        id: idx >= 0 ? sandboxPages[idx].id : randomUUID(),
        name,
        path: pagePath || `/${slugify(name)}`,
        description: description || '',
        _html: html || '',
      };
      if (idx >= 0) sandboxPages[idx] = { ...sandboxPages[idx], ...entry };
      else sandboxPages.push(entry);
      sandbox.pages = sandboxPages;
      await prisma.project.update({
        where: { id: projectId },
        data: { settings: JSON.stringify({ ...currentSettings, sandbox }) },
      });
    }

    res.json({ success: true, name, path: pagePath || `/${slugify(name)}` });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to upsert page' });
  }
}

export async function internalUpsertDiagram(req: Request, res: Response) {
  try {
    const { projectId, name, summary } = req.body;
    if (!projectId) {
      res.status(400).json({ error: 'projectId is required' });
      return;
    }

    const diagramName = name || 'System Architecture.excalidraw';
    const existingList = await prisma.diagram.findMany({ where: { projectId } });
    const match = existingList.find((d) => d.name.toLowerCase() === diagramName.toLowerCase());

    const excalidrawContent = JSON.stringify({
      type: 'excalidraw',
      version: 2,
      source: 'akasha-mcp-agent',
      elements: [
        {
          id: 'client-box',
          type: 'rectangle',
          x: 80,
          y: 120,
          width: 180,
          height: 80,
          strokeColor: '#38bdf8',
          backgroundColor: 'transparent',
          label: { text: 'Frontend UI' },
        },
        {
          id: 'api-box',
          type: 'rectangle',
          x: 340,
          y: 120,
          width: 180,
          height: 80,
          strokeColor: '#10b981',
          backgroundColor: 'transparent',
          label: { text: 'Express API' },
        },
        {
          id: 'db-box',
          type: 'rectangle',
          x: 600,
          y: 120,
          width: 180,
          height: 80,
          strokeColor: '#a855f7',
          backgroundColor: 'transparent',
          label: { text: 'Database' },
        },
      ],
      appState: { viewBackgroundColor: 'transparent', summary: summary || '' },
    });

    const saved = match
      ? await prisma.diagram.update({
          where: { id: match.id },
          data: { content: excalidrawContent },
        })
      : await prisma.diagram.create({
          data: { projectId, name: diagramName, content: excalidrawContent },
        });

    res.json({ success: true, id: saved.id, name: diagramName });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to upsert diagram' });
  }
}
