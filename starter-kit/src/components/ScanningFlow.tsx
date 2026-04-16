"use client";

import React, { useState, useRef, useCallback, useEffect } from "react";
import { Camera, CheckCircle2, Loader2, SendHorizonal } from "lucide-react";

/**
 * CHALLENGE: SCAN ENHANCEMENT
 * 
 * Your goal is to improve the User Experience of the Scanning Flow.
 * 1. Implement a Visual Guidance Overlay (e.g., a circle or mouth outline) on the video feed.
 * 2. Add real-time feedback to the user (e.g., "Face not centered", "Move closer").
 * 3. Ensure the UI feels premium and responsive.
 */

export default function ScanningFlow() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const analysisCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previousFrameRef = useRef<Uint8ClampedArray | null>(null);
  const analysisIntervalRef = useRef<number | null>(null);
  const notifyRequestedRef = useRef(false);

  const [camReady, setCamReady] = useState(false);
  const [capturedImages, setCapturedImages] = useState<string[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [scanId, setScanId] = useState("");
  const [qualityScore, setQualityScore] = useState(0);
  const [qualityLabel, setQualityLabel] = useState("Analyzing frame...");
  const [qualityColor, setQualityColor] = useState("text-amber-300");

  const [threadId, setThreadId] = useState("");
  const [messageInput, setMessageInput] = useState("");
  const [messages, setMessages] = useState<
    Array<{ id: string; content: string; sender: "patient" | "dentist"; createdAt: string }>
  >([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messageSending, setMessageSending] = useState(false);

  const VIEWS = [
    { label: "Front View", instruction: "Smile and look straight at the camera." },
    { label: "Left View", instruction: "Turn your head to the left." },
    { label: "Right View", instruction: "Turn your head to the right." },
    { label: "Upper Teeth", instruction: "Tilt your head back and open wide." },
    { label: "Lower Teeth", instruction: "Tilt your head down and open wide." },
  ];

  // Initialize Camera
  useEffect(() => {
    const videoElement = videoRef.current;

    async function startCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
        if (videoElement) {
          videoElement.srcObject = stream;
          setCamReady(true);
        }
      } catch (err) {
        console.error("Camera access denied", err);
      }
    }

    startCamera();

    return () => {
      if (analysisIntervalRef.current !== null) {
        window.clearInterval(analysisIntervalRef.current);
      }

      const stream = videoElement?.srcObject;
      if (stream instanceof MediaStream) {
        for (const track of stream.getTracks()) {
          track.stop();
        }
      }
    };
  }, []);

  useEffect(() => {
    if (!camReady || currentStep >= 5) {
      return;
    }

    const video = videoRef.current;
    if (!video) {
      return;
    }

    if (!analysisCanvasRef.current) {
      analysisCanvasRef.current = document.createElement("canvas");
    }
    const canvas = analysisCanvasRef.current;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      return;
    }

    const computeFrameStability = () => {
      if (video.videoWidth === 0 || video.videoHeight === 0) {
        return;
      }

      canvas.width = 64;
      canvas.height = 48;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const frame = ctx.getImageData(0, 0, canvas.width, canvas.height).data;

      if (!previousFrameRef.current) {
        previousFrameRef.current = new Uint8ClampedArray(frame);
        return;
      }

      let motion = 0;
      const prev = previousFrameRef.current;
      for (let i = 0; i < frame.length; i += 4) {
        const currentGray = (frame[i] + frame[i + 1] + frame[i + 2]) / 3;
        const previousGray = (prev[i] + prev[i + 1] + prev[i + 2]) / 3;
        motion += Math.abs(currentGray - previousGray);
      }

      const normalizedMotion = motion / (frame.length / 4);
      const nextScore = Math.max(0, Math.min(100, Math.round(100 - normalizedMotion * 2.5)));
      setQualityScore((existing) => Math.round(existing * 0.75 + nextScore * 0.25));

      previousFrameRef.current = new Uint8ClampedArray(frame);
    };

    analysisIntervalRef.current = window.setInterval(computeFrameStability, 250);

    return () => {
      previousFrameRef.current = null;
      if (analysisIntervalRef.current !== null) {
        window.clearInterval(analysisIntervalRef.current);
        analysisIntervalRef.current = null;
      }
    };
  }, [camReady, currentStep]);

  useEffect(() => {
    if (qualityScore >= 80) {
      setQualityLabel("Excellent stability");
      setQualityColor("text-emerald-300");
      return;
    }
    if (qualityScore >= 55) {
      setQualityLabel("Hold steady");
      setQualityColor("text-amber-300");
      return;
    }

    setQualityLabel("Too much motion");
    setQualityColor("text-rose-300");
  }, [qualityScore]);

  useEffect(() => {
    if (currentStep < 5 || notifyRequestedRef.current) {
      return;
    }

    notifyRequestedRef.current = true;
    const localScanId = `scan-${Date.now()}`;
    setScanId(localScanId);

    void fetch("/api/notify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scanId: localScanId, status: "completed", userId: "clinic-demo" }),
    }).catch((err) => {
      console.error("Failed to create completion notification", err);
    });
  }, [currentStep]);

  const fetchMessages = useCallback(async (targetThreadId: string) => {
    setMessagesLoading(true);
    try {
      const response = await fetch(`/api/messaging?threadId=${encodeURIComponent(targetThreadId)}`);
      if (!response.ok) {
        return;
      }
      const payload = await response.json();
      setMessages(payload.messages ?? []);
    } catch (err) {
      console.error("Failed to load messages", err);
    } finally {
      setMessagesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!threadId) {
      return;
    }
    void fetchMessages(threadId);
  }, [fetchMessages, threadId]);

  const handleCapture = useCallback(() => {
    // Boilerplate logic for capturing a frame from the video feed
    const video = videoRef.current;
    if (!video) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(video, 0, 0);
      const dataUrl = canvas.toDataURL("image/jpeg");
      setCapturedImages((prev) => [...prev, dataUrl]);
      setCurrentStep((prev) => prev + 1);
    }
  }, []);

  const sendMessage = useCallback(async () => {
    const trimmed = messageInput.trim();
    if (!trimmed || messageSending) {
      return;
    }

    setMessageSending(true);
    try {
      const response = await fetch("/api/messaging", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          threadId: threadId || undefined,
          patientId: "patient-demo",
          sender: "patient",
          content: trimmed,
        }),
      });

      if (!response.ok) {
        return;
      }

      const payload = await response.json();
      const nextThreadId = payload.threadId as string;
      if (!threadId && nextThreadId) {
        setThreadId(nextThreadId);
      }
      setMessageInput("");

      if (payload.message) {
        setMessages((existing) => [...existing, payload.message]);
      } else if (nextThreadId) {
        await fetchMessages(nextThreadId);
      }
    } catch (err) {
      console.error("Failed to send message", err);
    } finally {
      setMessageSending(false);
    }
  }, [fetchMessages, messageInput, messageSending, threadId]);

  const overlayRingClass =
    qualityScore >= 80
      ? "border-emerald-400 shadow-[0_0_0_3px_rgba(52,211,153,0.2)]"
      : qualityScore >= 55
      ? "border-amber-300 shadow-[0_0_0_3px_rgba(252,211,77,0.2)]"
      : "border-rose-400 shadow-[0_0_0_3px_rgba(251,113,133,0.2)]";

  if (currentStep >= 5) {
    return (
      <div className="min-h-screen bg-zinc-950 text-white">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-8 lg:flex-row">
          <section className="flex-1 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-semibold">Scan Complete</h2>
                <p className="mt-1 text-sm text-zinc-400">Your 5-angle scan is now ready for clinical review.</p>
              </div>
              <CheckCircle2 className="h-8 w-8 text-emerald-400" />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
              {VIEWS.map((view, index) => (
                <div key={view.label} className="overflow-hidden rounded-xl border border-zinc-700 bg-zinc-900">
                  {capturedImages[index] ? (
                    <img src={capturedImages[index]} alt={view.label} className="h-36 w-full object-cover" />
                  ) : (
                    <div className="flex h-36 items-center justify-center text-sm text-zinc-500">Missing</div>
                  )}
                  <div className="border-t border-zinc-700 px-2 py-1 text-center text-xs text-zinc-300">{view.label}</div>
                </div>
              ))}
            </div>

            <p className="mt-5 text-xs text-zinc-500">Notification status: sent for {scanId || "latest scan"}.</p>
          </section>

          <aside className="w-full rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 lg:w-[380px]">
            <h3 className="text-lg font-semibold">Quick Message</h3>
            <p className="mt-1 text-sm text-zinc-400">Send a note to your clinic before the consultation starts.</p>

            <div className="mt-4 h-[320px] overflow-y-auto rounded-xl border border-zinc-700 bg-zinc-950 p-3">
              {messagesLoading ? (
                <div className="flex h-full items-center justify-center text-zinc-400">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading conversation
                </div>
              ) : messages.length === 0 ? (
                <div className="flex h-full items-center justify-center text-center text-sm text-zinc-500">
                  No messages yet. Tell your dentist about symptoms, pain level, or concerns.
                </div>
              ) : (
                <div className="space-y-3">
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={`max-w-[90%] rounded-xl px-3 py-2 text-sm ${
                        message.sender === "patient"
                          ? "ml-auto bg-blue-500/20 text-blue-100"
                          : "bg-zinc-800 text-zinc-200"
                      }`}
                    >
                      <p>{message.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-3 flex items-center gap-2">
              <input
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void sendMessage();
                  }
                }}
                placeholder="Type your message"
                className="h-11 flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-sm outline-none ring-0 placeholder:text-zinc-500 focus:border-zinc-500"
              />
              <button
                onClick={() => {
                  void sendMessage();
                }}
                disabled={messageSending || !messageInput.trim()}
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-blue-500 text-white disabled:cursor-not-allowed disabled:bg-zinc-700"
              >
                {messageSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <SendHorizonal className="h-4 w-4" />}
              </button>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center bg-black min-h-screen text-white">
      {/* Header */}
      <div className="p-4 w-full bg-zinc-900 border-b border-zinc-800 flex justify-between">
        <h1 className="font-bold text-blue-400">DentalScan AI</h1>
        <span className="text-xs text-zinc-500">Step {currentStep + 1}/5</span>
      </div>

      {/* Main Viewport */}
      <div className="relative w-full max-w-md aspect-[3/4] bg-zinc-950 overflow-hidden flex items-center justify-center">
        {currentStep < 5 ? (
          <>
            <video 
              ref={videoRef} 
              autoPlay 
              playsInline 
              className="w-full h-full object-cover grayscale opacity-80" 
            />

            {/* Responsive mouth-guide overlay with real-time quality feedback */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className={`h-[58%] w-[72%] rounded-full border-[3px] transition-all duration-200 ${overlayRingClass}`} />
              <div className="absolute top-4 left-1/2 -translate-x-1/2 rounded-full border border-zinc-700 bg-black/60 px-4 py-2 text-xs">
                <span className={`font-semibold ${qualityColor}`}>{qualityLabel}</span>
                <span className="ml-2 text-zinc-400">Quality {qualityScore}%</span>
              </div>
            </div>

            {/* Instruction Overlay */}
            <div className="absolute bottom-10 left-0 right-0 p-6 bg-gradient-to-t from-black to-transparent text-center">
              <p className="text-sm font-medium">{VIEWS[currentStep].instruction}</p>
            </div>
          </>
        ) : (
          <div className="text-center p-10">
            <CheckCircle2 size={48} className="text-green-500 mx-auto mb-4" />
            <h2 className="text-xl font-bold">Scan Complete</h2>
            <p className="text-zinc-400 mt-2">Uploading results...</p>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="p-10 w-full flex justify-center">
        {currentStep < 5 && (
          <button
            onClick={handleCapture}
            disabled={!camReady || qualityScore < 45}
            className="w-20 h-20 rounded-full border-4 border-white flex items-center justify-center transition-transform active:scale-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <div className="w-16 h-16 rounded-full bg-white flex items-center justify-center">
               <Camera className="text-black" />
            </div>
          </button>
        )}
      </div>

      {/* Thumbnails */}
      <div className="flex gap-2 p-4 overflow-x-auto w-full">
        {VIEWS.map((v, i) => (
          <div 
            key={i} 
            className={`w-16 h-20 rounded border-2 shrink-0 ${i === currentStep ? 'border-blue-500 bg-blue-500/10' : 'border-zinc-800'}`}
          >
            {capturedImages[i] ? (
              <img src={capturedImages[i]} alt={v.label} className="w-full h-full object-cover" />
            ) : (
               <div className="w-full h-full flex items-center justify-center text-[10px] text-zinc-700">{i+1}</div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
