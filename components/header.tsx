"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import useSWR from "swr";
import { Search, X, LogOut, Play, Pause } from "lucide-react";
import { Input } from "@/components/ui/input";
import { SettingsSelector } from "./settings-selector";
import { useLanguage } from "@/lib/language-context";
import { DEFAULT_SITE_NAMES, type SiteNames } from "@/lib/i18n";

const fetchMusic = async (url: string): Promise<{ url: string | null }> => {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Failed to load background music");
  return response.json();
};

const fetchSiteNames = async (url: string): Promise<{ names: SiteNames }> => {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Failed to load website names");
  return response.json();
};

interface HeaderProps {
  variant?: "home" | "admin-login" | "admin";
  onLogout?: () => void;
  displayVoidIcon?: boolean;
  // Search props (only for home variant)
  searchQuery?: string;
  onSearchQueryChange?: (query: string) => void;
  onSearch?: (e: React.FormEvent) => void;
  onClearSearch?: () => void;
  isSearchOpen?: boolean;
  onSearchOpenChange?: (open: boolean) => void;
}

export function Header({
  variant = "home",
  onLogout,
  displayVoidIcon = false,
  searchQuery = "",
  onSearchQueryChange,
  onSearch,
  onClearSearch,
  isSearchOpen = false,
  onSearchOpenChange,
}: HeaderProps) {
  const { t, language } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const { data: music } = useSWR<{ url: string | null }>("/api/music", fetchMusic);
  const { data: siteNameData } = useSWR<{ names: SiteNames }>("/api/site-names", fetchSiteNames);
  const configuredSiteName = siteNameData?.names[language]?.trim() ?? "";
  const siteName = configuredSiteName || DEFAULT_SITE_NAMES[language];
  const musicUrl = music?.url;

  useEffect(() => {
    document.title = siteName;
  }, [siteName]);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio && musicUrl) {
      void audio.play().catch(() => setIsPlaying(false));
    }
  }, [musicUrl]);

  const toggleMusic = () => {
    const audio = audioRef.current;
    if (!audio || !musicUrl) return;
    if (audio.paused) {
      void audio.play().catch(() => setIsPlaying(false));
    } else {
      audio.pause();
    }
  };

  const handleTitleClick = () => {
    if (pathname === "/") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      router.push("/");
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch?.(e);
  };

  const handleCloseSearch = () => {
    onSearchOpenChange?.(false);
    onClearSearch?.();
  };

  const handleOpenSearch = () => {
    onSearchOpenChange?.(true);
  };

  return (
    <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-sm border-b border-border">
      <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
        {/* Site title / logo */}
        <button
          onClick={handleTitleClick}
          className={`flex items-center gap-2 select-none cursor-pointer ${variant === "home" && isSearchOpen ? "hidden sm:flex" : ""}`}
        >
          <img
            src="/icon-512.png"
            width={32}
            height={32}
            alt="Logo"
            className="select-none"
            draggable={false}
          />
          <h1 className="text-lg font-semibold text-foreground leading-none">
            {siteName || t("moments")}
          </h1>
        </button>

        {/* Right side buttons */}
        <div
          className={`flex items-center gap-2 ${variant === "home" && isSearchOpen ? "flex-1 sm:flex-none" : ""}`}
        >
          {musicUrl && (
            <button
              type="button"
              className="header-icon-btn"
              onClick={toggleMusic}
              title={isPlaying ? t("pauseBackgroundMusic") : t("playBackgroundMusic")}
              aria-label={isPlaying ? t("pauseBackgroundMusic") : t("playBackgroundMusic")}
              aria-pressed={isPlaying}
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
          )}
          <audio
            ref={audioRef}
            src={musicUrl ?? undefined}
            loop
            preload="auto"
            className="hidden"
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
          />
          <div className={isSearchOpen ? "hidden sm:block" : ""}>
            <SettingsSelector />
          </div>
          {/* Home variant: Settings, Search, Void */}
          {variant === "home" && (
            <>
              {isSearchOpen ? (
                <form
                  onSubmit={handleSearchSubmit}
                  className="flex items-center gap-2 flex-1 sm:flex-none"
                >
                  <Input
                    type="text"
                    placeholder={t("searchPosts")}
                    value={searchQuery}
                    onChange={(e) => onSearchQueryChange?.(e.target.value)}
                    className="flex-1 sm:w-56 h-8 text-sm"
                    autoFocus
                  />
                  <button type="submit" className="header-icon-btn">
                    <Search className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    className="header-icon-btn"
                    onClick={handleCloseSearch}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </form>
              ) : (
                <button className="header-icon-btn" onClick={handleOpenSearch}>
                  <Search className="h-4 w-4" />
                </button>
              )}
            </>
          )}

          {/* Admin variant: Logout button */}
          {variant === "admin" && (
            <button
              className="header-icon-btn"
              onClick={onLogout}
              title={t("logout")}
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}

          {displayVoidIcon && (
            <a
              href="https://void.jy-s.com/"
              target="_blank"
              rel="noopener noreferrer"
              className={`header-icon-btn void-icon-outer group ${variant === "home" && isSearchOpen ? "hidden sm:inline-flex" : "inline-flex"}`}
            >
              <img
                src="https://jy-s.com/wp-content/uploads/2025/01/damage-void-icon-2048x2048-jdl821dd.png"
                alt="Void"
                className="void-icon w-4 h-4 object-contain"
              />
            </a>
          )}
        </div>
      </div>
    </header>
  );
}
