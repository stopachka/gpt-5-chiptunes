"use client";

import React, { useEffect, useRef, useState } from "react";
import db from "../../../lib/db";

function useAudio() {
  const ctxRef = useRef<AudioContext | null>(null);
  function getCtx() {
    if (!ctxRef.current) ctxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    return ctxRef.current;
  }
  function beep(freq: number, durMs: number) {
    const ctx = getCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durMs / 1000);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durMs / 1000);
  }
  return { beep };
}

const NOTES = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];

export default function SongPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = React.use(params);
  const { data, isLoading, error } = db.useQuery({ songs: { $: { where: { id } }, author: {} } });
  const song = data?.songs?.[0];
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const timerRef = useRef<any>(null);
  const { beep } = useAudio();

  useEffect(() => {
    if (!playing || !song) return;
    const pattern = JSON.parse(song.pattern) as number[][];
    const stepMs = Math.round((60_000 / song.bpm) / 4);
    timerRef.current = setInterval(() => {
      const step = (cursor + 1) % pattern[0].length;
      setCursor(step);
      for (let ch = 0; ch < pattern.length; ch++) {
        const idx = pattern[ch][step];
        if (idx >= 0) beep(NOTES[idx], stepMs * 0.9);
      }
    }, stepMs);
    return () => clearInterval(timerRef.current);
  }, [playing, song, cursor]);

  if (isLoading) return null;
  if (error) return <div className="p-6 text-red-400">Error: {error.message}</div>;
  if (!song) return <div className="p-6 opacity-70">Song not found</div>;

  const pattern = JSON.parse(song.pattern) as number[][];
  const steps = pattern[0].length;

  return (
    <div className="min-h-screen p-6 bg-gradient-to-b from-[#0a0111] via-[#120022] to-[#1c0033] text-white">
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold">{song.title}</h1>
          <button onClick={() => setPlaying(!playing)} className="px-3 py-1 rounded bg-fuchsia-600 hover:bg-fuchsia-700">
            {playing ? "Pause" : "Play"}
          </button>
        </div>
        <div className="text-sm opacity-70">By: {song.author?.email || song.author?.id}</div>
        <div className="grid gap-2" style={{ gridTemplateColumns: `120px repeat(${steps}, 1fr)` }}>
          <div />
          {Array.from({ length: steps }, (_, i) => (
            <div key={i} className={`text-center text-xs opacity-70 ${i === cursor ? "text-fuchsia-300" : ""}`}>{i + 1}</div>
          ))}
          {pattern.map((row, ch) => (
            <React.Fragment key={ch}>
              <div className="text-sm pr-2 flex items-center justify-end opacity-80">CH {ch + 1}</div>
              {row.map((idx, step) => (
                <div key={step} className={`h-8 rounded border text-xs flex items-center justify-center ${idx >= 0 ? "bg-fuchsia-500/80 border-fuchsia-300" : "bg-black/30 border-white/10 text-white/40"} ${step === cursor ? "outline outline-1 outline-fuchsia-300" : ""}`}>
                  {idx >= 0 ? ["C4","D4","E4","G4","A4","C5"][idx] : "-"}
                </div>
              ))}
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}
