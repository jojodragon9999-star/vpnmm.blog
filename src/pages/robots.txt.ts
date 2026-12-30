import { robotsText } from "../indexing";

export const GET = () =>
  new Response(robotsText(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
