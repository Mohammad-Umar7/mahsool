"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/* The Web Speech API is not in TypeScript's DOM types, so the few parts used here are described by hand. */
type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type RecognitionEvent = { results: { length: number; [index: number]: RecognitionResult } };
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const source = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return source.SpeechRecognition ?? source.webkitSpeechRecognition ?? null;
}

export type SpeechProblem = "denied" | "nothing" | "failed";

/**
 * Speech to text, done by the browser. The farmer taps, speaks, and stops;
 * when the browser hears a pause it hands over the sentence.
 */
export function useSpeechInput(lang: string, onHeard: (text: string) => void) {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const [problem, setProblem] = useState<SpeechProblem | null>(null);
  const active = useRef<Recognition | null>(null);
  const text = useRef("");
  const cancelled = useRef(false);
  const failed = useRef(false);
  const onHeardRef = useRef(onHeard);
  onHeardRef.current = onHeard;

  useEffect(() => {
    setSupported(recognitionCtor() !== null);
    return () => active.current?.abort();
  }, []);

  const start = useCallback(() => {
    const Ctor = recognitionCtor();
    if (!Ctor || active.current) return;
    const recognition = new Ctor();
    recognition.lang = lang;
    recognition.interimResults = true;
    // One sentence at a time is the mode that behaves the same on every phone.
    recognition.continuous = false;
    recognition.maxAlternatives = 1;
    text.current = "";
    cancelled.current = false;
    failed.current = false;
    setHeard("");
    setProblem(null);

    recognition.onresult = (event) => {
      let all = "";
      for (let index = 0; index < event.results.length; index += 1) all += event.results[index]![0].transcript;
      text.current = all.trim();
      setHeard(text.current);
    };
    recognition.onerror = (event) => {
      if (event.error === "aborted") return;
      failed.current = true;
      if (event.error === "not-allowed" || event.error === "service-not-allowed") setProblem("denied");
      else if (event.error === "no-speech") setProblem("nothing");
      else setProblem("failed");
    };
    recognition.onend = () => {
      active.current = null;
      setListening(false);
      const said = text.current;
      setHeard("");
      if (cancelled.current) return;
      if (said) onHeardRef.current(said);
      else if (!failed.current) setProblem("nothing");
    };

    active.current = recognition;
    setListening(true);
    try {
      recognition.start();
    } catch {
      active.current = null;
      setListening(false);
      setProblem("failed");
    }
  }, [lang]);

  /** Finish now and send what was heard. */
  const stop = useCallback(() => active.current?.stop(), []);

  /** Throw away what was heard. */
  const cancel = useCallback(() => {
    cancelled.current = true;
    active.current?.abort();
  }, []);

  return { supported, listening, heard, problem, start, stop, cancel };
}

/**
 * Text to speech, done by the browser. An answer is read aloud only when the
 * device has a voice for that language; Arabic is never read with an English voice.
 */
export function useSpeechOutput() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const load = () => setReady(window.speechSynthesis.getVoices().length > 0);
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", load);
      window.speechSynthesis.cancel();
    };
  }, []);

  const canSpeak = useCallback(
    (lang: "ar" | "en") => ready && window.speechSynthesis.getVoices().some((voice) => voice.lang.toLowerCase().startsWith(lang)),
    [ready],
  );

  const speak = useCallback(
    (text: string, lang: "ar" | "en") => {
      if (!ready) return false;
      const voices = window.speechSynthesis.getVoices();
      const voice =
        voices.find((candidate) => candidate.lang.toLowerCase() === (lang === "ar" ? "ar-ae" : "en-gb")) ??
        voices.find((candidate) => candidate.lang.toLowerCase().startsWith(lang));
      if (!voice) return false;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = 0.95;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
      return true;
    },
    [ready],
  );

  const hush = useCallback(() => {
    if (ready) window.speechSynthesis.cancel();
  }, [ready]);

  return { speak, hush, canSpeak };
}
