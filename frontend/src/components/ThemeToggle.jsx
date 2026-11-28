import { useTheme } from "../context/ThemeContext.jsx";
import { Sun, Moon } from "./icons/LucideIcons.jsx";

const ThemeToggle = ({ compact = false, className = "" }) => {
  const { theme, setTheme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
        title={isDark ? "Switch to Light Theme" : "Switch to Dark Theme"}
        className={`p-2 rounded-xl border transition-colors ${
          isDark
            ? "bg-[#18251E] border-amber-400/30 text-amber-300 hover:bg-[#203128]"
            : "bg-stone-100 border-stone-200 text-stone-700 hover:bg-stone-200/80"
        } ${className}`}
      >
        {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Theme selector"
      className={`inline-flex items-center p-0.5 rounded-full border shadow-2xs transition-colors ${
        isDark
          ? "bg-[#101914] border-amber-400/25"
          : "bg-stone-100/90 border-stone-200"
      } ${className}`}
    >
      <button
        type="button"
        onClick={() => setTheme("light")}
        aria-pressed={!isDark}
        title="Light Theme"
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all ${
          !isDark
            ? "bg-white text-stone-900 shadow-xs"
            : "text-stone-400 hover:text-stone-200"
        }`}
      >
        <Sun className={`w-3 h-3 ${!isDark ? "text-amber-600" : ""}`} />
        <span>Light</span>
      </button>
      <button
        type="button"
        onClick={() => setTheme("dark")}
        aria-pressed={isDark}
        title="Dark Theme"
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all ${
          isDark
            ? "bg-emerald-900 text-amber-200 border border-amber-400/30 shadow-xs"
            : "text-stone-500 hover:text-stone-800"
        }`}
      >
        <Moon className={`w-3 h-3 ${isDark ? "text-amber-300" : ""}`} />
        <span>Dark</span>
      </button>
    </div>
  );
};

export default ThemeToggle;
