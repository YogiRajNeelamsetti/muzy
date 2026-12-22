import { setVote } from "@/app/lib/vote";
export function POST(req: Request) {
  return setVote(req, "down");
}
