import React from 'react';
import { RiphahLogo } from '../common/RiphahLogo.js';
import { Badge } from '../ui/badge.js';
import { cn } from '../../utils/cn.js';

export interface HeroMetaItem {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
  highlight?: boolean;
}

export interface RoleWelcomeHeroProps {
  portalLabel: string;
  statusBadge?: React.ReactNode;
  title: React.ReactNode;
  subtitle: string;
  metaItems?: HeroMetaItem[];
  actions?: React.ReactNode;
  heroImageSrc?: string;
  heroImageAlt?: string;
  imageCaption?: string;
  className?: string;
}

export const RoleWelcomeHero: React.FC<RoleWelcomeHeroProps> = ({
  portalLabel,
  statusBadge,
  title,
  subtitle,
  metaItems = [],
  actions,
  heroImageSrc = '/images/riphah-hero.png',
  heroImageAlt = 'Riphah International University',
  imageCaption = 'Riphah International University',
  className,
}) => {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-3xl border border-amber-400/35 bg-gradient-to-br from-[#071D40] via-[#0B2A5B] to-[#05162E] p-6 text-white shadow-2xl sm:p-8 animate-fade-in dark:border-white/10 dark:from-[#161616] dark:via-[#111111] dark:to-[#0a0a0a] dark:shadow-none',
        className
      )}
    >
      <div className="pointer-events-none absolute -top-16 -right-16 h-60 w-60 rounded-full bg-amber-400/15 blur-3xl dark:bg-white/[0.04]" />

      <div className="relative z-10 grid grid-cols-1 items-center gap-6 md:grid-cols-12">
        <div className="space-y-4 md:col-span-8">
          <div className="flex flex-wrap items-center gap-2">
            <RiphahLogo variant="icon" size="sm" />
            <Badge
              variant="outline"
              className="border-amber-400/40 bg-slate-900/60 font-serif text-amber-300 dark:border-white/15 dark:bg-[#1a1a1a]"
            >
              {portalLabel}
            </Badge>
            {statusBadge}
          </div>

          <div>
            <h1 className="font-serif text-2xl font-black tracking-tight text-white dark:text-[#ededed] sm:text-3xl lg:text-4xl">
              {title}
            </h1>
            <p className="mt-1 font-serif text-xs italic text-slate-200 dark:text-[#a1a1aa] sm:text-sm">
              {subtitle}
            </p>
          </div>

          {metaItems.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-200 dark:text-[#d4d4d8]">
              {metaItems.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/35 px-3 py-1.5 dark:border-white/10 dark:bg-[#1a1a1a]"
                >
                  <span className="text-slate-400 dark:text-[#a1a1aa]">{item.label}:</span>
                  <span
                    className={cn(
                      item.mono && 'font-mono',
                      item.highlight ? 'font-bold text-amber-300' : 'text-slate-200 dark:text-[#ededed]'
                    )}
                  >
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          )}

          {actions && <div className="flex flex-wrap gap-2.5 pt-2">{actions}</div>}
        </div>

        <div className="flex justify-center md:col-span-4 md:justify-end">
          <div className="group relative w-full max-w-[280px]">
            <div className="pointer-events-none absolute -inset-1 rounded-2xl bg-gradient-to-r from-amber-400/30 to-amber-500/10 opacity-75 blur-md transition duration-300 group-hover:opacity-100 dark:from-white/10 dark:to-white/5" />
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border-2 border-amber-400/50 bg-[#071D40] shadow-xl transition-all duration-500 ease-out group-hover:scale-[1.03] dark:border-white/15 dark:bg-[#1a1a1a] dark:shadow-none">
              <img
                src={heroImageSrc}
                alt={heroImageAlt}
                className="h-full w-full object-cover object-top opacity-100"
              />
              {imageCaption && (
                <div className="absolute right-2 bottom-2 left-2 rounded-lg border border-amber-400/30 bg-slate-950/80 px-2 py-1 text-center backdrop-blur-md dark:border-white/15 dark:bg-black/80">
                  <span className="font-serif text-[10px] font-bold text-amber-300">
                    {imageCaption}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
