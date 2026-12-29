import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { userFromToken } from "@/services/auth";
import { can, type Permission } from "./permissions";

const COOKIE = "inventaris_sesi";

export async function sessionToken() {
  return (await cookies()).get(COOKIE)?.value;
}

export async function setSessionCookie(token: string, expires: Date) {
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    expires,
  });
}

export async function clearSessionCookie() {
  (await cookies()).delete(COOKIE);
}

export const currentUser = cache(async () => {
  const token = await sessionToken();
  return token ? userFromToken(token) : null;
});

/** Dipanggil di setiap halaman dan aksi, bukan hanya di layout. */
export async function requireUser(permission?: Permission) {
  const user = await currentUser();
  if (!user) redirect("/masuk");
  if (user.mustChangePassword) redirect("/ganti-sandi");
  if (permission && !can(user, permission)) redirect("/");
  return user;
}
