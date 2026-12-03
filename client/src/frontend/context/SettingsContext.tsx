import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export type CursorTrailMode = 'solid' | 'gradient' | 'rainbow';
export type CursorTrailStyle = 'pixel-line' | 'ribbon' | 'spark';

export interface CursorTrailSettings {
  enabled: boolean;
  color: string;
  secondaryColor: string;
  mode: CursorTrailMode;
  style: CursorTrailStyle;
  length: number;
}

export type PixelCharacterId = 'bot' | 'cat' | 'astronaut' | 'ghost' | 'slime';
export type PixelPathId =
  | 'bottom-left-to-top-right'
  | 'bottom-left-to-top'
  | 'bottom-to-top-wave'
  | 'left-to-right'
  | 'perimeter'
  | 'follow-cursor';

export interface PixelBuddySettings {
  enabled: boolean;
  character: PixelCharacterId;
  path: PixelPathId;
  speed: number;
  count: number;
  scale: number;
  activitiesEnabled: boolean;
  showGradientTrack: boolean;
}

export type ChatTone = 'playful-rpg' | 'friendly' | 'mentor' | 'concise';

export interface CustomPixelAvatar {
  size: 12;
  /** 144 entries (12x12 row-major): '' for transparent or '#rrggbb' */
  pixels: string[];
  /** Optional builder recipe metadata for easy re-editing */
  recipe?: {
    base: string;
    hat: string;
    visor: string;
    primaryColor: string;
    accentColor: string;
    skinColor: string;
    eyeColor: string;
  };
}

export interface UserProfileSettings {
  displayName: string;
  nickname: string;
  handle: string;
  role: string;
  location: string;
  skills: string[];
  interests: string;
  bio: string;
  chatTone: ChatTone;
  favoriteTopics: string;
  avatarId: PixelCharacterId;
  customAvatar?: CustomPixelAvatar | null;
}

export type McpConnectionMode = 'builtin' | 'http';

export interface McpConfigSettings {
  mode: McpConnectionMode;
  serverName: string;
  endpointUrl: string;
  authToken: string;
  autoConnect: boolean;
}

export interface McpDiscoveredTool {
  name: string;
  description?: string;
}

export interface McpStatusState {
  status: 'idle' | 'testing' | 'connected' | 'error';
  serverName?: string;
  serverVersion?: string;
  latencyMs?: number;
  tools: McpDiscoveredTool[];
  message?: string;
  error?: string;
  lastCheckedAt?: string;
}

interface SettingsContextType {
  // Backwards-compat properties (no AI Model UI exposed; routed exclusively through MCP)
  apiKey: string;
  model: string;
  apiBaseUrl: string;
  provider: string;
  noAi: boolean;
  setApiKey: (key: string) => void;
  setModel: (model: string) => void;
  setApiBaseUrl: (url: string) => void;
  setProvider: (provider: string) => void;
  setNoAi: (noAi: boolean) => void;

  cursorTrail: CursorTrailSettings;
  updateCursorTrail: (patch: Partial<CursorTrailSettings>) => void;

  pixelBuddy: PixelBuddySettings;
  updatePixelBuddy: (patch: Partial<PixelBuddySettings>) => void;

  userProfile: UserProfileSettings;
  updateUserProfile: (patch: Partial<UserProfileSettings>) => void;

  mcpConfig: McpConfigSettings;
  updateMcpConfig: (patch: Partial<McpConfigSettings>) => void;
  mcpStatus: McpStatusState;
  testMcpConnection: (projectId?: string | null, overrideConfig?: Partial<McpConfigSettings>) => Promise<McpStatusState>;
  callMcpTool: (tool: string, args?: Record<string, unknown>, projectId?: string | null) => Promise<any>;
}

const DEFAULT_CURSOR_TRAIL: CursorTrailSettings = {
  enabled: true,
  color: '#00f5d4',
  secondaryColor: '#6366f1',
  mode: 'gradient',
  style: 'pixel-line',
  length: 28,
};

const DEFAULT_PIXEL_BUDDY: PixelBuddySettings = {
  enabled: true,
  character: 'bot',
  path: 'bottom-left-to-top-right',
  speed: 1.0,
  count: 3,
  scale: 5,
  activitiesEnabled: true,
  showGradientTrack: true,
};

const DEFAULT_USER_PROFILE: UserProfileSettings = {
  displayName: 'Akasha Builder',
  nickname: '',
  handle: '@builder',
  role: 'Full-Stack Architect',
  location: '',
  skills: ['React', 'TypeScript', 'Node.js'],
  interests: 'Building creative apps & 8-bit tools',
  bio: 'Building software systems in Akasha Pixel Studio.',
  chatTone: 'playful-rpg',
  favoriteTopics: '',
  avatarId: 'bot',
  customAvatar: null,
};

const DEFAULT_MCP_CONFIG: McpConfigSettings = {
  mode: 'builtin',
  serverName: 'akasha-agent-mcp',
  endpointUrl: 'http://localhost:3001/api/mcp',
  authToken: '',
  autoConnect: true,
};

const STORAGE_KEYS = {
  cursorTrail: 'akasha_cursor_trail_v1',
  pixelBuddy: 'akasha_pixel_buddy_v1',
  userProfile: 'akasha_user_profile_v1',
  mcpConfig: 'akasha_mcp_config_v1',
};

function readStoredJson<T extends object>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? { ...fallback, ...parsed } : fallback;
  } catch {
    return fallback;
  }
}

const noop = () => {};

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [cursorTrail, setCursorTrail] = useState<CursorTrailSettings>(() =>
    readStoredJson(STORAGE_KEYS.cursorTrail, DEFAULT_CURSOR_TRAIL)
  );
  const [pixelBuddy, setPixelBuddy] = useState<PixelBuddySettings>(() => {
    const loaded = readStoredJson(STORAGE_KEYS.pixelBuddy, DEFAULT_PIXEL_BUDDY);
    return {
      ...loaded,
      count: Math.min(5, Math.max(1, Number(loaded.count) || DEFAULT_PIXEL_BUDDY.count)),
      scale: Math.min(7, Math.max(3, Number(loaded.scale) || DEFAULT_PIXEL_BUDDY.scale)),
      activitiesEnabled: loaded.activitiesEnabled !== false,
    };
  });
  const [userProfile, setUserProfile] = useState<UserProfileSettings>(() =>
    readStoredJson(STORAGE_KEYS.userProfile, DEFAULT_USER_PROFILE)
  );
  const [mcpConfig, setMcpConfig] = useState<McpConfigSettings>(() =>
    readStoredJson(STORAGE_KEYS.mcpConfig, DEFAULT_MCP_CONFIG)
  );
  const [mcpStatus, setMcpStatus] = useState<McpStatusState>({
    status: 'idle',
    tools: [],
  });

  const updateCursorTrail = useCallback((patch: Partial<CursorTrailSettings>) => {
    setCursorTrail((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_KEYS.cursorTrail, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const updatePixelBuddy = useCallback((patch: Partial<PixelBuddySettings>) => {
    setPixelBuddy((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_KEYS.pixelBuddy, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const updateUserProfile = useCallback((patch: Partial<UserProfileSettings>) => {
    setUserProfile((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_KEYS.userProfile, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const updateMcpConfig = useCallback((patch: Partial<McpConfigSettings>) => {
    setMcpConfig((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_KEYS.mcpConfig, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const testMcpConnection = useCallback(
    async (projectId?: string | null, overrideConfig?: Partial<McpConfigSettings>): Promise<McpStatusState> => {
      const cfg = { ...mcpConfig, ...overrideConfig };
      setMcpStatus((prev) => ({ ...prev, status: 'testing', error: undefined }));

      try {
        const res = await fetch('/api/akasha/mcp/test-connection', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: cfg.mode,
            serverName: cfg.serverName,
            endpointUrl: cfg.endpointUrl,
            authToken: cfg.authToken,
            projectId: projectId || undefined,
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.connected) {
          const nextState: McpStatusState = {
            status: 'error',
            tools: [],
            error: data.error || `MCP test failed (HTTP ${res.status})`,
            lastCheckedAt: new Date().toISOString(),
          };
          setMcpStatus(nextState);
          return nextState;
        }

        const nextState: McpStatusState = {
          status: 'connected',
          serverName: data.serverInfo?.name || cfg.serverName,
          serverVersion: data.serverInfo?.version || '1.0.0',
          latencyMs: data.latencyMs,
          tools: Array.isArray(data.tools) ? data.tools : [],
          message: data.message || 'MCP agent handshake verified',
          lastCheckedAt: new Date().toISOString(),
        };
        setMcpStatus(nextState);
        return nextState;
      } catch (err: any) {
        const nextState: McpStatusState = {
          status: 'error',
          tools: [],
          error: err?.message || 'Failed to reach Akasha MCP test endpoint',
          lastCheckedAt: new Date().toISOString(),
        };
        setMcpStatus(nextState);
        return nextState;
      }
    },
    [mcpConfig]
  );

  const callMcpTool = useCallback(
    async (tool: string, args: Record<string, unknown> = {}, projectId?: string | null) => {
      const res = await fetch('/api/akasha/mcp/call-tool', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tool,
          args,
          projectId: projectId || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || `MCP tool "${tool}" failed`);
      }
      window.dispatchEvent(new CustomEvent('akasha:agent-activity'));
      return data;
    },
    []
  );

  useEffect(() => {
    if (!mcpConfig.autoConnect) return;
    const timer = setTimeout(() => {
      void testMcpConnection();
    }, 600);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <SettingsContext.Provider
      value={{
        apiKey: '',
        model: 'mcp-agent',
        apiBaseUrl: '',
        provider: 'mcp',
        noAi: false,
        setApiKey: noop,
        setModel: noop,
        setApiBaseUrl: noop,
        setProvider: noop,
        setNoAi: noop,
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
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used within SettingsProvider');
  }
  return context;
};
