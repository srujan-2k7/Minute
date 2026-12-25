import React from 'react';
import { motion } from 'framer-motion';
import type { AppSettings } from '../types';
import { SettingsList } from '../components/SettingsList';
import { SCREEN_VARIANTS } from '../motion/tokens';

interface SettingsScreenProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onExportData: () => void;
  onImportData: (jsonText: string) => { ok: boolean; message: string };
  onClearAllData: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  onUpdateSettings,
  onExportData,
  onImportData,
  onClearAllData,
}) => {
  return (
    <motion.div
      variants={SCREEN_VARIANTS}
      initial="initial"
      animate="animate"
      exit="exit"
      className="flex-1 flex flex-col pb-8"
    >
      <header className="px-6 pt-safe pb-4">
        <div className="text-[10px] font-extrabold uppercase tracking-[0.24em] text-[var(--fg-muted)] [font-stretch:112%]">
          Preferences
        </div>
        <h1 className="mt-1 font-display-wide text-[44px] leading-[0.92] uppercase text-[var(--fg)]">
          Settings
        </h1>
      </header>

      <main className="px-6">
        <SettingsList
          settings={settings}
          onUpdate={onUpdateSettings}
          onExportData={onExportData}
          onImportData={onImportData}
          onClearAllData={onClearAllData}
        />
      </main>
    </motion.div>
  );
};
