"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { id } from "@instantdb/react";
import db from "../lib/db";

const NOTES = [
  ["C4", 261.63],
  ["D4", 293.66],
  ["E4", 329.63],
  ["G4", 392.0],
  ["A4", 440.0],
  ["C5", 523.25],
] as const;

const CHANNELS = 4;
const STEPS = 16; // 16th notes

type Pattern = number[][]; // channels x steps, -1 for rest else note index

function emptyPattern(): Pattern {
  return Array.from({ length: CHANNELS }, () => Array(STEPS).fill(-1));
}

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
    // tiny decay
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durMs / 1000);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durMs / 1000);
  }
  return { beep, getCtx };
}

function Sequencer({
  pattern,
  setPattern,
  bpm,
  setBpm,
  playing,
  setPlaying,
  cursor,
  setCursor,
}: {
  pattern: Pattern;
  setPattern: (p: Pattern) => void;
  bpm: number;
  setBpm: (n: number) => void;
  playing: boolean;
  setPlaying: (b: boolean) => void;
  cursor: number;
  setCursor: (n: number) => void;
}) {
  const { beep } = useAudio();
  const stepMs = Math.round((60_000 / bpm) / 4);
  const timerRef = useRef<any>(null);

  useEffect(() => {
    if (!playing) return;
    timerRef.current = setInterval(() => {
      const step = (cursor + 1) % STEPS;
      setCursor(step);
      for (let ch = 0; ch < CHANNELS; ch++) {
        const noteIdx = pattern[ch][step];
        if (noteIdx >= 0) beep(NOTES[noteIdx][1], stepMs * 0.9);
      }
    }, stepMs);
    return () => clearInterval(timerRef.current);
  }, [playing, bpm, cursor, pattern]);

  function toggleCell(ch: number, step: number) {
    const next = pattern.map((row) => row.slice());
    const cur = next[ch][step];
    next[ch][step] = cur < NOTES.length - 1 ? cur + 1 : -1;
    setPattern(next);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <button
          onClick={() => setPlaying(!playing)}
          className="px-3 py-1 rounded bg-fuchsia-600 text-white hover:bg-fuchsia-700"
        >
          {playing ? "Pause" : "Play"}
        </button>
        <label className="text-sm">
          BPM
          <input
            className="ml-2 w-20 rounded bg-black/40 border border-white/10 px-2 py-1"
            type="number"
            value={bpm}
            min={40}
            max={240}
            onChange={(e) => setBpm(parseInt(e.target.value || "120", 10))}
          />
        </label>
        <div className="text-xs opacity-70">Step: {cursor + 1}/{STEPS}</div>
      </div>

      <div className="grid gap-2" style={{ gridTemplateColumns: `120px repeat(${STEPS}, 1fr)` }}>
        <div />
        {Array.from({ length: STEPS }, (_, i) => (
          <div key={i} className={`text-center text-xs opacity-70 ${i === cursor ? "text-fuchsia-300" : ""}`}>{i + 1}</div>
        ))}
        {Array.from({ length: CHANNELS }, (_, ch) => (
          <React.Fragment key={ch}>
            <div className="text-sm pr-2 flex items-center justify-end opacity-80">CH {ch + 1}</div>
            {Array.from({ length: STEPS }, (_, step) => {
              const noteIdx = pattern[ch][step];
              const active = noteIdx >= 0;
              return (
                <button
                  key={step}
                  onClick={() => toggleCell(ch, step)}
                  className={`h-8 rounded border text-xs ${
                    active
                      ? "bg-fuchsia-500/80 border-fuchsia-300 text-white"
                      : "bg-black/30 border-white/10 text-white/40"
                  } ${step === cursor ? "outline outline-1 outline-fuchsia-300" : ""}`}
                  title={active ? NOTES[noteIdx][0] : "rest"}
                >
                  {active ? NOTES[noteIdx][0] : "-"}
                </button>
              );
            })}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

function Login() {
  const [sentEmail, setSentEmail] = useState("");
  return (
    <div className="max-w-sm w-full space-y-4">
      {!sentEmail ? (
        <EmailStep onSendEmail={setSentEmail} />
      ) : (
        <CodeStep sentEmail={sentEmail} />
      )}
    </div>
  );
}

function EmailStep({ onSendEmail }: { onSendEmail: (email: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const email = inputRef.current!.value;
    onSendEmail(email);
    db.auth.sendMagicCode({ email }).catch((err) => {
      alert("Uh oh: " + err.body?.message);
      onSendEmail("");
    });
  };
  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <h2 className="text-xl font-bold">Chiptunes – Sign in</h2>
      <input ref={inputRef} type="email" required placeholder="you@coolmail.com" className="w-full px-3 py-2 rounded bg-black/40 border border-white/10" />
      <button className="w-full px-3 py-2 rounded bg-fuchsia-600 text-white hover:bg-fuchsia-700">Send magic code</button>
    </form>
  );
}

function CodeStep({ sentEmail }: { sentEmail: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = inputRef.current!.value;
    db.auth.signInWithMagicCode({ email: sentEmail, code }).catch((err) => {
      inputRef.current!.value = "";
      alert("Uh oh: " + err.body?.message);
    });
  };
  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <h2 className="text-xl font-bold">Enter code</h2>
      <p className="text-sm opacity-70">We sent a code to {sentEmail}</p>
      <input ref={inputRef} type="text" required placeholder="123456" className="w-full px-3 py-2 rounded bg-black/40 border border-white/10" />
      <button className="w-full px-3 py-2 rounded bg-fuchsia-600 text-white hover:bg-fuchsia-700">Verify</button>
    </form>
  );
}

function useMySongs() {
  const user = db.useUser();
  const { data } = db.useQuery({
    songs: { $: { where: { "author.id": user.id }, order: { createdAt: "desc" } } },
  });
  return data?.songs || [];
}

function SignedInHome() {
  const [title, setTitle] = useState("New Jam");
  const [pattern, setPattern] = useState<Pattern>(() => emptyPattern());
  const [bpm, setBpm] = useState(120);
  const [playing, setPlaying] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const user = db.useUser();
  const songs = useMySongs();

  function resetSong() {
    setEditingId(null);
    setTitle("New Jam");
    setPattern(emptyPattern());
    setBpm(120);
    setCursor(0);
    setPlaying(false);
  }

  async function saveSong() {
    const payload = {
      title: title.trim() || "Untitled",
      bpm,
      pattern: JSON.stringify(pattern),
      createdAt: Date.now(),
    };
    if (editingId) {
      await db.transact(db.tx.songs[editingId].update(payload));
    } else {
      const newId = id();
      await db.transact(db.tx.songs[newId].update(payload).link({ author: user.id }));
      setEditingId(newId);
    }
  }

  function loadSong(song: any) {
    setEditingId(song.id);
    setTitle(song.title);
    setBpm(song.bpm);
    try {
      setPattern(JSON.parse(song.pattern));
    } catch {
      setPattern(emptyPattern());
    }
    setCursor(0);
    setPlaying(false);
  }

  return (
    <div className="grid md:grid-cols-3 gap-6">
      <div className="md:col-span-2 space-y-4 bg-white/5 rounded-xl p-4 border border-white/10">
        <div className="flex items-center gap-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-2 rounded bg-black/40 border border-white/10"
            placeholder="Track title"
          />
          {editingId && (
            <Link href={`/song/${editingId}`} className="text-xs px-3 py-2 rounded bg-sky-600 hover:bg-sky-700">Share</Link>
          )}
        </div>
        <Sequencer
          pattern={pattern}
          setPattern={setPattern}
          bpm={bpm}
          setBpm={setBpm}
          playing={playing}
          setPlaying={setPlaying}
          cursor={cursor}
          setCursor={setCursor}
        />
        <div className="flex gap-2">
          <button onClick={saveSong} className="px-3 py-2 rounded bg-emerald-600 hover:bg-emerald-700">Save</button>
          <button onClick={resetSong} className="px-3 py-2 rounded bg-white/10 hover:bg-white/20">New</button>
        </div>
      </div>

      <aside className="space-y-3">
        <h3 className="font-semibold opacity-80">Your Songs</h3>
        <div className="space-y-2">
          {songs.length === 0 && (
            <div className="text-sm opacity-60">No songs yet. Save one!</div>
          )}
          {songs.map((s: any) => (
            <div key={s.id} className={`p-3 rounded border ${editingId === s.id ? "border-fuchsia-400 bg-fuchsia-400/10" : "border-white/10 bg-white/5"}`}>
              <div className="flex items-center justify-between gap-3">
                <button onClick={() => loadSong(s)} className="text-left flex-1">
                  <div className="text-sm font-medium">{s.title}</div>
                  <div className="text-[10px] opacity-60">{Math.round(s.bpm)} BPM</div>
                </button>
                <Link href={`/song/${s.id}`} className="text-xs px-2 py-1 rounded bg-white/10 hover:bg-white/20">Share</Link>
              </div>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}

export default function Page() {
  return (
    <div className="min-h-screen p-6 bg-gradient-to-b from-[#0a0111] via-[#120022] to-[#1c0033] text-white">
      <div className="max-w-5xl mx-auto space-y-6">
        <header className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight">
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-fuchsia-400 via-violet-300 to-sky-300">Chiptunes</span>
          </h1>
          <db.SignedIn>
            <button onClick={() => db.auth.signOut()} className="text-sm px-3 py-1 rounded bg-white/10 hover:bg-white/20">Sign out</button>
          </db.SignedIn>
        </header>

        <db.SignedOut>
          <div className="flex items-center justify-center py-24">
            <Login />
          </div>
        </db.SignedOut>

        <db.SignedIn>
          <SignedInHome />
        </db.SignedIn>
      </div>
    </div>
  );
}
