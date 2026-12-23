import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { cn } from "@/lib/utils";

// Voice dictation for the AI fields of the templates (Tableur assistant, Créativité « Rédiger avec l'IA »…): the
// browser's own speech recognition (Chrome, Edge, Safari, Android) writes what is said into the field, after what is
// already typed; nothing is sent to TechNova and no credit is used. Hidden where the browser has none (Firefox).
// Same look as the chat's dictation (.voice-live, black and white, never red).

type Rec = { lang: string; interimResults: boolean; continuous: boolean; start: () => void; stop: () => void; abort: () => void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };

export function VoiceDictation({ value, onChange, lang, className, stopSignal }: {
  value: string; onChange: (v: string) => void; lang: "fr" | "en"; className?: string;
  /** Becomes truthy when the request is sent (e.g. busy): the dictation stops and late words are dropped. */
  stopSignal?: unknown;
}) {
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(false);
  const rec = useRef<Rec | null>(null);
  const dropped = useRef(false);
  const latest = useRef(value);
  latest.current = value;
  useEffect(() => {
    const w = window as unknown as Record<string, unknown>;
    setSupported(Boolean(w["SpeechRecognition"] || w["webkitSpeechRecognition"]));
    return () => rec.current?.abort();
  }, []);
  useEffect(() => {
    if (!rec.current || !stopSignal) return;
    dropped.current = true;
    rec.current.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopSignal]);

  function toggle() {
    if (rec.current) { rec.current.stop(); return; }
    const w = window as unknown as Record<string, new () => Rec>;
    const Ctor = w["SpeechRecognition"] || w["webkitSpeechRecognition"];
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = lang === "fr" ? "fr-FR" : "en-US";
    r.interimResults = true;
    r.continuous = true;
    const base = latest.current ? `${latest.current.trimEnd()} ` : "";
    dropped.current = false;
    r.onresult = (e) => {
      if (dropped.current) return;
      let text = "";
      for (let i = 0; i < e.results.length; i++) text += e.results[i]![0]!.transcript;
      onChange(base + text);
    };
    r.onend = () => { rec.current = null; setListening(false); };
    r.onerror = () => { rec.current = null; setListening(false); };
    rec.current = r;
    try { r.start(); setListening(true); } catch { rec.current = null; }
  }

  if (!supported) return null;
  const label = listening ? (lang === "fr" ? "Arrêter la dictée" : "Stop dictation") : (lang === "fr" ? "Dicter au lieu d'écrire" : "Dictate instead of typing");
  return <button type="button" onClick={toggle} aria-label={label} title={label} aria-pressed={listening}
    className={cn("grid size-8 shrink-0 place-items-center rounded-full transition-colors", listening ? "voice-live" : "text-muted-foreground hover:bg-secondary hover:text-foreground", className)}>
    {listening ? <Square className="size-3 fill-current" /> : <Mic className="size-4" />}
  </button>;
}
