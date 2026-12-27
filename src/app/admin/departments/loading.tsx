import Navbar from "@/components/Navbar";
import { PageSkeleton } from "@/components/ui/Skeleton";

export default function AdminDepartmentsLoading() {
  return (
    <div className="min-h-screen bg-slate-100/80 flex flex-col md:flex-row">
      <Navbar />
      <main className="flex-1 min-w-0">
        <PageSkeleton layout="table" />
      </main>
    </div>
  );
}
