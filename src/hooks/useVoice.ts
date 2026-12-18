import { useCallback, useEffect, useRef, useState } from 'react';
import { synthesizeSpeech, transcribeAudio } from '../lib/apiClient';
import type { LanguageCode, VoiceName } from '../types/app';

export function useSpeechPlayback() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
    setSpeakingId(null);
    setLoadingId(null);
  }, []);

  useEffect(() => stop, [stop]);

  const speak = useCallback(
    async (id: string, text: string, language: LanguageCode, voice: VoiceName, speed: number) => {
      setVoiceError(null);
      if (speakingId === id) {
        stop();
        return;
      }
      stop();
      setLoadingId(id);
      try {
        const { audioBase64, mimeType } = await synthesizeSpeech({ text, language, voice });
        const binary = atob(audioBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
        const objectUrl = URL.createObjectURL(blob);
        urlRef.current = objectUrl;

        const audio = new Audio(objectUrl);
        audio.playbackRate = Math.min(2.0, Math.max(0.5, speed || 1.0));
        audioRef.current = audio;

        audio.onended = () => {
          stop();
        };
        audio.onerror = () => {
          setVoiceError('Audio playback could not start on this device.');
          stop();
        };

        setLoadingId(null);
        setSpeakingId(id);
        await audio.play();
      } catch (err) {
        stop();
        setVoiceError(err instanceof Error ? err.message : 'Unable to generate voice audio.');
      }
    },
    [speakingId, stop],
  );

  return { speak, stop, speakingId, loadingId, voiceError, clearVoiceError: () => setVoiceError(null) };
}

export function useVoiceRecorder() {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordError, setRecordError] = useState<string | null>(null);

  const cleanupStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    recorderRef.current = null;
    chunksRef.current = [];
  }, []);

  useEffect(() => cleanupStream, [cleanupStream]);

  const startRecording = useCallback(async () => {
    setRecordError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setRecordError('Microphone recording is not supported in this browser.');
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      setRecordError('Audio capture is not available in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };
      recorder.start();
      setIsRecording(true);
    } catch {
      cleanupStream();
      setRecordError('Microphone permission was denied or no microphone was found.');
    }
  }, [cleanupStream]);

  const stopAndTranscribe = useCallback(
    async (language: LanguageCode): Promise<string | null> => {
      const recorder = recorderRef.current;
      if (!recorder || !isRecording) return null;

      return new Promise((resolve) => {
        recorder.onstop = async () => {
          const mime = recorder.mimeType || 'audio/webm';
          const blob = new Blob(chunksRef.current, { type: mime });
          setIsRecording(false);
          cleanupStream();

          if (blob.size < 200) {
            setRecordError('Recording was too short. Please hold or speak a little longer.');
            resolve(null);
            return;
          }

          setIsTranscribing(true);
          try {
            const reader = new FileReader();
            const base64 = await new Promise<string>((res, rej) => {
              reader.onloadend = () => {
                const raw = typeof reader.result === 'string' ? reader.result : '';
                const comma = raw.indexOf(',');
                res(comma >= 0 ? raw.slice(comma + 1) : raw);
              };
              reader.onerror = () => rej(new Error('Could not read recorded audio.'));
              reader.readAsDataURL(blob);
            });
            const { transcript } = await transcribeAudio({ data: base64, mimeType: mime, language });
            setIsTranscribing(false);
            resolve(transcript);
          } catch (err) {
            setIsTranscribing(false);
            setRecordError(err instanceof Error ? err.message : 'Unable to transcribe audio.');
            resolve(null);
          }
        };
        recorder.stop();
      });
    },
    [cleanupStream, isRecording],
  );

  const cancelRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.onstop = null;
      recorderRef.current.stop();
    }
    setIsRecording(false);
    setIsTranscribing(false);
    cleanupStream();
  }, [cleanupStream]);

  return {
    isRecording,
    isTranscribing,
    recordError,
    startRecording,
    stopAndTranscribe,
    cancelRecording,
    clearRecordError: () => setRecordError(null),
  };
}
