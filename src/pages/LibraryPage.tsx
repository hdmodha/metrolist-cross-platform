import React from 'react';
import { History } from 'lucide-react';
import { useAppActions } from '../app/AppActionsContext';
import { APP_VERSION } from '../appVersion';
import type { MetrolistTrack } from '../data/track';
import { CollectionArt, type CollectionKind } from '../components/CollectionArt';
import { EmptyState } from '../components/EmptyState';
import { NavLink } from '../components/NavLink';
import { songCount } from '../components/Sidebar';
import { SongList, type ListStatus } from '../components/SongList';
import { countRender } from '../utils/renderProbe';
import { usePlayFromList } from './usePlayList';

interface LibraryPageProps extends ListStatus {
  likedCount: number;
  downloadedCount: number;
  recentTracks: MetrolistTrack[];
}

/** How long the version must be pressed to open the hidden debug log. */
export const DEBUG_LONG_PRESS_MS = 800;

/** Your Library: Liked Songs and Downloads, then Recently played; the version at the bottom. */
export const LibraryPage = React.memo(function LibraryPage({ likedCount, downloadedCount, recentTracks, ...status }: LibraryPageProps) {
  countRender('LibraryPage');
  const { go } = useAppActions();
  const playRecent = usePlayFromList(recentTracks, 'library');
  // A long press on the version opens the hidden debug log (#/debug): no button in the normal UI
  const pressTimer = React.useRef<number | null>(null);
  const cancelPress = () => {
    if (pressTimer.current !== null) window.clearTimeout(pressTimer.current);
    pressTimer.current = null;
  };
  React.useEffect(() => cancelPress, []);
  const entries: Array<{ label: string; kind: CollectionKind; count: number }> = [
    { label: 'Liked Songs', kind: 'liked', count: likedCount },
    { label: 'Downloads', kind: 'downloads', count: downloadedCount },
  ];
  return (
    <div className="space-y-8 short:space-y-6">
      <h1 className="text-[28px] short:text-2xl lg:text-[32px] font-bold tracking-tight text-white">Your Library</h1>

      <ul className="-mx-2 grid grid-cols-1 sm:grid-cols-2 gap-1 sm:gap-2">
        {entries.map((entry) => (
          <li key={entry.label}>
            <NavLink to={{ name: entry.kind }} className="flex items-center gap-3 rounded-lg hover:bg-white/8 p-2">
              <CollectionArt kind={entry.kind} className="w-16 h-16 short:w-12 short:h-12 rounded" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-base font-semibold text-white">{entry.label}</span>
                <span className="block text-sm text-zinc-400">Playlist · {songCount(entry.count)}</span>
              </span>
            </NavLink>
          </li>
        ))}
      </ul>

      <section aria-labelledby="library-recent">
        <h2 id="library-recent" className="text-xl font-bold text-white mb-2">
          Recently played
        </h2>
        {recentTracks.length > 0 ? (
          <SongList label="Recently played" tracks={recentTracks} onPlay={playRecent} {...status} />
        ) : (
          <EmptyState
            icon={<History className="w-7 h-7" />}
            title="Nothing played yet"
            action={{ label: 'Find something to play', onClick: () => go({ name: 'search', query: '' }) }}
          >
            Songs you play show up here, so you can get back to them quickly.
          </EmptyState>
        )}
      </section>

      <p
        data-testid="app-version"
        className="pt-2 text-xs text-zinc-400 select-none [-webkit-touch-callout:none]"
        onPointerDown={() => {
          cancelPress();
          pressTimer.current = window.setTimeout(() => {
            pressTimer.current = null;
            go({ name: 'debug' });
          }, DEBUG_LONG_PRESS_MS);
        }}
        onPointerUp={cancelPress}
        onPointerLeave={cancelPress}
        onPointerCancel={cancelPress}
        onContextMenu={(e) => e.preventDefault()}
      >
        Metrolist {APP_VERSION}
      </p>
    </div>
  );
});
