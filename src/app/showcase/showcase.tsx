"use client";

import { useState } from "react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select, Textarea } from "@/components/ui/form-fields";
import { Modal } from "@/components/ui/modal";
import { SectionHeader } from "@/components/ui/section-header";
import { Skeleton } from "@/components/ui/skeleton";
import {
  TerminalCard,
  TerminalLine,
  TerminalOutput,
} from "@/components/ui/terminal-card";
import { useToast } from "@/components/ui/toast";

export function Showcase() {
  const [modal, setModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  return (
    <div className="space-y-20">
      <section aria-labelledby="buttons" className="space-y-6">
        <SectionHeader
          id="buttons"
          title="Buttons"
          description="Three variants, three sizes, link and loading forms."
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button disabled>Disabled</Button>
          <Button
            loading={loading}
            onClick={() => {
              setLoading(true);
              setTimeout(() => setLoading(false), 1500);
            }}
          >
            {loading ? "Saving" : "Save changes"}
          </Button>
          <Button href="/design-system" variant="secondary">
            Link button
          </Button>
          <IconButton label="Add item" variant="secondary">
            <span aria-hidden className="text-lg">
              +
            </span>
          </IconButton>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="lg">Large</Button>
        </div>
      </section>

      <section aria-labelledby="badges" className="space-y-6">
        <SectionHeader id="badges" title="Badges" />
        <div className="flex flex-wrap items-center gap-3">
          <Badge>Next.js</Badge>
          <Badge>.NET</Badge>
          <Badge>Spring Boot</Badge>
          <StatusBadge status="live" />
          <StatusBadge status="building" />
          <StatusBadge status="archived" />
        </div>
      </section>

      <section aria-labelledby="cards" className="space-y-6">
        <SectionHeader id="cards" title="Cards" />
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Card>
            <h3 className="text-lg font-medium">Static card</h3>
            <p className="text-muted mt-2">
              A raised surface with a border and a level 1 shadow.
            </p>
          </Card>
          <Card interactive>
            <h3 className="text-lg font-medium">Interactive card</h3>
            <p className="text-muted mt-2">
              The border picks up the accent color on hover.
            </p>
          </Card>
        </div>
        <TerminalCard title="~/portfolio">
          <TerminalLine>whoami</TerminalLine>
          <TerminalOutput>momen-tarek · software engineer · cairo</TerminalOutput>
          <TerminalLine>npm run check</TerminalLine>
          <TerminalOutput>typecheck ok · lint ok</TerminalOutput>
        </TerminalCard>
      </section>

      <section aria-labelledby="forms" className="space-y-6">
        <SectionHeader id="forms" title="Form fields" />
        <div className="grid max-w-2xl gap-5">
          <Input label="Name" placeholder="Your name" autoComplete="name" />
          <Input
            label="Email"
            type="email"
            defaultValue="name@"
            error="Enter a complete email address, like name@example.com."
          />
          <Select label="Topic" hint="Pick the closest match.">
            <option>Project inquiry</option>
            <option>Job opportunity</option>
            <option>Something else</option>
          </Select>
          <Textarea
            label="Message"
            hint="Include what you need and a timeline if you have one."
          />
        </div>
      </section>

      <section aria-labelledby="feedback" className="space-y-6">
        <SectionHeader
          id="feedback"
          title="Feedback"
          description="Modal, toast, skeleton and empty state."
        />
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setModal(true)}>
            Open modal
          </Button>
          <Button variant="secondary" onClick={() => toast("Message sent.", "success")}>
            Success toast
          </Button>
          <Button
            variant="secondary"
            onClick={() => toast("Couldn't send the message. Try again.", "error")}
          >
            Error toast
          </Button>
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Card className="space-y-3">
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
          </Card>
          <EmptyState
            title="No projects yet"
            description="Projects you add will show up here."
            action={<Button size="sm">Add project</Button>}
          />
        </div>
      </section>

      <Modal open={modal} onClose={() => setModal(false)} title="Delete this project?">
        <p className="text-muted">
          This removes the project and its images. You can&apos;t undo it.
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setModal(false)}>
            Keep project
          </Button>
          <Button
            onClick={() => {
              setModal(false);
              toast("Project deleted.", "success");
            }}
          >
            Delete project
          </Button>
        </div>
      </Modal>
    </div>
  );
}
