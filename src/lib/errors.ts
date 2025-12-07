export function getErrorMessage(err: unknown, fallback = "Có lỗi xảy ra") {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  if (typeof err === "object" && err !== null && "message" in err) {
    return String((err as { message?: unknown }).message);
  }
  return fallback;
}
