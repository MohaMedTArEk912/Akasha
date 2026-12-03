import React, { ButtonHTMLAttributes, ReactNode } from "react";

export interface PixelButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children?: ReactNode;
  icon?: ReactNode;
  variant?: "primary" | "secondary" | "subtle" | "active" | "danger";
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
  active?: boolean;
}

export const PixelButton: React.FC<PixelButtonProps> = ({
  children,
  icon,
  variant = "secondary",
  size = "md",
  className = "",
  active = false,
  disabled,
  ...rest
}) => {
  const sizeStyles = {
    xs: "px-2.5 py-1 text-xs gap-1.5",
    sm: "px-3.5 py-1.5 text-xs gap-2",
    md: "px-4 py-2 text-sm gap-2",
    lg: "px-6 py-2.5 text-base gap-3",
  }[size];

  const variantStyles = {
    primary:
      "bg-[#0f766e] hover:bg-[#0d9488] text-white border-2 border-[#18181b] dark:bg-[#00f5d4] dark:hover:bg-[#2dd4bf] dark:text-[#08080a] dark:border-[#00f5d4] shadow-[2px_2px_0px_#18181b] dark:shadow-[2px_2px_0px_#000000]",
    secondary:
      "bg-[#f4f3eb] hover:bg-[#e5e4da] text-[#111114] border-2 border-[#18181b] dark:bg-[#14141b] dark:hover:bg-[#1e1e28] dark:text-white dark:border-white/25 dark:hover:border-[#00f5d4]/60 shadow-[2px_2px_0px_#18181b] dark:shadow-[2px_2px_0px_#000000]",
    subtle:
      "bg-transparent hover:bg-black/5 dark:hover:bg-white/10 text-[#111114] dark:text-zinc-200 hover:text-black dark:hover:text-white border-2 border-transparent",
    active:
      "bg-[#4f46e5] text-white border-2 border-[#18181b] dark:bg-[#a78bfa] dark:text-[#08080a] dark:border-[#a78bfa] shadow-[2px_2px_0px_#18181b] dark:shadow-[2px_2px_0px_#000000]",
    danger:
      "bg-[#e11d48] hover:bg-[#be123c] text-white border-2 border-[#18181b] dark:bg-[#fb7185] dark:text-[#08080a] dark:border-[#fb7185] shadow-[2px_2px_0px_#18181b] dark:shadow-[2px_2px_0px_#000000]",
  }[active ? "active" : variant];

  return (
    <button
      disabled={disabled}
      className={`
        group relative inline-flex items-center justify-center rounded-[4px]
        font-pixel font-bold tracking-tight
        transition-all duration-150 ease-out
        hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-40 disabled:pointer-events-none
        select-none cursor-pointer
        ${sizeStyles}
        ${variantStyles}
        ${className}
      `}
      {...rest}
    >
      {icon && (
        <span className="flex-shrink-0 transition-transform group-hover:scale-105">
          {icon}
        </span>
      )}
      {children && <span>{children}</span>}
    </button>
  );
};

export default PixelButton;
