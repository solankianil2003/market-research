import TrackerDashboard from "@/components/TrackerDashboard";
import { loadState } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialState = await loadState();
  return <TrackerDashboard initialState={initialState} />;
}
