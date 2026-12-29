import { Field, Select } from "@/components/form";
import { ROLE_LABEL } from "@/lib/permissions";

export function UserFields({ user }: { user?: { name: string; email: string; role: string } }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Nama" name="name" defaultValue={user?.name} maxLength={100} required />
      <Field label="Email" name="email" type="email" defaultValue={user?.email} maxLength={190} required />
      <Select label="Peran" name="role" defaultValue={user?.role ?? ""} required>
        <option value="">Pilih peran</option>
        {Object.entries(ROLE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </Select>
    </div>
  );
}
