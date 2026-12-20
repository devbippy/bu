"use client";
import { useApp } from "../AppProvider";
import { DayModal } from "./DayModal";
import { EventForm } from "./EventForm";
import { EventModal } from "./EventModal";
import { ProfileModal } from "./ProfileModal";

export function ModalHost() {
  const { modal } = useApp();
  if (!modal) return null;
  switch (modal.kind) {
    case "event": return <EventModal key={modal.occurrence.key} o={modal.occurrence} />;
    case "day": return <DayModal date={modal.date} />;
    case "form": return <EventForm key={modal.event?.id ?? modal.copy?.id ?? modal.date ?? "new"} event={modal.event} date={modal.date} copy={modal.copy} />;
    case "profile": return <ProfileModal />;
  }
}
