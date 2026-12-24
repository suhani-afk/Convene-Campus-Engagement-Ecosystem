"use client";
import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Upload, Check, Printer } from "lucide-react";
type Result = {
  ok: boolean;
  message: string;
  redirect?: string;
};
export async function perform(action: string, data: unknown): Promise<Result> {
  const response = await fetch(`/api/actions/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.message || "Please try again.");
  return result;
}
export function ActionButton({
  action,
  data,
  children,
  className = "btn",
  confirm,
  disabled = false,
}: {
  action: string;
  data: unknown;
  children: React.ReactNode;
  className?: string;
  confirm?: string;
  disabled?: boolean;
}) {
  const [pending, setPending] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState(false),
    router = useRouter();
  async function run() {
    if (confirm && !window.confirm(confirm)) return;
    setPending(true);
    setMessage("");
    setError(false);
    try {
      const r = await perform(action, data);
      setMessage(r.message);
      if (r.redirect) router.push(r.redirect);
      router.refresh();
    } catch (e) {
      setError(true);
      setMessage(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setPending(false);
    }
  }
  return (
    <span className="action-wrap">
      <button
        className={className}
        type="button"
        onClick={run}
        disabled={disabled || pending}
      >
        {pending ? <LoaderCircle size={16} className="spin" /> : null}
        {children}
      </button>
      {message && (
        <span
          className={`action-message ${error ? "error-text" : "positive"}`}
          role={error ? "alert" : "status"}
        >
          {message}
        </span>
      )}
    </span>
  );
}
export function ApiForm({
  action,
  children,
  submitLabel = "Save changes",
  initial = {},
  className = "",
  redirect,
}: {
  action: string;
  children: React.ReactNode;
  submitLabel?: string;
  initial?: Record<string, unknown>;
  className?: string;
  redirect?: string;
}) {
  const [pending, setPending] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState(false),
    router = useRouter();
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setMessage("");
    setError(false);
    const form = e.currentTarget,
      fd = new FormData(form);
    const data: Record<string, unknown> = {
      ...initial,
      ...Object.fromEntries(fd),
    };
    form
      .querySelectorAll<HTMLInputElement>('input[type="checkbox"]')
      .forEach((input) => {
        data[input.name] = input.checked;
      });
    try {
      const result = await perform(action, data);
      setMessage(result.message);
      if (result.redirect || redirect)
        router.push(result.redirect || redirect!);
      router.refresh();
    } catch (e) {
      setError(true);
      setMessage(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setPending(false);
    }
  }
  return (
    <form className={`form-stack ${className}`} onSubmit={submit}>
      {children}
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
          {pending ? <LoaderCircle className="spin" size={17} /> : null}
          {pending ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
export function UploadField({
  name,
  label,
  initialValue = "",
  onChange,
}: {
  name: string;
  label: string;
  initialValue?: string;
  onChange?: (url: string) => void;
}) {
  const [url, setUrl] = useState(initialValue),
    [pending, setPending] = useState(false),
    [error, setError] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  async function upload(file: File) {
    setPending(true);
    setError("");
    try {
      const body = new FormData();
      body.append("file", file);
      body.append(
        "purpose",
        name.toLowerCase().includes("avatar") ? "avatar" : "poster",
      );
      const r = await fetch("/api/uploads", { method: "POST", body });
      const data = await r.json();
      if (!r.ok) throw new Error(data.message);
      setUrl(data.url);
      onChange?.(data.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <input type="hidden" name={name} value={url} />
      <div className="upload-box">
        {url && <img src={url} alt="Uploaded preview" />}
        <Upload size={25} />
        <button
          type="button"
          className="text-link"
          onClick={() => ref.current?.click()}
          disabled={pending}
        >
          {pending ? "Uploading…" : url ? "Replace image" : "Choose an image"}
        </button>
        <p className="muted small">JPEG, PNG or WebP · Up to 5 MB</p>
        <input
          ref={ref}
          aria-label={label}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={pending}
          onChange={(e) => {
            if (e.target.files?.[0]) void upload(e.target.files[0]);
          }}
        />
      </div>
      {url && (
        <button
          type="button"
          className="text-button small"
          onClick={() => {
            setUrl("");
            onChange?.("");
          }}
        >
          Remove image
        </button>
      )}
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
export function PrintTicket({
  label = "Print ticket",
}: { label?: string } = {}) {
  return (
    <button className="btn secondary" onClick={() => window.print()}>
      <Printer size={17} /> {label}
    </button>
  );
}
