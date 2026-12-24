import { useEffect, useRef, useState } from 'react';
import { AUDIO_TRACK } from '../config/audio';
import { loadVolume, saveVolume } from '../utils/storage';

/**
 * Simple, no-autoplay lo-fi study music player.
 * Uses preload="none" so no network request happens until the user clicks Play.
 */
export default function MusicPlayer() {
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(loadVolume);
  const [audioError, setAudioError] = useState('');

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
    saveVolume(volume);
  }, [volume]);

  async function handleTogglePlay() {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    setAudioError('');
    try {
      await audio.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
      setAudioError(
        `Could not play "${AUDIO_TRACK.src}". Place your royalty-free MP3 at public/audio/lofi-study.mp3.`
      );
    }
  }

  function handleVolumeChange(event) {
    setVolume(Number(event.target.value));
  }

  function handleAudioError() {
    setIsPlaying(false);
    setAudioError(
      `No audio file found at "${AUDIO_TRACK.src}". Add your royalty-free MP3 to public/audio/lofi-study.mp3.`
    );
  }

  return (
    <section className="card" aria-labelledby="music-heading">
      <div className="music-header">
        <h2 id="music-heading" className="card-title">
          Study Music
        </h2>
        <p className="music-track-title">{AUDIO_TRACK.title}</p>
      </div>

      <audio
        ref={audioRef}
        src={AUDIO_TRACK.src}
        loop
        preload="none"
        onError={handleAudioError}
        onEnded={() => setIsPlaying(false)}
      />

      <div className="music-controls">
        <button
          type="button"
          className={`btn ${isPlaying ? 'btn-secondary' : 'btn-primary'}`}
          onClick={handleTogglePlay}
          aria-pressed={isPlaying}
        >
          {isPlaying ? 'Pause Music' : 'Play Music'}
        </button>

        <div className="volume-control">
          <label htmlFor="music-volume" className="volume-label">
            Volume
          </label>
          <input
            id="music-volume"
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={volume}
            onChange={handleVolumeChange}
            className="volume-slider"
          />
          <span className="volume-value">{Math.round(volume * 100)}%</span>
        </div>
      </div>

      {audioError ? (
        <p className="music-error" role="status">
          {audioError}
        </p>
      ) : (
        <p className="music-hint">
          Add your royalty-free track at <code>public/audio/lofi-study.mp3</code>.
        </p>
      )}
    </section>
  );
}
