import { EmptyState } from "@/components/common/empty-state";
import { PathImportForm } from "@/components/forms/path-import-form";
import type { MusicTrack } from "@/lib/db-schema";
import { formatDuration } from "@/lib/format";

import { importMusicAction } from "../actions";
import { MusicTrackRow } from "./music-track-row";

interface MusicLibraryProps {
  tracks: MusicTrack[];
  musicDir: string;
}

function describeTrack(track: MusicTrack): string {
  const bpm = track.beatGrid
    ? `${Math.round(track.beatGrid.bpm)} BPM`
    : track.analysisError
      ? "beat detection failed"
      : "finding the beat...";
  return `${formatDuration(track.durationSec)} · ${bpm}`;
}

export function MusicLibrary({ tracks, musicDir }: MusicLibraryProps) {
  return (
    <div className="space-y-3">
      <PathImportForm action={importMusicAction} placeholder="/Volumes/Footage/Artlist" noun="Music" />
      <p className="text-xs text-muted">
        Paste a track or folder path, or drop files into <code className="text-secondary">{musicDir}</code>. Files are
        never copied. Use only music you hold a licence for.
      </p>
      {tracks.length === 0 ? (
        <EmptyState title="No music yet" description="Paste a track or folder path, or drop licensed tracks into the music folder." />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {tracks.map((track) => (
            <MusicTrackRow
              key={track.id}
              id={track.id}
              title={track.title}
              details={describeTrack(track)}
              error={track.analysisError}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
