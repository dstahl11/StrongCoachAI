import { requireUser } from "@/lib/auth/current-user";
import AccountSettings from "@/components/AccountSettings";

export const dynamic = "force-dynamic";

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ pw?: string }>;
}) {
  const user = await requireUser();
  const { pw } = await searchParams;

  return (
    <AccountSettings
      email={user.email}
      name={user.name}
      role={user.role}
      passwordChangeRequired={pw === "required" || user.mustChangePassword}
    />
  );
}
