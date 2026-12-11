"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Eye } from "lucide-react";

import { setCompanyScope } from "@/app/actions/scope";
import { Button } from "@/components/ui/button";

export function ViewAsButton({ companyId }: { companyId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await setCompanyScope(companyId);
          router.push("/");
        })
      }
    >
      <Eye aria-hidden /> Acessar como esta empresa
    </Button>
  );
}
