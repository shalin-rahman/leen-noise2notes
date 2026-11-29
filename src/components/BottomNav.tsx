/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Library, Music4, Guitar, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { SAMPLE_SONGS } from '../musicology/songDatabase';

export type StudioTab = 'discover' | 'transcriber' | 'guitar' | 'raga' | 'tools';

interface BottomNavProps {
  activeTab: StudioTab;
  onSelectTab: (tab: StudioTab) => void;
}

const NAV_ITEMS: {
  id: StudioTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}[] = [
  { id: 'discover', label: 'Songs', icon: Library, badge: String(SAMPLE_SONGS.length) },
  { id: 'transcriber', label: 'Studio', icon: Music4 },
  { id: 'guitar', label: 'Guitar', icon: Guitar },
  { id: 'raga', label: 'Raga', icon: ShieldCheck },
  { id: 'tools', label: 'Tools', icon: SlidersHorizontal },
];

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onSelectTab }) => {
  return (
    <nav
      aria-label="Studio sections"
      className="fixed bottom-0 inset-x-0 z-40 border-t border-stone-800/90 bg-stone-950/95 backdrop-blur-md shadow-[0_-8px_30px_rgba(0,0,0,0.6)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="max-w-3xl mx-auto px-1.5 sm:px-4 grid grid-cols-5 gap-1 py-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl transition-all min-h-[52px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                isActive
                  ? 'bg-amber-500/15 text-amber-400 font-bold'
                  : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900/70'
              }`}
            >
              {isActive && (
                <span className="absolute top-0.5 w-6 h-0.5 rounded-full bg-amber-400" />
              )}
              <div className="relative">
                <Icon className={`w-[18px] h-[18px] ${isActive ? 'text-amber-400' : ''}`} />
                {item.badge && (
                  <span
                    className={`absolute -top-1.5 -right-3 text-[9px] font-mono tabular-nums px-1 rounded leading-tight ${
                      isActive
                        ? 'bg-amber-500 text-stone-950 font-black'
                        : 'bg-stone-800 text-stone-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="text-[11px] leading-tight tracking-tight truncate max-w-full">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
