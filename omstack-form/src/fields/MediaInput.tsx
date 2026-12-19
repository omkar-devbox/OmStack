"use client";

// External imports
import React, { useState, useEffect, useRef } from "react";

// Internal imports
import { Frame, useExtra, type ExtraProps } from "./FieldWrapper";
import { TextInput } from "./TextInput";
import { jpeg, useUrl, MediaPicker } from "./FileInput";

// Types
type Detector = new () => {
  detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
};

interface Recognition {
  lang: string;
  start(): void;
  abort(): void;
  onresult: (e: { results: { 0: { 0: { transcript: string } } } }) => void;
  onerror: () => void;
  onend: () => void;
}

// Component
/**
 * Shared live camera preview controller used for photo capture (`scan=false`)
 * and barcode/QR detection via the browser `BarcodeDetector` API (`scan=true`).
 */
function Camera({
  scan,
  locked,
  onResult,
}: {
  scan: boolean;
  locked: boolean;
  onResult: (value: File | string) => void;
}) {
  // Hooks
  const videoRef = useRef<HTMLVideoElement>(null);

  // State
  const [isOpen, setIsOpen] = useState(false);
  const [issue, setIssue] = useState("");

  // Event handlers
  async function handleCapture() {
    const video = videoRef.current;
    if (!video?.videoWidth) {
      setIssue("Wait for camera preview");
      return;
    }
    try {
      if (scan) {
        const BarcodeDetectorAPI = (
          window as unknown as { BarcodeDetector: Detector }
        ).BarcodeDetector;
        const [hit] = await new BarcodeDetectorAPI().detect(video);
        if (!hit) {
          setIssue("No code found. Try again.");
          return;
        }
        // Ignore stale results if the preview unmounted while detection was awaiting.
        if (videoRef.current !== video) return;
        onResult(hit.rawValue);
      } else {
        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext("2d")!.drawImage(video, 0, 0);
        const photoFile = await jpeg(canvas);
        if (videoRef.current !== video) return;
        onResult(photoFile);
      }
      setIsOpen(false);
      setIssue("");
    } catch {
      setIssue("Capture failed. Try again.");
    }
  }

  function handleStartCamera() {
    if (scan && !("BarcodeDetector" in window)) {
      setIssue("Scanner unavailable. Enter code manually.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setIssue("Camera unavailable. Use the input instead.");
      return;
    }
    setIssue("");
    setIsOpen(true);
  }

  // Effects
  useEffect(() => {
    if (!isOpen || locked) return;
    let isAlive = true;
    let stream: MediaStream | undefined;
    const stopStream = () =>
      stream?.getTracks().forEach((track) => track.stop());
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: "environment" } } })
      .then((mediaStream) => {
        stream = mediaStream;
        // Stop tracks immediately if the camera closed before permission resolved.
        if (!isAlive) {
          stopStream();
          return;
        }
        if (videoRef.current) videoRef.current.srcObject = mediaStream;
      })
      .catch(() => {
        if (isAlive) {
          setIssue("Camera unavailable or permission denied");
          setIsOpen(false);
        }
      });
    return () => {
      isAlive = false;
      stopStream();
    };
  }, [isOpen, locked]);

  // Render
  return (
    <>
      {isOpen && !locked ? (
        <>
          <video
            playsInline
            muted
            autoPlay
            ref={videoRef}
            style={{ width: "100%" }}
          />
          <button className="sf-media-action" type="button" onClick={handleCapture}>
            {scan ? "Read code" : "Capture photo"}
          </button>
          <button type="button" onClick={() => setIsOpen(false)}>
            Stop camera
          </button>
        </>
      ) : (
        <button className="sf-media-action" type="button" disabled={locked} onClick={handleStartCamera}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            {scan ? <path d="M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5m4-7v8m4-8v8m5-8v8" /> : (
              <>
                <path d="M3 7h4l2-3h6l2 3h4v13H3Z" />
                <circle cx="12" cy="13" r="4" />
              </>
            )}
          </svg>
          {scan ? "Scan barcode or QR" : "Start camera"}
        </button>
      )}
      {issue && <span className="sf-media-error" role="status">{issue}</span>}
    </>
  );
}

/** Photo capture field combining a mobile-friendly file input with a live camera option. */
function CameraCapture(props: ExtraProps<File | null>) {
  // Hooks
  const { id, value, change, locked } = useExtra(props, null);
  const url = useUrl(value);
  const inputRef = useRef<HTMLInputElement>(null);

  // Render
  return (
    <Frame field={props} id={id}>
      <MediaPicker
        id={id}
        action="Choose photo"
        inputRef={inputRef}
        detail={value?.name}
        aria-invalid={Boolean(props.error)}
        accept="image/*"
        capture="environment"
        disabled={locked}
        onChange={(e) => change(e.target.files?.[0] ?? null)}
      />
      <Camera
        locked={locked}
        scan={false}
        onResult={(result) => typeof result !== "string" && change(result)}
      />
      {url && (
        <>
          <img alt="Captured photo" src={url} style={{ width: "100%" }} />
          <button type="button" disabled={locked} onClick={() => {
            if (inputRef.current) inputRef.current.value = "";
            change(null);
          }}>
            Remove photo
          </button>
        </>
      )}
    </Frame>
  );
}

/** Text field paired with a live barcode/QR scanner using the `BarcodeDetector` API. */
function BarcodeScanner(props: ExtraProps) {
  // Hooks
  const { id, value, change, locked } = useExtra(props, "");

  // Render
  return (
    <Frame field={props} id={id}>
      <input
        className="sf-control-box sf-scan-input"
        aria-invalid={Boolean(props.error)}
        name={props.name}
        id={id}
        value={value}
        disabled={locked}
        placeholder={props.placeholder}
        onChange={(e) => change(e.target.value)}
      />
      <Camera
        locked={locked}
        scan
        onResult={(result) => typeof result === "string" && change(result)}
      />
    </Frame>
  );
}

/** Text input augmented with browser speech-to-text dictation (`SpeechRecognition`). */
function VoiceInput({
  lang = "en-IN",
  ...props
}: ExtraProps & { lang?: string }) {
  // Hooks
  const { id, value, change, locked } = useExtra(props, "");
  const recognitionRef = useRef<Recognition | null>(null);

  // State
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState("");

  // Event handlers
  function stopListening() {
    const active = recognitionRef.current;
    recognitionRef.current = null;
    active?.abort();
    setIsListening(false);
  }

  function handleToggleVoice() {
    if (recognitionRef.current) {
      stopListening();
      return;
    }
    const win = window as unknown as Record<string, new () => Recognition>;
    const SpeechRecognitionAPI = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRecognitionAPI) {
      setError("Speech recognition unavailable. Type instead.");
      return;
    }
    try {
      const recognition = new SpeechRecognitionAPI();
      recognitionRef.current = recognition;
      recognition.lang = lang;
      recognition.onresult = (event) => {
        // Guard against late events from an aborted or superseded recognition session.
        if (recognitionRef.current === recognition) {
          change((value + " " + event.results[0][0].transcript).trim());
        }
      };
      recognition.onerror = () => {
        if (recognitionRef.current === recognition) setError("Voice input stopped. Type or retry.");
      };
      recognition.onend = () => {
        if (recognitionRef.current === recognition) {
          recognitionRef.current = null;
          setIsListening(false);
        }
      };
      setError("");
      recognition.start();
      setIsListening(true);
    } catch {
      recognitionRef.current = null;
      setError("Cannot start microphone.");
    }
  }

  // Effects
  useEffect(
    () => () => {
      const activeRecognition = recognitionRef.current;
      recognitionRef.current = null;
      activeRecognition?.abort();
    },
    [],
  );
  useEffect(() => {
    if (locked) stopListening();
  }, [locked]);

  // Render
  return (
    <TextInput
      {...props}
      id={id}
      defaultValue={undefined}
      value={value}
      onChange={change}
      error={props.error || error}
      readOnly={props.readOnly || isListening}
      suffixIcon={
        <button
          className="sf-voice-action"
          type="button"
          aria-pressed={isListening}
          disabled={locked}
          onClick={handleToggleVoice}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <rect x="9" y="2" width="6" height="12" rx="3" />
            <path d="M5 10a7 7 0 0 0 14 0M12 17v5" />
          </svg>
          {isListening ? "Stop" : "Dictate"}
        </button>
      }
    />
  );
}

/**
 * Pointer-driven SVG signature pad that stores each stroke as a polyline point string
 * normalized to a 640×180 coordinate space.
 */
function SignaturePad(props: ExtraProps<string[]>) {
  // Hooks
  const { id, value, change, locked } = useExtra(props, []);

  // State
  const [currentStroke, setCurrentStroke] = useState("");

  // Helper functions
  // Scale rendered pixel coordinates into the fixed 640x180 SVG viewBox.
  function getSvgPoint(event: React.PointerEvent<SVGSVGElement>): string {
    const rect = event.currentTarget.getBoundingClientRect();
    return (
      Math.round(((event.clientX - rect.left) * 640) / rect.width) +
      "," +
      Math.round(((event.clientY - rect.top) * 180) / rect.height)
    );
  }

  // Event handlers
  function handlePointerDown(event: React.PointerEvent<SVGSVGElement>) {
    if (locked) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setCurrentStroke(getSvgPoint(event));
  }

  function handlePointerMove(event: React.PointerEvent<SVGSVGElement>) {
    if (
      currentStroke &&
      event.currentTarget.hasPointerCapture(event.pointerId)
    ) {
      setCurrentStroke(currentStroke + " " + getSvgPoint(event));
    }
  }

  function handlePointerUp(event: React.PointerEvent<SVGSVGElement>) {
    if (currentStroke) change([...value, currentStroke + " " + getSvgPoint(event)]);
    setCurrentStroke("");
  }

  // Render
  return (
    <Frame field={props} id={id}>
      <svg
        id={id}
        className="sf-signature"
        aria-label="Signature pad"
        viewBox="0 0 640 180"
        preserveAspectRatio="none"
        style={{
          touchAction: "none",
          width: "100%",
          height: 180,
          border: "1px dashed var(--sf-border-hover, currentColor)",
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerCancel={() => setCurrentStroke("")}
        onPointerUp={handlePointerUp}
      >
        {[...value, currentStroke].map((strokePoints, index) => (
          <polyline
            key={index}
            points={strokePoints}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </svg>
      <div>
        <button
          type="button"
          disabled={locked || !value.length}
          onClick={() => change(value.slice(0, -1))}
        >
          Undo stroke
        </button>
        <button
          type="button"
          disabled={locked || !value.length}
          onClick={() => change([])}
        >
          Clear signature
        </button>
      </div>
    </Frame>
  );
}

// Export
export { CameraCapture, BarcodeScanner, VoiceInput, SignaturePad };
