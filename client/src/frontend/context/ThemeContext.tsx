import React, { createContext, useContext, useEffect, useCallback, useMemo, useState, ReactNode } from "react";

export type Theme = "dark" | "light";
export type ThemePreference = "system" | "dark" | "light";
export type GlassMode = "pixel";

export type PixelBorderStyle =
    | "stepped-nes"
    | "double-arcade"
    | "dashed-blueprint"
    | "bevel-cartridge"
    | "neon-pixel-frame"
    | "checker-corner";

export interface PixelBorderDef {
    id: PixelBorderStyle;
    label: string;
    shortLabel: string;
}

export interface PixelSkinPalette {
    id: string;
    name: string;
    darkAccent: string;
    darkSecondary: string;
    lightAccent: string;
    lightSecondary: string;
}

export const PIXEL_BORDER_STYLES: PixelBorderDef[] = [
    { id: "stepped-nes", label: "Stepped NES Cartridge", shortLabel: "Stepped" },
    { id: "double-arcade", label: "Double Arcade Frame", shortLabel: "Double" },
    { id: "dashed-blueprint", label: "Dashed Blueprint", shortLabel: "Dashed" },
    { id: "bevel-cartridge", label: "Bevel 8-Bit Frame", shortLabel: "Bevel" },
    { id: "neon-pixel-frame", label: "Neon Dual Shadow", shortLabel: "Dual" },
    { id: "checker-corner", label: "Checker Corner Bracket", shortLabel: "Checker" },
];

export const PIXEL_SKIN_PALETTES: PixelSkinPalette[] = [
    { id: "cyber-mint", name: "Cyber Mint", darkAccent: "#00f5d4", darkSecondary: "#a78bfa", lightAccent: "#0f766e", lightSecondary: "#4f46e5" },
    { id: "arcade-magenta", name: "Arcade Magenta", darkAccent: "#ff4ecd", darkSecondary: "#00f5d4", lightAccent: "#be185d", lightSecondary: "#0f766e" },
    { id: "quest-gold", name: "Quest Gold", darkAccent: "#ffbe0b", darkSecondary: "#fb7185", lightAccent: "#b45309", lightSecondary: "#be123c" },
    { id: "pico-cobalt", name: "PICO Cobalt", darkAccent: "#38bdf8", darkSecondary: "#ffbe0b", lightAccent: "#1d4ed8", lightSecondary: "#b45309" },
    { id: "gameboy-matrix", name: "GameBoy Matrix", darkAccent: "#4ade80", darkSecondary: "#38bdf8", lightAccent: "#15803d", lightSecondary: "#0f766e" },
    { id: "nebula-violet", name: "Nebula Violet", darkAccent: "#a78bfa", darkSecondary: "#34d399", lightAccent: "#6d28d9", lightSecondary: "#0f766e" },
    { id: "sunset-pixel", name: "Sunset Pixel", darkAccent: "#fb923c", darkSecondary: "#f472b6", lightAccent: "#c2410c", lightSecondary: "#7e22ce" },
    { id: "crimson-laser", name: "Crimson Laser", darkAccent: "#fb7185", darkSecondary: "#ffbe0b", lightAccent: "#be123c", lightSecondary: "#1d4ed8" },
];

export interface ActivePixelSkin {
    paletteId: string;
    paletteName: string;
    borderStyle: PixelBorderStyle;
    borderLabel: string;
    accent: string;
    secondary: string;
    autoRandomize: boolean;
}

export interface ThemeContextValue {
    theme: Theme;
    themePreference: ThemePreference;
    isPixelBlack: boolean;
    isPixelWhite: boolean;
    pixelSkin: ActivePixelSkin;
    toggleTheme: () => void;
    setTheme: (theme: Theme) => void;
    setThemePreference: (pref: ThemePreference) => void;
    randomizePixelSkin: () => void;
    setAutoRandomizeSkin: (enabled: boolean) => void;
    setPixelBorderStyle: (style: PixelBorderStyle) => void;
    setPixelPalette: (paletteId: string) => void;
    glassMode: GlassMode;
    toggleGlassMode: () => void;
    setGlassMode: (mode: GlassMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

const THEME_PREF_STORAGE_KEY = "akasha-theme-preference";
const AUTO_RANDOMIZE_KEY = "akasha-auto-randomize-skin";
const LAST_SKIN_KEY = "akasha-last-skin-key";

function getSystemTheme(): Theme {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
        return "dark";
    }
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function getInitialPreference(): ThemePreference {
    if (typeof window === "undefined") return "system";
    try {
        const stored = localStorage.getItem(THEME_PREF_STORAGE_KEY);
        if (stored === "system" || stored === "dark" || stored === "light") {
            return stored;
        }
    } catch {
        // ignore storage errors
    }
    return "system";
}

function getInitialAutoRandomize(): boolean {
    if (typeof window === "undefined") return true;
    try {
        const stored = localStorage.getItem(AUTO_RANDOMIZE_KEY);
        if (stored === "false") return false;
    } catch {}
    return true;
}

function rollUniqueSkin(excludeKey?: string | null): { paletteId: string; borderStyle: PixelBorderStyle } {
    for (let attempt = 0; attempt < 16; attempt++) {
        const pal = PIXEL_SKIN_PALETTES[Math.floor(Math.random() * PIXEL_SKIN_PALETTES.length)]!;
        const brd = PIXEL_BORDER_STYLES[Math.floor(Math.random() * PIXEL_BORDER_STYLES.length)]!;
        const candidateKey = `${pal.id}:${brd.id}`;
        if (!excludeKey || candidateKey !== excludeKey) {
            return { paletteId: pal.id, borderStyle: brd.id };
        }
    }
    const fallbackPal = PIXEL_SKIN_PALETTES[0]!;
    const fallbackBrd = PIXEL_BORDER_STYLES[1]!;
    return { paletteId: fallbackPal.id, borderStyle: fallbackBrd.id };
}

function getInitialSkinSelection(): {
    autoRandomize: boolean;
    paletteId: string;
    borderStyle: PixelBorderStyle;
} {
    const autoRandomize = getInitialAutoRandomize();
    let lastKey: string | null = null;
    try {
        lastKey = localStorage.getItem(LAST_SKIN_KEY);
    } catch {}

    if (autoRandomize || !lastKey || !lastKey.includes(":")) {
        const rolled = rollUniqueSkin(lastKey);
        try {
            localStorage.setItem(LAST_SKIN_KEY, `${rolled.paletteId}:${rolled.borderStyle}`);
        } catch {}
        return { autoRandomize, ...rolled };
    }

    const [palId, brdId] = lastKey.split(":");
    const validPal = PIXEL_SKIN_PALETTES.some((p) => p.id === palId) ? palId! : PIXEL_SKIN_PALETTES[0]!.id;
    const validBrd = PIXEL_BORDER_STYLES.some((b) => b.id === brdId)
        ? (brdId as PixelBorderStyle)
        : PIXEL_BORDER_STYLES[0]!.id;
    return { autoRandomize, paletteId: validPal, borderStyle: validBrd };
}

interface ThemeProviderProps {
    children: ReactNode;
}

/**
 * ThemeProvider — System-first Pixel Black & Pixel White + Randomized 8-Bit Border Engine
 */
export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
    const [themePreference, setThemePreferenceState] = useState<ThemePreference>(getInitialPreference);
    const [systemTheme, setSystemTheme] = useState<Theme>(getSystemTheme);

    const initialSkin = useMemo(() => getInitialSkinSelection(), []);
    const [autoRandomize, setAutoRandomizeState] = useState<boolean>(initialSkin.autoRandomize);
    const [paletteId, setPaletteIdState] = useState<string>(initialSkin.paletteId);
    const [borderStyle, setBorderStyleState] = useState<PixelBorderStyle>(initialSkin.borderStyle);
    const glassMode: GlassMode = "pixel";

    useEffect(() => {
        if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
        const mql = window.matchMedia("(prefers-color-scheme: dark)");
        const handleChange = (e: MediaQueryListEvent) => {
            setSystemTheme(e.matches ? "dark" : "light");
        };
        setSystemTheme(mql.matches ? "dark" : "light");
        mql.addEventListener("change", handleChange);
        return () => mql.removeEventListener("change", handleChange);
    }, []);

    const theme: Theme = themePreference === "system" ? systemTheme : themePreference;

    const pixelSkin: ActivePixelSkin = useMemo(() => {
        const pal = PIXEL_SKIN_PALETTES.find((p) => p.id === paletteId) || PIXEL_SKIN_PALETTES[0]!;
        const brd = PIXEL_BORDER_STYLES.find((b) => b.id === borderStyle) || PIXEL_BORDER_STYLES[0]!;
        const isDark = theme === "dark";
        return {
            paletteId: pal.id,
            paletteName: pal.name,
            borderStyle: brd.id,
            borderLabel: brd.label,
            accent: isDark ? pal.darkAccent : pal.lightAccent,
            secondary: isDark ? pal.darkSecondary : pal.lightSecondary,
            autoRandomize,
        };
    }, [paletteId, borderStyle, theme, autoRandomize]);

    useEffect(() => {
        const root = document.documentElement;
        if (theme === "dark") {
            root.classList.add("dark");
            root.classList.remove("light");
            root.setAttribute("data-pixel-theme", "black");
        } else {
            root.classList.add("light");
            root.classList.remove("dark");
            root.setAttribute("data-pixel-theme", "white");
        }
        root.setAttribute("data-glass-mode", "pixel");
        root.setAttribute("data-pixel-border", pixelSkin.borderStyle);
        root.style.setProperty("--pixel-accent", pixelSkin.accent);
        root.style.setProperty("--pixel-secondary", pixelSkin.secondary);
        root.style.setProperty("--ide-accent", pixelSkin.accent);
        root.style.setProperty("--ide-primary", pixelSkin.accent);
        root.style.setProperty("--ide-border-strong", pixelSkin.accent);

        try {
            localStorage.setItem(THEME_PREF_STORAGE_KEY, themePreference);
            localStorage.setItem(AUTO_RANDOMIZE_KEY, String(autoRandomize));
            localStorage.setItem(LAST_SKIN_KEY, `${paletteId}:${borderStyle}`);
        } catch {
            // ignore storage errors
        }
    }, [theme, themePreference, pixelSkin, autoRandomize, paletteId, borderStyle]);

    const setThemePreference = useCallback((pref: ThemePreference) => {
        setThemePreferenceState(pref);
    }, []);

    const setTheme = useCallback((nextTheme: Theme) => {
        setThemePreferenceState(nextTheme);
    }, []);

    const toggleTheme = useCallback(() => {
        setThemePreferenceState((prev) => {
            const currentResolved = prev === "system" ? getSystemTheme() : prev;
            return currentResolved === "dark" ? "light" : "dark";
        });
    }, []);

    const randomizePixelSkin = useCallback(() => {
        const currentKey = `${paletteId}:${borderStyle}`;
        const rolled = rollUniqueSkin(currentKey);
        setPaletteIdState(rolled.paletteId);
        setBorderStyleState(rolled.borderStyle);
    }, [paletteId, borderStyle]);

    const setAutoRandomizeSkin = useCallback((enabled: boolean) => {
        setAutoRandomizeState(enabled);
    }, []);

    const setPixelBorderStyle = useCallback((style: PixelBorderStyle) => {
        setBorderStyleState(style);
    }, []);

    const setPixelPalette = useCallback((nextPaletteId: string) => {
        setPaletteIdState(nextPaletteId);
    }, []);

    const toggleGlassMode = useCallback(() => {}, []);
    const setGlassMode = useCallback((_mode: GlassMode) => {}, []);

    return (
        <ThemeContext.Provider
            value={{
                theme,
                themePreference,
                isPixelBlack: theme === "dark",
                isPixelWhite: theme === "light",
                pixelSkin,
                toggleTheme,
                setTheme,
                setThemePreference,
                randomizePixelSkin,
                setAutoRandomizeSkin,
                setPixelBorderStyle,
                setPixelPalette,
                glassMode,
                toggleGlassMode,
                setGlassMode,
            }}
        >
            {children}
        </ThemeContext.Provider>
    );
};

export function useTheme(): ThemeContextValue {
    const ctx = useContext(ThemeContext);
    if (!ctx) {
        throw new Error("useTheme must be used within a ThemeProvider");
    }
    return ctx;
}
