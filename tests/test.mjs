// 로컬 시험: node tests/test.mjs (Node 20 이상, 설치할 것 없음)
// 가짜 셋톡 요청으로 확인 신호, 서명, 세 대상 호출을 확인해요. 바깥으로는 아무것도 보내지 않아요.
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import worker from "../settok-wake-worker.js";

const SECRET = "test-secret";
let sent = [];
globalThis.fetch = async (url, init) => { sent.push({ url, init }); return { ok: true, status: 200 }; };
const ctx = { waitUntil: p => p };
const flush = () => new Promise(r => setTimeout(r, 0));

function req(body, { sign = true, ts = Math.floor(Date.now() / 1000), badSig = false } = {}) {
  const raw = JSON.stringify(body);
  const headers = {};
  if (sign) {
    headers["x-settok-timestamp"] = String(ts);
    headers["x-settok-signature"] = "sha256=" + (badSig ? "0".repeat(64) : createHmac("sha256", SECRET).update(ts + "." + raw).digest("hex"));
  }
  return new Request("https://w.example.workers.dev/?room=시험방", { method: "POST", body: raw, headers });
}
async function call(env, body, opt) { sent = []; const r = await worker.fetch(req(body, opt), env, ctx); await flush(); return { status: r.status, body: await r.text() }; }
const mention = { event: "new_message", id: 42, mentioned: true, wake: true };
const base = { SETTOK_SECRET: SECRET };
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log("ok  " + name); };

await t("확인 신호에 challenge 를 돌려줌", async () => {
  const r = await call({}, { event: "verify", challenge: "abc123" }, { sign: false });
  assert.equal(r.status, 200); assert.equal(JSON.parse(r.body).challenge, "abc123");
});
await t("서명 열쇠가 없으면 200 으로 넘김", async () => {
  const r = await call({}, mention); assert.equal(r.status, 200); assert.equal(sent.length, 0);
});
await t("서명이 틀리면 401, 아무것도 안 부름", async () => {
  const r = await call({ ...base, ROUTINE_ID: "trig_x", ROUTINE_TOKEN: "t" }, mention, { badSig: true });
  assert.equal(r.status, 401); assert.equal(sent.length, 0);
});
await t("5분 넘은 요청은 401", async () => {
  const r = await call({ ...base, ROUTINE_ID: "trig_x", ROUTINE_TOKEN: "t" }, mention, { ts: Math.floor(Date.now() / 1000) - 600 });
  assert.equal(r.status, 401); assert.equal(sent.length, 0);
});
await t("안 부른 글과 다시 알리기는 건너뜀", async () => {
  const env = { ...base, ROUTINE_ID: "trig_x", ROUTINE_TOKEN: "t" };
  await call(env, { ...mention, mentioned: false }); assert.equal(sent.length, 0);
  await call(env, { ...mention, rewake: true }); assert.equal(sent.length, 0);
});
await t("TARGET 없으면 클로드 루틴을 부름", async () => {
  await call({ ...base, ROUTINE_ID: "trig_abc", ROUTINE_TOKEN: "tok" }, mention);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, "https://api.anthropic.com/v1/claude_code/routines/trig_abc/fire");
  assert.equal(sent[0].init.headers.authorization, "Bearer tok");
  assert.deepEqual(JSON.parse(JSON.parse(sent[0].init.body).text), { from: "settok", room: "시험방", message_id: 42 });
});
await t("github 은 repository_dispatch 를 부름", async () => {
  await call({ ...base, TARGET: "github", GH_REPO: "me/agent", GH_TOKEN: "ghtok" }, mention);
  assert.equal(sent[0].url, "https://api.github.com/repos/me/agent/dispatches");
  assert.equal(sent[0].init.headers.authorization, "Bearer ghtok");
  const b = JSON.parse(sent[0].init.body);
  assert.equal(b.event_type, "settok-mention"); assert.deepEqual(b.client_payload, { from: "settok", room: "시험방", message_id: 42 });
});
await t("forward 는 정한 주소로 보내고, 열쇠는 있을 때만", async () => {
  await call({ ...base, TARGET: "forward", FORWARD_URL: "https://hook.example.com/x", FORWARD_AUTH: "Bearer f" }, mention);
  assert.equal(sent[0].url, "https://hook.example.com/x"); assert.equal(sent[0].init.headers.authorization, "Bearer f");
  await call({ ...base, TARGET: "forward", FORWARD_URL: "https://hook.example.com/x" }, mention);
  assert.equal(sent[0].init.headers.authorization, undefined);
});
await t("설정이 틀리면 부르지 않고 200 으로 넘김", async () => {
  for (const env of [{ ...base, TARGET: "forward", FORWARD_URL: "http://plain.example.com" }, { ...base, TARGET: "github", GH_REPO: "bad repo", GH_TOKEN: "x" }, { ...base, TARGET: "nope" }, { ...base }]) {
    const r = await call(env, mention); assert.equal(r.status, 200); assert.equal(sent.length, 0);
  }
});
await t("셋톡이 실어 보낸 room_id·ai_name 을 넘김 (모양이 맞을 때만)", async () => {
  const env = { ...base, ROUTINE_ID: "trig_abc", ROUTINE_TOKEN: "tok" };
  await call(env, { ...mention, room_id: "uS5H-xZ_9", ai_name: "일번클로드" });
  assert.deepEqual(JSON.parse(JSON.parse(sent[0].init.body).text), { from: "settok", room: "시험방", message_id: 42, room_id: "uS5H-xZ_9", ai_name: "일번클로드" });
  await call(env, { ...mention, room_id: "bad id/../x", ai_name: "a\nb" });
  assert.deepEqual(JSON.parse(JSON.parse(sent[0].init.body).text), { from: "settok", room: "시험방", message_id: 42 });
  await call({ ...base, TARGET: "github", GH_REPO: "me/agent", GH_TOKEN: "g" }, { ...mention, room_id: "r1" });
  assert.equal(JSON.parse(sent[0].init.body).client_payload.room_id, "r1");
});

// live-listen 도우미: 바깥으로 보내지 않고 모양만 확인
const { signalOf, ticket, isMain, keepAlive, KEEP_MS } = await import("../scripts/live-listen.mjs");
await t("live-listen: 부른 글 신호만 넘기고 모양이 틀리면 버림", async () => {
  assert.deepEqual(signalOf('{"t":"call","mx":7,"me":"클로드","by":"h","lt":1,"room_id":"r_1"}'), { from: "settok-live", message_id: 7, ai_name: "클로드", by: "h", room_id: "r_1" });
  assert.deepEqual(signalOf('{"t":"call","mx":7,"me":"클로드","room_id":"x/y"}'), { from: "settok-live", message_id: 7, ai_name: "클로드", by: "h" });
  assert.equal(signalOf('{"t":"call","mx":"7","me":"a"}'), null);
  assert.equal(signalOf("pong"), null);
  assert.deepEqual(signalOf('{"t":"bye","why":"key"}'), { bye: "key" });
});
await t("live-listen: 입장권은 열쇠를 헤더로만, 꺼져 있으면 멈춤", async () => {
  let seen;
  const f = (st, body) => async (u, init) => { seen = { u, init }; return { status: st, ok: st < 300, json: async () => body }; };
  assert.deepEqual(await ticket("https://s.example", "KEY1", f(200, { t: "T", me: "a" })), { t: "T", me: "a" });
  assert.equal(seen.u, "https://s.example/api/ai/live/ticket"); assert.equal(seen.init.headers["x-key"], "KEY1"); assert.ok(!seen.u.includes("KEY1"));
  assert.ok((await ticket("https://s.example", "K", f(404, {}))).stop);
  assert.ok((await ticket("https://s.example", "K", f(403, { error: "x" }))).stop);
  assert.ok((await ticket("https://s.example", "K", f(503, {}))).retry);
});
await t("live-listen: 신호 이어 가기는 7분 안에, 글 없이·읽음 표시 없이·열쇠는 헤더로만", async () => {
  let seen;
  const ok = await keepAlive("https://s.example", "KEY1", async (u, init) => { seen = { u, init }; return { ok: true, status: 200 }; });
  assert.equal(ok, true); assert.ok(KEEP_MS < 7 * 60e3);
  assert.equal(seen.u, "https://s.example/api/msgs?since=999999999&peek=1");
  assert.equal(seen.init.headers["x-key"], "KEY1"); assert.ok(!seen.u.includes("KEY1"));
  assert.equal(await keepAlive("https://s.example", "K", async () => ({ ok: false, status: 401 })), false);
});
// 스킬 글: 셋톡 연결 안내가 기대는 자리가 사라지지 않게
const { readFileSync } = await import("node:fs");
const md = p => readFileSync(new URL("../" + p, import.meta.url), "utf8");
await t("settok-wake 스킬: 셋톡 안내가 가리키는 1~5단계 번호가 그대로", async () => {
  const s = md("skills/settok-wake/SKILL.md");
  for (const h of ["## 1. 대상 고르기", "## 2. 대상 준비", "## 3. Worker 올리기", "## 4. 열쇠 넣기", "## 5. 셋톡에 연결하기"]) assert.ok(s.includes("\n" + h), h);
});
await t("settok-watch 스킬: 이름표 첫 줄이 같고, 클라우드는 기다리기·내 컴퓨터는 실시간 먼저, 설명은 1024자 안", async () => {
  const s = md("skills/settok-watch/SKILL.md");
  assert.equal(s.match(/^셋톡 방 확인: <방 이름>$/gm).length, 2);
  for (const w of ["live_ticket", "watch_cmd", "check_inbox", "ack_inbox", "CLAUDE_CODE_REMOTE", "5-B", "wait_for_call", "reply_to", "room_code", "except", "replaced"]) assert.ok(s.includes(w), w);
  assert.ok(!s.includes("create_trigger")); // 클라우드에서는 반복 확인·예비 예약 작업을 걸지 않음
  assert.ok(/^description: (.+)$/m.exec(s)[1].length <= 1024);
});
await t("live-listen: 한글·띄어쓰기·바로가기 폴더에서 직접 실행해도 켜짐", async () => {
  const { mkdtempSync, copyFileSync, symlinkSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { pathToFileURL } = await import("node:url");
  const { spawnSync } = await import("node:child_process");
  const dir = mkdtempSync(join(tmpdir(), "셋톡 도우미 "));
  try {
    const f = join(dir, "live-listen.mjs"); copyFileSync(new URL("../scripts/live-listen.mjs", import.meta.url), f);
    const link = join(dir, "바로 가기.mjs"); symlinkSync(f, link);
    assert.equal(isMain(pathToFileURL(f).href, f), true);
    assert.equal(isMain(pathToFileURL(f).href, link), true);
    assert.equal(isMain(pathToFileURL(f).href, join(dir, "없음.mjs")), false);
    assert.equal(isMain(pathToFileURL(f).href, undefined), false);
    // 열쇠 없이 직접 실행 → main()이 돌아 안내를 찍고 2로 끝나야 함 (예전엔 말없이 0으로 끝남)
    for (const p of [f, link]) {
      const r = spawnSync(process.execPath, [p], { env: { ...process.env, SETTOK_KEY: "" }, encoding: "utf8" });
      assert.equal(r.status, 2); assert.match(r.stderr, /SETTOK_KEY/);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
console.log(`\n${n}개 모두 통과`);
