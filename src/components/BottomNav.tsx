import React from 'react';
import { motion } from 'framer-motion';
import type { NavTab } from '../types';
import { HistoryNavIcon, SettingsNavIcon, TodayNavIcon } from './Icons';
import { EASE_OUT_EXPO, TAP_SCALE } from '../motion/tokens';

interface BottomNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
}) => {
  const tabs: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'Today', icon: <TodayNavIcon className="w-[18px] h-[18px]" /> },
    { id: 'history', label: 'History', icon: <HistoryNavIcon className="w-[18px] h-[18px]" /> },
    { id: 'settings', label: 'Settings', icon: <SettingsNavIcon className="w-[18px] h-[18px]" /> },
  ];

  return (
    <nav
      aria-label="Primary navigation"
      className="shrink-0 relative z-30 w-full bg-[var(--bg)] border-t border-[var(--border)] grid grid-cols-3 pb-safe"
    >
      {tabs.map((tab) => {
        const active = activeTab === tab.id;
        return (
          <motion.button
            key={tab.id}
            type="button"
            whileTap={TAP_SCALE}
            onClick={() => onSelectTab(tab.id)}
            aria-current={active ? 'page' : undefined}
            className="bottom-nav-btn min-h-[52px] flex flex-col items-center justify-center gap-1 relative transition-colors duration-200"
            style={{
              color: active ? 'var(--fg)' : 'var(--fg-muted)',
            }}
          >
            {active && (
              <motion.span
                layoutId="bottom-nav-indicator"
                transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
                className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-[1.5px] bg-[var(--fg)]"
                aria-hidden="true"
              />
            )}
            {tab.icon}
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em]">
              {tab.label}
            </span>
          </motion.button>
        );
      })}
    </nav>
  );
};
