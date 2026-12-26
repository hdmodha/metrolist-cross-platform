import React from 'react';
import { Download, Heart } from 'lucide-react';

export type CollectionKind = 'liked' | 'downloads';

/** Tile and page-header colours per collection (Tailwind classes, kept literal so the build sees them). */
const LOOK: Record<CollectionKind, { tile: string; header: string }> = {
  liked: { tile: 'from-violet-600 to-rose-400', header: 'from-violet-800/80' },
  downloads: { tile: 'from-emerald-700 to-teal-400', header: 'from-emerald-800/80' },
};

export const collectionHeaderClass = (kind: CollectionKind) => LOOK[kind].header;

/** The coloured cover of Liked Songs / Downloads. The icon scales with the box; `className` sizes it. */
export function CollectionArt({ kind, className = '' }: { kind: CollectionKind; className?: string }) {
  const Icon = kind === 'liked' ? Heart : Download;
  return (
    <span aria-hidden="true" className={`flex items-center justify-center shrink-0 bg-gradient-to-br text-white ${LOOK[kind].tile} ${className}`}>
      <Icon className={`w-2/5 h-2/5 ${kind === 'liked' ? 'fill-current' : ''}`} />
    </span>
  );
}
