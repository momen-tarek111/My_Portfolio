import { serveResume } from "@/lib/resume-response";

export const GET = (request: Request) => serveResume(request, "attachment");
