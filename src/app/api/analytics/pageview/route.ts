import { handleAnalytics } from "@/lib/analytics/handler";

export const dynamic = "force-dynamic";
export const POST = (req: Request) => handleAnalytics(req, "pageview");
