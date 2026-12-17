import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import type { Player } from '../types';

interface UseVoiceRoomOptions {
  socket: Socket | null;
  roomCode: string | null;
  myId: string | null;
  players: Player[];
  canPostCaption: boolean;
  onCaption: (text: string) => void;
}

const ICE_SERVERS: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];

interface SpeechRecLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function useVoiceRoom({
  socket,
  roomCode,
  myId,
  players,
  canPostCaption,
  onCaption,
}: UseVoiceRoomOptions) {
  const [micEnabled, setMicEnabled] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [captionsEnabled, setCaptionsEnabled] = useState(true);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});

  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterTimerRef = useRef<number | null>(null);
  const speakingRef = useRef(false);
  const recognitionRef = useRef<SpeechRecLike | null>(null);
  const canPostCaptionRef = useRef(canPostCaption);
  const onCaptionRef = useRef(onCaption);

  useEffect(() => {
    canPostCaptionRef.current = canPostCaption;
    onCaptionRef.current = onCaption;
  }, [canPostCaption, onCaption]);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
    );

  const closePeer = useCallback((peerId: string) => {
    const pc = peersRef.current.get(peerId);
    if (pc) {
      pc.close();
      peersRef.current.delete(peerId);
    }
    setRemoteStreams((prev) => {
      if (!prev[peerId]) return prev;
      const next = { ...prev };
      delete next[peerId];
      return next;
    });
  }, []);

  const createPeerConnection = useCallback(
    (peerId: string) => {
      if (!socket) return null;
      const existing = peersRef.current.get(peerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      peersRef.current.set(peerId, pc);

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      }

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          socket.emit('webrtc:ice', { to: peerId, candidate: e.candidate });
        }
      };

      pc.ontrack = (e) => {
        const stream = e.streams[0];
        if (stream) {
          setRemoteStreams((prev) => ({ ...prev, [peerId]: stream }));
        }
      };

      pc.onconnectionstatechange = () => {
        if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) {
          closePeer(peerId);
        }
      };

      return pc;
    },
    [socket, closePeer]
  );

  // Signaling handlers
  useEffect(() => {
    if (!socket) return;

    const handleOffer = async ({ from, sdp }: { from: string; sdp: RTCSessionDescriptionInit }) => {
      try {
        const pc = createPeerConnection(from);
        if (!pc) return;
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('webrtc:answer', { to: from, sdp: answer });
      } catch {
        // Ignore transient negotiation race
      }
    };

    const handleAnswer = async ({ from, sdp }: { from: string; sdp: RTCSessionDescriptionInit }) => {
      const pc = peersRef.current.get(from);
      if (!pc) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      } catch {
        // Ignore
      }
    };

    const handleIce = async ({ from, candidate }: { from: string; candidate: RTCIceCandidateInit }) => {
      const pc = peersRef.current.get(from);
      if (!pc) return;
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // Ignore
      }
    };

    socket.on('webrtc:offer', handleOffer);
    socket.on('webrtc:answer', handleAnswer);
    socket.on('webrtc:ice', handleIce);

    return () => {
      socket.off('webrtc:offer', handleOffer);
      socket.off('webrtc:answer', handleAnswer);
      socket.off('webrtc:ice', handleIce);
    };
  }, [socket, createPeerConnection]);

  // Initiate WebRTC offers to newly connected human peers when mic is active
  useEffect(() => {
    if (!micEnabled || !socket || !myId) return;
    const activeIds = new Set(
      players.filter((p) => !p.isBot && p.connected && p.id !== myId).map((p) => p.id)
    );

    for (const peerId of peersRef.current.keys()) {
      if (!activeIds.has(peerId)) closePeer(peerId);
    }

    for (const peerId of activeIds) {
      if (!peersRef.current.has(peerId) && myId < peerId) {
        const pc = createPeerConnection(peerId);
        if (!pc) continue;
        pc.createOffer()
          .then(async (offer) => {
            await pc.setLocalDescription(offer);
            socket.emit('webrtc:offer', { to: peerId, sdp: offer });
          })
          .catch(() => {});
      }
    }
  }, [players, micEnabled, socket, myId, createPeerConnection, closePeer]);

  const stopMic = useCallback(() => {
    if (meterTimerRef.current) {
      window.clearInterval(meterTimerRef.current);
      meterTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    }
    if (localStreamRef.current) {
      for (const t of localStreamRef.current.getTracks()) t.stop();
      localStreamRef.current = null;
    }
    for (const peerId of [...peersRef.current.keys()]) {
      closePeer(peerId);
    }
    speakingRef.current = false;
    setMicEnabled(false);
    if (socket && roomCode) {
      socket.emit('voice:state', { code: roomCode, micEnabled: false, speaking: false });
    }
  }, [socket, roomCode, closePeer]);

  // Optional live voice-to-text captions while mic is active
  useEffect(() => {
    if (!micEnabled || !captionsEnabled || !speechSupported) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.stop();
        } catch {
          // Ignore
        }
        recognitionRef.current = null;
      }
      return;
    }

    const SpeechCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecLike }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecLike }).webkitSpeechRecognition;

    if (!SpeechCtor) return;

    const rec = new SpeechCtor();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = 'en-US';
    rec.onresult = (event) => {
      if (!canPostCaptionRef.current) return;
      const last = event.results[event.results.length - 1];
      const transcript = last?.[0]?.transcript?.trim();
      if (transcript && transcript.length > 2) {
        onCaptionRef.current(transcript);
      }
    };
    rec.onerror = () => {
      // Non-fatal; voice audio still works
    };
    rec.onend = () => {
      if (micEnabled && captionsEnabled && recognitionRef.current === rec) {
        try {
          rec.start();
        } catch {
          // Ignore
        }
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      // Ignore
    }

    return () => {
      try {
        rec.onend = null;
        rec.stop();
      } catch {
        // Ignore
      }
      if (recognitionRef.current === rec) recognitionRef.current = null;
    };
  }, [micEnabled, captionsEnabled, speechSupported]);

  const toggleMic = useCallback(async () => {
    setVoiceError(null);
    if (micEnabled) {
      stopMic();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceError('Live mic requires HTTPS or localhost. Text & reactions still work everywhere!');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      localStreamRef.current = stream;
      setMicEnabled(true);
      if (socket && roomCode) {
        socket.emit('voice:state', { code: roomCode, micEnabled: true, speaking: false });
      }

      // Connect to existing peers immediately
      if (socket && myId) {
        for (const p of players) {
          if (!p.isBot && p.connected && p.id !== myId) {
            const pc = createPeerConnection(p.id);
            if (pc) {
              pc.createOffer()
                .then(async (offer) => {
                  await pc.setLocalDescription(offer);
                  socket.emit('webrtc:offer', { to: p.id, sdp: offer });
                })
                .catch(() => {});
            }
          }
        }
      }

      // Speaking indicator via Web Audio analyser
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);

        meterTimerRef.current = window.setInterval(() => {
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / data.length;
          const isNowSpeaking = avg > 16;
          if (isNowSpeaking !== speakingRef.current) {
            speakingRef.current = isNowSpeaking;
            if (socket && roomCode) {
              socket.emit('voice:state', { code: roomCode, micEnabled: true, speaking: isNowSpeaking });
            }
          }
        }, 180);
      }
    } catch {
      setVoiceError('Mic permission denied or unavailable. Type your arguments below!');
      stopMic();
    }
  }, [micEnabled, stopMic, socket, roomCode, myId, players, createPeerConnection]);

  useEffect(() => {
    return () => {
      stopMic();
    };
  }, [stopMic]);

  return {
    micEnabled,
    deafened,
    setDeafened,
    captionsEnabled,
    setCaptionsEnabled,
    speechSupported,
    voiceError,
    remoteStreams,
    toggleMic,
  };
}
