import { describe, expect, it } from "vitest";
import { parseGuidePayload } from "../guide-payload";
import { parseEmbed } from "../guide-types";

const CODE = 'function greet(name) {\n  return `Hello, ${name}`;\n}';

const fullBody = {
  title: "  React, the short way  ",
  topic: "React",
  summary: "Three ideas that explain the rest.",
  courseSlug: "react",
  sections: [
    {
      title: "Why a version",
      body: "<p>Every course can have more than one telling.</p>",
      code: { language: "javascript", source: CODE },
      videoUrl: "https://www.youtube.com/watch?v=Tn6-PIqc4UM",
      questions: [
        {
          type: "mcq",
          prompt: "What does JSX compile to?",
          options: ["DOM nodes", "Function calls"],
          answer: 1,
          explanation: "Babel turns it into createElement calls.",
        },
        {
          type: "challenge",
          problem: "Print the sum of the numbers.",
          language: "javascript",
          starterCode: "const nums = [1, 2, 3];\n// print the sum\n",
          tests: [{ input: "1 2 3", expected: "6", label: "1 2 3 → 6" }],
          hint: "reduce",
        },
      ],
    },
  ],
};

function parsed(body: unknown) {
  const result = parseGuidePayload(body);
  if ("error" in result) throw new Error(`expected a payload, got: ${result.error}`);
  return result.data;
}

function error(body: unknown) {
  const result = parseGuidePayload(body);
  if (!("error" in result)) throw new Error("expected the payload to be rejected");
  return result.error;
}

/** A body with one section, so the per-question cases stay short. */
function withQuestions(questions: unknown) {
  return {
    title: "T",
    topic: "T",
    sections: [{ title: "S", body: "<p>text</p>", questions }],
  };
}

describe("parseGuidePayload — the fields a guide adds on top of prose", () => {
  it("keeps the code sample, video, MCQ and challenge exactly as written", () => {
    expect(parsed(fullBody)).toEqual({
      title: "React, the short way",
      topic: "React",
      summary: "Three ideas that explain the rest.",
      courseSlug: "react",
      sections: [
        {
          title: "Why a version",
          body: "<p>Every course can have more than one telling.</p>",
          code: { language: "javascript", source: CODE },
          videoUrl: "https://www.youtube.com/watch?v=Tn6-PIqc4UM",
          questions: [
            {
              type: "mcq",
              prompt: "What does JSX compile to?",
              options: ["DOM nodes", "Function calls"],
              answer: 1,
              explanation: "Babel turns it into createElement calls.",
            },
            {
              type: "challenge",
              problem: "Print the sum of the numbers.",
              language: "javascript",
              starterCode: "const nums = [1, 2, 3];\n// print the sum\n",
              tests: [{ input: "1 2 3", expected: "6", label: "1 2 3 → 6" }],
              hint: "reduce",
            },
          ],
        },
      ],
    });
  });

  it("resolves shorthand fence tags to a playground language", () => {
    const data = parsed({
      ...fullBody,
      sections: [
        fullBody.sections[0],
        { ...fullBody.sections[0], code: { language: "jsx", source: "export default () => <p />" } },
      ],
    });
    expect(data.sections[1].code).toEqual({ language: "react", source: "export default () => <p />" });
  });

  it("falls back to javascript when the sample has no usable language", () => {
    const data = parsed({
      ...fullBody,
      sections: [{ ...fullBody.sections[0], code: { language: "klingon", source: "x" } }],
    });
    expect(data.sections[0].code).toEqual({ language: "javascript", source: "x" });
  });

  it("drops a section's code sample when the source is blank", () => {
    const data = parsed({
      ...fullBody,
      sections: [{ ...fullBody.sections[0], code: { language: "python", source: "   " } }],
    });
    expect(data.sections[0].code).toBeNull();
  });

  it("keeps an embedded video and drops a link that cannot be framed", () => {
    expect(parsed(fullBody).sections[0].videoUrl).toBe(fullBody.sections[0].videoUrl);

    const data = parsed({
      ...fullBody,
      sections: [{ ...fullBody.sections[0], videoUrl: "https://example.com/not-a-video" }],
    });
    expect(data.sections[0].videoUrl).toBeNull();
  });

  it("keeps a vimeo link and trims it", () => {
    const data = parsed({
      ...fullBody,
      sections: [{ ...fullBody.sections[0], videoUrl: "  https://vimeo.com/76979871  " }],
    });
    expect(data.sections[0].videoUrl).toBe("https://vimeo.com/76979871");
  });

  it("sanitises the section body but keeps the allowed markup", () => {
    const data = parsed({
      ...fullBody,
      sections: [
        {
          ...fullBody.sections[0],
          body: '<h2>Start</h2><p>ok</p><script>alert(1)</script><img src=x onerror="alert(2)">',
        },
      ],
    });
    expect(data.sections[0].body).toContain("<h2>Start</h2>");
    expect(data.sections[0].body).not.toMatch(/<script|onerror/i);
  });

  it("keeps a section's questions alongside its prose", () => {
    const data = parsed(withQuestions([fullBody.sections[0].questions[0]]));
    expect(data.sections).toHaveLength(1);
    expect(data.sections[0].questions).toHaveLength(1);
  });
});

describe("parseGuidePayload — course versions", () => {
  it("accepts a real course slug", () => {
    expect(parsed({ ...fullBody, courseSlug: "dsa" }).courseSlug).toBe("dsa");
  });

  it("stores null when no course is chosen", () => {
    expect(parsed({ ...fullBody, courseSlug: "  " }).courseSlug).toBeNull();
    expect(parsed({ ...fullBody, courseSlug: undefined }).courseSlug).toBeNull();
  });

  it("refuses a course that does not exist", () => {
    expect(error({ ...fullBody, courseSlug: "quantum-basket-weaving" })).toBe(
      "That course does not exist"
    );
  });
});

describe("parseGuidePayload — MCQ validation", () => {
  const mcq = { type: "mcq", prompt: "Pick one", options: ["a", "b"], answer: 0 };

  it("trims options and drops empty ones", () => {
    const data = parsed(withQuestions([{ ...mcq, options: [" a ", "", "b"] }]));
    expect(data.sections[0].questions[0]).toEqual({
      type: "mcq",
      prompt: "Pick one",
      options: ["a", "b"],
      answer: 0,
    });
  });

  it("refuses fewer than two options", () => {
    expect(error(withQuestions([{ ...mcq, options: ["only"] }]))).toBe(
      "Section 1, question 1 needs at least two options"
    );
  });

  it("refuses an answer index that is not an option", () => {
    expect(error(withQuestions([{ ...mcq, answer: 2 }]))).toBe(
      "Section 1, question 1 needs exactly one correct option"
    );
    expect(error(withQuestions([{ ...mcq, answer: -1 }]))).toBe(
      "Section 1, question 1 needs exactly one correct option"
    );
  });

  it("refuses a question with no prompt", () => {
    expect(error(withQuestions([{ ...mcq, prompt: "   " }]))).toBe(
      "Section 1, question 1 needs a prompt"
    );
  });

  it("refuses an unknown question type", () => {
    expect(error(withQuestions([{ type: "essay", prompt: "Write" }]))).toBe(
      "Section 1, question 1 must be an MCQ or a coding challenge"
    );
  });
});

describe("parseGuidePayload — coding challenge validation", () => {
  const challenge = {
    type: "challenge",
    problem: "Print 6",
    language: "javascript",
    starterCode: "// here",
    tests: [{ input: "", expected: "6" }],
  };

  it("drops a test with nothing to check and keeps the label", () => {
    const data = parsed(
      withQuestions([
        {
          ...challenge,
          tests: [
            { input: "", expected: "6", label: " six " },
            { input: "", expected: "" },
          ],
        },
      ])
    );
    expect(data.sections[0].questions[0]).toMatchObject({
      type: "challenge",
      tests: [{ input: "", expected: "6", label: "six" }],
    });
  });

  it("refuses a challenge with no runnable test", () => {
    expect(error(withQuestions([{ ...challenge, tests: [{ input: "", expected: "" }] }]))).toBe(
      "Section 1, question 1 needs at least one test case"
    );
    expect(error(withQuestions([{ ...challenge, tests: "6" }]))).toBe(
      "Section 1, question 1 needs at least one test case"
    );
  });

  it("refuses a challenge with no problem statement", () => {
    expect(error(withQuestions([{ ...challenge, problem: "  " }]))).toBe(
      "Section 1, question 1 needs a problem statement"
    );
  });

  it("refuses a language the playground cannot run", () => {
    expect(error(withQuestions([{ ...challenge, language: "cobol" }]))).toBe(
      "Section 1, question 1 needs a language the playground can run"
    );
  });

  it("keeps an input-only test", () => {
    const data = parsed(withQuestions([{ ...challenge, tests: [{ input: "1 2" }] }]));
    expect(data.sections[0].questions[0]).toMatchObject({ tests: [{ input: "1 2", expected: "" }] });
  });

  it("caps the number of questions per section", () => {
    expect(error(withQuestions(Array.from({ length: 7 }, () => challenge)))).toBe(
      "Section 1 can hold at most 6 questions"
    );
  });
});

describe("parseGuidePayload — section and guide gating", () => {
  it("refuses a guide with no sections", () => {
    expect(error({ title: "T", topic: "T", sections: [] })).toBe(
      "A guide needs at least one section"
    );
  });

  it("refuses a section without a title or content", () => {
    expect(error({ title: "T", topic: "T", sections: [{ body: "<p>x</p>" }] })).toBe(
      "Section 1 needs a title"
    );
    expect(error({ title: "T", topic: "T", sections: [{ title: "S", body: "  " }] })).toBe(
      "Section 1 needs some content"
    );
  });

  it("drops a blank section instead of failing the whole save", () => {
    const data = parsed({
      title: "T",
      topic: "T",
      sections: [fullBody.sections[0], { title: "", body: "", questions: [] }],
    });
    expect(data.sections).toHaveLength(1);
  });

  it("refuses a body that is not an object", () => {
    expect(error(null)).toBe("Send a JSON body");
    expect(error("hello")).toBe("Send a JSON body");
  });
});

describe("parseEmbed", () => {
  it("recognises the YouTube and Vimeo shapes a writer pastes", () => {
    expect(parseEmbed("https://www.youtube.com/watch?v=Tn6-PIqc4UM")).toEqual({
      kind: "youtube",
      id: "Tn6-PIqc4UM",
    });
    expect(parseEmbed("https://youtu.be/Tn6-PIqc4UM")).toEqual({ kind: "youtube", id: "Tn6-PIqc4UM" });
    expect(parseEmbed("https://www.youtube.com/shorts/Tn6-PIqc4UM")).toEqual({
      kind: "youtube",
      id: "Tn6-PIqc4UM",
    });
    expect(parseEmbed("https://player.vimeo.com/video/76979871")).toEqual({
      kind: "vimeo",
      id: "76979871",
    });
  });

  it("rejects anything it cannot frame", () => {
    expect(parseEmbed("https://example.com/watch?v=1")).toBeNull();
    expect(parseEmbed("not a url")).toBeNull();
    expect(parseEmbed(null)).toBeNull();
  });
});
