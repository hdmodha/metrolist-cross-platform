import React from 'react';
import type { MetrolistTrack } from '../data/track';
import { Artwork } from './Artwork';
import { CollectionArt, type CollectionKind } from './CollectionArt';
import { NavLink } from './NavLink';
import { PlayingBars } from './PlayingBars';
import type { ListStatus } from './SongList';
import { songButtonLabel } from './SongRow';

const TILE = 'w-full h-14 short:h-12 lg:h-16 flex items-center gap-2.5 lg:gap-3 pr-2.5 overflow-hidden rounded-md bg-white/8 hover:bg-white/15 text-left cursor-pointer focus-visible:outline-offset-[-2px]';
const ART = 'h-full aspect-square shrink-0';
const LABEL = 'min-w-0 flex-1 line-clamp-2 text-[13px] lg:text-[15px] font-bold leading-tight';

interface QuickTilesProps extends ListStatus {
  /** Collections with songs in them. */
  collections: Array<{ kind: CollectionKind; label: string }>;
  tracks: MetrolistTrack[];
  onPlay: (track: MetrolistTrack) => void;
}

/** The compact grid at the top of Home: your collections and the last songs, one tap away. */
export function QuickTiles({ collections, tracks, onPlay, activeTrackId, isPlaying, unplayableTracks }: QuickTilesProps) {
  return (
    <ul className="grid grid-cols-2 sm:grid-cols-4 gap-2 lg:gap-3">
      {collections.map(({ kind, label }) => (
        <li key={kind} className="min-w-0">
          <NavLink to={{ name: kind }} className={TILE}>
            <CollectionArt kind={kind} className={ART} />
            <span className={`${LABEL} text-white`}>{label}</span>
          </NavLink>
        </li>
      ))}
      {tracks.map((track) => {
        const isCurrent = track.id === activeTrackId;
        const reason = unplayableTracks[track.id];
        const label = songButtonLabel(track, isCurrent && isPlaying, reason);
        return (
          <li key={track.id} className="min-w-0">
            <button
              type="button"
              onClick={() => onPlay(track)}
              aria-label={label}
              title={reason ? label : undefined}
              aria-current={isCurrent ? 'true' : undefined}
              className={`${TILE} ${reason ? 'opacity-50' : ''}`}
            >
              <Artwork src={track.coverUrl} className={ART} />
              <span className={`song-title ${LABEL} ${isCurrent ? 'text-emerald-400' : 'text-white'}`}>{track.title}</span>
              {isCurrent && <PlayingBars playing={isPlaying} />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
