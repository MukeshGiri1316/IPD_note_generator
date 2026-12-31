import Navbar from "@/components/Navbar";
import { PageSkeleton } from "@/components/ui/Skeleton";

export default function AdminAiUsageLoading() {
  return (
    <div className="min-h-screen bg-slate-100 flex flex-col md:flex-row">
      <Navbar />
      <main className="flex-1 min-w-0">
        <PageSkeleton layout="dashboard" />
      </main>
    </div>
  );
}
