import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Container } from "@/components/layout/container";
import { EmptyState } from "@/components/ui/empty-state";
import { StaggerContainer, StaggerItem } from "@/components/motion/stagger";
import { ProjectCard } from "@/components/sections/project-card";
import { getProjects } from "@/services";

export const metadata: Metadata = pageMetadata({
  title: "Projects",
  description: "Full-stack, AI and management-system projects by Momen Tarek.",
  path: "/projects",
});

export const revalidate = 60;

export default async function ProjectsPage() {
  const projects = await getProjects();
  return (
    <Container className="py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Projects</h1>
      <p className="text-muted mt-3 max-w-prose">
        Applications I have built, from booking and streaming platforms to AI tools.
      </p>
      <div className="mt-12">
        {projects.length === 0 ? (
          <EmptyState
            title="No projects yet"
            description="Projects will appear here once they're published."
          />
        ) : (
          <StaggerContainer className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {projects.map((p) => (
              <StaggerItem key={p.id}>
                <ProjectCard project={p} headingLevel="h2" />
              </StaggerItem>
            ))}
          </StaggerContainer>
        )}
      </div>
    </Container>
  );
}
