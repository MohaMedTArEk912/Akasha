import React, { HTMLAttributes, ReactNode, useState, useRef } from "react";

export interface PixelCardProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode;
  variant?: "glass" | "tinted" | "elevated" | "bubble";
  interactive?: boolean;
  className?: string;
}

/**
 * PixelCard — Pure Black & Eye-Friendly Cartridge White 8-Bit Card
 *
 * Inner flex container stretches cleanly (`h-full w-full flex flex-col`)
 * so card footers align flush without leaving wasted vertical voids.
 */
export const PixelCard: React.FC<PixelCardProps> = ({
  children,
  variant: _variant,
  interactive = true,
  className = "",
  style,
  onMouseMove,
  onMouseEnter,
  onMouseLeave,
  ...rest
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [mousePos, setMousePos] = useState({ x: 50, y: 50 });
  const [isHovered, setIsHovered] = useState(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (interactive && cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
      const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
      setMousePos({ x, y });
    }
    if (onMouseMove) onMouseMove(e);
  };

  const handleMouseEnter = (e: React.MouseEvent<HTMLDivElement>) => {
    setIsHovered(true);
    if (onMouseEnter) onMouseEnter(e);
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLDivElement>) => {
    setIsHovered(false);
    setMousePos({ x: 50, y: 50 });
    if (onMouseLeave) onMouseLeave(e);
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={style}
      className={`
        pixel-card-surface group relative rounded-[4px] overflow-hidden
        bg-[#f4f3eb] text-[#111114] border-2 border-[#18181b] shadow-[4px_4px_0px_#18181b]
        dark:bg-[#0e0e13]/95 dark:text-white dark:border-2 dark:border-white/20 dark:shadow-[4px_4px_0px_#000000]
        backdrop-blur-md
        transition-all duration-150 ease-out
        ${
          interactive
            ? "cursor-pointer hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5"
            : ""
        }
        ${className}
      `}
      {...rest}
    >
      {/* Reactive pointer sheen */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-200 z-0 opacity-20"
        style={{
          background: isHovered
            ? `radial-gradient(circle 220px at ${mousePos.x}% ${mousePos.y}%, var(--pixel-accent, #00f5d4) 0%, transparent 70%)`
            : undefined,
        }}
      />

      <div className="relative z-10 h-full w-full flex flex-col">{children}</div>
    </div>
  );
};

export default PixelCard;
