import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AdminHeader } from "@/components/AdminHeader";
import { MemoRecorder } from "@/components/MemoRecorder";

export default async function MemoPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <div className="flex flex-1 flex-col">
      <AdminHeader title="New voice memo" />

      <main className="mx-auto w-full max-w-md flex-1 px-4 py-8">
        <div className="panel rounded-lg p-5">
          <MemoRecorder userId={user.id} />
        </div>
      </main>
    </div>
  );
}
