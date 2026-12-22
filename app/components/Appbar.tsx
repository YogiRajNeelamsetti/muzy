"use client";

import { signIn, signOut, useSession } from "next-auth/react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { usePathname } from "next/navigation";
import { Music } from "lucide-react";
export function Appbar() {
  const session = useSession();
  const pathname = usePathname();

  return (
    <div className="flex justify-between px-5 sm:px-12 lg:px-20 pt-5">
      <div className="pt-2">
        <Link className="flex items-center justify-center" href="/">
          <Music className="h-8 w-8 text-purple-400" />
          <span className="ml-2 font-bold text-3xl text-purple-400">MUZY</span>
        </Link>
      </div>
      <div className="pt-1 flex items-center gap-3">
        {session.data?.user && pathname.startsWith("/creator/") && (
          <Link className="text-sm underline" href="/dashboard">
            My room
          </Link>
        )}

        {session.data?.user && (
          <Button
            className="bg-[#30283f] text-[#decfff] hover:bg-[#44385a]"
            onClick={() => signOut({ callbackUrl: "/" })}
          >
            Log Out
          </Button>
        )}
        {!session.data?.user && pathname !== "/" && (
          <Button
            className="bg-[#30283f] text-[#decfff] hover:bg-[#44385a]"
            onClick={() =>
              signIn("google", { callbackUrl: pathname === "/" ? "/dashboard" : window.location.href })
            }
          >
            Sign in
          </Button>
        )}
      </div>
    </div>
  );
}
