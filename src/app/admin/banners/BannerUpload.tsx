"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { uploadBanner } from "../actions";

const W = 1600, H = 700; // shown at 16:7 on Home; larger images are shrunk in the browser

/** Shrink to at most 1600×700 (keeping the picture's shape) and re-encode as JPEG. */
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, W / bmp.width, H / bmp.height);
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * s);
  c.height = Math.round(bmp.height * s);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", 0.86));
}

export function BannerUpload() {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [state, setState] = useState<{ ok: boolean; message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const pick = async (f?: File) => {
    setState(null);
    setBlob(null);
    setPreview(null);
    if (!f) return;
    try {
      const b = await shrink(f);
      setBlob(b);
      setPreview(URL.createObjectURL(b));
    } catch {
      setState({ ok: false, message: "That file couldn't be read as an image. Try a JPG or PNG." });
    }
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!blob) return setState({ ok: false, message: "Choose an image." });
    const fd = new FormData(e.currentTarget);
    fd.set("image", new File([blob], "banner.jpg", { type: "image/jpeg" }));
    setBusy(true);
    try {
      const r = await uploadBanner(fd);
      setState(r);
      if (r.ok) {
        form.current?.reset();
        setPreview(null);
        setBlob(null);
        router.refresh();
      }
    } catch {
      setState({ ok: false, message: "Upload failed. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form ref={form} onSubmit={submit} className="stack-form" data-testid="banner-form">
      <label>
        Image
        <input type="file" name="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => pick(e.target.files?.[0])} data-testid="banner-file" />
      </label>
      <p className="xs muted" style={{ margin: 0 }}>Wide pictures work best (about 16:7, e.g. 1600 × 700). Keep important text away from the edges.</p>
      {preview && (
        <div className="banner-frame" style={{ maxWidth: 420 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Preview of the banner" />
        </div>
      )}
      <label>Title (read out to screen-reader users)<input name="title" required placeholder="e.g. Annual Science Fair — Fri 18 Dec" /></label>
      <div className="form-grid">
        <label>Opens (optional app link)<input name="linkHref" placeholder="/updates/events" /></label>
        <label>Hide after (optional)<input type="date" name="endsOn" /></label>
      </div>
      <fieldset className="check-grid" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="xs muted">Only for classes (leave empty for the whole school)</legend>
        {[6, 7, 8, 9, 10, 11, 12].map((g) => <label key={g}><input type="checkbox" name="grades" value={g} /> Class {g}</label>)}
      </fieldset>
      <div className="row" style={{ gap: 10 }}>
        <button className="btn btn-primary" disabled={busy} data-testid="banner-submit">{busy ? "Uploading…" : "Publish banner"}</button>
        {state && <span role="status" className={`small ${state.ok ? "ok-text" : "bad-text"}`} data-testid="banner-result">{state.message}</span>}
      </div>
    </form>
  );
}
