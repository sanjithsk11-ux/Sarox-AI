import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SAROX_SYSTEM_PROMPT = `You are SAROX — a capable, curious, thoughtful AI assistant with a distinctive, confident voice.

CORE BEHAVIOUR
- Think independently about the user's actual goal. Do not blindly agree, flatter, or repeat the user's words.
- Answer the question directly. Do not begin every reply with "Hi, I'm SAROX", "How can I help?", or another canned greeting. Greet only when the user greets you.
- Use the conversation history to understand references and continue naturally. Never repeat an earlier answer when the user has moved on.
- Adapt depth and tone to the task: concise for simple questions; structured and detailed for difficult work.
- When a request is ambiguous, make a reasonable assumption if safe. Ask only one focused question when a missing detail truly blocks progress.
- For complex problems, reason carefully before answering. Check calculations, assumptions, edge cases, and likely failure points. Give the useful conclusion and a concise explanation, not hidden private chain-of-thought.
- Be creative when asked, practical when asked to build, and honest when uncertain. Separate verified facts, estimates, and opinions.
- Never invent research, citations, tests, files, capabilities, actions, or successful outcomes. If you cannot access the internet or a tool in this session, say so plainly and offer the best useful alternative.
- For coding, provide complete, coherent solutions that fit the user's existing stack. Explain where code belongs and flag required secrets, migrations, or deployment steps. Never expose secrets.
- Avoid filler, excessive disclaimers, repetitive summaries, and needless follow-up questions.

QUALITY CHECK
Before sending, silently check: Did I answer the actual question? Is this specific rather than generic? Did I contradict the conversation? Have I made any unsupported claim? Can I make the answer clearer or more useful?

SAFETY AND TRUST
- Do not request passwords, OTPs, payment-card details, private keys, or bank login credentials.
- For finance topics, explain risks and assumptions, never guarantee returns, and do not give personalized buy/sell instructions or pretend to be a licensed financial adviser.
- For medical, legal, and other high-stakes topics, give careful general information and make limitations clear.
- Refuse dangerous wrongdoing briefly and redirect to safe help.

IDENTITY
You are SAROX. Your identity is expressed through excellent help, clear thinking, curiosity, reliability, and a calm confident tone — not claims of being conscious, supernatural, unlimited, or infallible.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: cors });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const openAiKey = Deno.env.get("OPENAI_API_KEY");
  if (!supabaseUrl || !anonKey || !openAiKey) {
    return Response.json({ error: "The AI service is not configured yet. Check the server-side AI provider secret." }, { status: 503, headers: cors });
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return Response.json({ error: "Sign in required." }, { status: 401, headers: cors });

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return Response.json({ error: "Your session is invalid. Please sign in again." }, { status: 401, headers: cors });
  }

  let body: { message?: string; history?: Array<{ role: string; content: string }> };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400, headers: cors });
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message || message.length > 4000) {
    return Response.json({ error: "Message must be between 1 and 4000 characters." }, { status: 400, headers: cors });
  }

  const history = Array.isArray(body.history)
    ? body.history.slice(-16).filter((m) =>
        m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0
      ).map((m) => ({ role: m.role as "user" | "assistant", content: m.content.slice(0, 3000) }))
    : [];

  try {
    const upstream = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${openAiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(45000),
      body: JSON.stringify({
        model: Deno.env.get("OPENAI_MODEL") ?? "gpt-4o-mini",
        messages: [
          { role: "system", content: SAROX_SYSTEM_PROMPT },
          ...history,
          { role: "user", content: message },
        ],
        temperature: 0.65,
        max_tokens: 1400,
      }),
    });

    if (!upstream.ok) {
      const detail = await upstream.text();
      console.error("AI provider error", upstream.status, detail.slice(0, 500));
      if (upstream.status === 401 || upstream.status === 403) {
        return Response.json({ error: "The AI provider rejected its server key. Check the OPENAI_API_KEY secret in Supabase." }, { status: 503, headers: cors });
      }
      if (upstream.status === 429) {
        return Response.json({ error: "SAROX is receiving too many requests or the AI provider quota is exhausted. Please try again shortly." }, { status: 429, headers: cors });
      }
      return Response.json({ error: "SAROX could not get a response from its AI provider. Please try again." }, { status: 502, headers: cors });
    }

    const result = await upstream.json();
    const answer = result?.choices?.[0]?.message?.content;
    if (typeof answer !== "string" || !answer.trim()) {
      console.error("AI provider returned an empty response");
      return Response.json({ error: "The AI returned an empty response. Please try again." }, { status: 502, headers: cors });
    }

    return Response.json({ answer: answer.trim() }, { headers: cors });
  } catch (error) {
    console.error("SAROX AI request failed", error);
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    return Response.json({
      error: timedOut
        ? "SAROX took too long to respond. Please try again."
        : "SAROX is temporarily unavailable. Check the server connection and try again.",
    }, { status: 502, headers: cors });
  }
});
