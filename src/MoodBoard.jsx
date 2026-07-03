import { useState, useEffect, useRef } from "react";

const TAPE_COLORS = [
  { name: "rose", hex: "#c97b84" },
  { name: "sage", hex: "#8a9a7e" },
  { name: "mustard", hex: "#d4a73d" },
  { name: "sky", hex: "#7c96a8" },
];

const STORAGE_KEY = "moodboard:pins";

function resizeImage(file, maxWidth = 760, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Could not decode image"));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, img.width * scale);
        canvas.height = Math.max(1, img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function randRange(min, max) {
  return Math.random() * (max - min) + min;
}

export default function MoodBoard() {
  const [pins, setPins] = useState([]);
  const [caption, setCaption] = useState("");
  const [color, setColor] = useState(TAPE_COLORS[0].hex);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [storageAvailable, setStorageAvailable] = useState(true);
  const fileInputRef = useRef(null);
  const [pendingFile, setPendingFile] = useState(null);
  const [pendingPreview, setPendingPreview] = useState(null);

  // best-effort load — never blocks the UI
  useEffect(() => {
    (async () => {
      try {
        if (!window.storage) {
          setStorageAvailable(false);
          return;
        }
        const result = await window.storage.get(STORAGE_KEY, false);
        if (result && result.value) {
          const parsed = JSON.parse(result.value);
          if (Array.isArray(parsed)) setPins(parsed);
        }
      } catch (e) {
        setStorageAvailable(false);
      }
    })();
  }, []);

  function persist(next) {
    if (!storageAvailable || !window.storage) return;
    try {
      window.storage.set(STORAGE_KEY, JSON.stringify(next), false).catch(() => {
        setStorageAvailable(false);
      });
    } catch (e) {
      setStorageAvailable(false);
    }
  }

  function handleFileChange(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("That file isn't an image.");
      return;
    }
    setError("");
    setPendingFile(file);
    const reader = new FileReader();
    reader.onload = () => setPendingPreview(reader.result);
    reader.readAsDataURL(file);
  }

  function addPinToBoard(url) {
    const pin = {
      id: Date.now() + "-" + Math.random().toString(36).slice(2, 8),
      url,
      caption: caption.trim(),
      color,
      rotation: randRange(-3, 3).toFixed(2),
      tapeRotation: randRange(-6, 6).toFixed(2),
      tapeLeft: randRange(28, 62).toFixed(1),
      broken: false,
    };
    const next = [pin, ...pins];
    setPins(next);
    persist(next);
    setCaption("");
    setUrlValue("");
    setPendingFile(null);
    setPendingPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handlePinClick() {
    setError("");

    if (!pendingFile) {
      setError("Choose an image first — click the box above to browse your files.");
      return;
    }
    setBusy(true);
    resizeImage(pendingFile)
      .then((dataUrl) => {
        setBusy(false);
        addPinToBoard(dataUrl);
      })
      .catch(() => {
        setBusy(false);
        setError("Couldn't process that image, try a different file.");
      });
  }

  function removePin(id) {
    const next = pins.filter((p) => p.id !== id);
    setPins(next);
    persist(next);
  }

  function markBroken(id) {
    const next = pins.map((p) => (p.id === id ? { ...p, broken: true } : p));
    setPins(next);
    persist(next);
  }

  return (
    <div className="mb-root">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;0,9..144,700;1,9..144,500&family=Caveat:wght@500;600;700&family=Work+Sans:wght@400;500;600&display=swap');

        .mb-root{
          --cork:#c9a876;
          --ink:#2b2620;
          --paper:#faf6ed;
          --rose:#c97b84;
          --mustard:#d4a73d;
          font-family:'Work Sans', sans-serif;
          color:var(--ink);
          min-height:100%;
          padding: 32px 20px 80px;
          background-color: var(--cork);
          background-image:
            radial-gradient(circle at 15% 20%, rgba(0,0,0,0.06) 0, rgba(0,0,0,0.06) 2px, transparent 2px),
            radial-gradient(circle at 65% 55%, rgba(0,0,0,0.05) 0, rgba(0,0,0,0.05) 2px, transparent 2px),
            radial-gradient(circle at 40% 80%, rgba(0,0,0,0.055) 0, rgba(0,0,0,0.055) 2px, transparent 2px),
            radial-gradient(circle at 85% 15%, rgba(0,0,0,0.05) 0, rgba(0,0,0,0.05) 2px, transparent 2px),
            linear-gradient(160deg, #cdab7a, #b8925f 60%, #c9a876);
          background-size: 37px 37px, 53px 53px, 61px 61px, 45px 45px, cover;
          border-radius: 8px;
        }
        .mb-wrap{ max-width: 1100px; margin: 0 auto; }
        .mb-header{ text-align:center; margin-bottom: 28px; }
        .mb-eyebrow{
          font-family:'Caveat', cursive;
          font-size: 20px;
          color:#4a3f2e;
          display:inline-block;
          transform: rotate(-2deg);
          margin-bottom:-4px;
        }
        .mb-h1{
          font-family:'Fraunces', serif;
          font-weight:700;
          font-size: clamp(32px, 5vw, 52px);
          margin:0;
          letter-spacing:-0.5px;
          text-shadow: 0 1px 0 rgba(255,255,255,0.25);
        }
        .mb-sub{ font-size:14px; color:#4a3f2e; opacity:0.85; margin-top:6px; }

        .mb-composer{
          max-width: 480px;
          margin: 0 auto 40px;
          background: var(--paper);
          border-radius: 4px;
          padding: 18px 20px 16px;
          box-shadow: 0 14px 30px -10px rgba(0,0,0,0.45), 0 2px 0 rgba(255,255,255,0.4) inset;
          transform: rotate(-0.5deg);
          position: relative;
        }
        .mb-composer::before{
          content:"";
          position:absolute; top:-13px; left:50%;
          transform: translateX(-50%) rotate(-3deg);
          width:70px; height:24px;
          background: rgba(212,167,61,0.75);
          box-shadow: 0 2px 4px rgba(0,0,0,0.15);
        }
        .mb-dropzone{
          border: 1.5px dashed #cbbf9e;
          border-radius: 4px;
          padding: 18px;
          text-align:center;
          cursor:pointer;
          background:#fffdf8;
          font-size: 13px;
          color:#7a6f5a;
          display:block;
        }
        .mb-dropzone img{ max-height:120px; border-radius:2px; margin-bottom:8px; }

        .mb-composer input[type="text"], .mb-composer input[type="url"], .mb-composer textarea{
          width:100%; font-family:'Work Sans', sans-serif; font-size:14.5px;
          border:1.5px solid #e3dac2; background:#fffdf8; border-radius:3px;
          padding:9px 10px; color: var(--ink); resize:none;
        }
        .mb-composer input:focus, .mb-composer textarea:focus{ outline:none; border-color: var(--mustard); }
        .mb-label{ display:block; font-size:11.5px; text-transform:uppercase; letter-spacing:0.08em; font-weight:600; color:#7a6f5a; margin:12px 0 5px; }

        .mb-swatches{ display:flex; gap:8px; margin-top:4px; }
        .mb-swatch{ width:22px; height:22px; border-radius:50%; cursor:pointer; border:2px solid transparent; padding:0; }
        .mb-swatch.selected{ border-color: var(--ink); }

        .mb-btn{
          margin-top:16px; width:100%; background: var(--ink); color: var(--paper);
          border:none; border-radius:3px; font-family:'Fraunces', serif; font-weight:600;
          font-size:15px; padding:11px; cursor:pointer; display:flex; align-items:center;
          justify-content:center; gap:8px; transition: background 0.15s ease, transform 0.15s ease;
        }
        .mb-btn:hover{ background:#463c2c; transform: translateY(-1px); }
        .mb-btn:disabled{ opacity:0.6; cursor:default; transform:none; }
        .mb-error{
          font-size:13px; color:#7a2f36; margin-top:10px; padding:8px 10px;
          background:#f6e2e2; border:1px solid #e3b8ba; border-radius:3px;
        }
        .mb-notice{ font-size: 12px; color:#7a6f5a; text-align:center; margin-top:10px; }

        .mb-board{ columns: 4 250px; column-gap: 24px; }
        @media (max-width:900px){ .mb-board{ columns: 2 210px; } }
        @media (max-width:520px){ .mb-board{ columns: 1; } }

        .mb-pin{
          break-inside: avoid; margin-bottom:24px; background: var(--paper);
          padding:12px 12px 15px; border-radius:2px; position:relative;
          box-shadow: 0 10px 22px -8px rgba(0,0,0,0.4);
          transition: transform 0.22s ease, box-shadow 0.22s ease;
        }
        .mb-pin:hover{ transform: rotate(0deg) scale(1.02) !important; box-shadow: 0 18px 30px -10px rgba(0,0,0,0.5); z-index:5; }
        .mb-tape{ position:absolute; top:-12px; width:64px; height:22px; opacity:0.8; box-shadow:0 2px 3px rgba(0,0,0,0.15); }
        .mb-pin img{ width:100%; display:block; border-radius:1px; background:#ece4cf; min-height:70px; object-fit:cover; }
        .mb-cap{ font-family:'Caveat', cursive; font-size:21px; line-height:1.25; margin-top:9px; color:#3a3226; word-break:break-word; }
        .mb-remove{
          position:absolute; top:6px; right:6px; width:23px; height:23px; border-radius:50%;
          background:rgba(43,38,32,0.75); color:#fff; border:none; font-size:13px; cursor:pointer;
          opacity:0; transition: opacity 0.15s ease, background 0.15s ease;
          display:flex; align-items:center; justify-content:center; line-height:1;
        }
        .mb-pin:hover .mb-remove{ opacity:1; }
        .mb-remove:hover{ background: var(--rose); }
        .mb-broken{ padding:26px 8px; text-align:center; font-size:12.5px; color:#8a5a5a; background:#f3ecd9; border-radius:1px; }

        .mb-empty{ text-align:center; padding:50px 20px; color:#4a3f2e; }
        .mb-empty .big{ font-family:'Caveat', cursive; font-size:28px; display:block; transform: rotate(-1.5deg); opacity:0.9; margin-bottom:4px;}
      `}</style>

      <div className="mb-wrap">
        <div className="mb-header">
          <h1 className="mb-h1">Mood Board</h1>
          <p className="mb-sub">Pin images and notes.</p>
        </div>

        <div className="mb-composer">
          <label className="mb-dropzone" htmlFor="mb-file-input">
            {pendingPreview ? (
              <img src={pendingPreview} alt="Selected preview" />
            ) : (
              <div style={{ fontSize: 22, marginBottom: 6 }}>🖼</div>
            )}
            <div>{pendingPreview ? "Looks good — click to change" : "Click to choose an image"}</div>
            <input
              id="mb-file-input"
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              style={{ display: "none" }}
            />
          </label>

          <label className="mb-label" htmlFor="mb-caption">Caption</label>
          <textarea
            id="mb-caption"
            rows={2}
            placeholder="what does this remind you of?"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
          />

          <label className="mb-label">Tape color</label>
          <div className="mb-swatches">
            {TAPE_COLORS.map((c) => (
              <button
                type="button"
                key={c.hex}
                className={"mb-swatch " + (color === c.hex ? "selected" : "")}
                style={{ background: c.hex }}
                onClick={() => setColor(c.hex)}
                aria-label={c.name + " tape"}
              />
            ))}
          </div>

          <button className="mb-btn" type="button" disabled={busy} onClick={handlePinClick}>
            {busy ? "Pinning..." : "Pin it ✦"}
          </button>
          {error && <div className="mb-error">{error}</div>}
          {!storageAvailable && (
            <div className="mb-notice">Your board will stay for this session but won't be saved for next time.</div>
          )}
        </div>

        {pins.length === 0 ? (
          <div className="mb-empty">
            <span className="big">Your board is empty.</span>
            Pin your first image above to get started.
          </div>
        ) : (
          <div className="mb-board">
            {pins.map((p) => (
              <div key={p.id} className="mb-pin" style={{ transform: "rotate(" + p.rotation + "deg)" }}>
                <div
                  className="mb-tape"
                  style={{
                    left: p.tapeLeft + "%",
                    transform: "translateX(-50%) rotate(" + p.tapeRotation + "deg)",
                    background: p.color,
                  }}
                />
                <button className="mb-remove" onClick={() => removePin(p.id)} title="Unpin" type="button">
                  ✕
                </button>
                {p.broken ? (
                  <div className="mb-broken">image failed to load</div>
                ) : (
                  <img src={p.url} alt={p.caption || "mood board image"} onError={() => markBroken(p.id)} />
                )}
                {p.caption && <div className="mb-cap">{p.caption}</div>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
