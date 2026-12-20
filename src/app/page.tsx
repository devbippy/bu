import { Suspense } from "react";
import { CalendarPage } from "@/components/calendar/CalendarPage";

export default function Home() {
  return (
    <Suspense>
      <CalendarPage />
    </Suspense>
  );
}
