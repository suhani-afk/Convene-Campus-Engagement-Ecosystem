"use client";
import { useState, useRef, useEffect } from "react";
import { Camera, ScanLine, LoaderCircle, X } from "lucide-react";
import { perform } from "./actions";
export function CheckInForm({ eventId }: { eventId: string }) {
  const [credential, setCredential] = useState(""),
    [pending, setPending] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState(false),
    [scanning, setScanning] = useState(false);
  const video = useRef<HTMLVideoElement>(null),
    stream = useRef<MediaStream | null>(null),
    timer = useRef<ReturnType<typeof setInterval> | null>(null);
  function stop() {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setScanning(false);
  }
  useEffect(
    () => () => {
      stream.current?.getTracks().forEach((t) => t.stop());
      if (timer.current) clearInterval(timer.current);
    },
    [],
  );
  async function scan() {
    setMessage("");
    setError(false);
    try {
      const Detector = (
        window as unknown as {
          BarcodeDetector?: new (options: { formats: string[] }) => {
            detect: (video: HTMLVideoElement) => Promise<
              {
                rawValue: string;
              }[]
            >;
          };
        }
      ).BarcodeDetector;
      if (!Detector)
        throw new Error(
          "Camera scanning is not supported in this browser. Paste or type the scanned QR credential below.",
        );
      stream.current = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      setScanning(true);
      if (video.current) {
        video.current.srcObject = stream.current;
        await video.current.play();
      }
      const detector = new Detector({ formats: ["qr_code"] });
      timer.current = setInterval(async () => {
        if (!video.current) return;
        try {
          const codes = await detector.detect(video.current);
          if (codes[0]?.rawValue) {
            setCredential(codes[0].rawValue);
            setMessage("QR code captured. Verify the ticket below.");
            stop();
          }
        } catch {}
      }, 500);
    } catch (e) {
      stop();
      setError(true);
      setMessage(e instanceof Error ? e.message : "Camera unavailable.");
    }
  }
  async function check(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setMessage("");
    setError(false);
    try {
      const result = await perform("check-in", { eventId, credential });
      setMessage(result.message);
      setCredential("");
    } catch (e) {
      setError(true);
      setMessage(e instanceof Error ? e.message : "Could not verify ticket.");
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="stack">
      <div className="inline wrap">
        <button
          type="button"
          className="btn secondary"
          onClick={scanning ? stop : scan}
        >
          {scanning ? <X size={17} /> : <Camera size={17} />}{" "}
          {scanning ? "Stop camera" : "Scan a QR code"}
        </button>
        <span className="small muted">
          Camera support depends on your browser.
        </span>
      </div>
      <video
        ref={video}
        style={{
          display: scanning ? "block" : "none",
          width: "100%",
          maxHeight: 300,
          borderRadius: 12,
        }}
        muted
        playsInline
        aria-label="Ticket QR scanner"
      />
      <form className="form-stack" onSubmit={check}>
        <label className="field">
          Ticket credential
          <textarea
            value={credential}
            onChange={(e) => setCredential(e.target.value)}
            required
            maxLength={500}
            placeholder="convene:…"
            style={{ minHeight: 85 }}
            autoComplete="off"
          />
        </label>
        {message && (
          <div
            className={`notice ${error ? "error" : "success"}`}
            role={error ? "alert" : "status"}
          >
            {message}
          </div>
        )}
        <div>
          <button className="btn" disabled={pending}>
            {pending ? (
              <LoaderCircle size={17} className="spin" />
            ) : (
              <ScanLine size={17} />
            )}{" "}
            Verify &amp; check in
          </button>
        </div>
      </form>
      <p className="small muted">
        Check-in is available from two hours before the event until two hours
        after it ends. Each ticket can be checked in once.
      </p>
    </div>
  );
}
