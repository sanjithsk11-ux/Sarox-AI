import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: cors });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const openAiKey = Deno.env.get("OPENAI_API_KEY");
  if (!supabaseUrl || !anonKey || !openAiKey) {
    return Response.json({ error: "The AI service is not configured yet." }, { status: 503, headers: cors });
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return Response.json({ error: "Sign in required." }, { status: 401, headers: cors });

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return Response.json({ error: "Your session is invalid. Please sign in again." }, { status: 401, headers: cors });

  let body: { message?: string; history?: Array<{ role: string; content: string }> };
  try { body = await req.json(); } catch { return Response.json({ error: "Invalid request." }, { status: 400, headers: cors }); }
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message || message.length > 4000) return Response.json({ error: "Message must be between 1 and 4000 characters." }, { status: 400, headers: cors });

  const history = Array.isArray(body.history) ? body.history.slice(-12).filter((m) =>
    m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string"
  ).map((m) => ({ role: m.role, content: m.content.slice(0, 4000) })) : [];

  const upstream = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": `Bearer ${openAiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: Deno.env.get("OPENAI_MODEL") ?? "gpt-4o-mini",
      messages: [
        { role: "system", content: "You are FINOX AI, an educational personal-finance assistant. Explain concepts clearly, show assumptions, distinguish facts from estimates, and never guarantee returns. Do not claim to be a licensed financial adviser. Do not request passwords, OTPs, card numbers, or bank login credentials. For investing questions, explain risks and encourage independent verification. Do not provide personalized buy/sell instructions." },
        ...history,
        { role: "user", content: message }
      ],
      temperature: 0.4,
      max_tokens: 900
    }),
  });

  if (!upstream.ok) {
    const detail = await upstream.text();
    console.error("AI provider error", upstream.status, detail.slice(0, 500));
    return Response.json({ error: "FINOX AI is temporarily unavailable. Please try again." }, { status: 502, headers: cors });
  }
  const result = await upstream.json();
  const answer = result?.choices?.[0]?.message?.content;
  if (typeof answer !== "string" || !answer.trim()) return Response.json({ error: "The AI returned an empty response." }, { status: 502, headers: cors });
  return Response.json({ answer }, { headers: cors });
});
