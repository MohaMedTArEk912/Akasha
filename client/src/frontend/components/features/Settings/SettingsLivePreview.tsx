import React, { useEffect, useRef } from "react";
import type {
  ChatTone,
  CursorTrailSettings,
  CustomPixelAvatar,
  PixelBuddySettings,
  PixelCharacterId,
} from "../../../context/SettingsContext";
import type {
  ActivePixelSkin,
  Theme,
  ThemePreference,
} from "../../../context/ThemeContext";
import {
  PIXEL_CHARACTERS,
  PIXEL_PATHS,
  PixelSpritePreview,
  drawPixelEmoteBubble,
  drawPixelOrb,
  drawPixelSprite,
  getPixelCharacter,
  type PixelEmoteType,
} from "../../ui/PixelCanvas/pixelSprites";
import { UserAvatarPreview } from "../../ui/PixelCanvas/UserAvatarPreview";
import { Sparkles, Eye, MousePointer2 } from "lucide-react";

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const cleaned = hex.replace("#", "");
  const norm =
    cleaned.length === 3
      ? cleaned
          .split("")
          .map((c) => c + c)
          .join("")
      : cleaned;
  const num = Number.parseInt(norm, 16);
  if (Number.isNaN(num)) return { r: 0, g: 245, b: 212 };
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function lerpRgb(
  a: { r: number; g: number; b: number },
  b: { r: number; g: number; b: number },
  t: number
): { r: number; g: number; b: number } {
  return {
    r: Math.round(a.r + (b.r - a.r) * t),
    g: Math.round(a.g + (b.g - a.g) * t),
    b: Math.round(a.b + (b.b - a.b) * t),
  };
}

/* ============================================================================
   1. PROFILE LIVE PREVIEW
   ============================================================================ */
interface ProfileLivePreviewProps {
  displayName: string;
  nickname?: string;
  handle: string;
  role: string;
  location?: string;
  skills?: string[];
  interests?: string;
  bio: string;
  chatTone?: ChatTone;
  avatarId: PixelCharacterId;
  customAvatar?: CustomPixelAvatar | null;
  leadBuddyId?: PixelCharacterId;
  isPixelWhite: boolean;
  pixelSkin: ActivePixelSkin;
}

export const ProfileLivePreview: React.FC<ProfileLivePreviewProps> = ({
  displayName,
  nickname = "",
  handle,
  role,
  location = "",
  skills = [],
  interests = "",
  bio,
  chatTone = "playful-rpg",
  avatarId,
  customAvatar,
  leadBuddyId = "bot",
  isPixelWhite,
  pixelSkin,
}) => {
  const safeName = displayName.trim() || "Akasha Builder";
  const callName = nickname.trim() || safeName.split(/\s+/)[0] || "Builder";
  const safeHandle = handle.trim() || "@builder";
  const safeRole = role.trim() || "Architect";
  const safeBio =
    bio.trim() ||
    "Designing modular apps with Akasha MCP Agent & 8-bit Pixel UI.";
  const charMeta = getPixelCharacter(avatarId);
  const buddyMeta = getPixelCharacter(leadBuddyId);

  const sampleBotLine =
    chatTone === "playful-rpg"
      ? `Quest log synced, ${callName}! Ready to craft with ${skills.slice(0, 2).join(" & ") || "MCP tools"} as ${safeRole}!`
      : chatTone === "mentor"
      ? `Welcome back, ${callName}. Based on your focus on ${interests || safeRole}, let's architect cleanly today.`
      : chatTone === "concise"
      ? `${callName} (${safeRole}) online. ${skills.length} skills loaded.`
      : `Hey ${callName}! Great to see you${location ? ` from ${location}` : ""}. Ready to build together?`;

  return (
    <div className="pixel-surface rounded-[4px] p-4 space-y-3.5 xl:sticky xl:top-0 animate-pixel-enter">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-black/15 dark:border-white/10">
        <div className="flex items-center gap-2">
          <Eye className="w-3.5 h-3.5" style={{ color: pixelSkin.accent }} />
          <span className="font-pixel text-xs font-bold uppercase tracking-wide text-[#111114] dark:text-white">
            Live Profile Preview
          </span>
        </div>
        <span
          className="px-2 py-0.5 rounded-[3px] text-[9px] font-mono font-bold border"
          style={{
            borderColor: pixelSkin.accent,
            color: pixelSkin.accent,
          }}
        >
          INSTANT SYNC
        </span>
      </div>

      {/* Top Nav Pill Simulation */}
      <div className="space-y-1.5">
        <div className="text-[10px] font-mono uppercase text-neutral-600 dark:text-zinc-400">
          Top Navigation Badge
        </div>
        <div className="p-2.5 rounded-[4px] bg-[#e5e4da] dark:bg-[#08080a] border-2 border-[#18181b]/40 dark:border-white/15 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span className="font-pixel text-[11px] font-bold truncate text-[#111114] dark:text-zinc-300">
              AKASHA STUDIO
            </span>
          </div>
          <div
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[4px] border-2 border-[#18181b] dark:border-white/25"
            style={{ backgroundColor: pixelSkin.accent }}
          >
            <UserAvatarPreview
              avatarId={avatarId}
              customAvatar={customAvatar}
              size={16}
              isLightTheme={!isPixelWhite}
              animated={false}
            />
            <span className="font-pixel text-[11px] font-bold text-white dark:text-[#08080a] max-w-[120px] truncate">
              {safeName}
            </span>
          </div>
        </div>
      </div>

      {/* Studio Home Profile Card Preview */}
      <div className="space-y-1.5">
        <div className="text-[10px] font-mono uppercase text-neutral-600 dark:text-zinc-400">
          Workspace Profile Card
        </div>
        <div
          className={`p-3 rounded-[4px] border-2 ${
            isPixelWhite
              ? "bg-[#e5e4da] border-[#18181b] text-[#111114]"
              : "bg-[#08080a] border-white/20 text-white"
          }`}
        >
          <div className="pixel-surface p-3.5 space-y-2.5">
            <div className="flex items-center gap-3">
              <div
                className="w-12 h-12 rounded-[4px] flex items-center justify-center border-2 border-[#18181b] dark:border-white/25 shrink-0"
                style={{
                  backgroundColor: isPixelWhite ? "#e5e4da" : "#14141c",
                }}
              >
                <UserAvatarPreview
                  avatarId={avatarId}
                  customAvatar={customAvatar}
                  size={34}
                  isLightTheme={isPixelWhite}
                  animated
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-pixel text-sm font-bold truncate">
                  {safeName}
                </div>
                <div className="text-[11px] font-mono opacity-80 truncate">
                  {safeHandle} · {safeRole}
                </div>
                <div
                  className="text-[10px] font-pixel font-bold mt-0.5 truncate"
                  style={{ color: pixelSkin.accent }}
                >
                  {customAvatar ? "Custom 8-Bit Hero" : charMeta.name}
                  {location ? ` · ${location}` : ""}
                </div>
              </div>
            </div>
            {skills.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {skills.slice(0, 5).map((sk) => (
                  <span
                    key={sk}
                    className="px-1.5 py-0.5 rounded-[3px] text-[9px] font-mono font-bold border border-black/25 dark:border-white/20 bg-black/5 dark:bg-white/10"
                  >
                    {sk}
                  </span>
                ))}
              </div>
            )}
            <p className="text-[11px] leading-relaxed opacity-85 line-clamp-2 border-t border-black/10 dark:border-white/10 pt-2">
              {safeBio}
            </p>
          </div>
        </div>
      </div>

      {/* Live RPG Character-to-Character Dialogue Preview */}
      <div className="space-y-1.5">
        <div className="text-[10px] font-mono uppercase text-neutral-600 dark:text-zinc-400">
          In-Game Chatbot Dialogue Preview
        </div>
        <div className="p-3 rounded-[4px] bg-[#e5e4da] dark:bg-[#08080a] border-2 border-[#18181b] dark:border-white/25 space-y-2.5">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2">
              <UserAvatarPreview
                avatarId={avatarId}
                customAvatar={customAvatar}
                size={28}
                isLightTheme={isPixelWhite}
                talking={false}
                animated
                flipX={false}
              />
              <span className="font-pixel text-[11px] font-bold text-[#111114] dark:text-[#00f5d4]">
                {callName}
              </span>
            </div>
            <span className="text-[9px] font-mono opacity-60">VS / CHAT</span>
            <div className="flex items-center gap-2">
              <span className="font-pixel text-[11px] font-bold text-[#111114] dark:text-[#a78bfa]">
                {buddyMeta.name}
              </span>
              <UserAvatarPreview
                avatarId={leadBuddyId}
                size={28}
                isLightTheme={isPixelWhite}
                talking
                animated
                flipX
              />
            </div>
          </div>

          <div className="p-2.5 rounded-[4px] bg-[#f4f3eb] dark:bg-[#111118] border-2 border-[#18181b]/70 dark:border-white/20 text-[11px] font-pixel leading-snug text-[#111114] dark:text-white">
            &ldquo;{sampleBotLine}&rdquo;
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   2. THEME, BORDER, CARD SHAPE & CURSOR TRAIL LIVE PREVIEW
   ============================================================================ */
interface ThemeLivePreviewProps {
  theme: Theme;
  themePreference: ThemePreference;
  isPixelWhite: boolean;
  pixelSkin: ActivePixelSkin;
  cursorTrail: CursorTrailSettings;
}

export const ThemeLivePreview: React.FC<ThemeLivePreviewProps> = ({
  theme,
  themePreference,
  isPixelWhite,
  pixelSkin,
  cursorTrail,
}) => {
  const cursorCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const trailConfigRef = useRef(cursorTrail);
  const isWhiteRef = useRef(isPixelWhite);
  const hoverPosRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  useEffect(() => {
    trailConfigRef.current = cursorTrail;
  }, [cursorTrail]);

  useEffect(() => {
    isWhiteRef.current = isPixelWhite;
  }, [isPixelWhite]);

  useEffect(() => {
    const canvas = cursorCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = 320;
    let height = 96;
    let t = 0;
    let lastTime = performance.now();
    let rainbowHue = 0;
    const points: Array<{ x: number; y: number; hue: number; age: number }> = [];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(200, Math.round(rect.width || 320));
      height = Math.max(88, Math.round(rect.height || 96));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      hoverPosRef.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        active: true,
      };
    };

    const handlePointerLeave = () => {
      hoverPosRef.current.active = false;
    };

    canvas.addEventListener("pointermove", handlePointerMove);
    canvas.addEventListener("pointerleave", handlePointerLeave);
    window.addEventListener("resize", resize);

    const drawLoop = (now: number) => {
      rafId = requestAnimationFrame(drawLoop);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      t += dt;

      const cfg = trailConfigRef.current;
      const light = isWhiteRef.current;

      ctx.fillStyle = light ? "#ecebe2" : "#08080a";
      ctx.fillRect(0, 0, width, height);

      // Subtle background grid
      ctx.fillStyle = light
        ? "rgba(24, 24, 27, 0.14)"
        : "rgba(255, 255, 255, 0.08)";
      for (let gx = 8; gx < width; gx += 16) {
        for (let gy = 8; gy < height; gy += 16) {
          ctx.fillRect(gx, gy, 2, 2);
        }
      }

      const px = hoverPosRef.current.active
        ? hoverPosRef.current.x
        : width * 0.5 + Math.cos(t * 1.9) * (width * 0.36);
      const py = hoverPosRef.current.active
        ? hoverPosRef.current.y
        : height * 0.5 + Math.sin(t * 3.8) * (height * 0.28);

      rainbowHue = (rainbowHue + 6) % 360;
      if (cfg.enabled) {
        points.push({ x: px, y: py, hue: rainbowHue, age: 0 });
        const maxLen = Math.max(6, Math.min(48, cfg.length));
        while (points.length > maxLen) points.shift();
      } else {
        points.length = 0;
      }

      for (let i = points.length - 1; i >= 0; i--) {
        points[i]!.age += dt;
        if (points[i]!.age > 0.6) points.splice(i, 1);
      }

      const primaryRgb = hexToRgb(cfg.color);
      const secondaryRgb = hexToRgb(cfg.secondaryColor || "#a78bfa");

      if (cfg.enabled && points.length > 1) {
        for (let i = 1; i < points.length; i++) {
          const p0 = points[i - 1]!;
          const p1 = points[i]!;
          const ratio = i / points.length;
          const alpha = ratio * Math.max(0, 1 - p1.age / 0.6);

          let strokeColor: string;
          if (cfg.mode === "rainbow") {
            strokeColor = `hsla(${p1.hue}, 92%, ${light ? 42 : 60}%, ${alpha})`;
          } else if (cfg.mode === "gradient") {
            const mixed = lerpRgb(secondaryRgb, primaryRgb, ratio);
            strokeColor = `rgba(${mixed.r}, ${mixed.g}, ${mixed.b}, ${alpha})`;
          } else {
            strokeColor = `rgba(${primaryRgb.r}, ${primaryRgb.g}, ${primaryRgb.b}, ${alpha})`;
          }

          ctx.strokeStyle = strokeColor;
          ctx.lineWidth =
            cfg.style === "ribbon" ? 2 + ratio * 5 : 2 + ratio * 2.5;
          ctx.lineCap = cfg.style === "pixel-line" ? "square" : "round";
          ctx.beginPath();
          if (cfg.style === "pixel-line") {
            const sx0 = Math.round(p0.x / 3) * 3;
            const sy0 = Math.round(p0.y / 3) * 3;
            const sx1 = Math.round(p1.x / 3) * 3;
            const sy1 = Math.round(p1.y / 3) * 3;
            ctx.moveTo(sx0, sy0);
            ctx.lineTo(sx1, sy0);
            ctx.lineTo(sx1, sy1);
          } else {
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
          }
          ctx.stroke();

          if (cfg.style === "spark" && i % 2 === 0) {
            ctx.fillStyle = strokeColor;
            ctx.fillRect(Math.round(p1.x) - 2, Math.round(p1.y) - 2, 4, 4);
          }
        }
      }

      // Pointer pixel marker
      ctx.fillStyle = light ? "#111114" : "#ffffff";
      ctx.fillRect(Math.round(px) - 3, Math.round(py) - 3, 6, 6);
      ctx.fillStyle = cfg.enabled ? cfg.color : "#71717a";
      ctx.fillRect(Math.round(px) - 2, Math.round(py) - 2, 4, 4);
    };

    rafId = requestAnimationFrame(drawLoop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerleave", handlePointerLeave);
      window.removeEventListener("resize", resize);
    };
  }, []);

  const themeBadge =
    themePreference === "system"
      ? `System (${theme === "dark" ? "Black" : "White"})`
      : theme === "dark"
      ? "Pixel Black"
      : "Pixel White";

  return (
    <div className="pixel-surface rounded-[4px] p-4 space-y-3.5 xl:sticky xl:top-0 animate-pixel-enter">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-black/15 dark:border-white/10">
        <div className="flex items-center gap-2">
          <Eye className="w-3.5 h-3.5" style={{ color: pixelSkin.accent }} />
          <span className="font-pixel text-xs font-bold uppercase tracking-wide text-[#111114] dark:text-white">
            Live Theme & Card Preview
          </span>
        </div>
        <span
          className="px-2 py-0.5 rounded-[3px] text-[9px] font-mono font-bold border"
          style={{
            borderColor: pixelSkin.accent,
            color: pixelSkin.accent,
          }}
        >
          {themeBadge}
        </span>
      </div>

      {/* Mini Studio Viewport with Live .pixel-surface Card + Example Photo */}
      <div
        className={`p-3 rounded-[4px] border-2 space-y-2.5 ${
          isPixelWhite
            ? "bg-[#e5e4da] border-[#18181b] text-[#111114]"
            : "bg-[#08080a] border-white/20 text-white"
        }`}
      >
        <div className="flex items-center justify-between text-[10px] font-mono">
          <div className="flex items-center gap-1.5">
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: pixelSkin.accent }}
            />
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: pixelSkin.secondary }}
            />
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            <span className="ml-1 opacity-75">akasha://studio-preview</span>
          </div>
          <span className="opacity-70">{pixelSkin.paletteName}</span>
        </div>

        {/* Real .pixel-surface card inherits border style & card shape CSS directly */}
        <div className="pixel-surface overflow-hidden">
          <div className="h-1.5 w-full flex">
            <div
              className="w-2/3 h-full"
              style={{ backgroundColor: pixelSkin.accent }}
            />
            <div
              className="w-1/3 h-full"
              style={{ backgroundColor: pixelSkin.secondary }}
            />
          </div>

          <div className="relative h-28 w-full overflow-hidden border-b border-black/15 dark:border-white/10">
            <img
              src="/brand/example-studio-preview.png"
              alt="Example 8-bit Pixel Studio card visual"
              className="w-full h-full object-cover pixel-art"
            />
            <div
              className={`absolute inset-0 ${
                isPixelWhite
                  ? "bg-gradient-to-t from-[#f4f3eb]/90 via-transparent to-transparent"
                  : "bg-gradient-to-t from-[#0e0e13]/90 via-transparent to-transparent"
              }`}
            />
            <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2">
              <span className="font-pixel text-xs font-bold truncate">
                Akasha Arcade App
              </span>
              <span
                className="px-1.5 py-0.5 rounded-[3px] text-[9px] font-mono font-bold text-[#08080a]"
                style={{ backgroundColor: pixelSkin.accent }}
              >
                {pixelSkin.shapeLabel}
              </span>
            </div>
          </div>

          <div className="p-3 flex items-center justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <div className="text-[11px] font-pixel font-bold truncate">
                {pixelSkin.borderLabel}
              </div>
              <div className="flex items-center gap-1.5 text-[9px] font-mono opacity-80">
                <span
                  className="px-1.5 py-0.5 rounded-[3px] border"
                  style={{
                    borderColor: pixelSkin.accent,
                    color: pixelSkin.accent,
                  }}
                >
                  12 MCP TOOLS
                </span>
                <span>READY</span>
              </div>
            </div>
            <span
              className="px-2.5 py-1 rounded-[3px] font-pixel text-[11px] font-bold text-white dark:text-[#08080a] shrink-0"
              style={{ backgroundColor: pixelSkin.accent }}
            >
              Open -&gt;
            </span>
          </div>
        </div>
      </div>

      {/* Live Cursor Trail Interactive Canvas */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[10px] font-mono uppercase text-neutral-600 dark:text-zinc-400">
          <span className="inline-flex items-center gap-1">
            <MousePointer2 className="w-3 h-3" />
            Cursor Trail Sandbox (move pointer)
          </span>
          <span>
            {cursorTrail.enabled
              ? `${cursorTrail.mode} · ${cursorTrail.style}`
              : "OFF"}
          </span>
        </div>
        <div className="relative rounded-[4px] overflow-hidden border-2 border-[#18181b]/60 dark:border-white/20">
          <canvas
            ref={cursorCanvasRef}
            className="w-full h-24 block cursor-crosshair pixel-art"
          />
          {!cursorTrail.enabled && (
            <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
              <span className="px-2 py-1 rounded-[3px] bg-[#08080a]/90 text-white text-[10px] font-mono">
                Cursor Trail Disabled
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Live Token Readout Pills */}
      <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono">
        <div className="px-2 py-1.5 rounded-[4px] bg-[#e4e4de] dark:bg-[#08080a] border border-[#18181b]/30 dark:border-white/15 truncate">
          Border: <strong>{pixelSkin.borderLabel}</strong>
        </div>
        <div className="px-2 py-1.5 rounded-[4px] bg-[#e4e4de] dark:bg-[#08080a] border border-[#18181b]/30 dark:border-white/15 truncate">
          Shape: <strong>{pixelSkin.shapeLabel}</strong>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   3. 8-BIT CHARACTER & PATH SQUAD LIVE PREVIEW
   ============================================================================ */
interface CharacterLivePreviewProps {
  pixelBuddy: PixelBuddySettings;
  isPixelWhite: boolean;
  pixelSkin: ActivePixelSkin;
}

const PREVIEW_EMOTES: PixelEmoteType[] = [
  "heart",
  "star",
  "note",
  "bolt",
  "code",
  "coin",
];

function samplePath(
  pathId: PixelBuddySettings["path"],
  t: number,
  w: number,
  h: number,
  pointer: { x: number; y: number; active: boolean }
): {
  x: number;
  y: number;
  flipX: boolean;
  start: [number, number];
  end: [number, number];
} {
  const padX = 36;
  const padY = 34;
  const ping = t <= 0.5 ? t * 2 : (1 - t) * 2;

  switch (pathId) {
    case "bottom-left-to-top-right": {
      const sx = padX;
      const sy = h - padY;
      const ex = w - padX;
      const ey = padY;
      return {
        x: sx + (ex - sx) * ping,
        y: sy + (ey - sy) * ping,
        flipX: t > 0.5,
        start: [sx, sy],
        end: [ex, ey],
      };
    }
    case "bottom-left-to-top": {
      const rx = 56;
      const sy = h - padY;
      const ey = padY;
      return {
        x: rx,
        y: sy + (ey - sy) * ping,
        flipX: false,
        start: [rx, sy],
        end: [rx, ey],
      };
    }
    case "bottom-to-top-wave": {
      const sx = padX;
      const sy = h - padY;
      const ex = w - padX;
      const ey = padY + 8;
      const bx = sx + (ex - sx) * ping;
      const by =
        sy + (ey - sy) * ping + Math.sin(ping * Math.PI * 3) * 18;
      return {
        x: bx,
        y: Math.max(24, Math.min(h - 24, by)),
        flipX: t > 0.5,
        start: [sx, sy],
        end: [ex, ey],
      };
    }
    case "left-to-right": {
      const floorY = h - 38;
      const sx = padX;
      const ex = w - padX;
      return {
        x: sx + (ex - sx) * ping,
        y: floorY,
        flipX: t > 0.5,
        start: [sx, floorY],
        end: [ex, floorY],
      };
    }
    case "perimeter": {
      const left = padX;
      const right = w - padX;
      const top = padY;
      const bottom = h - padY;
      if (t < 0.25) {
        const u = t / 0.25;
        return {
          x: left + (right - left) * u,
          y: top,
          flipX: false,
          start: [left, top],
          end: [right, top],
        };
      }
      if (t < 0.5) {
        const u = (t - 0.25) / 0.25;
        return {
          x: right,
          y: top + (bottom - top) * u,
          flipX: true,
          start: [right, top],
          end: [right, bottom],
        };
      }
      if (t < 0.75) {
        const u = (t - 0.5) / 0.25;
        return {
          x: right - (right - left) * u,
          y: bottom,
          flipX: true,
          start: [right, bottom],
          end: [left, bottom],
        };
      }
      const u = (t - 0.75) / 0.25;
      return {
        x: left,
        y: bottom - (bottom - top) * u,
        flipX: false,
        start: [left, bottom],
        end: [left, top],
      };
    }
    case "follow-cursor":
    default: {
      const tx = pointer.active
        ? pointer.x
        : w * 0.5 + Math.cos(t * Math.PI * 2) * (w * 0.3);
      const ty = pointer.active
        ? pointer.y
        : h * 0.5 + Math.sin(t * Math.PI * 4) * (h * 0.24);
      return {
        x: Math.max(24, Math.min(w - 24, tx)),
        y: Math.max(24, Math.min(h - 24, ty)),
        flipX: Math.sin(t * Math.PI * 2) > 0,
        start: [padX, h - padY],
        end: [tx, ty],
      };
    }
  }
}

export const CharacterLivePreview: React.FC<CharacterLivePreviewProps> = ({
  pixelBuddy,
  isPixelWhite,
  pixelSkin,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const buddyRef = useRef(pixelBuddy);
  const skinRef = useRef(pixelSkin);
  const isWhiteRef = useRef(isPixelWhite);
  const celebrateUntilRef = useRef(0);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 160,
    y: 112,
    active: false,
  });

  useEffect(() => {
    buddyRef.current = pixelBuddy;
  }, [pixelBuddy]);

  useEffect(() => {
    skinRef.current = pixelSkin;
  }, [pixelSkin]);

  useEffect(() => {
    isWhiteRef.current = isPixelWhite;
  }, [isPixelWhite]);

  useEffect(() => {
    const triggerParty = () => {
      celebrateUntilRef.current = performance.now() + 2000;
    };
    window.addEventListener("akasha:squad-party", triggerParty);
    window.addEventListener("akasha:agent-activity", triggerParty);
    return () => {
      window.removeEventListener("akasha:squad-party", triggerParty);
      window.removeEventListener("akasha:agent-activity", triggerParty);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = 340;
    let height = 224;
    let progress = 0;
    let lastTime = performance.now();
    let emoteTimer = 0;
    let emoteIndex = 0;

    const sparkles: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
      color: string;
    }> = [];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(220, Math.round(rect.width || 340));
      height = Math.max(190, Math.round(rect.height || 224));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointerRef.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        active: true,
      };
    };

    const handlePointerLeave = () => {
      pointerRef.current.active = false;
    };

    const handleClick = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      celebrateUntilRef.current = performance.now() + 1800;
      const colors = [
        skinRef.current.accent,
        skinRef.current.secondary,
        "#ffbe0b",
        "#ff4ecd",
      ];
      for (let i = 0; i < 14; i++) {
        const ang = (Math.PI * 2 * i) / 14;
        const spd = 28 + Math.random() * 44;
        sparkles.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0,
          color: colors[i % colors.length]!,
        });
      }
    };

    canvas.addEventListener("pointermove", handlePointerMove);
    canvas.addEventListener("pointerleave", handlePointerLeave);
    canvas.addEventListener("click", handleClick);
    window.addEventListener("resize", resize);

    const drawLoop = (now: number) => {
      rafId = requestAnimationFrame(drawLoop);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const cfg = buddyRef.current;
      const skin = skinRef.current;
      const light = isWhiteRef.current;

      ctx.clearRect(0, 0, width, height);

      if (!cfg.enabled) return;

      const speedMul = Math.max(0.4, cfg.speed || 1);
      progress = (progress + dt * 0.14 * speedMul) % 1;
      emoteTimer += dt;
      if (emoteTimer > 2.1) {
        emoteTimer = 0;
        emoteIndex = (emoteIndex + 1) % PREVIEW_EMOTES.length;
      }

      const lead = samplePath(cfg.path, progress, width, height, pointerRef.current);

      // Draw Linear Gradient Beam Track
      if (cfg.showGradientTrack) {
        const rgbA = hexToRgb(skin.accent);
        const rgbB = hexToRgb(skin.secondary);
        const grad = ctx.createLinearGradient(
          lead.start[0],
          lead.start[1],
          lead.end[0],
          lead.end[1]
        );
        grad.addColorStop(
          0,
          `rgba(${rgbA.r}, ${rgbA.g}, ${rgbA.b}, ${light ? 0.65 : 0.5})`
        );
        grad.addColorStop(
          0.55,
          `rgba(${rgbB.r}, ${rgbB.g}, ${rgbB.b}, ${light ? 0.5 : 0.4})`
        );
        grad.addColorStop(
          1,
          `rgba(${rgbA.r}, ${rgbA.g}, ${rgbA.b}, 0.14)`
        );

        ctx.save();
        ctx.strokeStyle = grad;
        ctx.lineWidth = 7;
        ctx.lineCap = "square";
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.moveTo(lead.start[0], lead.start[1]);
        ctx.lineTo(lead.end[0], lead.end[1]);
        ctx.stroke();
        ctx.restore();
      }

      // Draw activity collectible orbs
      const showActivities = cfg.activitiesEnabled !== false;
      if (showActivities) {
        const orbX = width * 0.78 + Math.sin(now * 0.002) * 14;
        const orbY = height * 0.34 + Math.cos(now * 0.0025) * 10;
        drawPixelOrb(ctx, orbX, orbY, 4, skin.accent, light, true);
        drawPixelOrb(
          ctx,
          width * 0.24,
          height * 0.28 + Math.sin(now * 0.003) * 6,
          3,
          skin.secondary,
          light,
          false
        );
      }

      // Build squad roster: lead selected character + distinct companions
      const count = Math.max(1, Math.min(5, cfg.count || 3));
      const others = PIXEL_CHARACTERS.filter((c) => c.id !== cfg.character);
      const scaleVal = Math.max(3, Math.min(7, cfg.scale || 5));
      const pxSize = Math.max(2, Math.round(scaleVal * 0.65));
      const celebrating = now < celebrateUntilRef.current;

      for (let i = count - 1; i >= 0; i--) {
        const charOpt =
          i === 0
            ? getPixelCharacter(cfg.character)
            : others[(i - 1) % others.length]!;
        const offsetT = (progress - i * 0.075 + 1) % 1;
        const pos =
          i === 0
            ? lead
            : samplePath(cfg.path, offsetT, width, height, pointerRef.current);

        const spreadY = i === 0 ? 0 : ((i % 2 === 0 ? 1 : -1) * 6);
        const hopOffset = celebrating
          ? -Math.abs(Math.sin(now * 0.016 + i)) * 12
          : Math.abs(Math.sin(now * 0.008 + i)) * -2;
        const frameIdx = celebrating
          ? 3
          : Math.floor((now / (220 / speedMul) + i) % 3);

        drawPixelSprite(
          ctx,
          charOpt,
          frameIdx,
          pos.x,
          pos.y + spreadY + hopOffset,
          i === 0 ? pxSize : Math.max(2, pxSize - 0.5),
          pos.flipX,
          light
        );

        if ((celebrating || showActivities) && i === 0) {
          const emote = celebrating
            ? "star"
            : PREVIEW_EMOTES[emoteIndex]!;
          drawPixelEmoteBubble(
            ctx,
            emote,
            pos.x,
            pos.y + hopOffset - pxSize * 7.5,
            2,
            light,
            0.95
          );
        } else if (showActivities && i === 1 && emoteTimer < 1.1) {
          drawPixelEmoteBubble(
            ctx,
            PREVIEW_EMOTES[(emoteIndex + 2) % PREVIEW_EMOTES.length]!,
            pos.x,
            pos.y + spreadY + hopOffset - pxSize * 7,
            2,
            light,
            0.85
          );
        }
      }

      // Click celebration sparkles
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const sp = sparkles[i]!;
        sp.life += dt;
        if (sp.life > 0.65) {
          sparkles.splice(i, 1);
          continue;
        }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - sp.life / 0.65);
        ctx.fillStyle = sp.color;
        ctx.fillRect(Math.round(sp.x), Math.round(sp.y), 4, 4);
        ctx.restore();
      }
    };

    rafId = requestAnimationFrame(drawLoop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerleave", handlePointerLeave);
      canvas.removeEventListener("click", handleClick);
      window.removeEventListener("resize", resize);
    };
  }, []);

  const activeChar = getPixelCharacter(pixelBuddy.character);
  const activePath =
    PIXEL_PATHS.find((p) => p.id === pixelBuddy.path) || PIXEL_PATHS[0]!;

  return (
    <div className="pixel-surface rounded-[4px] p-4 space-y-3.5 xl:sticky xl:top-0 animate-pixel-enter">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-black/15 dark:border-white/10">
        <div className="flex items-center gap-2">
          <Eye className="w-3.5 h-3.5" style={{ color: pixelSkin.accent }} />
          <span className="font-pixel text-xs font-bold uppercase tracking-wide text-[#111114] dark:text-white">
            Live Squad Stage Preview
          </span>
        </div>
        <button
          type="button"
          onClick={() =>
            window.dispatchEvent(new CustomEvent("akasha:squad-party"))
          }
          className="pixel-interactive inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] font-pixel text-[10px] font-bold bg-[#4f46e5] text-white dark:bg-[#ff4ecd] dark:text-[#08080a] border border-[#18181b] cursor-pointer"
        >
          <Sparkles className="w-2.5 h-2.5" />
          <span>Cheer</span>
        </button>
      </div>

      {/* Example Night Stage Photo + Real-Time Sprite Canvas Overlay */}
      <div className="relative h-56 w-full rounded-[4px] overflow-hidden border-2 border-[#18181b] dark:border-white/25 bg-[#08080a]">
        <img
          src="/brand/example-squad-stage.png"
          alt="8-bit pixel arcade squad stage backdrop"
          className="absolute inset-0 w-full h-full object-cover pixel-art"
        />
        {isPixelWhite && (
          <div className="absolute inset-0 bg-[#e5e4da]/65 pointer-events-none" />
        )}
        <canvas
          ref={canvasRef}
          title="Click anywhere on stage to cheer and spawn sparkles"
          className="relative z-10 w-full h-full block cursor-pointer pixel-art"
        />
        {!pixelBuddy.enabled && (
          <div className="absolute inset-0 z-20 bg-black/65 backdrop-blur-[1px] flex flex-col items-center justify-center gap-1.5 text-center p-4">
            <span className="font-pixel text-xs font-bold text-white">
              8-Bit Squad Hidden
            </span>
            <span className="text-[10px] font-mono text-zinc-300">
              Toggle ACTIVE to bring sprites back onto the stage
            </span>
          </div>
        )}
        <div className="absolute bottom-2 left-2.5 right-2.5 z-20 pointer-events-none flex items-center justify-between text-[9px] font-mono text-white/85 drop-shadow">
          <span>Click stage to hop &amp; sparkle</span>
          <span>{activePath.label}</span>
        </div>
      </div>

      {/* Live Squad Stats */}
      <div className="grid grid-cols-2 gap-2 text-[10px] font-mono">
        <div className="px-2.5 py-2 rounded-[4px] bg-[#e4e4de] dark:bg-[#08080a] border border-[#18181b]/40 dark:border-white/15 flex items-center gap-2">
          <PixelSpritePreview
            characterId={pixelBuddy.character}
            size={20}
            isLightTheme={isPixelWhite}
            animated
          />
          <div className="min-w-0">
            <div className="font-pixel text-[11px] font-bold truncate">
              {activeChar.name}
            </div>
            <div className="text-[9px] opacity-75">Lead Sprite</div>
          </div>
        </div>
        <div className="px-2.5 py-2 rounded-[4px] bg-[#e4e4de] dark:bg-[#08080a] border border-[#18181b]/40 dark:border-white/15 flex flex-col justify-center">
          <div className="font-bold truncate">
            {pixelBuddy.count || 3}x Squad · {(pixelBuddy.scale || 5) * 12}px
          </div>
          <div className="text-[9px] opacity-75 truncate">
            Speed {(pixelBuddy.speed || 1).toFixed(1)}x ·{" "}
            {pixelBuddy.showGradientTrack ? "Beam ON" : "Beam OFF"}
          </div>
        </div>
      </div>
    </div>
  );
};
