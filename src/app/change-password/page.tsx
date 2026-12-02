import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { NavBar } from "@/components/NavBar";

export default function ChangePasswordPage() {
  return (
    <div className="min-h-screen bg-slate-50">
      <NavBar />
      <main className="mx-auto max-w-sm px-4 py-12">
        <ChangePasswordForm />
      </main>
    </div>
  );
}
