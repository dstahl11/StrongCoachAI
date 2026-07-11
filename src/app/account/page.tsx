import { requireUser } from "@/lib/auth/current-user";
import AccountSettings from "@/components/AccountSettings";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const user = await requireUser({ allowPasswordChange: true });

  return (
    <AccountSettings
      email={user.email}
      name={user.name}
      role={user.role}
      passwordChangeRequired={user.mustChangePassword}
    />
  );
}
