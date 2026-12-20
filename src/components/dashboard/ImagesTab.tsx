"use client";
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useState } from "react";
import { landscapeArt } from "@/lib/art";
import { MONTHS, parseMonthKey, shiftMonthKey } from "@/lib/dates";
import { isAdmin } from "@/lib/permissions";
import { THEMES, themeFor } from "@/lib/themes";
import type { ImageSubmission, ThemeName } from "@/lib/types";
import { useApp } from "../AppProvider";
import { useDialog } from "../ui/Dialog";
import { ImageField } from "../ui/ImageField";

const label = (mk: string) => `${MONTHS[parseMonthKey(mk).m - 1]} ${parseMonthKey(mk).y}`;

export function ImagesTab({ initialMonth }: { initialMonth: string | null }) {
  const { me, today, monthSettings, store, run, settings } = useApp();
  const admin = isAdmin(me);
  const dialog = useDialog();
  const thisMonth = today.slice(0, 7);
  const [mk, setMk] = useState(initialMonth && /^\d{4}-\d{2}$/.test(initialMonth) ? initialMonth : admin ? thisMonth : shiftMonthKey(thisMonth, 1));
  const current = monthSettings.find((x) => x.month_key === mk);
  const [img, setImg] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [credit, setCredit] = useState("");
  const [theme, setTheme] = useState<ThemeName | "">("");
  const [subs, setSubs] = useState<ImageSubmission[]>([]);
  const [newImg, setNewImg] = useState<string | null>(null);
  const [newCaption, setNewCaption] = useState("");

  useEffect(() => {
    setImg(current?.image_url ?? null);
    setCaption(current?.caption ?? "");
    setCredit(current?.credit ?? "");
    setTheme(current?.theme ?? "");
  }, [current, mk]);

  const loadSubs = useCallback(async () => setSubs(await store.listImageSubmissions()), [store]);
  useEffect(() => { loadSubs(); }, [loadSubs]);
  const monthSubs = subs.filter((s) => s.month_key === mk).sort((a, b) => b.vote_count - a.vote_count);
  const months = Array.from({ length: 15 }, (_, i) => shiftMonthKey(thisMonth, i - 2));
  const effective = themeFor(parseMonthKey(mk).m, settings, theme ? { month_key: mk, image_url: null, caption: null, credit: null, theme } : undefined);

  return (
    <>
      <div className="row gap wrap">
        <h1 style={{ flex: 1 }}>Monthly featured image</h1>
        <select style={{ width: "auto" }} value={mk} onChange={(e) => setMk(e.target.value)} aria-label="Month">
          {months.map((k) => <option key={k} value={k}>{label(k)}</option>)}
        </select>
      </div>
      <p className="dash-sub">The big picture at the top of each month. Members suggest images and vote, and a mod picks the winner.</p>

      <div className="section">
        <h2>{label(mk)}</h2>
        <div className="month-current">
          {admin ? (
            <ImageField label="Featured image" value={img} folder="months" aspect="16 / 7" onChange={setImg} />
          ) : (
            <div>
              <img src={current?.image_url || landscapeArt()} alt="" style={{ width: "100%", borderRadius: 12, aspectRatio: "16 / 7", objectFit: "cover" }} />
              {!current?.image_url && <p className="fine">Using the default landscape. Suggest something better below!</p>}
            </div>
          )}
          {admin ? (
            <div>
              <label className="field"><span className="label">Caption</span><input value={caption} placeholder="e.g. Happy Pride, BU! 🏳️‍🌈" onChange={(e) => setCaption(e.target.value)} /></label>
              <label className="field"><span className="label">Credit</span><input value={credit} placeholder="e.g. Art by @someone" onChange={(e) => setCredit(e.target.value)} /></label>
              <label className="field"><span className="label">Theme for this month</span>
                <select value={theme} onChange={(e) => setTheme(e.target.value as ThemeName | "")}>
                  <option value="">Automatic ({THEMES[effective].label})</option>
                  {Object.entries(THEMES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}
                </select>
              </label>
              <button className="btn" onClick={() => run(() => store.saveMonthSetting({ month_key: mk, image_url: img, caption: caption || null, credit: credit || null, theme: theme || null }), `${label(mk)} updated!`)}>Save {MONTHS[parseMonthKey(mk).m - 1]}</button>
            </div>
          ) : (
            <div>
              {current?.caption && <p><b>{current.caption}</b></p>}
              {current?.credit && <p className="muted small">{current.credit}</p>}
            </div>
          )}
        </div>
      </div>

      <div className="section">
        <h2>Community suggestions for {label(mk)}</h2>
        {me && (
          <div className="month-current" style={{ marginBottom: 18 }}>
            <ImageField label="Suggest an image (photo, artwork, meme…)" value={newImg} folder="suggestions" aspect="16 / 7" onChange={setNewImg} />
            <div>
              <label className="field"><span className="label">Caption</span><input value={newCaption} placeholder="Say something about it" onChange={(e) => setNewCaption(e.target.value)} /></label>
              <button className="btn" disabled={!newImg} onClick={async () => {
                await run(() => store.submitImage({ month_key: mk, image_url: newImg!, caption: newCaption || null }), "Thanks! Your image is in the running. 🖼️");
                setNewImg(null); setNewCaption(""); loadSubs();
              }}>Submit for {MONTHS[parseMonthKey(mk).m - 1]}</button>
            </div>
          </div>
        )}
        {monthSubs.length === 0 ? <p className="muted">No suggestions for this month yet.</p> : (
          <div className="subgrid">
            {monthSubs.map((s) => (
              <div key={s.id} className="subcard">
                <img src={s.image_url} alt={s.caption ?? ""} />
                <div className="subcard-body">
                  {s.caption && <b>{s.caption}</b>}
                  <span className="muted small">by {s.submitter_name} <span className={`status status-${s.status}`}>{s.status === "selected" ? "winner" : s.status}</span></span>
                  <div className="row gap-s wrap">
                    <button className={`vote ${s.my_vote ? "on" : ""}`} disabled={!me} onClick={() => run(() => store.voteImage(s.id, !s.my_vote)).then(loadSubs)}>💗 {s.vote_count}</button>
                    <span className="spacer" />
                    {admin && s.status !== "selected" && <button className="btn btn-small btn-ok" onClick={() => run(() => store.reviewImage(s.id, "selected"), "Featured image updated!").then(loadSubs)}>Pick</button>}
                    {admin && s.status === "pending" && <button className="btn btn-small btn-light" onClick={() => run(() => store.reviewImage(s.id, "rejected")).then(loadSubs)}>Pass</button>}
                    {(admin || s.submitted_by === me?.id) && <button className="btn btn-small btn-bad-outline" onClick={async () => { if (await dialog({ title: "Remove this suggestion?", confirm: "Remove", danger: true })) run(() => store.deleteImageSubmission(s.id)).then(loadSubs); }}>×</button>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
