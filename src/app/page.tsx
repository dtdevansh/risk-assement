import { redirect } from "next/navigation";
import { getOptionalActor } from "@/services/authService";
import { getRoleHomePath } from "@/services/helpers/sessionHelpers";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const actor = await getOptionalActor();
  if (!actor) {
    redirect("/login");
  }
  if (actor.mustChangePassword) {
    redirect("/change-password");
  }
  redirect(getRoleHomePath(actor.role));
}
