"use client";
import { useState } from "react";
import { MONTHS, daysInMonth } from "@/lib/dates";
import { ROLE_LABEL } from "@/lib/permissions";
import { useApp } from "../AppProvider";
import { Avatar } from "../ui/Avatar";
import { Modal } from "../ui/Modal";

export function ProfileModal() {
  const { me, store, run, setModal } = useApp();
  const [y0, m0, d0] = (me?.birthday ?? "0000-00-00").split("-").map(Number);
  const [name, setName] = useState(me?.display_name ?? "");
  const [month, setMonth] = useState(m0 || 0);
  const [day, setDay] = useState(d0 || 0);
  const [year, setYear] = useState(y0 > 1900 ? String(y0) : "");
  const [pub, setPub] = useState(me?.birthday_public ?? true);
  const [remind, setRemind] = useState(me?.reminder_opt_in ?? false);
  const [mins, setMins] = useState(me?.reminder_minutes ?? 60);
  if (!me) return null;
  const maxDay = month ? daysInMonth(2000, month) : 31;

  async function save() {
    const birthday = month && day ? `${year && /^\d{4}$/.test(year) ? year : "0000"}-${String(month).padStart(2, "0")}-${String(Math.min(day, maxDay)).padStart(2, "0")}` : null;
    await run(() => store.updateMyProfile({ display_name: name.trim() || null, birthday, birthday_public: pub, reminder_opt_in: remind, reminder_minutes: mins }), "Profile saved!");
    setModal(null);
  }

  return (
    <Modal onClose={() => setModal(null)} label="My profile">
      <form className="eform" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="row gap">
          <Avatar src={me.avatar_url} name={me.display_name ?? me.username} size={56} />
          <div><h2 style={{ margin: 0 }}>{me.display_name ?? me.username}</h2><span className={`rolepill role-${me.role}`}>{ROLE_LABEL[me.role]}</span></div>
        </div>
        <label className="field"><span className="label">Display name on the calendar</span>
          <input value={name} placeholder={me.username} onChange={(e) => setName(e.target.value)} /></label>

        <fieldset className="fset">
          <legend>🎂 Birthday</legend>
          <div className="grid3">
            <label className="field"><span className="label">Month</span>
              <select value={month} onChange={(e) => setMonth(Number(e.target.value))}>
                <option value={0}>—</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </select></label>
            <label className="field"><span className="label">Day</span>
              <select value={day} onChange={(e) => setDay(Number(e.target.value))}>
                <option value={0}>—</option>{Array.from({ length: maxDay }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
              </select></label>
            <label className="field"><span className="label">Year (optional)</span>
              <input inputMode="numeric" maxLength={4} placeholder="private" value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, ""))} /></label>
          </div>
          <label className="check"><input type="checkbox" checked={pub} onChange={(e) => setPub(e.target.checked)} /> Show my birthday on the community calendar</label>
          <p className="fine">If you add your birth year, your age will show on your birthday. Leave it blank to keep it private.</p>
        </fieldset>

        <fieldset className="fset">
          <legend>🔔 Discord DM reminders</legend>
          <label className="check"><input type="checkbox" checked={remind} onChange={(e) => setRemind(e.target.checked)} /> DM me before events I&apos;m going to or interested in</label>
          {remind && (
            <label className="field"><span className="label">How early?</span>
              <select value={mins} onChange={(e) => setMins(Number(e.target.value))}>
                {[[15, "15 minutes"], [30, "30 minutes"], [60, "1 hour"], [180, "3 hours"], [1440, "1 day"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select></label>
          )}
        </fieldset>
        <div className="eform-foot"><span className="spacer" />
          <button type="button" className="btn btn-light" onClick={() => setModal(null)}>Cancel</button>
          <button className="btn" type="submit">Save</button>
        </div>
      </form>
    </Modal>
  );
}
