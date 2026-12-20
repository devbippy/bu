import { Suspense } from "react";
import { Dashboard } from "@/components/dashboard/Dashboard";

export const metadata = { title: "Dashboard · Bading University Calendar" };

export default function Page() {
  return (
    <Suspense>
      <Dashboard />
    </Suspense>
  );
}
