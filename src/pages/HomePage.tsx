import React from 'react';
import { useAppActions } from '../app/AppActionsContext';
import { formatRoute } from '../app/router';
import { FEATURED_ARTISTS } from '../data/browse';
import type { MetrolistTrack } from '../data/track';
import { toMetrolistTrack } from '../player/playerCore';
import { QuickTiles } from '../components/QuickTiles';
import { Shelf } from '../components/Shelf';
import { SkeletonCards, SongCards, type ListStatus } from '../components/SongList';
import { greetingFor } from '../utils/greeting';
import type { InnerTubeParsedTrack } from '../utils/metrolistCore';
import { countRender } from '../utils/renderProbe';
import { usePlayFromList, usePlayOne } from './usePlayList';
import { usePopularTracks } from './usePopularTracks';

const MAX_SHELF_ITEMS = 12;
const MAX_ARTISTS = 6;
/** Tiles in the grid at the top: an even number, so two and four columns fill up. */
const QUICK_TILES = 8;

interface HomePageProps extends ListStatus {
  activeTrack: MetrolistTrack | null;
  recentTracks: MetrolistTrack[];
  likedTracks: MetrolistTrack[];
  hasDownloads: boolean;
  recommendations: InnerTubeParsedTrack[];
  isLoadingRecommendations: boolean;
}

/** The first credited artist ("A & B", "A, B", "A feat. B" → "A"), without regular expressions. */
function primaryArtist(artist: string): string {
  let cut = artist.length;
  for (const separator of [' & ', ', ', ' feat. ', ' ft. ', ' x ', ' • ']) {
    const at = artist.indexOf(separator);
    if (at > 0) cut = Math.min(cut, at);
  }
  return artist.slice(0, cut).trim();
}

interface ArtistItem {
  name: string;
  coverUrl: string;
}

const AVATAR_COLORS = ['from-rose-500 to-orange-400', 'from-indigo-500 to-sky-400', 'from-emerald-500 to-lime-400', 'from-fuchsia-500 to-pink-400', 'from-amber-500 to-yellow-300', 'from-violet-500 to-indigo-400'];

function colorFor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

const ArtistCard = React.memo(function ArtistCard({ artist }: { artist: ArtistItem }) {
  const { goToArtist } = useAppActions();
  return (
    <li className="w-32 sm:w-36 short:w-24 lg:w-44 shrink-0 snap-start lg:p-3 rounded-xl lg:hover:bg-white/5 transition-colors">
      <a
        href={formatRoute({ name: 'search', query: artist.name })}
        onClick={(e) => {
          if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          goToArtist(artist.name);
        }}
        className="block rounded-xl press"
      >
        {artist.coverUrl ? (
          <img src={artist.coverUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className="w-full aspect-square rounded-full object-cover bg-(--raised-solid)" />
        ) : (
          <span aria-hidden="true" className={`flex w-full aspect-square rounded-full bg-gradient-to-br ${colorFor(artist.name)} items-center justify-center text-4xl short:text-2xl font-display font-bold text-white/95`}>
            {artist.name.slice(0, 1)}
          </span>
        )}
        <span className="block mt-2 truncate text-sm font-semibold text-white text-center lg:text-left">{artist.name}</span>
        <span className="block text-[13px] text-zinc-400 text-center lg:text-left">Artist</span>
      </a>
    </li>
  );
});

export const HomePage = React.memo(function HomePage({
  activeTrack,
  recentTracks,
  likedTracks,
  hasDownloads,
  recommendations,
  isLoadingRecommendations,
  ...status
}: HomePageProps) {
  countRender('HomePage');
  const [greeting] = React.useState(() => greetingFor(new Date().getHours()));
  const popular = usePopularTracks(activeTrack === null);
  const playRecent = usePlayFromList(recentTracks, 'home');
  const playRecommendation = usePlayOne('radio');
  const playPopular = usePlayOne('home');

  const shelfSource = activeTrack ? recommendations : popular.tracks;
  const shelfTracks = React.useMemo(() => shelfSource.slice(0, MAX_SHELF_ITEMS).map(toMetrolistTrack), [shelfSource]);
  const shelfLoading = activeTrack ? isLoadingRecommendations && recommendations.length === 0 : popular.loading;

  // The grid shows the collections that hold songs, then the last songs; the shelf goes on from there
  const hasLiked = likedTracks.length > 0;
  const collections = React.useMemo(
    () => [
      ...(hasLiked ? [{ kind: 'liked' as const, label: 'Liked Songs' }] : []),
      ...(hasDownloads ? [{ kind: 'downloads' as const, label: 'Downloads' }] : []),
    ],
    [hasLiked, hasDownloads]
  );
  const quickTracks = recentTracks.slice(0, QUICK_TILES - collections.length);
  const earlierTracks = recentTracks.slice(quickTracks.length, quickTracks.length + MAX_SHELF_ITEMS);

  const artists = React.useMemo(() => {
    const byName = new Map<string, ArtistItem>();
    for (const track of [...recentTracks, ...likedTracks]) {
      const name = primaryArtist(track.artist);
      if (name && !byName.has(name.toLowerCase())) byName.set(name.toLowerCase(), { name, coverUrl: track.coverUrl });
      if (byName.size >= MAX_ARTISTS) break;
    }
    for (const name of FEATURED_ARTISTS) {
      if (byName.size >= MAX_ARTISTS) break;
      if (!byName.has(name.toLowerCase())) byName.set(name.toLowerCase(), { name, coverUrl: '' });
    }
    return [...byName.values()];
  }, [recentTracks, likedTracks]);

  return (
    <div className="page-tint space-y-8 short:space-y-6">
      <div className="space-y-4 short:space-y-3">
        <h1 className="text-2xl lg:text-[32px] font-bold tracking-tight text-white">{greeting}</h1>
        {collections.length + quickTracks.length > 0 && (
          <section aria-labelledby="home-quick">
            <h2 id="home-quick" className="sr-only">
              {quickTracks.length > 0 ? 'Recently played' : 'Your collections'}
            </h2>
            <QuickTiles collections={collections} tracks={quickTracks} onPlay={playRecent} {...status} />
          </section>
        )}
      </div>

      {earlierTracks.length > 0 && (
        <Shelf title="Jump back in" memoryId="recent">
          <SongCards tracks={earlierTracks} onPlay={playRecent} {...status} />
        </Shelf>
      )}

      <Shelf
        title={activeTrack ? activeTrack.title : 'Popular right now'}
        eyebrow={activeTrack ? 'Because you listened to' : undefined}
        busy={shelfLoading}
        memoryId="recommendations"
      >
        {shelfLoading || shelfTracks.length === 0 ? (
          <SkeletonCards />
        ) : (
          <SongCards tracks={shelfTracks} onPlay={activeTrack ? playRecommendation : playPopular} {...status} />
        )}
      </Shelf>

      <Shelf title="Artists" memoryId="artists">
        {artists.map((artist) => (
          <ArtistCard key={artist.name} artist={artist} />
        ))}
      </Shelf>
    </div>
  );
});
