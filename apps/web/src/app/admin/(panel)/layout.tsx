import { AdminNav } from "@/components/admin/AdminNav";
import { requireAdmin } from "@/lib/session";

/** Every admin page: checks the ADMIN login on the server, then shows the sidebar. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  return (
    <div className="min-h-full flex-1 bg-[#f6f4ef]">
      <AdminNav name={admin.name} />
      <main className="px-4 py-8 sm:px-8 lg:ml-60">{children}</main>
    </div>
  );
}
