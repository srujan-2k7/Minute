import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { AudioTrack, SynthPreset } from '../types';
import {
  BUILTIN_SYNTH_TRACKS,
  SynthSoundscape,
} from '../native/offlineAudioEngine';
import {
  deleteLocalAudio,
  listLocalAudio,
  probeAudioDuration,
  saveLocalAudio,
  updateLocalAudioLiked,
} from '../storage/audioDb';
import { formatDurationMMSS, makeId } from '../utils/time';
import {
  HeartIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PrevIcon,
  QueueIcon,
  RepeatIcon,
  ShuffleIcon,
  TrashIcon,
  UploadAudioIcon,
} from './Icons';
import { EASE_OUT_EXPO, TAP_SCALE } from '../motion/tokens';

const LIKED_SYNTH_KEY = 'focus_audio_liked_synth_v1';
const LAST_TRACK_KEY = 'focus_audio_last_track_v1';
const MUSIC_PREFS_KEY = 'minute_music_prefs_v1';
type RepeatMode = 'off' | 'all' | 'one';

function loadLikedSynthIds(): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(LIKED_SYNTH_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function saveLikedSynthIds(map: Record<string, boolean>): void {
  try {
    window.localStorage.setItem(LIKED_SYNTH_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

const WaveformArtwork: React.FC<{
  isPlaying: boolean;
  seed: string;
}> = ({ isPlaying, seed }) => {
  const paths = useMemo(() => {
    const seedNum = seed
      .split('')
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

    const rows = 9;
    return Array.from({ length: rows }, (_, row) => {
      const yBase = 18 + row * 7.2;
      const pts: string[] = [];
      const steps = 16;
      for (let i = 0; i <= steps; i++) {
        const x = 14 + (i / steps) * 52;
        const centerDist = Math.abs(i - steps / 2) / (steps / 2);
        const envelope = Math.max(0.15, 1 - centerDist * centerDist);
        const wave =
          Math.sin(i * 0.95 + row * 0.8 + seedNum * 0.13) * 2.1 +
          Math.cos(i * 1.9 - row * 1.2 + seedNum * 0.07) * 1.1;
        const y = yBase + wave * envelope;
        pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`);
      }
      return pts.join(' ');
    });
  }, [seed]);

  return (
    <motion.svg
      key={seed}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
      viewBox="0 0 80 96"
      fill="none"
      className="w-[74%] h-[82%] text-[#F7F6F3]"
      aria-hidden="true"
    >
      {paths.map((d, i) => (
        <path
          key={i}
          d={d}
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="square"
          className={isPlaying ? 'animate-wave-line' : ''}
          style={
            isPlaying
              ? { animationDelay: `${(i * 160) % 1200}ms` }
              : { opacity: 0.92 }
          }
        />
      ))}
    </motion.svg>
  );
};

interface FocusMusicPlayerProps {
  activeSessionRunning?: boolean;
  variant?: 'full' | 'mini';
}

export const FocusMusicPlayer: React.FC<FocusMusicPlayerProps> = React.memo(({
  activeSessionRunning = true,
  variant = 'full',
}) => {
  const [tracks, setTracks] = useState<AudioTrack[]>(() => {
    const likedMap = loadLikedSynthIds();
    return BUILTIN_SYNTH_TRACKS.map((t) => ({
      ...t,
      liked: Boolean(likedMap[t.id]),
    }));
  });
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>(() => { try { const r = JSON.parse(localStorage.getItem(MUSIC_PREFS_KEY) || '{}').repeat; return r === 'off' || r === 'one' ? r : 'all'; } catch { return 'all'; } });
  const [shuffle, setShuffle] = useState<boolean>(() => { try { return Boolean(JSON.parse(localStorage.getItem(MUSIC_PREFS_KEY) || '{}').shuffle); } catch { return false; } });
  const [queueOpen, setQueueOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(BUILTIN_SYNTH_TRACKS[0].durationSeconds);
  const [importNote, setImportNote] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const localBlobsRef = useRef<Map<string, Blob>>(new Map());
  const activeUrlRef = useRef<string | null>(null);
  const synthRef = useRef<SynthSoundscape | null>(null);
  const trackTickRef = useRef<number | null>(null);
  const scrubberRef = useRef<HTMLDivElement | null>(null);
  const tracksRef = useRef<AudioTrack[]>(tracks);
  const currentIndexRef = useRef(0);
  const repeatRef = useRef<RepeatMode>(repeatMode);
  const shuffleRef = useRef(shuffle);
  const isPlayingRef = useRef(false);
  tracksRef.current = tracks; currentIndexRef.current = currentIndex; repeatRef.current = repeatMode; shuffleRef.current = shuffle; isPlayingRef.current = isPlaying;
  useEffect(() => { try { localStorage.setItem(MUSIC_PREFS_KEY, JSON.stringify({ repeat: repeatMode, shuffle })); } catch {} }, [repeatMode, shuffle]);

  const currentTrack = tracks[currentIndex] ?? tracks[0];

  const stopAllAudio = useCallback(() => {
    if (synthRef.current) synthRef.current.stop();
    if (audioElRef.current) audioElRef.current.pause();
    if (trackTickRef.current !== null) {
      window.clearInterval(trackTickRef.current);
      trackTickRef.current = null;
    }
  }, []);

  const pickNextIndex = useCallback((fromIndex: number, list: AudioTrack[]): number => {
    if (list.length <= 1) return 0;
    if (shuffleRef.current) { let n = fromIndex; while (n === fromIndex) n = Math.floor(Math.random() * list.length); return n; }
    return (fromIndex + 1) % list.length;
  }, []);

  useEffect(() => {
    let mounted = true;
    synthRef.current = new SynthSoundscape();
    audioElRef.current = new Audio();

    listLocalAudio().then((stored) => {
      if (!mounted) return;
      const likedMap = loadLikedSynthIds();
      const synthList: AudioTrack[] = BUILTIN_SYNTH_TRACKS.map((t) => ({
        ...t,
        liked: Boolean(likedMap[t.id]),
      }));

      const localList: AudioTrack[] = stored.map((row) => {
        localBlobsRef.current.set(row.id, row.blob);
        return {
          id: row.id,
          title: row.title,
          artist: row.artist,
          source: 'local',
          durationSeconds: row.durationSeconds || 180,
          liked: row.liked,
          addedAt: row.addedAt,
        };
      });

      const merged = [...localList, ...synthList];
      setTracks((prev) => { const extra = prev.filter((t) => t.source === 'local' && !merged.some((m) => m.id === t.id)); return [...extra, ...merged]; });
      setLoaded(true);

      try {
        const lastId = window.localStorage.getItem(LAST_TRACK_KEY);
        const foundIdx = lastId ? merged.findIndex((t) => t.id === lastId) : -1;
        if (foundIdx >= 0) {
          setCurrentIndex(foundIdx);
          setDuration(merged[foundIdx].durationSeconds);
        } else if (localList.length > 0) {
          setCurrentIndex(0);
          setDuration(localList[0].durationSeconds);
        }
      } catch {
        // Ignore
      }
    }).catch(() => setLoaded(true));

    return () => {
      mounted = false;
      stopAllAudio();
      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current);
        activeUrlRef.current = null;
      }
    };
  }, [stopAllAudio]);

  useEffect(() => {
    if (!currentTrack || !loaded) return;
    try {
      window.localStorage.setItem(LAST_TRACK_KEY, currentTrack.id);
    } catch {
      // Ignore
    }
  }, [currentTrack, loaded]);

  useEffect(() => {
    if (!importNote) return;
    const t = window.setTimeout(() => setImportNote(null), 2200);
    return () => window.clearTimeout(t);
  }, [importNote]);

  const startTrackPlayback = useCallback(
    (track: AudioTrack, startAtSeconds = 0) => {
      stopAllAudio();
      setDuration(track.durationSeconds || 180);

      if (track.source === 'synth') {
        const preset: SynthPreset = track.preset ?? 'rain';
        synthRef.current?.start(preset);
        setCurrentTime(startAtSeconds);
        setIsPlaying(true);

        const startedWall = Date.now() - startAtSeconds * 1000;
        trackTickRef.current = window.setInterval(() => {
          const elapsed = (Date.now() - startedWall) / 1000;
          const total = track.durationSeconds || 300;
          if (elapsed >= total) {
            if (repeatRef.current === 'one') {
              setCurrentTime(0); startTrackPlayback(track, 0);
            } else if (repeatRef.current === 'all' || tracksRef.current.findIndex((t) => t.id === track.id) < tracksRef.current.length - 1) {
              const list = tracksRef.current; const idx = list.findIndex((t) => t.id === track.id);
              const nextIdx = pickNextIndex(idx, list); setCurrentIndex(nextIdx); setCurrentTime(0); startTrackPlayback(list[nextIdx], 0);
            } else { stopAllAudio(); setIsPlaying(false); setCurrentTime(0); }
          } else {
            setCurrentTime(elapsed);
          }
        }, 250);
        return;
      }

      const blob = localBlobsRef.current.get(track.id);
      const audio = audioElRef.current;
      if (!blob || !audio) {
        setIsPlaying(false);
        return;
      }

      if (activeUrlRef.current) URL.revokeObjectURL(activeUrlRef.current);
      const url = URL.createObjectURL(blob);
      activeUrlRef.current = url;
      audio.src = url;
      audio.loop = repeatRef.current === 'one';

      audio.onloadedmetadata = () => {
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          setDuration(audio.duration);
        }
        if (startAtSeconds > 0 && startAtSeconds < audio.duration) {
          audio.currentTime = startAtSeconds;
        }
      };

      audio.ontimeupdate = () => {
        setCurrentTime(audio.currentTime);
      };

      audio.onended = () => {
        if (repeatRef.current === 'one') return;
        const list = tracksRef.current; const idx = list.findIndex((t) => t.id === track.id);
        if (repeatRef.current === 'off' && !shuffleRef.current && idx >= list.length - 1) { setIsPlaying(false); setCurrentTime(0); return; }
        const nextIdx = pickNextIndex(idx, list); setCurrentIndex(nextIdx); setCurrentTime(0); startTrackPlayback(list[nextIdx], 0);
      };

      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    },
    [pickNextIndex, stopAllAudio]
  );

  useEffect(() => {
    if (audioElRef.current) audioElRef.current.loop = repeatMode === 'one';
  }, [repeatMode]);

  useEffect(() => {
    if (!activeSessionRunning && isPlaying) {
      stopAllAudio();
      setIsPlaying(false);
    }
  }, [activeSessionRunning, isPlaying, stopAllAudio]);

  const handleTogglePlay = () => {
    if (!currentTrack) return;
    if (isPlaying) {
      stopAllAudio();
      setIsPlaying(false);
    } else {
      const restartPos =
        currentTime >= (duration || currentTrack.durationSeconds) - 1
          ? 0
          : currentTime;
      startTrackPlayback(currentTrack, restartPos);
    }
  };

  const handlePrev = () => {
    if (tracks.length === 0) return;
    if (currentTime > 4) {
      setCurrentTime(0);
      if (isPlaying) startTrackPlayback(currentTrack, 0);
      return;
    }
    const nextIdx = (currentIndex - 1 + tracks.length) % tracks.length;
    setCurrentIndex(nextIdx);
    setCurrentTime(0);
    setDuration(tracks[nextIdx].durationSeconds);
    if (isPlaying) startTrackPlayback(tracks[nextIdx], 0);
  };

  const handleNext = () => {
    if (tracks.length === 0) return;
    const nextIdx = pickNextIndex(currentIndex, tracks);
    setCurrentIndex(nextIdx);
    setCurrentTime(0);
    setDuration(tracks[nextIdx].durationSeconds);
    if (isPlaying) startTrackPlayback(tracks[nextIdx], 0);
  };

  const handleToggleLike = () => {
    if (!currentTrack) return;
    const nextLiked = !currentTrack.liked;
    setTracks((prev) =>
      prev.map((t) => (t.id === currentTrack.id ? { ...t, liked: nextLiked } : t))
    );
    if (currentTrack.source === 'synth') {
      const map = loadLikedSynthIds();
      map[currentTrack.id] = nextLiked;
      saveLikedSynthIds(map);
    } else {
      updateLocalAudioLiked(currentTrack.id, nextLiked);
    }
  };

  const handleSeek = (clientX: number) => {
    const bar = scrubberRef.current;
    if (!bar || duration <= 0) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const targetSec = ratio * duration;
    setCurrentTime(targetSec);

    if (currentTrack.source === 'local' && audioElRef.current) {
      audioElRef.current.currentTime = targetSec;
    } else if (isPlaying) {
      startTrackPlayback(currentTrack, targetSec);
    }
  };

  const handleImportFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    const addedTracks: AudioTrack[] = []; let rejected = 0;
    for (const [fileIdx, file] of files.entries()) {
      if (!(file.type.startsWith('audio/') || /\.(mp3|m4a|wav|ogg|flac|aac)$/i.test(file.name))) { rejected++; continue; }
      const cleanName = file.name.replace(/\.[^/.]+$/, '').trim() || 'Offline Track';
      const dash = cleanName.indexOf(' - ');
      const maybeArtist = dash > 0 ? cleanName.slice(0, dash) : 'Local File';
      const maybeTitle = dash > 0 ? cleanName.slice(dash + 3) : cleanName;

      const id = makeId('local_audio');
      const dur = await probeAudioDuration(file);
      if (!dur) { rejected++; continue; }
      const record = {
        id,
        title: maybeTitle.trim(),
        artist: maybeArtist.trim(),
        mimeType: file.type || 'audio/mpeg',
        durationSeconds: dur,
        addedAt: Date.now() + fileIdx,
        liked: false,
        blob: file,
      };

      try { await saveLocalAudio(record); } catch { rejected++; continue; }

      localBlobsRef.current.set(id, file);
      addedTracks.push({
        id,
        title: record.title,
        artist: record.artist,
        source: 'local',
        durationSeconds: record.durationSeconds,
        liked: false,
        addedAt: record.addedAt,
      });
    }

    if (addedTracks.length > 0) {
      const wasPlaying = isPlayingRef.current;
      const insertAt = tracksRef.current.findIndex((t) => t.source === 'synth');
      const at = insertAt === -1 ? tracksRef.current.length : insertAt;
      setTracks((prev) => [...prev.slice(0, at), ...addedTracks, ...prev.slice(at)]);
      setCurrentIndex(at);
      setCurrentTime(0);
      setDuration(addedTracks[0].durationSeconds);
      setImportNote(`Added ${addedTracks.length} to queue${rejected ? `, ${rejected} skipped` : ''}`);
      if (wasPlaying) startTrackPlayback(addedTracks[0], 0);
    } else if (rejected > 0) {
      setImportNote('No playable audio files found');
    }
  };

  const handleDeleteCurrentLocal = async () => {
    if (!currentTrack || currentTrack.source !== 'local') return;
    stopAllAudio();
    setIsPlaying(false);
    localBlobsRef.current.delete(currentTrack.id);
    await deleteLocalAudio(currentTrack.id);

    setTracks((prev) => {
      const remaining = prev.filter((t) => t.id !== currentTrack.id);
      const safeNext = remaining.length > 0 ? remaining : BUILTIN_SYNTH_TRACKS;
      setCurrentIndex(0);
      setCurrentTime(0);
      setDuration(safeNext[0].durationSeconds);
      return safeNext;
    });
  };

  const handleSelectTrack = (idx: number) => { setCurrentIndex(idx); setCurrentTime(0); setDuration(tracks[idx].durationSeconds); startTrackPlayback(tracks[idx], 0); };
  const handleMoveTrack = (idx: number, dir: -1 | 1) => {
    const target = idx + dir; if (target < 0 || target >= tracks.length) return;
    const next = [...tracks]; const [item] = next.splice(idx, 1); next.splice(target, 0, item); setTracks(next);
    if (currentIndex === idx) setCurrentIndex(target); else if (currentIndex === target) setCurrentIndex(idx);
  };
  const handleDeleteTrack = async (track: AudioTrack) => {
    if (track.source !== 'local') return;
    const idx = tracks.findIndex((t) => t.id === track.id);
    const wasCurrent = idx === currentIndex; const wasPlaying = isPlayingRef.current;
    if (wasCurrent) { stopAllAudio(); setIsPlaying(false); }
    localBlobsRef.current.delete(track.id); await deleteLocalAudio(track.id);
    const remaining = tracks.filter((t) => t.id !== track.id);
    const safe = remaining.length ? remaining : BUILTIN_SYNTH_TRACKS;
    setTracks(safe);
    const nextIdx = wasCurrent ? Math.min(idx, safe.length - 1) : currentIndex > idx ? currentIndex - 1 : currentIndex;
    setCurrentIndex(nextIdx); if (wasCurrent) { setCurrentTime(0); setDuration(safe[nextIdx].durationSeconds); if (wasPlaying) startTrackPlayback(safe[nextIdx], 0); }
  };
  const progress =
    duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;

  // v1.0.5 landscape mini player: small artwork, title, prev/play/next only.
  if (variant === 'mini') {
    return (
      <div
        className="w-full max-w-[300px] border border-[var(--border)] bg-[var(--bg)] flex items-stretch overflow-hidden"
        aria-label="Offline focus music player"
      >
        <div className="w-[56px] shrink-0 bg-[#141413] dark:bg-[#1E1E1C] border-r border-[var(--border)] flex items-center justify-center select-none">
          <WaveformArtwork isPlaying={isPlaying} seed={currentTrack?.id ?? 'focus'} />
        </div>
        <div className="flex-1 min-w-0 px-3 py-2 flex flex-col justify-center gap-1">
          <div className="min-w-0">
            <div className="text-[13px] font-bold tracking-[-0.02em] leading-tight text-[var(--fg)] truncate">
              {currentTrack?.title ?? 'Soft Rain'}
            </div>
            <div className="text-[10px] text-[var(--fg-secondary)] truncate">
              {importNote ?? currentTrack?.artist ?? 'Offline Ambient'}
            </div>
          </div>
          <div className="flex items-center gap-1 -ml-1.5">
            <motion.button type="button" whileTap={{ scale: 0.9 }} onClick={handlePrev} aria-label="Previous track" className="min-w-[32px] min-h-[30px] flex items-center justify-center text-[var(--fg)] hover:opacity-65 transition-opacity duration-200">
              <PrevIcon className="w-[12px] h-[12px]" />
            </motion.button>
            <motion.button type="button" whileTap={{ scale: 0.88 }} onClick={handleTogglePlay} aria-label={isPlaying ? 'Pause audio' : 'Play audio'} className="min-w-[36px] min-h-[30px] flex items-center justify-center text-[var(--fg)] hover:opacity-65 transition-opacity duration-200">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span key={isPlaying ? 'pause' : 'play'} initial={{ opacity: 0, scale: 0.78 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.78 }} transition={{ duration: 0.16, ease: EASE_OUT_EXPO }} className="inline-flex items-center justify-center">
                  {isPlaying ? <PauseIcon className="w-[14px] h-[14px]" /> : <PlayIcon className="w-[14px] h-[14px]" />}
                </motion.span>
              </AnimatePresence>
            </motion.button>
            <motion.button type="button" whileTap={{ scale: 0.9 }} onClick={handleNext} aria-label="Next track" className="min-w-[32px] min-h-[30px] flex items-center justify-center text-[var(--fg)] hover:opacity-65 transition-opacity duration-200">
              <NextIcon className="w-[12px] h-[12px]" />
            </motion.button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
    <div
      className="w-full border border-[var(--border)] bg-[var(--bg)] rounded-none flex items-stretch overflow-hidden"
      aria-label="Offline focus music player"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        multiple
        onChange={handleImportFiles}
        className="hidden"
        aria-hidden="true"
      />

      {/* Left sharp matte black square waveform artwork */}
      <div className="w-[100px] sm:w-[108px] shrink-0 bg-[#141413] dark:bg-[#1E1E1C] border-r border-[var(--border)] flex items-center justify-center relative select-none">
        <WaveformArtwork isPlaying={isPlaying} seed={currentTrack?.id ?? 'focus'} />
      </div>

      {/* Right panel */}
      <div className="flex-1 min-w-0 px-3.5 py-2.5 flex flex-col justify-between gap-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={currentTrack?.id ?? 'none'}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
              >
                <div className="text-[14px] font-bold tracking-[-0.02em] leading-tight text-[var(--fg)] truncate">
                  {currentTrack?.title ?? 'Soft Rain'}
                </div>
                <div className="mt-0.5 text-[11px] text-[var(--fg-secondary)] truncate">
                  {importNote ?? currentTrack?.artist ?? 'Offline Ambient'}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="flex items-center -mr-1.5 -mt-1 shrink-0">
            {currentTrack?.source === 'local' && (
              <motion.button
                type="button"
                whileTap={TAP_SCALE}
                onClick={handleDeleteCurrentLocal}
                aria-label={`Remove local track "${currentTrack.title}"`}
                title="Remove track"
                className="min-w-[30px] min-h-[30px] flex items-center justify-center text-[var(--fg-muted)] hover:text-[var(--accent)] transition-colors duration-200"
              >
                <TrashIcon className="w-3.5 h-3.5" />
              </motion.button>
            )}
            <motion.button
              type="button"
              whileTap={TAP_SCALE}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Import offline audio files"
              title="Add local audio (.mp3, .wav, .m4a)"
              className="min-w-[32px] min-h-[32px] flex items-center justify-center text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors duration-200"
            >
              <UploadAudioIcon className="w-3.5 h-3.5" />
            </motion.button>
          </div>
        </div>

        {/* Pure transform scrubber + gliding accent square dot */}
        <div className="flex items-center gap-2.5">
          <div
            ref={scrubberRef}
            role="slider"
            tabIndex={0}
            aria-label="Track progress"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(currentTime)}
            onClick={(e) => handleSeek(e.clientX)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') {
                e.preventDefault();
                const next = Math.min(duration, currentTime + 10);
                setCurrentTime(next);
                if (currentTrack.source === 'local' && audioElRef.current) {
                  audioElRef.current.currentTime = next;
                } else if (isPlaying) {
                  startTrackPlayback(currentTrack, next);
                }
              } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                const prev = Math.max(0, currentTime - 10);
                setCurrentTime(prev);
                if (currentTrack.source === 'local' && audioElRef.current) {
                  audioElRef.current.currentTime = prev;
                } else if (isPlaying) {
                  startTrackPlayback(currentTrack, prev);
                }
              }
            }}
            className="relative flex-1 h-[20px] flex items-center cursor-pointer select-none"
          >
            <div className="w-full h-[1.5px] bg-[var(--border)] relative overflow-hidden">
              <div
                className="absolute inset-0 origin-left bg-[var(--fg)] will-change-transform"
                style={{
                  transform: `scaleX(${progress})`,
                  transition: 'transform 260ms linear',
                }}
              />
            </div>
            <div
              className="absolute inset-0 pointer-events-none will-change-transform"
              style={{
                transform: `translateX(${progress * 100}%)`,
                transition: 'transform 260ms linear',
              }}
            >
              <span
                className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1/2 w-[5px] h-[5px] bg-[var(--accent)]"
                aria-hidden="true"
              />
            </div>
          </div>

          <span className="text-[10px] font-medium text-[var(--fg-muted)] tabular-nums shrink-0 min-w-[30px] text-right">
            {formatDurationMMSS(currentTime)}
          </span>
        </div>

        {/* Transport controls row */}
        <div className="flex items-center justify-between -mx-1.5 -mb-1">
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={() => setRepeatMode((r) => r === 'all' ? 'one' : r === 'one' ? 'off' : 'all')}
            aria-label={`Repeat ${repeatMode}. Tap to change`}
            aria-pressed={repeatMode !== 'off'}
            className="min-w-[34px] min-h-[34px] flex items-center justify-center transition-colors duration-200"
            style={{ color: repeatMode !== 'off' ? 'var(--accent)' : 'var(--fg-muted)' }}
          >
            <span className="relative inline-flex"><RepeatIcon className="w-[15px] h-[15px]" />{repeatMode === 'one' && <span className="absolute -top-1.5 -right-2 text-[8px] font-bold">1</span>}</span>
          </motion.button>

          <div className="flex items-center gap-1">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={handlePrev}
              aria-label="Previous track"
              className="min-w-[34px] min-h-[34px] flex items-center justify-center text-[var(--fg)] hover:opacity-65 transition-opacity duration-200"
            >
              <PrevIcon className="w-[13px] h-[13px]" />
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              onClick={handleTogglePlay}
              aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
              className="min-w-[38px] min-h-[34px] flex items-center justify-center text-[var(--fg)] hover:opacity-65 transition-opacity duration-200"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={isPlaying ? 'pause' : 'play'}
                  initial={{ opacity: 0, scale: 0.78 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.78 }}
                  transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
                  className="inline-flex items-center justify-center"
                >
                  {isPlaying ? (
                    <PauseIcon className="w-[15px] h-[15px]" />
                  ) : (
                    <PlayIcon className="w-[15px] h-[15px]" />
                  )}
                </motion.span>
              </AnimatePresence>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={handleNext}
              aria-label="Next track"
              className="min-w-[34px] min-h-[34px] flex items-center justify-center text-[var(--fg)] hover:opacity-65 transition-opacity duration-200"
            >
              <NextIcon className="w-[13px] h-[13px]" />
            </motion.button>
          </div>

          <motion.button type="button" whileTap={{ scale: 0.9 }} onClick={() => setQueueOpen((v) => !v)} aria-label={queueOpen ? 'Hide queue' : 'Show queue'} aria-pressed={queueOpen} className="min-w-[34px] min-h-[34px] flex items-center justify-center transition-colors duration-200" style={{ color: queueOpen ? 'var(--accent)' : 'var(--fg-muted)' }}>
            <QueueIcon className="w-[15px] h-[15px]" />
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            animate={{ scale: currentTrack?.liked ? [1, 1.14, 1] : 1 }}
            transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
            onClick={handleToggleLike}
            aria-label={
              currentTrack?.liked ? 'Remove from favorites' : 'Mark favorite'
            }
            aria-pressed={Boolean(currentTrack?.liked)}
            className="min-w-[34px] min-h-[34px] flex items-center justify-center transition-colors duration-200"
            style={{
              color: currentTrack?.liked ? 'var(--accent)' : 'var(--fg-secondary)',
            }}
          >
            <HeartIcon
              className="w-[15px] h-[15px]"
              filled={Boolean(currentTrack?.liked)}
            />
          </motion.button>
        </div>
      </div>
    </div>

    <AnimatePresence initial={false}>
      {queueOpen && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.42, ease: EASE_OUT_EXPO }} className="overflow-hidden">
          <div className="border border-t-0 border-[var(--border)] bg-[var(--bg)]">
            <div className="flex items-center justify-between px-3.5 py-2 border-b border-[var(--border)]">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--fg)]">Queue · {tracks.length}</span>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setShuffle((v) => !v)} aria-pressed={shuffle} aria-label="Toggle shuffle" className="min-w-[34px] min-h-[34px] flex items-center justify-center" style={{ color: shuffle ? 'var(--accent)' : 'var(--fg-muted)' }}><ShuffleIcon className="w-[15px] h-[15px]" /></button>
                <button type="button" onClick={() => fileInputRef.current?.click()} className="min-h-[34px] px-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--fg)]">Import</button>
              </div>
            </div>
            <div className="max-h-[220px] overflow-y-auto">
              {tracks.map((track, idx) => (
                <div key={track.id} className="flex items-center gap-2 px-3.5 py-2 border-b border-[var(--border)] last:border-b-0">
                  <span className="w-5 text-[10px] tabular-nums text-[var(--fg-muted)]">{String(idx + 1).padStart(2, '0')}</span>
                  <span className="w-1.5 h-1.5 shrink-0" style={{ background: idx === currentIndex ? 'var(--accent)' : 'transparent' }} aria-hidden="true" />
                  <button type="button" onClick={() => handleSelectTrack(idx)} className="flex-1 min-w-0 text-left min-h-[36px]">
                    <span className="block truncate text-[13px] font-semibold text-[var(--fg)]">{track.title}</span>
                    <span className="block truncate text-[11px] text-[var(--fg-secondary)]">{track.artist} · {formatDurationMMSS(track.durationSeconds)}</span>
                  </button>
                  <button type="button" aria-label={`Move ${track.title} up`} onClick={() => handleMoveTrack(idx, -1)} className="min-w-[28px] min-h-[36px] text-[var(--fg-muted)]">↑</button>
                  <button type="button" aria-label={`Move ${track.title} down`} onClick={() => handleMoveTrack(idx, 1)} className="min-w-[28px] min-h-[36px] text-[var(--fg-muted)]">↓</button>
                  {track.source === 'local' && <button type="button" aria-label={`Remove ${track.title}`} onClick={() => handleDeleteTrack(track)} className="min-w-[28px] min-h-[36px] flex items-center justify-center text-[var(--fg-muted)] hover:text-[var(--accent)]"><TrashIcon className="w-3.5 h-3.5" /></button>}
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
    </>
  );
});
