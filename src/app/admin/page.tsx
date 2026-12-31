import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import AdminPanel from "@/components/admin/AdminPanel";

export const metadata: Metadata = { title: "Admin · myLand", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// The owner's panel (2026-11-07). Anyone else — signed out or not an admin —
// gets the plain 404: the page doesn't admit it exists. Every action is
// checked again in the database (admin_guard), not only here.
export default async function AdminPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) notFound();
  const { data: isAdmin, error } = await supabase.rpc("is_admin");
  // The database didn't answer: that is not "not an admin". Say so instead of a 404 that looks like the page is gone.
  if (error) {
    console.error("[admin] is_admin failed", error.message);
    return <p style={{ padding: 24, color: "#f2eef6", font: "500 14px system-ui" }}>No se pudo comprobar tu sesión. Recarga la página.</p>;
  }
  if (isAdmin !== true) notFound();
  return <AdminPanel />;
}
