"use client";

import { useRef, useState } from "react";

const BARS = Array.from(
  { length: 60 },
  (_, n) => 18 + Math.round(Math.abs(Math.sin(n * 1.7) * Math.cos(n * 0.37)) * 82),
);

function clock(seconds: number) {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

type Props = { src: string; label: string; seconds?: number };

export function AudioPlayer({ src, label, seconds }: Props) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  // Browser-recorded files can report Infinity until fully read.
  const [duration, setDuration] = useState(
    seconds ?? Number(src.match(/-(\d+)s\.\w+$/)?.[1] ?? 0),
  );

  function readDuration() {
    const d = audio.current?.duration ?? 0;
    if (Number.isFinite(d) && d > 0) setDuration(d);
  }

  function toggle() {
    const el = audio.current;
    if (!el) return;
    if (el.paused) el.play().catch(() => {});
    else el.pause();
  }

  function seek(e: React.MouseEvent<HTMLButtonElement>) {
    const el = audio.current;
    if (!el || !duration) return;
    const box = e.currentTarget.getBoundingClientRect();
    el.currentTime = ((e.clientX - box.left) / box.width) * duration;
  }

  const played = duration ? time / duration : 0;

  return (
    <div className="player">
      <audio
        ref={audio}
        src={src}
        preload="metadata"
        onLoadedMetadata={readDuration}
        onDurationChange={readDuration}
        onTimeUpdate={() => setTime(audio.current?.currentTime ?? 0)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setTime(0)}
      />
      <button
        type="button"
        className={playing ? "pp pp-pause" : "pp"}
        onClick={toggle}
        aria-label={`${playing ? "Pause" : "Play"} ${label}`}
      />
      <button type="button" className="wave" onClick={seek} aria-label="Seek">
        {BARS.map((height, i) => (
          <i
            key={i}
            className={i / BARS.length < played ? "on" : undefined}
            style={{ height: `${height}%` }}
          />
        ))}
      </button>
      <span className="ptime">
        {clock(playing || time > 0 || !duration ? time : duration)}
      </span>
    </div>
  );
}
