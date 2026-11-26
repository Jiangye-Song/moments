import { AdminDashboard } from "@/components/admin-dashboard"

export default function AdminPage() {
  return <AdminDashboard displayVoidIcon={process.env.DISPLAY_VOID_ICON === "true"} />
}
