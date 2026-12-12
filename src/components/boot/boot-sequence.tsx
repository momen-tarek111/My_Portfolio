import { BOOT_GATE_SCRIPT, bootLines } from "@/lib/boot";
import { BootRunner } from "./boot-runner";

/**
 * Server part of the intro. It renders the script that arms the overlay and the overlay's markup. The overlay is
 * hidden by CSS unless the script armed it, so crawlers, no-JS visitors and repeat visitors never see it.
 */
export function BootSequence({
  name,
  title,
  status,
}: {
  name: string;
  title: string;
  status?: string | null;
}) {
  const lines = bootLines({ name, title, status });
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: BOOT_GATE_SCRIPT }} />
      <BootRunner lines={lines} />
    </>
  );
}
