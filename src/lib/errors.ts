import type { z } from "zod";

/** Kesalahan yang pesannya aman dan berguna untuk ditampilkan ke pengguna. */
export class AppError extends Error {
  constructor(
    message: string,
    public fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

export function parse<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) fields[String(issue.path[0])] ??= issue.message;
  throw new AppError("Periksa lagi isian yang ditandai.", fields);
}

export async function uniqueOr<T>(work: Promise<T>, field: string, message: string): Promise<T> {
  try {
    return await work;
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") throw new AppError(message, { [field]: message });
    throw e;
  }
}
