import express from "express";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { z } from "zod";
import { rateLimit } from "../middleware/rateLimit.js";

const app = express()
app.use(express.json())

const SkillsSchema = z.object({
    technicalSkills: z
        .array(z.string())
        .describe("Concrete technical skills, tools, languages, and frameworks"),
    softSkills: z
        .array(z.string())
        .describe("Interpersonal and non-technical skills required"),
    niceToHave: z
        .array(z.string())
        .describe("Optional or preferred skills that are not strict requirements"),
    experienceLevel: z
        .enum(["Junior", "Mid-level", "Senior", "Lead", "Not specified"])
        .describe("The seniority level implied by the job posting"),
    summary: z
        .string()
        .describe("A 1-2 sentence plain-English summary of what this role actually needs"),
});

const prompt = ChatPromptTemplate.fromMessages([
    [
        "system",
        `You are an expert recruiter and career coach. Your job is to cut through 
corporate jargon and extract the real, concrete requirements from job postings.

Rules:
- Replace vague buzzwords with specific skills. E.g. "strong communicator" → skip it or 
  reframe as "writes clear technical documentation" only if evidence supports it
- "Rockstar ninja" → ignore entirely
- List tools/technologies as-is (React, PostgreSQL, Docker, etc.)
- For experience level, infer from years required or responsibilities — not just the title
- Be concise. No bullet padding.`,
    ],
    [
        "human",
        `Extract the real skill requirements from this job posting:

<job_description>
{description}
</job_description>`,
    ],
]);

const model = new ChatGoogleGenerativeAI({
    model: 'gemini-2.5-flash',
    apiKey: process.env.GEMINI_API_KEY,
    temperature: 0
}).withStructuredOutput(SkillsSchema, { name: 'extract_skills'})

const chain = prompt.pipe(model)

app.get('/', async (req, res) => {
    res.send("Welcome, You seem lost.")
})

app.post('/api/extract-skills', rateLimit, async(req, res) => {
    const { description } = req.body

    if(!description.trim()) {
        return res.status(400).json({ error: "Missing job description."})
    }

    if(description.length > 25000) {
        return res.status(400).json({ error: "Description too long (max 25k chars)."})
    }

    try {
        const result = await chain.invoke({ description })
        return res.status(200).json(result)
    } catch (error) {
        console.log("Error getting analysis", error)
        return res.status(502).json({ error: "AI extraction failed. Try again later"})
    }
})

export default app