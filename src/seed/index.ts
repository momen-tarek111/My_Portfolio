import {
  certificateInput,
  educationInput,
  experienceInput,
  projectInput,
  siteSettingsInput,
  skillInput,
} from "@/lib/validation/content";
import { certificatesSeed, educationSeed } from "./education";
import { experienceSeed } from "./experience";
import { projectsSeed } from "./projects";
import { settingsSeed } from "./settings";
import { skillsSeed } from "./skills";
import { homeSectionsSeed } from "./home";

/** Parsed (defaults applied, validated) seed data. Throws a ZodError if any entry is invalid. */
export function loadSeed() {
  return {
    settings: siteSettingsInput.parse(settingsSeed),
    projects: projectsSeed.map((p) => projectInput.parse(p)),
    experience: experienceSeed.map((e) => experienceInput.parse(e)),
    skills: skillsSeed.map((s) => skillInput.parse(s)),
    education: educationSeed.map((e) => educationInput.parse(e)),
    certificates: certificatesSeed.map((c) => certificateInput.parse(c)),
    homeSections: homeSectionsSeed,
  };
}
