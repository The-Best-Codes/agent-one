import { IconBook } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import { formatCount } from "@/lib/intl";

import { ToolList, ToolListItem, ToolUI } from "./tool-ui";

interface ListSkillsOutput {
  skills?: { name: string; description?: string }[];
}

export const MessagePartToolListSkills = ({ part }: { part: ToolUIPart }) => {
  const skills = (part.output as ListSkillsOutput | undefined)?.skills ?? [];

  return (
    <ToolUI
      part={part}
      icon={IconBook}
      ask="look for skills"
      running="Looking for skills"
      done={`Found ${formatCount(skills.length, { one: "skill", other: "skills" })}`}
      result={
        skills.length > 0 && (
          <ToolList>
            {skills.map((skill) => (
              <ToolListItem key={skill.name} title={skill.name} description={skill.description} />
            ))}
          </ToolList>
        )
      }
    />
  );
};

MessagePartToolListSkills.displayName = "MessagePartToolListSkills";
