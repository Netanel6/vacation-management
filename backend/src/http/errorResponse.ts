import { Response } from "commoneventframework";

export function errorResponse(status: number, code: string, message: string): InstanceType<typeof Response> {
  return new Response(status, { error: { code, message } });
}
