import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const allowedModes = new Set(['rush', 'circuit', 'night']);
const allowedCharacters = new Set(['bolt', 'echo', 'brick', 'glitch']);
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}

function digestReplay(replay: unknown) {
  const serialized = JSON.stringify(replay ?? []);
  let hash = 2166136261;
  for (let index = 0; index < serialized.length; index += 1) {
    hash ^= serialized.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return response({ error: 'method_not_allowed' }, 405);

  try {
    const body = await request.json();
    const { seasonId, modeId, characterId, rulesetVersion, seed, nickname, score, elapsedMs, inputReplay } = body;
    const cleanNickname = String(nickname ?? '').trim().slice(0, 12);
    const replay = Array.isArray(inputReplay) ? inputReplay : [];

    if (!allowedModes.has(modeId) || !allowedCharacters.has(characterId)) return response({ error: 'invalid_run_type' }, 400);
    if (!cleanNickname || cleanNickname.length > 12) return response({ error: 'invalid_nickname' }, 400);
    if (!Number.isInteger(score) || score < 0 || score > 1_000_000) return response({ error: 'invalid_score' }, 400);
    if (!Number.isInteger(elapsedMs) || elapsedMs < 1000 || elapsedMs > 180000) return response({ error: 'invalid_duration' }, 400);
    if (!Number.isInteger(seed) || typeof seasonId !== 'string' || typeof rulesetVersion !== 'string') return response({ error: 'invalid_metadata' }, 400);
    if (replay.length > 2000) return response({ error: 'replay_too_large' }, 400);

    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { error } = await supabase.from('leaderboard_scores').insert({
      season_id: seasonId,
      mode_id: modeId,
      character_id: characterId,
      ruleset_version: rulesetVersion,
      nickname: cleanNickname,
      score,
      elapsed_ms: elapsedMs,
      seed,
      replay_digest: digestReplay(replay),
    });
    if (error) return response({ error: 'score_not_saved' }, 500);
    return response({ accepted: true });
  } catch {
    return response({ error: 'invalid_request' }, 400);
  }
});
