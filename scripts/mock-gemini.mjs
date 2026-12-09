// Test double for the Gemini REST API (generateContent), the Anthropic Messages API (/v1/messages) AND the OpenAI Responses API (/v1/responses). Lets the AI paths run
// end to end without a real key:  GEMINI_BASE_URL=http://localhost:4010 GEMINI_API_KEY=test
// Behaviour:
//   • google_search calls  → research text + grounding sources (Class 9: no sources)
//   • question-bank calls  → N valid questions on the topic (topic containing "BROKEN" → invalid ones)
//   • daily aptitude       → valid Q1–Q5 for the requested subtopics (Class 9 → rule-breaking set)
//   • current-affairs JSON → passage + 5 questions from the given facts
import http from "node:http";

const port = Number(process.argv[2] || 4010);
let calls = 0;

const q = (prompt, options, correctIndex, explanation, tags) => ({ prompt, options, correctIndex, explanation, tags });

let mode = "gemini";
let anthropicJson = false;
let openaiWrap = false;
function reply(res, text, extra = {}) {
  res.writeHead(200, { "content-type": "application/json" });
  if (mode === "openai") {
    const chunks = extra.groundingMetadata?.groundingChunks ?? [];
    const output = [];
    if (extra.searched) output.push({ type: "web_search_call", id: "ws_1", status: "completed", action: { type: "search", query: "news", sources: chunks.map((c) => ({ type: "url", url: c.web.uri })) } });
    const body = openaiWrap ? JSON.stringify({ items: JSON.parse(text) }) : text;
    output.push({ type: "message", id: "msg_1", role: "assistant", status: "completed", content: [{ type: "output_text", text: body, annotations: chunks.map((c) => ({ type: "url_citation", url: c.web.uri, title: c.web.title, start_index: 0, end_index: 1 })) }] });
    return res.end(JSON.stringify({ id: "resp_1", object: "response", status: "completed", model: "mock", output }));
  }
  if (mode === "gemini") return res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text }] }, finishReason: "STOP", ...extra }] }));
  // Anthropic Messages API shape
  const chunks = extra.groundingMetadata?.groundingChunks ?? [];
  const content = [];
  if (chunks.length || extra.searched) {
    content.push({ type: "server_tool_use", id: "srvtoolu_1", name: "web_search", input: { query: "news" } });
    content.push({ type: "web_search_tool_result", tool_use_id: "srvtoolu_1", content: chunks.map((c) => ({ type: "web_search_result", url: c.web.uri, title: c.web.title, page_age: "2 days ago" })) });
  }
  if (anthropicJson) {
    const parsed = JSON.parse(text);
    content.push({ type: "tool_use", id: "toolu_1", name: "submit", input: Array.isArray(parsed) ? { items: parsed } : parsed });
  } else content.push({ type: "text", text, citations: chunks.length ? [{ type: "web_search_result_location", url: chunks[0].web.uri, title: chunks[0].web.title, cited_text: "…" }] : undefined });
  res.end(JSON.stringify({ id: "msg_1", type: "message", role: "assistant", model: "mock", content, stop_reason: anthropicJson ? "tool_use" : "end_turn" }));
}

http
  .createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      calls++;
      if (req.url === "/__calls") return res.end(String(calls));
      const isAnthropic = req.url.startsWith("/v1/messages");
      const isOpenAI = req.url.startsWith("/v1/responses");
      mode = isOpenAI ? "openai" : isAnthropic ? "anthropic" : "gemini";
      if (isOpenAI) {
        const body = JSON.parse(raw || "{}");
        if (req.headers.authorization !== "Bearer test") {
          res.writeHead(401, { "content-type": "application/json" });
          return res.end(JSON.stringify({ error: { message: "Incorrect API key provided", code: "invalid_api_key" } }));
        }
        if (body.model === "retired-model") {
          res.writeHead(404, { "content-type": "application/json" });
          return res.end(JSON.stringify({ error: { message: "The model `retired-model` does not exist or you do not have access to it.", code: "model_not_found" } }));
        }
        if ("temperature" in body) {
          res.writeHead(400, { "content-type": "application/json" });
          return res.end(JSON.stringify({ error: { message: "Unsupported parameter: 'temperature' is not supported with this model.", code: "unsupported_parameter" } }));
        }
        // Re-shape into the Gemini-style request the handlers below understand.
        const searchingOA = (body.tools ?? []).some((t) => t.type === "web_search");
        const fmt = body.text?.format;
        openaiWrap = !!(fmt?.type === "json_schema" && fmt.schema?.properties?.items && fmt.schema?.required?.includes("items") && Object.keys(fmt.schema.properties).length === 1);
        raw = JSON.stringify({ contents: [{ parts: [{ text: String(body.input ?? "") }] }], tools: searchingOA ? [{ google_search: {} }] : undefined });
        req.headers["x-goog-api-key"] = "test";
      }
      const key = isAnthropic ? req.headers["x-api-key"] : req.headers["x-goog-api-key"];
      if (key !== "test" || (isAnthropic && !req.headers["anthropic-version"])) {
        res.writeHead(isAnthropic ? 401 : 403, { "content-type": "application/json" });
        return res.end(JSON.stringify(isAnthropic ? { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } } : { error: { message: "API key not valid" } }));
      }
      const body = JSON.parse(raw || "{}");
      const prompt = isAnthropic ? String(body.messages?.[0]?.content ?? "") : body.contents?.[0]?.parts?.[0]?.text ?? "";
      const searching = isAnthropic ? (body.tools ?? []).some((t) => t.type?.startsWith("web_search")) : body.tools?.some((t) => "google_search" in t);
      anthropicJson = isAnthropic && body.tool_choice?.name === "submit";
      const grade = Number(prompt.match(/Class: (\d+)\./)?.[1] ?? prompt.match(/students in Class (\d+)/)?.[1] ?? prompt.match(/Class (\d+)/)?.[1] ?? 8);

      // ---------- Current Affairs, call 1 (grounded research)
      if (searching) {
        const date = prompt.match(/7 days before (\d{4}-\d{2}-\d{2})/)?.[1] ?? "2026-12-08";
        const ev = new Date(`${date}T00:00:00Z`);
        ev.setUTCDate(ev.getUTCDate() - 2);
        const text = `HEADLINE: Students build a rain-water garden in Pune
EVENT_DATE: ${ev.toISOString().slice(0, 10)}
PUBLISHER: Example City News
FACTS:
- Students of a Pune school built a rain-water garden on their campus.
- The garden collects rain from three classroom roofs.
- It can store about 5,000 litres of water.
- Native plants were chosen because they need less water.
- The project took six weeks to finish.
- The water is used for the school's vegetable patch.`;
        const sources = grade === 9 ? [] : [{ web: { uri: "https://example.org/news/rain-garden", title: "example.org" } }];
        return reply(res, text, { groundingMetadata: { groundingChunks: sources }, searched: true });
      }

      // ---------- Current Affairs, call 2 (JSON from facts)
      if (prompt.startsWith("Facts (from verified sources)")) {
        return reply(
          res,
          JSON.stringify({
            headline: "Students build a rain-water garden",
            passage: [
              "Students at a school in Pune have built a rain-water garden on their campus. The garden collects rain that falls on the roofs of three classrooms and can store about 5,000 litres of water.",
              "The students chose native plants because they need less water than many other plants. The whole project took six weeks. The stored water is now used to grow vegetables in the school's own vegetable patch, so nothing goes to waste.",
            ],
            questions: [
              q("Where is the school with the rain-water garden?", ["Pune", "Chennai", "Delhi", "Kolkata"], 0, "The passage says the school is in Pune.", ["detail"]),
              q("How much water can the garden store?", ["500 litres", "5,000 litres", "50,000 litres", "50 litres"], 1, "It can store about 5,000 litres.", ["detail", "numbers"]),
              q("Why were native plants chosen?", ["They grow fastest", "They need less water", "They are cheapest", "They have flowers"], 1, "Native plants need less water.", ["inference"]),
              q("How long did the project take?", ["Six days", "Six months", "Six weeks", "One year"], 2, "The project took six weeks to finish.", ["detail"]),
              q("What is the stored water used for?", ["Drinking", "Cleaning floors", "Swimming", "The vegetable patch"], 3, "It waters the school's vegetable patch.", ["detail"]),
            ],
          }),
        );
      }

      // ---------- Daily aptitude
      if (prompt.includes("Daily question structure")) {
        const subs = prompt.match(/Today's subtopics: Q1 (.+?), Q2 (.+?), Q3 (.+?), Q4 (.+?), Q5 (.+?)\./)?.slice(1) ?? [];
        const broken = grade === 9;
        const out = {
          title: "Averages and reasoning",
          concept: "Averages",
          lesson: "The average of a set of numbers is their total divided by how many numbers there are. It tells us the typical value. For example, if three friends have 4, 6 and 8 marbles, together they have 18, and the average is 18 ÷ 3 = 6 marbles each.",
          example: { problem: "Find the average of 10, 20 and 30.", steps: ["Total = 60", "60 ÷ 3 = 20"], answer: "20" },
          foundationTopic: subs[0] || "Fractions",
          questions: [
            q(`(${subs[0]}) What is 3/4 + 1/4?`, ["1", "1/2", "4/8", "3/16"], 0, "3/4 + 1/4 = 4/4 = 1.", ["foundation", "fractions"]),
            q(`(${subs[1]}) Find the next number: 3, 6, 12, 24, ?`, ["36", "48", "30", "42"], 1, "Each number doubles: 24 × 2 = 48.", ["logical", "series"]),
            q(`(${subs[2]}) Ali is taller than Bo. Bo is taller than Cy. Who is shortest?`, ["Ali", "Bo", "Cy", "Cannot tell"], 2, "Ali > Bo > Cy, so Cy is shortest.", ["analytical", "comparison"]),
            q(`(${subs[3]}) The average of 12, 18 and 24 is?`, ["16", "20", "54", "18"], 3, "Total 54 ÷ 3 = 18.", ["quantitative", "average"]),
            broken
              ? q(`(${subs[4]}) Broken question`, ["A", "A", "B"], 0, "", [])
              : q(`(${subs[4]}) A pen costs ₹15. How much do 4 pens cost?`, ["₹45", "₹60", "₹19", "₹75"], 1, "4 × ₹15 = ₹60.", ["applied", "money"]),
          ],
        };
        return reply(res, JSON.stringify(out));
      }

      // ---------- Question bank
      const m = prompt.match(/Write (\d+) (\w+) questions for Class (\d+) (.+?) on the topic "(.+?)"/);
      if (m) {
        const [, n, , , subject, topic] = m;
        const broken = topic.includes("BROKEN");
        const items = Array.from({ length: Number(n) }, (_, i) =>
          broken
            ? q(`${topic} question ${i + 1}`, ["same", "same", "x", "y"], 0, "", [])
            : q(`(${subject}) ${topic}: practice question ${i + 1} — which choice is correct?`, [`Right answer ${i + 1}`, `Wrong A${i}`, `Wrong B${i}`, `Wrong C${i}`], 0, `Because answer ${i + 1} follows from the rule for ${topic}.`, [topic.toLowerCase(), "practice"]),
        );
        return reply(res, JSON.stringify(items));
      }

      res.writeHead(400, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: { message: "mock: unrecognised prompt" } }));
    });
  })
  .listen(port, () => console.log(`mock gemini on ${port}`));
