import React, { useMemo } from "react";

export interface PixelEmblemPalette {
  bg: string;
  accent: string;
  border: string;
  ink: string;
  pattern: number;
}

const RETRO_PALETTES: Array<Omit<PixelEmblemPalette, "pattern">> = [
  { bg: "#0d2b45", accent: "#00f5d4", border: "#18181b", ink: "#f8fafc" }, // Deep Cyan Cartridge
  { bg: "#2b193d", accent: "#f72585", border: "#18181b", ink: "#fff1f2" }, // Arcade Magenta
  { bg: "#143625", accent: "#38b000", border: "#18181b", ink: "#f0fdf4" }, // Matrix Emerald
  { bg: "#3a1c0e", accent: "#ffbe0b", border: "#18181b", ink: "#fefce8" }, // Amber Quest
  { bg: "#1d2b53", accent: "#29adff", border: "#18181b", ink: "#eff6ff" }, // PICO Cobalt
  { bg: "#421429", accent: "#ff6b6b", border: "#18181b", ink: "#fff1f2" }, // Ruby Bit
  { bg: "#1f2421", accent: "#a78bfa", border: "#18181b", ink: "#f5f3ff" }, // Violet Nebula
  { bg: "#2f2419", accent: "#fb923c", border: "#18181b", ink: "#fff7ed" }, // Copper Forge
];

function hashName(name: string): number {
  const clean = (name || "Akasha").trim();
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function getProjectEmblemPalette(name: string): PixelEmblemPalette {
  const h = hashName(name);
  const pal = RETRO_PALETTES[h % RETRO_PALETTES.length]!;
  return { ...pal, pattern: (h >>> 3) % 4 };
}

export function getProjectInitials(name: string): string {
  const trimmed = (name || "AK").trim();
  if (!trimmed) return "AK";
  const words = trimmed
    .replace(/[^a-zA-Z0-9\s_-]+/g, " ")
    .split(/[\s_-]+/)
    .filter(Boolean);

  if (words.length >= 2) {
    return `${words[0]![0]!}${words[1]![0]!}`.toUpperCase();
  }

  const single = words[0] || trimmed;
  // Detect CamelCase like "CareSync" -> "CS"
  const camelCaps = single.slice(1).match(/[A-Z0-9]/);
  if (camelCaps?.[0]) {
    return `${single[0]!}${camelCaps[0]}`.toUpperCase();
  }
  return single.slice(0, 2).toUpperCase();
}

export function generatePixelFaviconSvg(name: string): string {
  const pal = getProjectEmblemPalette(name);
  const initials = getProjectInitials(name)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  const patternDots =
    pal.pattern === 0
      ? `<rect x="2" y="2" width="2" height="2" fill="${pal.accent}"/><rect x="12" y="12" width="2" height="2" fill="${pal.accent}"/>`
      : pal.pattern === 1
      ? `<rect x="2" y="2" width="12" height="1" fill="${pal.accent}"/><rect x="2" y="13" width="12" height="1" fill="${pal.accent}"/>`
      : pal.pattern === 2
      ? `<rect x="2" y="2" width="2" height="2" fill="${pal.accent}"/><rect x="12" y="2" width="2" height="2" fill="${pal.accent}"/>`
      : `<rect x="2" y="12" width="2" height="2" fill="${pal.accent}"/><rect x="12" y="12" width="2" height="2" fill="${pal.accent}"/>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect width="16" height="16" fill="#18181b"/><rect x="1" y="1" width="14" height="14" fill="${pal.bg}"/>${patternDots}<text x="8" y="10.6" text-anchor="middle" font-family="monospace" font-weight="900" font-size="6.4" fill="${pal.ink}">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function syncDocumentFavicon(
  projectName?: string | null,
  customFavicon?: string | null
): void {
  if (typeof document === "undefined") return;
  const href =
    customFavicon && customFavicon.trim()
      ? customFavicon.trim()
      : projectName
      ? generatePixelFaviconSvg(projectName)
      : "/brand/favicon.png";

  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "icon";
    document.head.appendChild(link);
  }
  if (link.getAttribute("href") !== href) {
    link.setAttribute("href", href);
    if (href.startsWith("data:image/svg+xml")) {
      link.type = "image/svg+xml";
    } else if (href.startsWith("data:image/png") || href.endsWith(".png")) {
      link.type = "image/png";
    }
  }
}

interface ProjectFaviconProps {
  name: string;
  favicon?: string | null;
  size?: number;
  className?: string;
}

export const ProjectFavicon: React.FC<ProjectFaviconProps> = ({
  name,
  favicon,
  size = 44,
  className = "",
}) => {
  const pal = useMemo(() => getProjectEmblemPalette(name), [name]);
  const initials = useMemo(() => getProjectInitials(name), [name]);
  const customHref = favicon?.trim() || "";
  const fontSize = Math.max(8, Math.round(size * 0.27));
  const pixelCorner = Math.max(4, Math.round(size * 0.14));

  return (
    <div
      style={{
        width: size,
        height: size,
        backgroundColor: customHref ? undefined : pal.bg,
      }}
      className={`relative shrink-0 overflow-hidden rounded-lg border-2 border-[#18181b] dark:border-white/25 shadow-[2px_2px_0px_#18181b] dark:shadow-[2px_2px_0px_#000] select-none flex items-center justify-center ${
        customHref ? "bg-[#f2f2ec] dark:bg-[#111116]" : ""
      } ${className}`}
      title={name}
    >
      {customHref ? (
        <img
          src={customHref}
          alt={`${name} icon`}
          className="w-full h-full object-cover pixel-art"
        />
      ) : (
        <>
          {/* Subtle 8-bit corner pixel accents */}
          <span
            style={{
              width: pixelCorner,
              height: pixelCorner,
              backgroundColor: pal.accent,
            }}
            className="absolute top-0.5 left-0.5 opacity-90"
          />
          <span
            style={{
              width: pixelCorner,
              height: pixelCorner,
              backgroundColor: pal.accent,
            }}
            className="absolute bottom-0.5 right-0.5 opacity-90"
          />
          {/* Top-right subtle checker sparkle */}
          {size >= 36 && (
            <span
              style={{
                width: Math.max(3, Math.round(pixelCorner * 0.7)),
                height: Math.max(3, Math.round(pixelCorner * 0.7)),
                backgroundColor: pal.accent,
              }}
              className="absolute top-1 right-1 opacity-45"
            />
          )}
          <span
            style={{ color: pal.ink, fontSize }}
            className="font-arcade font-bold leading-none tracking-tight relative z-10 drop-shadow-[1px_1px_0px_rgba(0,0,0,0.8)]"
          >
            {initials}
          </span>
        </>
      )}
    </div>
  );
};

export default ProjectFavicon;
